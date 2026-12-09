import SwiftUI

// Use the platform's SF Pro through public SwiftUI system-font APIs.
// Semantic text styles follow Dynamic Type; no custom font files or registration.
enum AppFont {
    static func font(_ style:Font.TextStyle,weight:Font.Weight?=nil)->Font {
        let resolved=weight ?? (style == .headline ? .semibold : .regular)
        return .system(style,design:.default).weight(resolved)
    }
    static func number(_ style:Font.TextStyle,weight:Font.Weight = .bold)->Font {
        return .system(style,design:.default).weight(weight).width(.condensed).monospacedDigit()
    }
    static func fixed(_ size:CGFloat,weight:Font.Weight = .regular)->Font {
        return .system(size:size,weight:weight,design:.default)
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
