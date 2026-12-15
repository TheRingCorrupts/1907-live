import SwiftUI
import UIKit
import ImageIO

private actor NewsPhotoCache {
    static let shared = NewsPhotoCache()
    private let memory: NSCache<NSString, UIImage> = {
        let c = NSCache<NSString, UIImage>(); c.totalCostLimit = 40 * 1024 * 1024; return c
    }()
    private var inFlight: [String:Task<UIImage?,Never>] = [:]
    private let imageFailures: NSCache<NSURL,NSDate> = {
        let c = NSCache<NSURL,NSDate>(); c.countLimit = 400; return c
    }()
    private var previews: [URL:URL] = [:]
    private var attempts: [URL:Date] = [:]
    private var previewTasks: [URL:Task<URL?,Never>] = [:]
    private let session: URLSession = {
        let c = URLSessionConfiguration.default
        c.urlCache = URLCache(memoryCapacity: 12 * 1024 * 1024, diskCapacity: 64 * 1024 * 1024, diskPath: "1907-news-media-v3")
        c.requestCachePolicy = .useProtocolCachePolicy
        c.httpMaximumConnectionsPerHost = 4
        c.urlCredentialStorage = nil
        c.httpCookieStorage = nil
        c.httpShouldSetCookies = false
        c.timeoutIntervalForRequest = 12
        c.timeoutIntervalForResource = 20
        return URLSession(configuration:c,delegate:SameHostRedirect(),delegateQueue:nil)
    }()
    func preview(_ article: URL, hosts: [String]) async -> URL? {
        guard !InternalBeta.enabled, !ExternalBeta.enabled else { return nil }
        guard article.scheme == "https", article.user == nil, article.password == nil, article.port == nil,
              !hosts.isEmpty else { return nil }
        if let cached = previews[article], let host = cached.host, hosts.contains(host) { return cached }
        if let active = previewTasks[article] { return await active.value }
        if let last = attempts[article], Date().timeIntervalSince(last) < 120 { return nil }
        attempts[article] = Date()
        if attempts.count > 500 {
            attempts = attempts.filter { Date().timeIntervalSince($0.value) < 3600 }
            if attempts.count > 500 { attempts.removeAll(keepingCapacity:true) }
        }
        let task = Task<URL?,Never> {
            do {
                var request = URLRequest(url:article,cachePolicy:.useProtocolCachePolicy,timeoutInterval:8)
                request.setValue("text/html",forHTTPHeaderField:"Accept")
                let (stream,response) = try await session.bytes(for:request)
                guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode),
                      let final = http.url, final.scheme == "https",
                      http.mimeType?.lowercased() == "text/html" else { return nil }
                // Read a bounded prefix, normally sufficient for head metadata.
                var data = Data()
                for try await byte in stream {
                    if data.count >= 256_000 { break }
                    data.append(byte)
                    if data.count % 4096 == 0,
                       String(decoding:data.suffix(8192),as:UTF8.self).range(of:"</head>",options:.caseInsensitive) != nil { break }
                }
                return PreviewMarkup.image(String(decoding:data,as:UTF8.self),base:final,allowedHosts:hosts)
            } catch { return nil }
        }
        previewTasks[article] = task
        let result = await task.value
        previewTasks[article] = nil
        if let result {
            if previews.count >= 500 { previews.removeAll(keepingCapacity:true) }
            previews[article] = result
        }
        return result
    }
    func image(_ url: URL,maxPixelSize:Int) async -> UIImage? {
        guard !InternalBeta.enabled, !ExternalBeta.enabled else { return nil }
        guard url.scheme == "https", url.user == nil, url.password == nil, url.port == nil else { return nil }
        let pixelSize=max(120,min(maxPixelSize,960))
        let imageKey=url.absoluteString+"|"+String(pixelSize)
        if let cached = memory.object(forKey:imageKey as NSString) { return cached }
        if let task = inFlight[imageKey] { return await task.value }
        if let retryAfter = imageFailures.object(forKey:url as NSURL), retryAfter.timeIntervalSinceNow > 0 { return nil }
        let task = Task<UIImage?,Never>(priority:.utility) {
            do {
                var request = URLRequest(url:url,cachePolicy:.useProtocolCachePolicy,timeoutInterval:12)
                request.setValue("image/avif,image/webp,image/*;q=0.9,*/*;q=0.1", forHTTPHeaderField:"Accept")
                let (stream,response) = try await session.bytes(for:request)
                guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode),
                      http.url?.scheme == "https", http.mimeType?.hasPrefix("image/") == true,
                      response.expectedContentLength <= 8_000_000 else { return nil }
                var bytes = Data()
                for try await byte in stream {
                    guard bytes.count < 8_000_000 else { return nil }
                    bytes.append(byte)
                }
                guard let src = CGImageSourceCreateWithData(bytes as CFData,nil),
                      let cg = CGImageSourceCreateThumbnailAtIndex(src,0,[
                        kCGImageSourceCreateThumbnailFromImageAlways:true,
                        kCGImageSourceThumbnailMaxPixelSize:pixelSize,
                        kCGImageSourceShouldCacheImmediately:true,
                        kCGImageSourceCreateThumbnailWithTransform:true
                      ] as CFDictionary) else { return nil }
                return UIImage(cgImage:cg)
            } catch { return nil }
        }
        inFlight[imageKey] = task
        let result = await task.value
        inFlight[imageKey] = nil
        if let result {
            imageFailures.removeObject(forKey:url as NSURL)
            memory.setObject(result,forKey:imageKey as NSString,cost:(result.cgImage?.bytesPerRow ?? 0)*(result.cgImage?.height ?? 0))
        } else {
            imageFailures.setObject(Date().addingTimeInterval(60) as NSDate,forKey:url as NSURL)
        }
        return result
    }
}
private final class SameHostRedirect: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        func normalized(_ url: URL?) -> String? {
            guard let host = url?.host?.lowercased() else { return nil }
            return host.hasPrefix("www.") ? String(host.dropFirst(4)) : host
        }
        let same = normalized(request.url) != nil && normalized(request.url) == normalized(task.originalRequest?.url)
        completionHandler(request.url?.scheme == "https" && request.url?.port == nil && request.url?.user == nil && request.url?.password == nil && same ? request : nil)
    }
}
struct NewsImageContent<Content:View>:View {
    let url:URL?
    let articleURL:URL
    let allowedHosts:[String]
    var maxPixelSize=960
    @ViewBuilder let content:(UIImage?)->Content
    private struct LoadedPhoto {
        let key:String
        let image:UIImage?
        let retryAfter:Date
    }
    @State private var loaded:LoadedPhoto?
    private var key:String {articleURL.absoluteString+"|"+(url?.absoluteString ?? "")+"|"+allowedHosts.joined(separator:",")+"|"+String(maxPixelSize)}
    var body:some View {
        content(loaded?.key == key ? loaded?.image : nil)
            .task(id:key) {
                let current=key
                if let loaded,loaded.key == current,
                   loaded.image != nil || loaded.retryAfter > Date() { return }
                var result:UIImage?
                if let url {result=await NewsPhotoCache.shared.image(url,maxPixelSize:maxPixelSize)}
                if result == nil,!Task.isCancelled,
                   let preview=await NewsPhotoCache.shared.preview(articleURL,hosts:allowedHosts) {
                    result=await NewsPhotoCache.shared.image(preview,maxPixelSize:maxPixelSize)
                }
                guard !Task.isCancelled else{return}
                loaded=LoadedPhoto(key:current,image:result,retryAfter:Date().addingTimeInterval(60))
            }
    }
}
struct NewsImageView:View {
    let bitmap:UIImage
    var hero=false
    var body:some View {
        GeometryReader {geo in
            Image(uiImage:bitmap).resizable().scaledToFill().frame(width:geo.size.width,height:geo.size.height).clipped()
        }.frame(width:hero ? nil : 104,height:hero ? 208 : 82)
            .frame(maxWidth:hero ? .infinity : nil)
            .clipped()
            .accessibilityHidden(true)
    }
}
