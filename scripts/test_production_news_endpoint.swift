let canonical = "https://news.1907plus.com/news"
for value in ["https://1907-live-news.ekowasamoa.workers.dev/news", canonical] {
    precondition(ProductionNewsEndpoint.resolve(URL(string: value))?.absoluteString == canonical)
}
for value in ["http://news.1907plus.com/news", "https://news.1907plus.com.evil.example/news", "https://news.1907plus.com/news?x=1", "https://news.1907plus.com/news#x", "https://news.1907plus.com:444/news", "https://user@news.1907plus.com/news", "https://news.1907plus.com/other"] {
    precondition(ProductionNewsEndpoint.resolve(URL(string: value)) == nil)
}
precondition(ProductionNewsEndpoint.resolve(nil) == nil)
print("Branded news endpoint checks passed")
