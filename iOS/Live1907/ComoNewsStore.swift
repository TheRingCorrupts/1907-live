import Foundation
import SwiftUI
import CryptoKit

enum NewsCategory {
    static let all = ["All", "Football", "Matchday", "Transfers", "Academy", "Women", "Club", "Tickets"]
    static func label(_ category: String, language: String) -> String {
        let english = category == "Football" ? "First team" : (category == "Stadium" ? "Club" : category)
        let italian = ["All":"Tutte", "Football":"Prima squadra", "Matchday":"Partite", "Transfers":"Mercato", "Stadium":"Società", "Academy":"Giovanili", "Women":"Femminile", "Club":"Società", "Tickets":"Biglietti"][category] ?? category
        return Words.get(english, italian, language)
    }
    static func classify(_ text: String, publisherCategory: String = "", url: URL? = nil, ignoreWomen: Bool = false) -> String {
        let s = text.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: Locale(identifier: "it_IT"))
        let metadata = publisherCategory.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: Locale(identifier: "it_IT"))
        let section = url?.path.lowercased().split(separator: "/").first.map(String.init) ?? ""
        let marketSection = metadata.range(of: #"\b(calciomercato|mercato|transfers?)\b"#, options: .regularExpression) != nil || ["mercato","calciomercato","transfers"].contains(section)
        func has(_ terms: [String]) -> Bool { terms.contains { s.contains($0) } }
        if has(["bigliett","ticket","abbonament","settore ospiti","divieto di vendita","away sector","away stand","away trip ban","christmas pack","autumn pack","mini season pass","mini season ticket"]) || ["bigliett","ticket"].contains(where:{metadata.contains($0)}) { return "Tickets" }
        if marketSection { return "Transfers" }
        if has(["mercato","transfer","trattativ","prestito","cessione di","cessione del","cessione al","ceduto","ceduta","signing","rumour","rumor","nel mirino","occhi su","in pole","sondat","smentit","rinnovo","rinnova","recompr","buyback","buy-back","clausola resciss","scadenza di contratto","nuovo contratto","obiettivo per gennaio","rinforzare l'attacco","rinforzare l’attacco","rinforzo offensivo","caccia al centravanti","caccia dell'attaccante","caccia all'attaccante","nuovo centravanti","possibile arrivo","interesse per","interessato a","si allontana","firma con","visite mediche","in uscita","free agent","contract renewal","transfer target","loan deal","linked with","release clause","new signing","signs for"]) { return "Transfers" }
        if has(["primavera","academy","giovanil","vivaio","settore giovanile","under 15","under 16","under 17","under 18","under 19","under 20","u15","u16","u17","u18","u19","u20","youth"]) { return "Academy" }
        if !ignoreWomen && (has(["women","femminil","lariane","serie a femminile"]) || ["women","femminil","lariane"].contains(where:{ metadata.contains($0) })) { return "Women" }
        if has(["redevelopment","riqualific","concession","progetto stadio","progetto sinigaglia","new stadium","curva ovest"]) { return "Club" }
        if has(["conferenza","press conference","match report","preview","pagelle","derby","convocat","matchday","vigilia del match","vigilia della partita","probabili formazioni","starting xi","line-up"]) { return "Matchday" }
        if has(["hall of fame","sponsor","partnership","societa","club launches","community","comunita","comunicato ufficiale","official club statement"]) { return "Club" }
        return "Football"
    }
}

struct ComoNewsSource: Identifiable, Codable, Equatable {
    var id: String { name }
    let name: String
    let website: URL
    let feed: URL?
    let dedicated: Bool
    let language: String
    var imageHosts: [String]? = nil
    var forcedCategory: String? = nil
    var serverEnabled: Bool? = nil
    var previewMetadata: Bool? = nil
    var requiredSection: String? = nil
    init(_ name: String, _ website: String, _ feed: String? = nil, dedicated: Bool = false, language: String = "it") {
        self.name = name
        self.website = URL(string: website)!
        self.feed = feed.flatMap { URL(string: $0) }
        self.dedicated = dedicated
        self.language = language
    }
}

