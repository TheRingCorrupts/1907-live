import Foundation

// Only explicit preview metadata or an RSS-provided image; never search for an unrelated picture.
enum PreviewMarkup {
    private static func attributes(_ tag: String) -> [String:String] {
        let pattern = #"([A-Za-z_:][-A-Za-z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))"#
        guard let regex = try? NSRegularExpression(pattern:pattern) else { return [:] }
        let ns = tag as NSString
        var output: [String:String] = [:]
        for m in regex.matches(in:tag,range:NSRange(location:0,length:ns.length)) {
            let key = ns.substring(with:m.range(at:1)).lowercased()
            for i in 2...4 where m.range(at:i).location != NSNotFound {
                output[key] = ns.substring(with:m.range(at:i))
                    .replacingOccurrences(of:"&amp;",with:"&")
                    .replacingOccurrences(of:"&#38;",with:"&")
                break
            }
        }
        return output
    }
    private static func tags(_ html: String, pattern: String) -> [[String:String]] {
        guard let re = try? NSRegularExpression(pattern:pattern,options:[.caseInsensitive]) else { return [] }
        let ns = html as NSString
        return re.matches(in:html,range:NSRange(location:0,length:ns.length)).prefix(150).map { attributes(ns.substring(with:$0.range)) }
    }
    static func rssImage(_ html: String) -> String? {
        for a in tags(html,pattern:#"<img\b[^>]*>"#) {
            if let src = a["src"], !src.isEmpty { return src }
        }
        return nil
    }
    static func image(_ html: String, base: URL, allowedHosts: [String]) -> URL? {
        let metadata = tags(html,pattern:#"<meta\b[^>]*>"#)
        for key in ["og:image:secure_url","og:image","twitter:image","twitter:image:src"] {
            for a in metadata where (a["property"] ?? a["name"] ?? "").lowercased() == key {
                guard let content = a["content"], let url = URL(string:content,relativeTo:base)?.absoluteURL,
                      url.scheme == "https", url.user == nil, url.password == nil, url.port == nil,
                      let host = url.host?.lowercased(), allowedHosts.contains(host),
                      !url.path.lowercased().hasSuffix(".svg") else { continue }
                return url
            }
        }
        return nil
    }
}
