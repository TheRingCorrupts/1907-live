import SwiftUI

enum MatchdayEdition {
    static let signature = Heritage.rgb(0x0756D9)
    static let signatureFooter = Heritage.rgb(0x0043B6)
    static let onBlueSecondary = Heritage.rgb(0xDBEAFF)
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
            .padding(.horizontal,18).padding(.vertical,24)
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
                        Text(labels[index].uppercased()).font(.caption2.weight(index == selection ? .heavy:.medium))
                            .lineLimit(2).minimumScaleFactor(0.75)
                            .foregroundStyle(index == selection ? Heritage.controlText(scheme):Color.secondary)
                            .frame(maxWidth:.infinity,minHeight:48)
                    }.contentShape(Rectangle())
                }.buttonStyle(.plain)
                 .accessibilityLabel(labels[index])
                 .accessibilityAddTraits(index == selection ? [.isSelected]:[])
            }
        }.background(scheme == .dark ? Heritage.charcoalSurface:Heritage.paperSurface)
         .overlay(alignment:.top) {Rectangle().fill(Heritage.border(scheme)).frame(height:1).allowsHitTesting(false)}
    }
}
