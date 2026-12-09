import Foundation
import CoreText
let directory=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
for family in ["Live1907Sans","Live1907Score"] {
    for face in ["Regular","Medium","SemiBold","Bold"] {
        let name=family+"-"+face
        let url=directory.appendingPathComponent(name+".ttf")
        guard let descriptors=CTFontManagerCreateFontDescriptorsFromURL(url as CFURL) as? [CTFontDescriptor],
              descriptors.contains(where:{(CTFontDescriptorCopyAttribute($0,kCTFontNameAttribute) as? String)==name}) else {
            fatalError("Missing or unexpected PostScript name: "+name)
        }
    }
}
print("Roboto-family font faces verified")
