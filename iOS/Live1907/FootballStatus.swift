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
        case .champions,.womenChampions:return scheme == .dark ? Color(red:0.58,green:0.72,blue:0.85) : Color(red:0.31,green:0.44,blue:0.59)
        case .europa:return scheme == .dark ? Color(red:0.83,green:0.70,blue:0.49) : Color(red:0.56,green:0.42,blue:0.24)
        case .roundOf16:return scheme == .dark ? Color(red:0.55,green:0.75,blue:0.64) : Color(red:0.27,green:0.48,blue:0.37)
        case .playoff:return scheme == .dark ? Color(red:0.63,green:0.70,blue:0.86) : Color(red:0.38,green:0.43,blue:0.63)
        case .conference:return scheme == .dark ? Color(red:0.56,green:0.72,blue:0.62) : Color(red:0.32,green:0.48,blue:0.38)
        case .relegation,.eliminated:return scheme == .dark ? Color(red:0.83,green:0.58,blue:0.58) : Color(red:0.60,green:0.34,blue:0.34)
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
            Circle().fill(zone.color(scheme)).frame(width:6,height:6).padding(.top,4)
            Text(zone.label(lang)).fixedSize(horizontal:false,vertical:true)
        }.font(AppFont.font(.caption2,weight:.medium)).foregroundStyle(.secondary)
    }
}
enum ResultTone {
    static func color(_ result:String?,_ scheme:ColorScheme)->Color {
        switch result {
        case "W":return scheme == .dark ? FootballZone.conference.color(.dark) : FootballZone.conference.color(.light)
        case "D":return scheme == .dark ? FootballZone.playoff.color(.dark) : FootballZone.playoff.color(.light)
        case "L":return scheme == .dark ? FootballZone.eliminated.color(.dark) : FootballZone.eliminated.color(.light)
        default:return .primary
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
            Circle().fill(ResultTone.color(result,scheme)).frame(width:6,height:6)
            Text(ResultTone.label(result,lang)).foregroundStyle(.secondary)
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
        content.padding(14)
            .frame(maxWidth:.infinity,maxHeight:.infinity,alignment:.topLeading)
            .background(scheme == .dark ? Heritage.charcoalSurface : Heritage.paperSurface,in:RoundedRectangle(cornerRadius:9))
            .overlay(alignment:.topLeading) {
                if let accent {
                    RoundedRectangle(cornerRadius:1).fill(accent.opacity(0.8)).frame(width:18,height:2).padding(.leading,14).padding(.top,1)
                }
            }
            .overlay {RoundedRectangle(cornerRadius:9).strokeBorder(Color.primary.opacity(0.075),lineWidth:1).allowsHitTesting(false)}
    }
}
