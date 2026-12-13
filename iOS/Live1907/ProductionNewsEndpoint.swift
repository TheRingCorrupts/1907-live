import Foundation

// Preserve the existing manifest contract for older builds. New builds use
// the branded origin only after an exact match to either approved endpoint.
enum ProductionNewsEndpoint {
    static func resolve(_ configured: URL?) -> URL? {
        guard let value = configured?.absoluteString,
              value == "https://1907-live-news.ekowasamoa.workers.dev/news" ||
              value == "https://news.1907plus.com/news" else { return nil }
        return URL(string: "https://news.1907plus.com/news")
    }
}
