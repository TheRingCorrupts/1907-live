import Foundation
import SwiftUI
import NaturalLanguage
import Translation

@MainActor
final class NewsTranslationStore: ObservableObject {
    @Published private(set) var values: [String:String]
    @Published var enabled: Bool { didSet { UserDefaults.standard.set(enabled,forKey:"translateNews") } }
    private let key = "1907.news.translations.v1"
    init() {
        values = UserDefaults.standard.dictionary(forKey:"1907.news.translations.v1") as? [String:String] ?? [:]
        enabled = UserDefaults.standard.object(forKey:"translateNews") as? Bool ?? true
    }
    static func cacheKey(_ text:String,_ language:String) -> String { language + "|" + text }
    static func shouldTranslate(_ text:String,to target:String) -> Bool {
        guard ["en","it"].contains(target),text.count >= 12,text.count <= 1200 else { return false }
        let recognizer=NLLanguageRecognizer()
        recognizer.languageConstraints=[.english,.italian]
        recognizer.processString(text)
        let probabilities=recognizer.languageHypotheses(withMaximum:2)
        guard let source=recognizer.dominantLanguage,source.rawValue != target,(probabilities[source] ?? 0) >= 0.75 else { return false }
        return true
    }
    func headline(_ article:Article,language:String) -> String {
        let text=language == "it" ? article.titleIT : article.title
        return enabled && article.title == article.titleIT ? values[Self.cacheKey(text,language)] ?? text : text
    }
    func summary(_ article:Article,language:String) -> String? {
        guard let text=language == "it" ? (article.summaryIT ?? article.summary) : article.summary ?? article.summaryIT else { return nil }
        return !enabled || (article.summary != nil && article.summaryIT != nil && article.summary != article.summaryIT) ? text : values[Self.cacheKey(text,language)] ?? text
    }
    func isTranslated(_ article:Article,language:String) -> Bool {
        headline(article,language:language) != (language == "it" ? article.titleIT : article.title) ||
        summary(article,language:language) != (language == "it" ? (article.summaryIT ?? article.summary) : article.summary ?? article.summaryIT)
    }
    func store(_ updates:[String:String]) {
        guard !updates.isEmpty else { return }
        var next=values
        if next.count + updates.count > 2000 { next.removeAll(keepingCapacity:true) }
        next.merge(updates){_,new in new}
        values=next
        UserDefaults.standard.set(next,forKey:key)
    }
}
struct NewsTranslationSettings: View {
    @EnvironmentObject private var store:NewsTranslationStore
    @AppStorage("language") private var lang="en"
    var body: some View {
        if #available(iOS 18.0,*) {
            Toggle(Words.get("Translate news headlines","Traduci titoli delle notizie",lang),isOn:$store.enabled)
            Text(Words.get("On-device translation may require a language download. Original links are unchanged.","La traduzione sul dispositivo può richiedere il download delle lingue. I link originali restano invariati.",lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
        } else {
            Text(Words.get("Automatic translation requires iOS 18 or later.","La traduzione automatica richiede iOS 18 o successivo.",lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
        }
    }
}
struct NewsTranslationHost: ViewModifier {
    let articles:[Article]
    let language:String
    func body(content:Content) -> some View {
        if #available(iOS 18.0,*) { content.modifier(TranslationDriver(articles:articles,language:language)) }
        else { content }
    }
}
@available(iOS 18.0,*)
private struct TranslationDriver: ViewModifier {
    let articles:[Article]
    let language:String
    @EnvironmentObject private var store:NewsTranslationStore
    @State private var config:TranslationSession.Configuration?
    private var candidates:[String] {
        var seen=Set<String>()
        var result:[String]=[]
        guard store.enabled else { return [] }
        for a in articles.prefix(100) {
            if a.title == a.titleIT,seen.insert(a.title).inserted { result.append(a.title) }
            if a.summary == a.summaryIT || a.summary == nil || a.summaryIT == nil,
               let s=a.summary ?? a.summaryIT,seen.insert(s).inserted { result.append(s) }
        }
        return result
    }
    func body(content:Content) -> some View {
        content.onChange(of:[language] + candidates,initial:true) { _,_ in
            guard store.enabled,candidates.contains(where:{store.values[NewsTranslationStore.cacheKey($0,language)] == nil && NewsTranslationStore.shouldTranslate($0,to:language)}) else { config=nil;return }
            config=TranslationSession.Configuration(source:Locale.Language(identifier:language == "en" ? "it" : "en"),target:Locale.Language(identifier:language))
            config?.invalidate()
        }.translationTask(config) { session in
            let target=language
            let pending=candidates.filter{store.values[NewsTranslationStore.cacheKey($0,target)] == nil && NewsTranslationStore.shouldTranslate($0,to:target)}
            var output:[String:String]=[:]
            for text in pending {
                if Task.isCancelled { break }
                do {
                    let result=try await session.translate(text)
                    if !result.targetText.isEmpty { output[NewsTranslationStore.cacheKey(text,target)]=result.targetText }
                } catch { break }
            }
            store.store(output)
        }
    }
}
