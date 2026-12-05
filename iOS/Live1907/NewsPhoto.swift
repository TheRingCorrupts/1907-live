import SwiftUI
import UIKit
import ImageIO

private actor NewsPhotoCache {
    static let shared = NewsPhotoCache()
    private let memory: NSCache<NSURL, UIImage> = {
        let c = NSCache<NSURL, UIImage>(); c.totalCostLimit = 24 * 1024 * 1024; return c
    }()
    private var inFlight: [URL:Task<UIImage?,Never>] = [:]
    private let session: URLSession = {
        let c = URLSessionConfiguration.ephemeral
        c.urlCache = URLCache(memoryCapacity: 8 * 1024 * 1024, diskCapacity: 0)
        c.httpCookieStorage = nil
        c.httpShouldSetCookies = false
        c.timeoutIntervalForRequest = 10
        return URLSession(configuration:c,delegate:SameHostRedirect(),delegateQueue:nil)
    }()
    func image(_ url: URL) async -> UIImage? {
        guard url.scheme == "https", url.user == nil, url.password == nil, url.port == nil else { return nil }
        if let cached = memory.object(forKey:url as NSURL) { return cached }
        if let task = inFlight[url] { return await task.value }
        let task = Task<UIImage?,Never> {
            do {
                let request = URLRequest(url:url,cachePolicy:.useProtocolCachePolicy,timeoutInterval:10)
                let (stream,response) = try await session.bytes(for:request)
                guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode),
                      http.url?.host == url.host, http.mimeType?.hasPrefix("image/") == true,
                      response.expectedContentLength <= 4_000_000 else { return nil }
                var bytes = Data()
                for try await byte in stream {
                    guard bytes.count < 4_000_000 else { return nil }
                    bytes.append(byte)
                }
                guard let src = CGImageSourceCreateWithData(bytes as CFData,nil),
                      let cg = CGImageSourceCreateThumbnailAtIndex(src,0,[
                        kCGImageSourceCreateThumbnailFromImageAlways:true,
                        kCGImageSourceThumbnailMaxPixelSize:960,
                        kCGImageSourceCreateThumbnailWithTransform:true
                      ] as CFDictionary) else { return nil }
                return UIImage(cgImage:cg)
            } catch { return nil }
        }
        inFlight[url] = task
        let result = await task.value
        inFlight[url] = nil
        if let result { memory.setObject(result,forKey:url as NSURL,cost:(result.cgImage?.bytesPerRow ?? 0)*(result.cgImage?.height ?? 0)) }
        return result
    }
}
private final class SameHostRedirect: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(request.url?.scheme == "https" && request.url?.host == task.originalRequest?.url?.host ? request : nil)
    }
}
struct NewsPhoto: View {
    let url: URL
    @State private var bitmap: UIImage?
    @State private var loadedURL: URL?
    var body: some View {
        GeometryReader { geo in
            if let bitmap, loadedURL == url {
                Image(uiImage:bitmap).resizable().scaledToFill().frame(width:geo.size.width,height:geo.size.height).clipped()
            }
        }.task(id:url) {
            let result = await NewsPhotoCache.shared.image(url)
            guard !Task.isCancelled else { return }
            loadedURL = url
            bitmap = result
        }
    }
}
