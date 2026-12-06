import CoreGraphics

// Recover antialiased coverage from the known white-matted Serie A artwork.
// The darkest channel sets the minimum alpha consistent with a white matte.
// For dark mode the renderer uses the recovered silhouette as a white mark.
enum LeagueLogoCleanup {
    static func removingWhiteMatte(_ image:CGImage)->CGImage {
        let w=image.width,h=image.height
        guard w>2,h>2,w<=512,h<=512,
              let context=CGContext(data:nil,width:w,height:h,bitsPerComponent:8,bytesPerRow:w*4,
                  space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue),
              let data=context.data else{return image}
        context.draw(image,in:CGRect(x:0,y:0,width:w,height:h))
        let px=data.assumingMemoryBound(to:UInt8.self)
        func white(_ i:Int)->Bool {
            let b=i*4
            return px[b+3]>=250 && px[b]>=242 && px[b+1]>=242 && px[b+2]>=242
        }
        let corners=[0,w-1,(h-1)*w,w*h-1]
        guard corners.allSatisfy({white($0)}) else{return image}
        guard (0..<(w*h)).allSatisfy({px[$0*4+3]>=250}) else{return image}
        for i in 0..<(w*h) {
            let b=i*4
            let matte=min(Int(px[b]),Int(px[b+1]),Int(px[b+2]))
            // Premultiplied RGB: remove the white contribution without thresholded edges.
            for c in 0..<3 {px[b+c]=UInt8(Int(px[b+c])-matte)}
            px[b+3]=UInt8(255-matte)
        }
        return context.makeImage() ?? image
    }
}
