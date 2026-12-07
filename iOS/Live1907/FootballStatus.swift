import SwiftUI

// Projected domestic league zones, not a guarantee of UEFA qualification.
// Men's projection assumes the cup winner already occupies a top-five place.
// Extra UEFA performance spots are not assumed.
enum FootballZone:String,CaseIterable {
    case champions,europa,conference,womenChampions,relegation,roundOf16,playoff,eliminated
    static func domestic(_ position:Int,women:Bool)->FootballZone? {
        if women {
            switch position {case 1...3:return .womenChampions;case 12:return .relegation;default:return nil}
        }
        switch position {
        case 1...4:return .champions
        case 5...6:return .europa
        case 7:return .conference
        case 18...20:return .relegation
        default:return nil
        }
    }
    static func european(_ position:Int)->FootballZone? {
        switch position {case 1...8:return .roundOf16;case 9...24:return .playoff;case 25...36:return .eliminated;default:return nil}
    }
}
extension FootballZone {
    func color(_ scheme:ColorScheme)->Color {
        switch self {
        case .champions,.womenChampions:return Heritage.controlText(scheme)
        case .europa:return Heritage.europa(scheme)
        case .roundOf16,.conference:return Heritage.positive(scheme)
        case .playoff:return Heritage.playoff(scheme)
        case .relegation,.eliminated:return Heritage.negative(scheme)
        }
    }
    func accent(_ scheme:ColorScheme)->Color {
        switch self {
        case .champions,.womenChampions:return Heritage.controlText(scheme)
        case .europa:return Heritage.europaAccent(scheme)
        case .roundOf16,.conference:return Heritage.positiveAccent(scheme)
        case .playoff:return Heritage.playoffAccent(scheme)
        case .relegation,.eliminated:return Heritage.negativeAccent(scheme)
        }
    }
    func label(_ lang:String)->String {
        switch self {
        case .champions:return Words.get("Champions League zone","Zona Champions League",lang)
        case .europa:return Words.get("Europa League zone","Zona Europa League",lang)
        case .conference:return Words.get("Conference League zone","Zona Conference League",lang)
        case .womenChampions:return Words.get("Women's Champions League zone","Zona Women's Champions League",lang)
        case .relegation:return Words.get("Relegation zone","Zona retrocessione",lang)
        case .roundOf16:return Words.get("Round of 16 zone","Zona ottavi",lang)
        case .playoff:return Words.get("Play-off zone","Zona spareggi",lang)
        case .eliminated:return Words.get("Elimination zone","Zona eliminazione",lang)
        }
    }
}
struct LeagueZoneLabel:View {
    let zone:FootballZone
    let lang:String
    @Environment(\.colorScheme) private var scheme
    var body:some View {
        HStack(alignment:.top,spacing:5) {
            Circle().fill(zone.accent(scheme)).frame(width:8,height:8).padding(.top,3)
            Text(zone.label(lang)).fixedSize(horizontal:false,vertical:true)
        }.font(AppFont.font(.caption2,weight:.medium)).foregroundStyle(scheme == .dark ? zone.color(scheme) : Color.primary)
    }
}
enum ResultTone {
    static func color(_ result:String?,_ scheme:ColorScheme)->Color {
        switch result {
        case "W":return Heritage.positive(scheme)
        case "D":return Heritage.muted(scheme)
        case "L":return Heritage.negative(scheme)
        default:return .primary
        }
    }
    static func accent(_ result:String?,_ scheme:ColorScheme)->Color {
        switch result {
        case "W":return Heritage.positiveAccent(scheme)
        case "L":return Heritage.negativeAccent(scheme)
        default:return color(result,scheme)
        }
    }
    static func label(_ result:String?,_ lang:String)->String {
        switch result {
        case "W":return Words.get("Win","Vittoria",lang)
        case "D":return Words.get("Draw","Pareggio",lang)
        case "L":return Words.get("Defeat","Sconfitta",lang)
        default:return ""
        }
    }
}
struct ResultIndicator:View {
    let result:String
    let lang:String
    @Environment(\.colorScheme) private var scheme
    var body:some View {
        HStack(spacing:5) {
            Circle().fill(ResultTone.accent(result,scheme)).frame(width:8,height:8)
            Text(ResultTone.label(result,lang)).foregroundStyle(scheme == .dark ? ResultTone.color(result,scheme) : Color.primary)
        }.font(AppFont.font(.caption2,weight:.medium))
    }
}
struct ResultsLegend:View {
    let lang:String
    var body:some View {
        HStack(spacing:12) {
            ForEach(["W","D","L"],id:\.self) { result in
                ResultIndicator(result:result,lang:lang)
            }
        }.frame(maxWidth:.infinity,alignment:.leading)
    }
}
struct StatusSurface<Content:View>:View {
    let accent:Color?
    @Environment(\.colorScheme) private var scheme
    @ViewBuilder let content:Content
    var body:some View {
        content.padding(12)
            .frame(maxWidth:.infinity,maxHeight:.infinity,alignment:.topLeading)
            .background(scheme == .dark ? Heritage.charcoalSurface : Heritage.paperSurface,in:RoundedRectangle(cornerRadius:9))
            .overlay(alignment:.topLeading) {
                if let accent {
                    RoundedRectangle(cornerRadius:1).fill(accent).frame(width:26,height:3).padding(.leading,12).padding(.top,1)
                }
            }
            .overlay {RoundedRectangle(cornerRadius:9).strokeBorder(Heritage.border(scheme),lineWidth:1).allowsHitTesting(false)}
    }
}