private struct FeedItem {
    var title = ""
    var link = ""
    var published = ""
    var category = ""
    var image = ""
}
private final class RSSReader: NSObject, XMLParserDelegate {
    private var item: FeedItem?
    private var field = ""
    private var buffer = ""
    private var depth = 0
    private var itemDepth = 0
    private var fieldDepth = 0
    private(set) var items: [FeedItem] = []
    private(set) var recognized = false
    func parser(_ parser: XMLParser, didStartElement elementName: String, namespaceURI: String?, qualifiedName qName: String?, attributes attributeDict: [String:String] = [:]) {
        depth += 1
        let name = elementName.lowercased()
        if depth == 1 { recognized = ["rss","feed","rdf:rdf"].contains(name) }
        if name == "item" || name == "entry" { item = FeedItem(); itemDepth = depth; return }
        if item != nil {
            if name == "media:thumbnail" || name == "media:content" || name == "enclosure" {
                let mime = attributeDict["type"]?.lowercased() ?? ""
                let medium = attributeDict["medium"]?.lowercased() ?? ""
                if (name == "media:thumbnail" || medium == "image" || mime.hasPrefix("image/")),
                   let url = attributeDict["url"], item?.image.isEmpty == true { item?.image = url }
            }
        }
        guard item != nil, depth == itemDepth + 1 else { return }
        field = name
        fieldDepth = depth
        buffer = ""
        if name == "link", let href = attributeDict["href"], (attributeDict["rel"] ?? "alternate") == "alternate" { item?.link = href }
        if name == "category", let term = attributeDict["term"] { item?.category += " " + term }
    }
    func parser(_ parser: XMLParser, foundCharacters string: String) {
        if item != nil && !field.isEmpty && buffer.count < 8192 { buffer += string }
    }
    func parser(_ parser: XMLParser, foundCDATA CDATABlock: Data) {
        if let text = String(data: CDATABlock, encoding: .utf8) { self.parser(parser, foundCharacters: text) }
    }
    func parser(_ parser: XMLParser, didEndElement elementName: String, namespaceURI: String?, qualifiedName qName: String?) {
        defer { depth -= 1 }
        let name = elementName.lowercased()
        if depth == itemDepth, name == "item" || name == "entry" {
            if let item, items.count < 300 { items.append(item) }
            item = nil; field = ""; return
        }
        guard item != nil, depth == fieldDepth else { return }
        let text = buffer.trimmingCharacters(in: .whitespacesAndNewlines)
        switch field {
        case "title": item?.title = text
        case "link": if !text.isEmpty { item?.link = text }
        case "pubdate", "published", "dc:date": item?.published = text
        case "updated": if item?.published.isEmpty == true { item?.published = text }
        case "category": item?.category += " " + text
        case "description", "content:encoded", "summary":
            if item?.image.isEmpty == true, let image = PreviewMarkup.rssImage(text) { item?.image = image }
        default: break
        }
        field = ""; buffer = ""
    }
}

