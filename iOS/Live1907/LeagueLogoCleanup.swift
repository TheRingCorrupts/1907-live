import CoreGraphics

// Recover antialiased coverage from the known white-matted Serie A artwork.
// The darkest channel sets the minimum alpha consistent with a white matte.
// Keep the original coloured emblem; adapt only dark lettering for dark mode.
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

    // Work in premultiplied RGBA so antialiased letter edges retain their coverage.
    static func darkPixel(_ r:UInt8,_ g:UInt8,_ b:UInt8,_ a:UInt8,wordmark:Bool)->(UInt8,UInt8,UInt8) {
        guard a>0 else{return (r,g,b)}
        let high=max(Int(r),max(Int(g),Int(b))),low=min(Int(r),min(Int(g),Int(b)))
        let alpha=Int(a)
        let neutral=(high-low)*100<=alpha*16
        let dark=high*100<=alpha*65
        return dark && (neutral || wordmark) ? (a,a,a):(r,g,b)
    }

    static func darkAppearance(_ image:CGImage)->CGImage {
        let w=image.width,h=image.height
        guard w>2,h>2,w<=512,h<=512,
              let context=CGContext(data:nil,width:w,height:h,bitsPerComponent:8,bytesPerRow:w*4,
                  space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue),
              let data=context.data else{return image}
        context.draw(image,in:CGRect(x:0,y:0,width:w,height:h))
        let px=data.assumingMemoryBound(to:UInt8.self)
        var top=h,bottom = -1
        for y in 0..<h {
            if (0..<w).contains(where:{px[(y*w+$0)*4+3]>16}) {
                top=min(top,y);bottom=max(bottom,y)
            }
        }
        guard top<bottom else{return image}
        // Serie A artwork has the lettering beneath the coloured emblem.
        let wordmarkStart=top+Int(Double(bottom-top)*0.75)
        for y in 0..<h {
            for x in 0..<w {
                let i=(y*w+x)*4
                let color=darkPixel(px[i],px[i+1],px[i+2],px[i+3],wordmark:y>=wordmarkStart)
                px[i]=color.0;px[i+1]=color.1;px[i+2]=color.2
            }
        }
        return context.makeImage() ?? image
    }
}
