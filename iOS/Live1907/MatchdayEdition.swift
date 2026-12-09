import SwiftUI

enum MatchdayEdition {
    static let signature = Heritage.rgb(0x0756D9)
    static let signatureFooter = Heritage.rgb(0x0043B6)
    static let onBlueSecondary = Heritage.rgb(0xDBEAFF)
    static let inset:CGFloat=18
    static let sectionSpacing:CGFloat=8
    static var headline:Font {.title2.weight(.bold)}
    static var eyebrow:Font {.caption2.weight(.bold)}
    static var rowTitle:Font {.subheadline.weight(.semibold)}
    static var metadata:Font {.caption2}
    static func isComo(_ name:String)->Bool {
        ["como","como 1907","como 1907 femminile","como 1907 women","como women"].contains(name.trimmingCharacters(in:.whitespacesAndNewlines).lowercased())
    }
    static func resultBackground(_ result:String?,_ scheme:ColorScheme)->Color {
        switch result {
        case "W":return Heritage.rgb(scheme == .dark ? 0x14271E:0xD5F1DE)
        case "L":return Heritage.rgb(scheme == .dark ? 0x21171C:0xF6D6DC)
        default:return Heritage.rgb(scheme == .dark ? 0x202126:0xE2E4E9)
        }
    }
}

struct EditionBackdrop:View {
    var watermark:String = "07"
    var body:some View {
        MatchdayEdition.signature
            .overlay {
                Canvas { context,size in
                    for i in -16...40 {
                        let x=CGFloat(i)*14
                        var path=Path()
                        path.move(to:CGPoint(x:x,y:0))
                        path.addLine(to:CGPoint(x:x-size.height,y:size.height))
                        context.stroke(path,with:.color(.white.opacity(0.055)),lineWidth:1)
                    }
                    var wedge=Path()
                    wedge.move(to:CGPoint(x:size.width*0.76,y:0))
                    wedge.addLine(to:CGPoint(x:size.width,y:0))
                    wedge.addLine(to:CGPoint(x:size.width,y:size.height))
                    wedge.addLine(to:CGPoint(x:size.width*0.47,y:size.height))
                    wedge.closeSubpath()
                    context.fill(wedge,with:.color(.white.opacity(0.065)))
                }
            }
            .overlay(alignment:.bottomTrailing) {
                Text(watermark).font(.system(size:170,weight:.black)).tracking(-8)
                    .foregroundStyle(.white.opacity(0.075)).padding(.trailing,8)
            }.clipped().accessibilityHidden(true).allowsHitTesting(false)
    }
}

struct EditionTitle:View {
    let title:String
    var watermark="07"
    var body:some View {
        Text(title).font(.largeTitle.weight(.black)).tracking(-1)
            .foregroundStyle(.white).frame(maxWidth:.infinity,alignment:.leading)
            .padding(.horizontal,MatchdayEdition.inset).padding(.vertical,14)
            .background {EditionBackdrop(watermark:watermark)}
            .accessibilityAddTraits(.isHeader)
    }
}

struct EditionTabBar:View {
    @Binding var selection:Int
    let language:String
    @Environment(\.colorScheme) private var scheme
    var body:some View {
        let labels=[Words.get("Home","Home",language),Words.get("Matches","Partite",language),Words.get("News","News",language),Words.get("Squad","Rosa",language),Words.get("More","Altro",language)]
        HStack(spacing:0) {
            ForEach(labels.indices,id:\.self) { index in
                Button {selection=index} label:{
                    VStack(spacing:0) {
                        Rectangle().fill(index == selection ? Heritage.controlText(scheme):Color.clear).frame(height:3)
                        Text(labels[index].uppercased()).font(.subheadline.weight(index == selection ? .bold:.medium))
                            .lineLimit(2).minimumScaleFactor(0.75)
                            .foregroundStyle(index == selection ? Heritage.controlText(scheme):Color.secondary)
                            .padding(.top,7).padding(.bottom,5)
                            .frame(maxWidth:.infinity,minHeight:48,alignment:.top)
                    }.contentShape(Rectangle())
                }.buttonStyle(.plain)
                 .accessibilityLabel(labels[index])
                 .accessibilityAddTraits(index == selection ? [.isSelected]:[])
            }
        }.background { (scheme == .dark ? Heritage.charcoalSurface:Heritage.paperSurface).ignoresSafeArea(edges:.bottom) }
         .overlay(alignment:.top) {Rectangle().fill(Heritage.border(scheme)).frame(height:1).allowsHitTesting(false)}
    }
}

struct EditionSectionLabel:View {
    let title:String
    @Environment(\.colorScheme) private var scheme
    var body:some View {
        VStack(alignment:.leading,spacing:6) {
            Text(title.uppercased()).font(MatchdayEdition.eyebrow).tracking(1)
                .foregroundStyle(Heritage.muted(scheme)).accessibilityAddTraits(.isHeader)
            Rectangle().fill(Heritage.border(scheme)).frame(height:1)
        }.padding(.top,6)
    }
}

struct EditionSearchField:View {
    let title:String
    @Binding var query:String
    let clearLabel:String
    @Environment(\.colorScheme) private var scheme
    var body:some View {
        HStack(spacing:8) {
            Image(systemName:"magnifyingglass").foregroundStyle(.secondary)
            TextField(title,text:$query).font(.subheadline)
                .textInputAutocapitalization(.never).autocorrectionDisabled().submitLabel(.search)
            if !query.isEmpty {
                Button {query=""} label:{Image(systemName:"xmark").font(.caption.weight(.semibold)).frame(width:44,height:44)}
                    .buttonStyle(.plain).accessibilityLabel(clearLabel)
            }
        }.frame(minHeight:44).overlay(alignment:.bottom) {
            Rectangle().fill(Heritage.border(scheme)).frame(height:1).allowsHitTesting(false)
        }
    }
}
