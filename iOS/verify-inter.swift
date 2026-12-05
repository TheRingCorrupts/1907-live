import Foundation
import CoreText
let directory=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
for face in ["Regular","Medium","SemiBold","Bold"] {
    let name="Inter-"+face
    let url=directory.appendingPathComponent(name+".ttf")
    guard let descriptors=CTFontManagerCreateFontDescriptorsFromURL(url as CFURL) as? [CTFontDescriptor],
          descriptors.contains(where:{(CTFontDescriptorCopyAttribute($0,kCTFontNameAttribute) as? String)==name}) else {
        fatalError("Missing or unexpected PostScript name: "+name)
    }
}
print("Inter font faces verified")
