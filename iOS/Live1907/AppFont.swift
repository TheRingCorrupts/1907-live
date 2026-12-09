import SwiftUI
import CoreText
import UIKit

// Roboto and Roboto Condensed static faces are packaged by prepare-roboto.py.
// Native tab bar / system menus retain platform rendering.
enum AppFont {
    private static let registered: Set<String> = {
        var names=Set<String>()
        for name in ["Regular","Medium","SemiBold","Bold"].flatMap({ face in ["Live1907Sans-"+face,"Live1907Score-"+face] }) {
            if let url=Bundle.main.url(forResource:name,withExtension:"ttf",subdirectory:"Fonts") {
                CTFontManagerRegisterFontsForURL(url as CFURL,.process,nil)
            }
            if UIFont(name:name,size:17) != nil {names.insert(name)}
        }
        return names
    }()
    private static func face(_ weight:Font.Weight)->String {
        if weight == .bold || weight == .heavy || weight == .black {return "Live1907Sans-Bold"}
        if weight == .semibold {return "Live1907Sans-SemiBold"}
        if weight == .medium {return "Live1907Sans-Medium"}
        return "Live1907Sans-Regular"
    }
    private static func baseSize(_ style:Font.TextStyle)->CGFloat {
        switch style {
        case .largeTitle:return 30
        case .title:return 26
        case .title2:return 21
        case .title3:return 19
        case .headline,.body:return 17
        case .callout:return 16
        case .subheadline:return 15
        case .footnote:return 13
        case .caption:return 12
        case .caption2:return 11
        @unknown default:return 17
        }
    }
    static func font(_ style:Font.TextStyle,weight:Font.Weight?=nil)->Font {
        let resolved=weight ?? (style == .headline ? .semibold : .regular)
        let name=face(resolved)
        guard registered.contains(name) else{return .system(style).weight(resolved)}
        return .custom(name,size:baseSize(style),relativeTo:style)
    }
    static func number(_ style:Font.TextStyle,weight:Font.Weight = .bold)->Font {
        let name=face(weight).replacingOccurrences(of:"Live1907Sans-",with:"Live1907Score-")
        guard registered.contains(name) else{return .system(style).weight(weight).monospacedDigit()}
        return .custom(name,size:baseSize(style),relativeTo:style)
    }
    static func fixed(_ size:CGFloat,weight:Font.Weight = .regular)->Font {
        let name=face(weight)
        guard registered.contains(name) else{return .system(size:size,weight:weight)}
        return .custom(name,fixedSize:size)
    }
}

struct HeritageSegments:View {
    @Binding var selection:Int
    let options:[String]
    let label:String
    @Environment(\.colorScheme) private var scheme
    var body:some View {
        HStack(spacing:4) {
            ForEach(options.indices,id:\.self) {index in
                Button {
                    if selection != index {selection=index}
                } label:{
                    Text(options[index])
                        .font(AppFont.font(.subheadline,weight:selection==index ? .semibold : .regular))
                        .foregroundStyle(selection==index ? Heritage.controlText(scheme):.primary)
                        .multilineTextAlignment(.center)
                        .lineLimit(2)
                        .frame(maxWidth:.infinity,minHeight:38)
                        .padding(.horizontal,4)
                        .padding(.vertical,3)
                        .background(selection==index ? Heritage.selectedControl(scheme):.clear,in:RoundedRectangle(cornerRadius:8))
                        .contentShape(Rectangle())
                }.buttonStyle(.plain)
                 .accessibilityAddTraits(selection==index ? [.isSelected]:[])
            }
        }.padding(4)
         .background(Heritage.controlSurface(scheme),in:RoundedRectangle(cornerRadius:11))
         .accessibilityElement(children:.contain)
         .accessibilityLabel(label)
    }
}
