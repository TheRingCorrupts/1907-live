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
        values = (InternalBeta.enabled || ExternalBeta.enabled) ? [:] : (UserDefaults.standard.dictionary(forKey:"1907.news.translations.v1") as? [String:String] ?? [:])
        enabled = UserDefaults.standard.object(forKey:"translateNews") as? Bool ?? true
    }
    nonisolated static func cacheKey(_ text:String,_ language:String) -> String { language + "|" + text }
    nonisolated static func baseHeadline(_ article:Article,language:String)->String {
        language == "it" ? article.titleIT : article.title
    }
    nonisolated static func baseSummary(_ article:Article,language:String)->String? {
        language == "it" ? (article.summaryIT ?? article.summary) : (article.summary ?? article.summaryIT)
    }
    nonisolated static func sourceLanguage(_ text:String, article:Article, target:String, summary:Bool)->String {
        // Published bilingual fields have known languages. RSS fields are duplicates.
        if summary {
            if let en=article.summary, let it=article.summaryIT, en != it { return target == "it" ? "it" : "en" }
        } else if article.title != article.titleIT { return target == "it" ? "it" : "en" }
        // For duplicate official RSS fields, the feed edition is a stronger signal
        // than language recognition on short headlines containing player names.
        if article.publisher == "Como 1907 (IT)" { return "it" }
        if article.url.path.hasPrefix("/en/") { return "en" }
        if article.publisher == "Como 1907",
           article.url.host?.lowercased().hasSuffix("comofootball.com") == true {
            return "it"
        }
        let recognizer=NLLanguageRecognizer()
        recognizer.languageConstraints=[.english,.italian]
        recognizer.processString(text)
        let probabilities=recognizer.languageHypotheses(withMaximum:2)
        if let source=recognizer.dominantLanguage, (probabilities[source] ?? 0) >= 0.65 { return source.rawValue }
        if article.publisher == "Como 1907" { return "en" }
        return "it"
    }
    nonisolated static func candidates(_ articles:[Article], target:String, source:String, cachedKeys:Set<String> = [])->[String] {
        var seen=Set<String>()
        var result:[String]=[]
        guard InterfaceLanguage.codes.contains(target),target != source else { return [] }
        for a in articles.prefix(160) {
            if Task.isCancelled {break}
            let headline=baseHeadline(a,language:target)
            if headline.count >= 4, headline.count <= 2000, !cachedKeys.contains(cacheKey(headline,target)),!seen.contains(headline), sourceLanguage(headline,article:a,target:target,summary:false)==source,seen.insert(headline).inserted { result.append(headline) }
            if let s=baseSummary(a,language:target),s.count >= 4,s.count <= 4000,!cachedKeys.contains(cacheKey(s,target)),!seen.contains(s),sourceLanguage(s,article:a,target:target,summary:true)==source,seen.insert(s).inserted { result.append(s) }
        }
        return result
    }
    func headline(_ article:Article,language:String) -> String {
        let text=Self.baseHeadline(article,language:language)
        return enabled && !ExternalBeta.enabled ? values[Self.cacheKey(text,language)] ?? text : text
    }
    func summary(_ article:Article,language:String) -> String? {
        guard let text=Self.baseSummary(article,language:language) else { return nil }
        return enabled && !ExternalBeta.enabled ? values[Self.cacheKey(text,language)] ?? text : text
    }
    func isTranslated(_ article:Article,language:String) -> Bool {
        headline(article,language:language) != Self.baseHeadline(article,language:language) ||
        summary(article,language:language) != Self.baseSummary(article,language:language)
    }
    func clearLocalTranslations() {
        values.removeAll()
        UserDefaults.standard.removeObject(forKey:key)
    }
    func store(_ updates:[String:String]) {
        let changed=updates.filter { values[$0.key] != $0.value }
        guard !changed.isEmpty else { return }
        var next=values
        next.merge(changed){_,new in new}
        if next.count > 5000 {
            let removable=next.keys.filter{changed[$0] == nil}.sorted()
            for key in removable.prefix(next.count-5000) {next.removeValue(forKey:key)}
        }
        values=next
        UserDefaults.standard.set(next,forKey:key)
    }
}
struct NewsTranslationSettings: View {
    @EnvironmentObject private var store:NewsTranslationStore
    @AppStorage("language") private var lang="en"
    var body: some View {
        if InternalBeta.enabled {
            Text("Live translation is disabled in this offline beta. Sample English and Italian text is bundled.").font(AppFont.font(.caption)).foregroundStyle(.secondary)
        } else if ExternalBeta.enabled {
            Text(Words.get("Publisher headlines remain in their original language in this beta.", "I titoli delle fonti restano in lingua originale in questa beta.", lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
        } else if #available(iOS 18.0,*) {
            Toggle(Words.get("Translate news headlines and summaries","Traduci titoli e sintesi delle notizie",lang),isOn:$store.enabled)
            Text(Words.get("On-device translation may require a language download. Original links are unchanged.","La traduzione sul dispositivo può richiedere il download delle lingue. I link originali restano invariati.",lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
            TranslationAvailabilityNote(language:lang)
        } else {
            Text(Words.get("Automatic translation requires iOS 18 or later.","La traduzione automatica richiede iOS 18 o successivo.",lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
        }
    }
}
@available(iOS 18.0,*)
private struct TranslationAvailabilityNote: View {
    let language:String
    @State private var unavailable=false
    var body:some View {
        Group {
            if unavailable { Text(Words.get("Translation is unavailable on this device for the selected language.","Traduzione non disponibile su questo dispositivo per la lingua selezionata.",language)).font(AppFont.font(.caption)).foregroundStyle(.secondary) }
        }.task(id:language) {
            unavailable=false
            let source = language == "en" ? "it" : "en"
            let status=await LanguageAvailability().status(from:Locale.Language(identifier:source),to:Locale.Language(identifier:language))
            if !Task.isCancelled { unavailable = status == .unsupported }
        }
    }
}
struct NewsTranslationHost: ViewModifier {
    let articles:[Article]
    let language:String
    @ViewBuilder func body(content:Content) -> some View {
        if InternalBeta.enabled || ExternalBeta.enabled { content }
        else if #available(iOS 18.0,*) { content.modifier(TranslationDriver(articles:articles,language:language,source:"en")).modifier(TranslationDriver(articles:articles,language:language,source:"it")) }
        else { content }
    }
}
@available(iOS 18.0,*)
private struct TranslationDriver: ViewModifier {
    let articles:[Article]
    let language:String
    let source:String
    @EnvironmentObject private var store:NewsTranslationStore
    @State private var config:TranslationSession.Configuration?
    @State private var pending:[String]=[]
    private var workKey:String {
        guard store.enabled,source != language else{return "off"}
        return language+"|"+articles.prefix(160).map{$0.id+"|"+$0.title+"|"+$0.titleIT}.joined(separator:"\n")
    }
    func body(content:Content) -> some View {
        content.task(id:workKey) {
            config=nil
            guard workKey != "off",!articles.isEmpty else {pending=[];return}
            // Let navigation settle before expensive translation preparation.
            do {try await Task.sleep(for:.milliseconds(350))} catch{return}
            guard !Task.isCancelled else{return}
            let input=articles,target=language,origin=source
            let cachedKeys=Set(store.values.keys)
            let preparation=Task.detached(priority:.utility) {
                NewsTranslationStore.candidates(input,target:target,source:origin,cachedKeys:cachedKeys)
            }
            let candidates=await withTaskCancellationHandler(operation:{await preparation.value},onCancel:{preparation.cancel()})
            guard !Task.isCancelled,store.enabled else{return}
            pending=candidates.filter{store.values[NewsTranslationStore.cacheKey($0,target)] == nil}
            guard !pending.isEmpty else{return}
            config=TranslationSession.Configuration(source:Locale.Language(identifier:origin),target:Locale.Language(identifier:target))
            config?.invalidate()
        }.translationTask(config) { session in
            let target=language
            let status=await LanguageAvailability().status(from:Locale.Language(identifier:source),to:Locale.Language(identifier:target))
            guard status != .unsupported else {return}
            let queue=pending
            var updates:[String:String]=[:]
            for text in queue {
                if Task.isCancelled || !store.enabled {break}
                do {
                    let result=try await session.translate(text)
                    if !Task.isCancelled && !result.targetText.isEmpty {updates[NewsTranslationStore.cacheKey(text,target)]=result.targetText}
                    if updates.count>=24 {store.store(updates);updates.removeAll(keepingCapacity:true);await Task.yield()}
                } catch {break}
            }
            if !Task.isCancelled {store.store(updates)}
        }
    }
}