enum NewsRules {
    static func relevant(_ title: String, category: String, dedicated: Bool) -> Bool {
        let text = (title + " " + category).folding(options: [.diacriticInsensitive, .caseInsensitive], locale: Locale(identifier: "it_IT"))
        // FC Como Women is a different club. Ambiguous women's reports are kept out
        // unless the headline or category identifies Como 1907.
        if (text.contains("como women") || text.contains("fc como") || text.contains("f.c. como") || text.contains("football club como")) &&
            !text.contains("como 1907") && !text.contains("1907 women") { return false }
        if text.hasPrefix("la rassegna") || text.hasPrefix("rassegna stampa") {
            return text.contains("como") && (text.contains("larian") || text.contains("como 1907") || title.lowercased().contains("como"))
        }
        if dedicated { return true }
        if text.contains("como 1907") || text.contains("sinigaglia") || text.contains("fabregas") || text.contains("larian") || text.contains("nico paz") || text.contains("calcio como") { return true }
        // Avoid mistaking every item about the city or lake for club news.
        return text.range(of: #"\bcomo\b"#, options: .regularExpression) != nil &&
            ["calcio","serie a","champions","mercato","partita","football","gol","derby","squadra","allenatore","monza","juventus","milan","inter","napoli","roma","bologna","udinese"].contains { text.contains($0) }
    }
    static func canonical(_ url: URL) -> String {
        guard var c = URLComponents(url: url, resolvingAgainstBaseURL: false) else { return url.absoluteString }
        c.scheme = "https"
        if let host = c.host?.lowercased() { c.host = host.hasPrefix("www.") ? String(host.dropFirst(4)) : host }
        c.fragment = nil
        c.queryItems = c.queryItems?.filter { !$0.name.lowercased().hasPrefix("utm_") && !["fbclid","gclid","ref"].contains($0.name.lowercased()) }
        if c.queryItems?.isEmpty == true { c.queryItems = nil }
        if c.path.hasSuffix("/") && c.path.count > 1 { c.path.removeLast() }
        return c.string ?? url.absoluteString
    }
    static func allowed(_ link: URL, source: ComoNewsSource) -> Bool {
        guard link.scheme?.lowercased() == "https", link.user == nil, link.password == nil, link.port == nil,
              let host = link.host?.lowercased(), let original = source.website.host?.lowercased() else { return false }
        let base = original.hasPrefix("www.") ? String(original.dropFirst(4)) : original
        if ExternalBeta.enabled { return base == "tuttocalciocomo.it" && ["tuttocalciocomo.it","www.tuttocalciocomo.it"].contains(host) }
        return host == base || host.hasSuffix("." + base)
    }
    static func imageAllowed(_ url: URL, source: ComoNewsSource) -> Bool {
        guard !ExternalBeta.enabled else { return false }
        guard url.scheme == "https", url.user == nil, url.password == nil, url.port == nil,
              let host = url.host?.lowercased(), !host.isEmpty else { return false }
        return (source.imageHosts ?? []).contains(host) && !url.path.lowercased().hasSuffix(".svg")
    }
    static func date(_ value: String) -> Date? {
        let iso = ISO8601DateFormatter()
        if let date = iso.date(from: value) { return date }
        iso.formatOptions = [.withInternetDateTime,.withFractionalSeconds]
        if let date = iso.date(from: value) { return date }
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX")
        for format in ["EEE, dd MMM yyyy HH:mm:ss Z","EEE, d MMM yyyy HH:mm:ss zzz","dd MMM yyyy HH:mm:ss Z","yyyy-MM-dd"] {
            f.dateFormat = format
            if let d = f.date(from: value) { return d }
        }
        return nil
    }
    static func day(_ date: Date) -> String {
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone(identifier: "Europe/Rome"); f.dateFormat = "yyyy-MM-dd"
        return f.string(from: date)
    }
    static func newest(_ a:Article,_ b:Article)->Bool {
        if a.date != b.date {return a.date > b.date}
        if a.publishedAt != b.publishedAt {return (a.publishedAt ?? .distantPast) > (b.publishedAt ?? .distantPast)}
        return a.id < b.id
    }
    static func isOfficial(_ source: ComoNewsSource) -> Bool {
        guard let host = source.website.host?.lowercased() else { return false }
        return ["comofootball.com","www.comofootball.com"].contains(host)
            && ["Como 1907","Como 1907 (IT)"].contains(source.name)
    }
    static func feedNeedsDiscovery(_ articles: [Article]?, now: Date = Date()) -> Bool {
        guard let latest = articles?.compactMap(\.publishedAt).max() else { return true }
        return now.timeIntervalSince(latest) > 72 * 3600
    }
    static func digest(_ key: String) -> String { SHA256.hash(data: Data(key.utf8)).map { String(format:"%02x",$0) }.joined() }
    static func read(_ data: Data, source: ComoNewsSource, now: Date = Date()) throws -> [Article] {
        let reader = RSSReader()
        let parser = XMLParser(data: data)
        parser.shouldResolveExternalEntities = false
        parser.delegate = reader
        guard parser.parse(), reader.recognized else { throw URLError(.cannotParseResponse) }
        var seen = Set<String>()
        return reader.items.compactMap { item in
            let title = item.title.replacingOccurrences(of: #"<[^>]+>"#, with: "", options: .regularExpression).trimmingCharacters(in: .whitespacesAndNewlines)
            guard !title.isEmpty, title.count <= 350, relevant(title, category: item.category, dedicated: source.dedicated),
                  let url = URL(string: item.link), allowed(url, source: source),
                  let date = date(item.published), date <= now.addingTimeInterval(3600),
                  date >= now.addingTimeInterval(-30 * 86400) else { return nil }
            if let section = source.requiredSection,
               url.path.split(separator:"/").first.map(String.init) != section { return nil }
            if source.requiredSection == "women" {
                let text = (title + " " + item.category).lowercased()
                guard ["como 1907","1907 women","como femminil","lariane"].contains(where:{ text.contains($0) }) else { return nil }
            }
            let key = canonical(url)
            guard seen.insert(key).inserted else { return nil }
            var category = NewsCategory.classify(title, publisherCategory: item.category + (source.name.hasSuffix(" · Transfers") ? " mercato" : ""), url: url)
            if category != "Tickets", let forced = source.forcedCategory, NewsCategory.all.contains(forced), forced != "All" { category = forced }
            let image = URL(string: item.image).flatMap { imageAllowed($0, source: source) ? $0 : nil }
            return Article(id: "rss-" + digest(key), category: category,
                title: title, titleIT: title, date: day(date), url: url, urlIT: url,
                summary: nil, summaryIT: nil, publisher: source.name, credit: "RSS", opponent: nil, imageURL: image, imageCredit: image == nil ? nil : source.name, publishedAt: date)
        }
    }
}

@MainActor
final class ComoNewsStore: ObservableObject {
    static let fallbackDirectory = [
        ComoNewsSource("Como 1907","https://www.comofootball.com/en/latest-news/","https://www.comofootball.com/en/feed/",dedicated:true,language:"en"),
        ComoNewsSource("Como 1907 (IT)","https://www.comofootball.com/ultime-notizie/","https://www.comofootball.com/feed/",dedicated:true),
        ComoNewsSource("Tutto Calcio Como","https://www.tuttocalciocomo.it/","https://www.tuttocalciocomo.it/rss/",dedicated:true),
        ComoNewsSource("TUTTOmercatoWEB","https://www.tuttomercatoweb.com/como/","https://www.tuttomercatoweb.com/rss/?s=1"),
        ComoNewsSource("La Provincia di Como","https://www.laprovinciadicomo.it/publisher/sport/calcio/como-calcio/section/","https://www.laprovinciadicomo.it/feed/"),
        ComoNewsSource("Espansione TV","https://www.espansionetv.it/","https://www.espansionetv.it/feed/"),
        ComoNewsSource("Sky Sport","https://sport.sky.it/calcio/serie-a","https://sport.sky.it/rss/sport_calcio.xml"),
        ComoNewsSource("Corriere dello Sport","https://www.corrieredellosport.it/","https://www.corrieredellosport.it/rss/calcio/serie-a"),
        ComoNewsSource("Calcio Como","https://www.calciocomo.it/","https://www.calciocomo.it/feed/",dedicated:true),
        ComoNewsSource("Calcio Como · Transfers","https://www.calciocomo.it/news/calciomercato/","https://www.calciocomo.it/news/calciomercato/feed/",dedicated:true),
        ComoNewsSource("Tutto Calcio Como · Transfers","https://www.tuttocalciocomo.it/mercato/"),
        ComoNewsSource("Calcio Como · Academy","https://www.calciocomo.it/news/settore-giovanile/","https://www.calciocomo.it/news/settore-giovanile/feed/",dedicated:true),
        ComoNewsSource("Tutto Calcio Como · Academy","https://www.tuttocalciocomo.it/giovanili/"),
        ComoNewsSource("Tutto Calcio Como · Women","https://www.tuttocalciocomo.it/women/"),
        ComoNewsSource("Official tickets","https://tickets.comofootball.com/"),
        ComoNewsSource("UEFA Youth League","https://www.uefa.com/uefayouthleague/"),
        ComoNewsSource("Lariosport","https://www.lariosport.it/"),
        ComoNewsSource("Gianluca Di Marzio","https://gianlucadimarzio.com/"),
        ComoNewsSource("Fabrizio Romano","https://x.com/FabrizioRomano")
    ]
    private struct ArticleMemo {let editorial:[Article];let day:String;let output:[Article]}
    private var articleMemo:[String:ArticleMemo]=[:]
    @Published private(set) var directory = fallbackDirectory {didSet {articleMemo.removeAll()}}
    @Published private(set) var backendActive = false
    @Published private(set) var backendConfigured = false
    @Published private(set) var centralSourceCount = 0
    @Published private(set) var configIsCached = false
    @Published private var centralArticles: [Article] = [] {didSet {if oldValue != centralArticles {articleMemo.removeAll()}}}
    private struct RemoteConfiguration: Codable {
        let schema: Int
        let sources: [ComoNewsSource]
        var newsEndpoint: URL? = nil
        var revision: Int? = nil
    }
    private struct CentralPayload: Decodable {
        let schema: Int
        let articles: [Article]
        let activeSources: [String]
    }
    private let configKey = "1907.news.config.v1"
    private var acceptedConfig: RemoteConfiguration?
    private let centralKey = "1907.news.central.v1"
    @Published private var saved: [Article] = [] {didSet {if oldValue != saved {articleMemo.removeAll()}}}
    @Published private var editorialNews: [Article] = [] {didSet {if oldValue != editorialNews {articleMemo.removeAll()}}}
    private struct EditorialPayload: Decodable { let revision: Int; let news: [Article] }
    private var editorialRevision = 0
    private let editorialKey = "1907.news.editorial.v1"
    @Published private(set) var loading = false
    @Published private(set) var lastChecked: Date?
    @Published private(set) var failedCount = 0
    @Published private(set) var sourceStatus: [String:String] = [:]
    @Published private(set) var sourceLastSuccess:[String:Date]=[:]
    @Published private(set) var sourceNewest:[String:String]=[:]
    private let cacheKey = "1907.news.rss.v1"
    private var lastAttempt: Date?
    private var lastDiscoveryAttempt: Date?
    private let refreshCompletion = RefreshCompletion()
    init() {
        if InternalBeta.enabled { directory = []; return }
        directory = Self.validSources(directory)
        let bundle = Bundle.main.url(forResource:"news-sources",withExtension:"json").flatMap { try? Data(contentsOf:$0) }
        let cached = ExternalBeta.enabled ? nil : UserDefaults.standard.data(forKey:configKey)
        let candidates = [cached,bundle].compactMap { $0 }.compactMap { try? JSONDecoder().decode(RemoteConfiguration.self,from:$0) }.filter { $0.schema == 1 }
        if let config = candidates.max(by:{ ($0.revision ?? 0) < ($1.revision ?? 0) }) {
            let accepted = Self.validSources(config.sources)
            if !accepted.isEmpty {
                directory = accepted
                acceptedConfig = config
                backendConfigured = config.newsEndpoint != nil
                configIsCached = true
            }
        }
        if !ExternalBeta.enabled, let data = UserDefaults.standard.data(forKey: centralKey),
           let articles = try? JSONDecoder().decode([Article].self, from: data) { centralArticles = articles }
        if !ExternalBeta.enabled, let data = UserDefaults.standard.data(forKey: cacheKey),
           let articles = try? JSONDecoder().decode([Article].self, from: data) { saved = articles }
        if !ExternalBeta.enabled, let data = UserDefaults.standard.data(forKey: editorialKey),
           let payload = try? JSONDecoder().decode(EditorialPayload.self, from: data) {
            editorialRevision = payload.revision
            editorialNews = payload.news
        }
    }
    // Launch scope; other integrations remain in disabledSources in the manifest.
    private static let launchNames = Set(["Como 1907","Como 1907 (IT)","Tutto Calcio Como","Tutto Calcio Como · Transfers","Tutto Calcio Como · Academy","Tutto Calcio Como · Women","Official tickets"])
    private static func launchSource(_ source: ComoNewsSource) -> Bool {
        if ExternalBeta.enabled && !source.name.hasPrefix("Tutto Calcio Como") { return false }
        guard launchNames.contains(source.name), let host = source.website.host?.lowercased() else { return false }
        let base = host.hasPrefix("www.") ? String(host.dropFirst(4)) : host
        return source.name.hasPrefix("Tutto Calcio Como") ? base == "tuttocalciocomo.it" : (base == "comofootball.com" || base == "tickets.comofootball.com")
    }
    private static func validSources(_ sources: [ComoNewsSource]) -> [ComoNewsSource] {
        var seen = Set<String>()
        return Array(sources.filter { source in
            guard launchSource(source), source.website.scheme == "https", source.website.user == nil, source.website.password == nil,
                  source.website.host != nil, source.name.count <= 100, seen.insert(source.name).inserted else { return false }
            if let feed = source.feed, !NewsRules.allowed(feed, source: source) { return false }
            return true
        }.prefix(32))
    }
    private func refreshConfiguration() async -> RemoteConfiguration? {
        // External beta uses the staged TCC-only configuration; do not restore other publisher settings.
        guard !ExternalBeta.enabled else { return acceptedConfig }
        let url = URL(string: "https://raw.githubusercontent.com/TheRingCorrupts/1907-plus-distribution/main/data/news-sources.json")!
        do {
            let (bytes,response) = try await URLSession.shared.data(for: URLRequest(url:url,cachePolicy:.reloadIgnoringLocalCacheData,timeoutInterval:8))
            guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode), http.url?.host == url.host,
                  bytes.count < 150_000 else { configIsCached = true; return acceptedConfig }
            let config = try JSONDecoder().decode(RemoteConfiguration.self, from: bytes)
            let accepted = Self.validSources(config.sources)
            guard config.schema == 1, !accepted.isEmpty, !Task.isCancelled,
                  (config.revision ?? 0) >= (acceptedConfig?.revision ?? 0) else { configIsCached = true; return acceptedConfig }
            if directory != accepted {directory = accepted}
            let changedRevision = (config.revision ?? 0) != (acceptedConfig?.revision ?? 0)
            acceptedConfig = config
            if backendConfigured != (config.newsEndpoint != nil) {backendConfigured = config.newsEndpoint != nil}
            if configIsCached {configIsCached = false}
            if changedRevision || UserDefaults.standard.data(forKey:configKey) != bytes {UserDefaults.standard.set(bytes, forKey:configKey)}
            return config
        } catch { configIsCached = true; return acceptedConfig }
    }
    private func refreshCentral(_ config: RemoteConfiguration?) async -> Set<String> {
        guard !ExternalBeta.enabled else { return [] }
        var received = false
        defer {
            if !received && !Task.isCancelled {
                if backendActive {backendActive=false}
                if centralSourceCount != 0 {centralSourceCount=0}
            }
        }
        guard let config, let url = config.newsEndpoint, url.scheme == "https",
              url.host == "1907-live-news.ekowasamoa.workers.dev", url.path == "/news", url.query == nil else { return [] }
        do {
            let (bytes,response) = try await URLSession.shared.data(for: URLRequest(url:url,cachePolicy:.reloadIgnoringLocalCacheData,timeoutInterval:12))
            guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode),
                  http.url?.host == url.host, bytes.count < 2_000_000 else { return [] }
            let payload = try JSONDecoder().decode(CentralPayload.self, from:bytes)
            guard payload.schema == 1, !Task.isCancelled else { return [] }
            let allowed = Set(directory.filter { $0.serverEnabled == true }.map { $0.name })
            let accepted = payload.articles.filter { article in
                guard let source = directory.first(where: { $0.name == article.publisher }), allowed.contains(source.name),
                      NewsRules.allowed(article.url,source:source), NewsRules.allowed(article.urlIT,source:source),
                      NewsCategory.all.contains(article.category), article.category != "All", article.title.count <= 350 else { return false }
                if let image = article.imageURL, !NewsRules.imageAllowed(image,source:source) { return false }
                return true
            }
            let active = Set(payload.activeSources).intersection(allowed)
            // Preserve recent cached articles from a source that is temporarily unavailable.
            let cutoff = NewsRules.day(Date().addingTimeInterval(-30 * 86400))
            var merged = Dictionary(centralArticles.filter { allowed.contains($0.publisher ?? "") && $0.date >= cutoff }.map { ($0.id,$0) },uniquingKeysWith:{ first,_ in first })
            for article in accepted { merged[article.id] = article }
            let next = Array(merged.values.sorted(by:NewsRules.newest).prefix(250))
            if next != centralArticles {
                centralArticles = next
                if let cache = try? await Task.detached(priority:.utility,operation:{try JSONEncoder().encode(next)}).value {UserDefaults.standard.set(cache,forKey:centralKey)}
            }
            guard !Task.isCancelled else {return []}
            received=true
            if !backendActive {backendActive=true}
            if centralSourceCount != active.count {centralSourceCount=active.count}
            return active
        } catch { return [] }
    }
    func previewHosts(for article: Article) -> [String] {
        guard !ExternalBeta.enabled else { return [] }
        let sources = directory.filter { source in
            source.previewMetadata == true && NewsRules.allowed(article.url,source:source)
        }
        return Array(Set(sources.flatMap { $0.imageHosts ?? [] })).sorted()
    }
    private func refreshEditorial() async {
        guard !ExternalBeta.enabled else { return }
        guard let url = URL(string: "https://raw.githubusercontent.com/TheRingCorrupts/1907-plus-distribution/main/data/snapshot.json") else { return }
        do {
            let (bytes,response) = try await URLSession.shared.data(for: URLRequest(url:url,cachePolicy:.reloadIgnoringLocalCacheData,timeoutInterval:10))
            guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode),
                  bytes.count < 2_000_000, http.url?.host == url.host else { return }
            let payload = try JSONDecoder().decode(EditorialPayload.self, from: bytes)
            guard !Task.isCancelled, payload.revision >= editorialRevision else { return }
            editorialRevision = payload.revision
            let next=payload.news.filter { $0.url.scheme == "https" && $0.urlIT.scheme == "https" }
            if next != editorialNews {editorialNews=next;UserDefaults.standard.set(bytes, forKey: editorialKey)}
        } catch { }
    }
    func articles(editorial: [Article], language: String) -> [Article] {
        let today=NewsRules.day(Date())
        if let memo=articleMemo[language],memo.day==today,memo.editorial==editorial {return memo.output}
        // Preserve editorial translations and summaries over matching RSS entries.
        var seen = Set<String>()
        var ids = Set<String>()
        var output: [Article] = []
        let enabled = Set(directory.map { $0.name })
        let cutoff = NewsRules.day(Date().addingTimeInterval(-30 * 86400))
        let centralAllowed = Set(directory.filter { $0.serverEnabled == true }.map { $0.name })
        let preferred = (centralArticles.filter { centralAllowed.contains($0.publisher ?? "") } + saved).filter { enabled.contains($0.publisher ?? "") && $0.date >= cutoff }.sorted { a,b in
            let first = language == "it" ? a.publisher == "Como 1907 (IT)" : a.publisher == "Como 1907"
            let second = language == "it" ? b.publisher == "Como 1907 (IT)" : b.publisher == "Como 1907"
            if first != second { return first }
            if a.date != b.date { return a.date > b.date }
            if (a.category != "Football") != (b.category != "Football") { return a.category != "Football" }
            if (a.imageURL != nil) != (b.imageURL != nil) { return a.imageURL != nil }
            return a.id < b.id
        }
        let launchEditorial = (editorialNews + editorial).filter { article in
            guard let publisher = article.publisher, let source = directory.first(where: { $0.name == publisher }) else { return false }
            return NewsRules.allowed(article.url,source:source) && NewsRules.allowed(article.urlIT,source:source)
        }
        // A URL can be present in several feeds. Keep the specific feed tags and
        // publishers even when the displayed headline is the editorial version.
        var categoriesByLink:[String:Set<String>]=[:]
        var publishersByLink:[String:Set<String>]=[:]
        var timestampsByLink:[String:Date]=[:]
        for article in launchEditorial + preferred {
            for link in Set([NewsRules.canonical(article.url),NewsRules.canonical(article.urlIT)]) {
                categoriesByLink[link,default:[]].insert(article.category)
                categoriesByLink[link,default:[]].formUnion(article.feedCategories ?? [])
                if let publisher=article.publisher {publishersByLink[link,default:[]].insert(publisher)}
                publishersByLink[link,default:[]].formUnion(article.feedPublishers ?? [])
                if let stamp=article.publishedAt {timestampsByLink[link]=min(timestampsByLink[link] ?? stamp,stamp)}
            }
        }
        var imageByLink: [String:Article] = [:]
        for article in preferred where article.imageURL != nil {
            let key = NewsRules.canonical(article.url)
            if imageByLink[key] == nil { imageByLink[key] = article }
        }
        for original in launchEditorial + preferred {
            if ExternalBeta.enabled {
                guard let publisher = original.publisher, let source = directory.first(where: { $0.name == publisher }),
                      NewsRules.allowed(original.url, source: source), NewsRules.allowed(original.urlIT, source: source) else { continue }
            }
            let category: String
            if original.category == "Stadium" { category = "Club" }
            else if (original.credit ?? "").hasPrefix("RSS") && original.category == "Football" {
                category = NewsCategory.classify(original.title + " " + original.titleIT, url: original.url)
            } else { category = original.category }
            let matching = imageByLink[NewsRules.canonical(original.url)] ?? imageByLink[NewsRules.canonical(original.urlIT)]
            let image = original.imageURL ?? matching?.imageURL
            let imageCredit = original.imageCredit ?? matching?.imageCredit
            let verifiedImage = image.flatMap { url in directory.contains(where: { NewsRules.imageAllowed(url,source:$0) && $0.name == imageCredit }) ? url : nil }
            var item = Article(id:original.id,category:category,title:original.title,titleIT:original.titleIT,date:original.date,url:original.url,urlIT:original.urlIT,summary:original.summary,summaryIT:original.summaryIT,publisher:original.publisher,credit:original.credit,opponent:original.opponent,imageURL:verifiedImage,imageCredit:verifiedImage == nil ? nil : imageCredit)
            if ExternalBeta.enabled {
                // Headlines and original links only; no translated or copied article body or photos.
                let title = original.titleIT
                item = Article(id:original.id,category:category,title:title,titleIT:title,date:original.date,url:original.urlIT,urlIT:original.urlIT,summary:nil,summaryIT:nil,publisher:original.publisher,credit:"RSS · beta",opponent:nil)
            }
            let keys = [NewsRules.canonical(item.url),NewsRules.canonical(item.urlIT)]
            if keys.contains(where: { seen.contains($0) }) || ids.contains(item.id) { continue }
            var tags=Set<String>();var publishers=Set<String>()
            for key in keys {
                tags.formUnion(categoriesByLink[key] ?? [])
                publishers.formUnion(publishersByLink[key] ?? [])
            }
            item.feedCategories=tags.sorted()
            item.feedPublishers=publishers.intersection(enabled).sorted()
            item.publishedAt=keys.compactMap{timestampsByLink[$0]}.min() ?? original.publishedAt
            seen.formUnion(keys); ids.insert(item.id)
            output.append(item)
        }
        let sorted=output.sorted(by:NewsRules.newest)
        articleMemo[language]=ArticleMemo(editorial:editorial,day:today,output:sorted)
        return sorted
    }
    private struct ResultItem {
        let source: String
        let articles: [Article]?
    }
    nonisolated private static func fetchFeed(_ url: URL, source: ComoNewsSource, timeout: TimeInterval = 15) async throws -> [Article] {
        guard NewsRules.allowed(url,source:source) else { throw URLError(.badURL) }
        var request = URLRequest(url:url,cachePolicy:.reloadIgnoringLocalCacheData,timeoutInterval:timeout)
        request.setValue("no-cache",forHTTPHeaderField:"Cache-Control")
        request.setValue("no-cache",forHTTPHeaderField:"Pragma")
        request.setValue("application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9", forHTTPHeaderField:"Accept")
        let (bytes,response) = try await URLSession.shared.data(for:request)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode),
              bytes.count <= 2_000_000, let finalURL = http.url,
              NewsRules.allowed(finalURL, source: source) else { throw URLError(.badServerResponse) }
        return try NewsRules.read(bytes, source:source)
    }
    // Only follow explicit official RSS/Atom advertisements; no article-body scraping.
    nonisolated private static func discoverFeed(_ source: ComoNewsSource, primary: URL) async -> URL? {
        guard NewsRules.isOfficial(source), !Task.isCancelled else { return nil }
        do {
            var request = URLRequest(url:source.website,cachePolicy:.reloadIgnoringLocalCacheData,timeoutInterval:6)
            request.setValue("text/html",forHTTPHeaderField:"Accept")
            let (bytes,response) = try await URLSession.shared.data(for:request)
            guard !Task.isCancelled, let http = response as? HTTPURLResponse,
                  (200..<300).contains(http.statusCode), bytes.count <= 2_000_000,
                  let finalURL = http.url, NewsRules.allowed(finalURL,source:source),
                  let html = String(data:bytes,encoding:.utf8) else { return nil }
            return PreviewMarkup.advertisedFeeds(html,base:finalURL,language:source.language).first {
                NewsRules.allowed($0,source:source) && NewsRules.canonical($0) != NewsRules.canonical(primary)
            }
        } catch { return nil }
    }
    nonisolated private static func fetch(_ source: ComoNewsSource, allowDiscovery: Bool) async -> ResultItem {
        guard let url = source.feed else { return ResultItem(source: source.name, articles: nil) }
        let primary = try? await fetchFeed(url,source:source)
        guard allowDiscovery, NewsRules.isOfficial(source), NewsRules.feedNeedsDiscovery(primary),
              !Task.isCancelled, let alternate = await discoverFeed(source,primary:url),
              let extra = try? await fetchFeed(alternate,source:source,timeout:6) else {
            return ResultItem(source:source.name,articles:primary)
        }
        var seen = Set<String>()
        let merged = (primary ?? []) + extra
        return ResultItem(source:source.name,articles:merged.filter{seen.insert(NewsRules.canonical($0.url)).inserted}.sorted(by:NewsRules.newest))
    }
    func refresh(force: Bool = false) async {
        guard !InternalBeta.enabled else { return }
        if loading {
            if force && !Task.isCancelled { await refreshCompletion.wait() }
            return
        }
        guard !Task.isCancelled else {return}
        if !force, let lastAttempt, Date().timeIntervalSince(lastAttempt) < 300 { return }
        refreshCompletion.begin()
        lastAttempt = Date(); loading = true
        defer { loading = false; refreshCompletion.finish() }
        async let editorial: Void = refreshEditorial()
        let config = await refreshConfiguration()
        async let centralRequest=refreshCentral(config)
        // Central results supplement direct RSS rather than suppressing it.
        let sources = directory.filter { $0.feed != nil }
        let allowDiscovery = lastDiscoveryAttempt.map { Date().timeIntervalSince($0) >= 1800 } ?? true
        if allowDiscovery { lastDiscoveryAttempt = Date() }
        let results = await withTaskGroup(of: ResultItem.self, returning: [ResultItem].self) { group in
            for source in sources { group.addTask { await Self.fetch(source,allowDiscovery:allowDiscovery) } }
            var output: [ResultItem] = []
            for await result in group { output.append(result) }
            return output
        }
        let centralSources=await centralRequest
        await editorial
        guard !Task.isCancelled else { lastAttempt = nil; return }
        let enabled = Set(directory.map { $0.name })
        let filteredCentral = centralArticles.filter { enabled.contains($0.publisher ?? "") }
        if filteredCentral != centralArticles {centralArticles=filteredCentral}
        var merged = Dictionary(saved.filter { enabled.contains($0.publisher ?? "") }.map { ($0.id,$0) }, uniquingKeysWith: { first,_ in first })
        var statuses: [String:String] = Dictionary(uniqueKeysWithValues: directory.filter { $0.feed == nil && !centralSources.contains($0.name) }.map { ($0.name,"Website only") })
        for source in centralSources { statuses[source] = "API" }
        var success = sourceLastSuccess
        var newestBySource = sourceNewest
        let checkedAt = Date()
        for source in centralSources {
            success[source]=checkedAt
            if let newest = centralArticles.filter({ $0.publisher == source }).sorted(by:NewsRules.newest).first { newestBySource[source]=newest.date }
        }
        for result in results {
            if let articles = result.articles {
                success[result.source]=checkedAt
                if let latest=articles.sorted(by:NewsRules.newest).first {newestBySource[result.source]=latest.date}
                statuses[result.source] = centralSources.contains(result.source) ? "API + \(articles.count)" : "\(articles.count)"
                for article in articles {
                    if let previous=merged[article.id] {
                        var chosen=article
                        if previous.category != "Football",article.category == "Football" {chosen=previous}
                        else if previous.imageURL != nil,article.imageURL == nil,previous.category == article.category {chosen=previous}
                        chosen.feedCategories=Array(Set((previous.feedCategories ?? [])+(article.feedCategories ?? [])+[previous.category,article.category])).sorted()
                        chosen.feedPublishers=Array(Set((previous.feedPublishers ?? [])+(article.feedPublishers ?? [])+[previous.publisher,article.publisher].compactMap{$0})).sorted()
                        chosen.publishedAt=[previous.publishedAt,article.publishedAt].compactMap{$0}.min()
                        merged[article.id]=chosen
                    } else {merged[article.id]=article}
                }
            } else if !centralSources.contains(result.source) { statuses[result.source] = "Unavailable" }
        }
        let failures = results.filter { $0.articles == nil && !centralSources.contains($0.source) }.count
        if failedCount != failures {failedCount=failures}
        if sourceStatus != statuses {sourceStatus=statuses}
        if sourceLastSuccess != success {sourceLastSuccess=success}
        if sourceNewest != newestBySource {sourceNewest=newestBySource}
        lastChecked = checkedAt
        let cutoff = NewsRules.day(Date().addingTimeInterval(-30 * 86400))
        let nextSaved = Array(merged.values.filter { $0.date >= cutoff }.sorted(by:NewsRules.newest).prefix(600))
        if nextSaved != saved {
            saved=nextSaved
            if let bytes = try? await Task.detached(priority:.utility,operation:{try JSONEncoder().encode(nextSaved)}).value {UserDefaults.standard.set(bytes,forKey:cacheKey)}
        }
    }
}
