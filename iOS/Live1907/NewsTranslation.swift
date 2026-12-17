import Foundation
import SwiftUI
import NaturalLanguage
import Translation

@MainActor
final class NewsTranslationStore: ObservableObject {
    @Published private(set) var values: [String:String]
    @Published private(set) var preparationRevision=0
    func languagesPrepared() {preparationRevision += 1}
    func retryEligibleTranslations() {preparationRevision += 1}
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
    // Only 1907 Plus's original editorial text may be machine translated.
    // Publisher-supplied headlines and RSS copy stay unchanged. The external
    // beta's stricter headline-only mode remains unchanged for every source.
    nonisolated static func canTranslate(_ article:Article)->Bool {
        !InternalBeta.enabled && !ExternalBeta.enabled && ["1907 Plus","1907 Live"].contains(article.credit ?? "")
    }
    nonisolated static func candidates(_ articles:[Article], target:String, source:String, cachedKeys:Set<String> = [])->[String] {
        var seen=Set<String>()
        var result:[String]=[]
        guard InterfaceLanguage.codes.contains(target),target != source else { return [] }
        for a in articles.prefix(160) {
            if Task.isCancelled {break}
            guard canTranslate(a) else{continue}
            let headline=baseHeadline(a,language:target)
            if headline.count >= 4, headline.count <= 2000, !cachedKeys.contains(cacheKey(headline,target)),!seen.contains(headline), sourceLanguage(headline,article:a,target:target,summary:false)==source,seen.insert(headline).inserted { result.append(headline) }
            if let s=baseSummary(a,language:target),s.count >= 4,s.count <= 4000,!cachedKeys.contains(cacheKey(s,target)),!seen.contains(s),sourceLanguage(s,article:a,target:target,summary:true)==source,seen.insert(s).inserted { result.append(s) }
        }
        return result
    }
    func headline(_ article:Article,language:String) -> String {
        let text=Self.baseHeadline(article,language:language)
        return enabled && Self.canTranslate(article) ? values[Self.cacheKey(text,language)] ?? text : text
    }
    func summary(_ article:Article,language:String) -> String? {
        guard let text=Self.baseSummary(article,language:language) else { return nil }
        return enabled && Self.canTranslate(article) ? values[Self.cacheKey(text,language)] ?? text : text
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
    @Environment(\.colorScheme) private var appearance
    @EnvironmentObject private var store:NewsTranslationStore
    @EnvironmentObject private var newsStore:ComoNewsStore
    @EnvironmentObject private var football:FootballStore
    @AppStorage("language") private var lang=InterfaceLanguage.deviceDefault
    private var eligibleArticles:[Article] {
        newsStore.articles(editorial:football.data?.news ?? [],language:lang).prefix(160).filter { article in
            guard NewsTranslationStore.canTranslate(article) else{return false}
            return ["en","it"].contains { source in
                !NewsTranslationStore.candidates([article],target:lang,source:source).isEmpty
            }
        }
    }
    var body: some View {
        if InternalBeta.enabled {
            Text("Live translation is disabled in this offline beta. Sample English and Italian text is bundled.").font(AppFont.font(.caption)).foregroundStyle(.secondary)
        } else if ExternalBeta.enabled {
            Text(Words.get("Publisher headlines remain in their original language in this beta.", "I titoli delle fonti restano in lingua originale in questa beta.", lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
        } else if #available(iOS 18.0,*) {
            let eligible=eligibleArticles
            let translatedCount=eligible.filter{store.isTranslated($0,language:lang)}.count
            Toggle(Words.get("Translate 1907 Plus editorial news","Traduci le notizie redazionali di 1907 Plus",lang),isOn:$store.enabled)
                .font(MatchdayEdition.rowTitle)
            Text(Words.get("Original publisher headlines are not automatically translated.","I titoli originali degli editori non vengono tradotti automaticamente.",lang))
                .font(AppFont.font(.caption)).foregroundStyle(.secondary)
            VStack(alignment:.leading,spacing:6) {
                Text(Words.get("Editorial articles needing translation","Articoli redazionali da tradurre",lang)).font(MatchdayEdition.rowTitle)
                Text("\(eligible.count)").font(AppFont.number(.title2,weight:.bold)).monospacedDigit()
                if eligible.isEmpty {
                    Text(Words.get("No eligible articles currently need translation. Downloaded languages do not change publisher permissions.","Nessun articolo idoneo da tradurre al momento. Le lingue scaricate non modificano le autorizzazioni degli editori.",lang))
                        .font(AppFont.font(.caption)).foregroundStyle(.secondary)
                } else {
                    Text(Words.get("Articles with a local translation","Articoli con una traduzione locale",lang)+": "+String(translatedCount)+"/"+String(eligible.count))
                        .font(AppFont.font(.caption)).foregroundStyle(.secondary)
                }
            }.frame(maxWidth:.infinity,alignment:.leading).padding(12)
             .background(Color.secondary.opacity(0.10),in:RoundedRectangle(cornerRadius:8))
            if store.enabled && !eligible.isEmpty {
                Button {
                    store.retryEligibleTranslations()
                } label: {
                    Label(Words.get("Retry editorial translations","Riprova traduzioni redazionali",lang),systemImage:"arrow.clockwise")
                        .foregroundStyle(Heritage.controlText(appearance))
                }.buttonStyle(.plain)
                Text(Words.get("Open Home or News to translate eligible articles.","Apri Home o News per tradurre gli articoli idonei.",lang))
                    .font(AppFont.font(.caption)).foregroundStyle(.secondary)
            }
            Text(Words.get("On-device translation may require a language download. Original links are unchanged.","La traduzione sul dispositivo può richiedere il download delle lingue. I link originali restano invariati.",lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
            ForEach(["en","it"].filter{$0 != lang},id:\.self) { source in
                TranslationLanguageRow(source:source,target:lang)
            }
        } else {
            Text(Words.get("Automatic translation requires iOS 18 or later.","La traduzione automatica richiede iOS 18 o successivo.",lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
        }
    }
}
@available(iOS 18.0,*)
private struct TranslationLanguageRow: View {
    let source:String
    let target:String
    @EnvironmentObject private var store:NewsTranslationStore
    @State private var status="checking"
    @State private var preparing=false
    @State private var config:TranslationSession.Configuration?
    private var pair:String {(InterfaceLanguage.names[source] ?? source)+" → "+(InterfaceLanguage.names[target] ?? target)}
    private func check() async {
        let availability=await LanguageAvailability().status(from:Locale.Language(identifier:source),to:Locale.Language(identifier:target))
        guard !Task.isCancelled else{return}
        switch availability {
        case .installed:status="installed"
        case .supported:status="supported"
        case .unsupported:status="unsupported"
        @unknown default:status="unsupported"
        }
    }
    var body:some View {
        VStack(alignment:.leading,spacing:6) {
            Text(pair).font(.subheadline.weight(.semibold))
            if preparing || status=="checking" {ProgressView().controlSize(.small)}
            else if status=="installed" {
                Label(Words.get("Language pack installed","Pacchetto lingua installato",target),systemImage:"checkmark.circle").font(.caption).foregroundStyle(.secondary)
            } else if status=="supported" || status=="failed" {
                Text(status=="failed" ? Words.get("Translation could not be prepared. Try again.","Impossibile preparare la traduzione. Riprova.",target):Words.get("Translation requires a language download","La traduzione richiede il download della lingua",target))
                    .font(.caption).foregroundStyle(.secondary)
                Button(Words.get("Download translation languages","Scarica le lingue di traduzione",target)) {
                    preparing=true
                    config=TranslationSession.Configuration(source:Locale.Language(identifier:source),target:Locale.Language(identifier:target))
                    config?.invalidate()
                }.font(.subheadline.weight(.semibold))
            } else {
                Text(Words.get("Translation is unavailable on this device for the selected language.","Traduzione non disponibile su questo dispositivo per la lingua selezionata.",target))
                    .font(.caption).foregroundStyle(.secondary)
            }
        }.task(id:source+"|"+target) {await check()}
        .translationTask(config) { session in
            defer {preparing=false}
            do {
                try await session.prepareTranslation()
                guard !Task.isCancelled else{return}
                await check()
                store.languagesPrepared()
            } catch {
                if !Task.isCancelled {status="failed"}
            }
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
        let content=articles.prefix(160).map { article in
            let fields:[String]=[article.id,article.title,article.titleIT,article.summary ?? "",article.summaryIT ?? "",article.credit ?? "",article.publisher ?? ""]
            return fields.joined(separator:"|")
        }.joined(separator:"\n")
        return language+"|"+String(store.preparationRevision)+"|"+content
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
            // Never interrupt browsing with two simultaneous language-download prompts.
            // Downloads are initiated deliberately in News translation settings.
            let availability=await LanguageAvailability().status(from:Locale.Language(identifier:origin),to:Locale.Language(identifier:target))
            guard !Task.isCancelled,availability == .installed else{return}
            pending=candidates.filter{store.values[NewsTranslationStore.cacheKey($0,target)] == nil}
            guard !pending.isEmpty else{return}
            config=TranslationSession.Configuration(source:Locale.Language(identifier:origin),target:Locale.Language(identifier:target))
            config?.invalidate()
        }.translationTask(config) { session in
            let target=language
            let status=await LanguageAvailability().status(from:Locale.Language(identifier:source),to:Locale.Language(identifier:target))
            guard status == .installed else {return}
            let queue=pending
            var updates:[String:String]=[:]
            var failed:[String]=[]
            for text in queue {
                if Task.isCancelled || !store.enabled {break}
                do {
                    let result=try await session.translate(text)
                    if !Task.isCancelled && !result.targetText.isEmpty {updates[NewsTranslationStore.cacheKey(text,target)]=result.targetText}
                    if updates.count>=24 {store.store(updates);updates.removeAll(keepingCapacity:true);await Task.yield()}
                } catch {if Task.isCancelled {break};failed.append(text)}
            }
            if !Task.isCancelled && store.enabled {store.store(updates)}
            if !failed.isEmpty, !Task.isCancelled, store.enabled {
                do {try await Task.sleep(for:.milliseconds(500))} catch{return}
                var retries:[String:String]=[:]
                for text in failed {
                    guard !Task.isCancelled,store.enabled else{return}
                    if let result=try? await session.translate(text),!result.targetText.isEmpty {
                        retries[NewsTranslationStore.cacheKey(text,target)]=result.targetText
                    }
                }
                if !Task.isCancelled && store.enabled {store.store(retries)}
            }
        }
    }
}
