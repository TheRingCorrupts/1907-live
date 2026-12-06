import CoreGraphics

// Remove only a near-white, opaque, edge-connected matte from the Serie A raster.
// Already-transparent logos and enclosed white artwork are kept unchanged.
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
        var marked=[Bool](repeating:false,count:w*h),queue=[Int]()
        func add(_ i:Int) {
            guard !marked[i],white(i) else{return}
            marked[i]=true;queue.append(i)
        }
        for x in 0..<w {add(x);add((h-1)*w+x)}
        for y in 0..<h {add(y*w);add(y*w+w-1)}
        var cursor=0
        while cursor<queue.count {
            let i=queue[cursor];cursor+=1
            if i%w>0 {add(i-1)}
            if i%w<w-1 {add(i+1)}
            if i>=w {add(i-w)}
            if i<w*(h-1) {add(i+w)}
        }
        guard !queue.isEmpty,queue.count<w*h*9/10 else{return image}
        for i in queue {let b=i*4;px[b]=0;px[b+1]=0;px[b+2]=0;px[b+3]=0}
        return context.makeImage() ?? image
    }
}
