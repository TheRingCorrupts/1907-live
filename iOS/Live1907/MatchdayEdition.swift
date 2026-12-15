import SwiftUI

enum MatchdayEdition {
    static let signature = Heritage.rgb(0x0756D9)
    static let signatureFooter = Heritage.rgb(0x0043B6)
    static let actionFill = Heritage.rgb(0x2C64BD)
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

// Match hero: neutral surfaces, a single tonal diagonal band, no heavy border.
struct EditionMatchBackdrop:View {
    @Environment(\.colorScheme) private var scheme
    var body:some View {
        Heritage.rgb(scheme == .dark ? 0x151920:0xEEF1F7)
            .overlay {
                Canvas { context,size in
                    var band=Path()
                    band.move(to:CGPoint(x:size.width*0.88,y:0))
                    band.addLine(to:CGPoint(x:size.width*1.17,y:0))
                    band.addLine(to:CGPoint(x:size.width*0.80,y:size.height))
                    band.addLine(to:CGPoint(x:size.width*0.51,y:size.height))
                    band.closeSubpath()
                    context.fill(band,with:.color(Heritage.rgb(scheme == .dark ? 0x1E2839:0xE2E8F2)))
                    let center=CGPoint(x:size.width*0.94,y:size.height*0.12)
                    for index in 1...4 {
                        let radius=CGFloat(index)*37
                        context.stroke(Path(ellipseIn:CGRect(x:center.x-radius,y:center.y-radius,width:radius*2,height:radius*2)),with:.color(Heritage.controlText(scheme).opacity(0.10)),lineWidth:1)
                    }
                }
            }.clipped().allowsHitTesting(false).accessibilityHidden(true)
    }
}

// Standings retain signature blue and functional zone colours; circles are decorative.
struct EditionRankBackdrop:View {
    var body:some View {
        LinearGradient(colors:[Heritage.rgb(0x0756D9),Heritage.rgb(0x245BC4)],startPoint:.topLeading,endPoint:.bottomTrailing)
            .overlay {
                Canvas { context,size in
                    let center=CGPoint(x:size.width*0.91,y:size.height*0.24)
                    for index in 1...5 {
                        let radius=CGFloat(index)*39
                        let rect=CGRect(x:center.x-radius,y:center.y-radius,width:radius*2,height:radius*2)
                        context.stroke(Path(ellipseIn:rect),with:.color(.white.opacity(0.095)),lineWidth:1.2)
                    }
                }
            }.clipped().allowsHitTesting(false).accessibilityHidden(true)
    }
}

struct EditionTitle:View {
    let title:String
    var watermark="07"
    var body:some View {
        Text(title).font(.largeTitle.weight(.black)).tracking(-1)
            .foregroundStyle(.primary).frame(maxWidth:.infinity,alignment:.leading)
            .padding(.horizontal,MatchdayEdition.inset).padding(.vertical,14)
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
                            .padding(.vertical,4)
                            .frame(maxWidth:.infinity,minHeight:44,alignment:.center)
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

struct EditionRankSummary:View {
    let position:Int
    let points:Int
    let played:Int
    let teamCount:Int?
    let champions:Bool
    let women:Bool
    let season:String?
    let asOf:String?
    let lang:String
    let showsTableLink:Bool
    init(row:LeagueRow,teamCount:Int,champions:Bool,women:Bool,season:String?,asOf:String?,lang:String,showsTableLink:Bool=false) {
        self.init(position:row.position,points:row.points,played:row.played,teamCount:teamCount,
                  champions:champions,women:women,season:season,asOf:asOf,lang:lang,showsTableLink:showsTableLink)
    }
    init(position:Int,points:Int,played:Int,teamCount:Int?,champions:Bool,women:Bool,season:String?,asOf:String?,lang:String,showsTableLink:Bool=false) {
        self.position=position;self.points=points;self.played=played
        self.teamCount=teamCount.flatMap{ $0 > 0 && $0 >= position ? $0:nil }
        self.champions=champions;self.women=women;self.season=season;self.asOf=asOf
        self.lang=lang;self.showsTableLink=showsTableLink
    }
    @ScaledMetric(relativeTo:.largeTitle) private var rankSize:CGFloat=79
    @ScaledMetric(relativeTo:.title) private var metricSize:CGFloat=36
    private func zone(_ position:Int)->FootballZone? {
        champions ? FootballZone.european(position):FootballZone.domestic(position,women:women)
    }
    private func ink(_ value:FootballZone?)->Color {
        switch value {
        case .roundOf16,.conference:return Heritage.rgb(0x5AE0A0)
        case .playoff:return Heritage.rgb(0xBAA8FF)
        case .eliminated,.relegation:return Heritage.rgb(0xF395A9)
        case .champions,.womenChampions:return Heritage.rgb(0x9CCBFF)
        case .europa:return Heritage.rgb(0xFFC574)
        case nil:return Color.white.opacity(0.35)
        }
    }
    private var legendZones:[FootballZone] {
        champions ? [.roundOf16,.playoff,.eliminated] : women ? [.womenChampions,.relegation] : [.champions,.europa,.conference,.relegation]
    }
    private func shortLabel(_ value:FootballZone)->String {
        switch value {
        case .roundOf16:return Words.get("Round of 16","Ottavi",lang)
        case .playoff:return Words.get("Playoffs","Spareggi",lang)
        case .eliminated:return Words.get("Elimination","Eliminazione",lang)
        case .champions:return "UCL"
        case .europa:return "UEL"
        case .conference:return "UECL"
        case .womenChampions:return "UWCL"
        case .relegation:return Words.get("Relegation","Retrocessione",lang)
        }
    }
    private var rank:some View {
        HStack(alignment:.firstTextBaseline,spacing:4) {
            Text(String(format:"%02d",position))
                .font(.system(size:rankSize,weight:.black)).tracking(-3).monospacedDigit()
                .fixedSize(horizontal:true,vertical:false).layoutPriority(2)
            if let teamCount {
                Text("/ "+String(teamCount)).font(.headline.weight(.semibold))
                    .foregroundStyle(MatchdayEdition.onBlueSecondary).fixedSize()
            }
        }.fixedSize(horizontal:true,vertical:false).layoutPriority(2)
            .accessibilityLabel(InterfaceLanguage.rankLabel(position,language:lang)+(teamCount.map{" / "+String($0)} ?? ""))
    }
    private func metric(_ value:Int,_ label:String)->some View {
        VStack(alignment:.leading,spacing:3) {
            Text(String(value)).font(.system(size:metricSize,weight:.heavy)).monospacedDigit().fixedSize(horizontal:true,vertical:false)
            Text(label.uppercased()).font(.caption2.weight(.semibold)).foregroundStyle(MatchdayEdition.onBlueSecondary).fixedSize(horizontal:false,vertical:true)
        }.frame(minWidth:62,maxWidth:.infinity,alignment:.leading)
    }
    private func tracker(_ teamCount:Int)->some View {
        VStack(alignment:.leading,spacing:6) {
            GeometryReader { geo in
                let gap:CGFloat=2
                let width=max(1,(geo.size.width-gap*CGFloat(teamCount-1))/CGFloat(teamCount))
                HStack(alignment:.bottom,spacing:gap) {
                    ForEach(1...teamCount,id:\.self) { position in
                        VStack(spacing:3) {
                            if position==self.position {
                                Text(String(position)).font(.system(size:8,weight:.bold)).fixedSize()
                            }
                            RoundedRectangle(cornerRadius:2).fill(position==self.position ? Color.white:ink(zone(position)))
                                .frame(width:width,height:position==self.position ? 18:7)
                        }.frame(width:width)
                    }
                }.frame(maxWidth:.infinity,maxHeight:.infinity,alignment:.bottomLeading)
            }.frame(height:34).accessibilityHidden(true)
            ViewThatFits(in:.horizontal) {
                HStack(spacing:12) {ForEach(legendZones,id:\.self) {value in legend(value)}}
                VStack(alignment:.leading,spacing:4) {ForEach(legendZones,id:\.self) {value in legend(value)}}
            }.foregroundStyle(MatchdayEdition.onBlueSecondary)
        }
    }
    private func legend(_ value:FootballZone)->some View {
        HStack(spacing:4) {
            Rectangle().fill(ink(value)).frame(width:3,height:9)
            Text(shortLabel(value).uppercased()).font(.caption2.weight(.medium)).fixedSize(horizontal:true,vertical:false)
        }.accessibilityLabel(value.label(lang))
    }
    var body:some View {
        VStack(spacing:0) {
            VStack(alignment:.leading,spacing:9) {
                HStack(alignment:.top) {
                    Text((champions ? Words.competition("UEFA Champions League",lang):women ? Words.competition("Serie A Women",lang):"Serie A").uppercased())
                        .font(.caption.weight(.bold)).tracking(1)
                    Spacer(minLength:4)
                    if let season {Text(season).font(.caption2).foregroundStyle(MatchdayEdition.onBlueSecondary)}
                    if showsTableLink {Image(systemName:"arrow.up.right").font(.caption.weight(.semibold)).accessibilityLabel(Words.get("Full table","Completa",lang))}
                }
                Rectangle().fill(.white.opacity(0.23)).frame(height:1)
                ViewThatFits(in:.horizontal) {
                    HStack(alignment:.center,spacing:16) {
                        rank
                        metric(points,Words.get("Points","Punti",lang))
                        metric(played,Words.get("played","giocate",lang))
                    }
                    VStack(alignment:.leading,spacing:8) {
                        rank
                        ViewThatFits(in:.horizontal) {
                            HStack {metric(points,Words.get("Points","Punti",lang));metric(played,Words.get("played","giocate",lang))}
                            VStack(alignment:.leading,spacing:10) {metric(points,Words.get("Points","Punti",lang));metric(played,Words.get("played","giocate",lang))}
                        }
                    }
                }
                if let teamCount {tracker(teamCount)}
            }.padding(.horizontal,18).padding(.vertical,12)
                .frame(maxWidth:.infinity,alignment:.leading)
                .background{EditionRankBackdrop()}
            HStack(alignment:.center,spacing:8) {
                if let current=zone(position) {
                    Rectangle().fill(ink(current)).frame(width:3,height:14)
                    Text(current.label(lang)).font(.caption.weight(.semibold)).foregroundStyle(.white)
                } else {
                    Text(Words.get("Outside qualification zones","Fuori dalle zone di qualificazione",lang)).font(.caption.weight(.medium))
                }
                Spacer(minLength:4)
                if let asOf {
                    Text(Words.get("Updated","Agg.",lang)+" "+Words.date(asOf,lang))
                        .font(.caption2).foregroundStyle(MatchdayEdition.onBlueSecondary).multilineTextAlignment(.trailing)
                }
            }.padding(.horizontal,18).padding(.vertical,9)
                .frame(maxWidth:.infinity,alignment:.leading).background(MatchdayEdition.signatureFooter)
        }.foregroundStyle(.white).clipShape(RoundedRectangle(cornerRadius:12))
    }
}

struct EditionResultBackdrop:View {
    let result:String?
    let score:String
    @Environment(\.colorScheme) private var scheme
    var body:some View {
        MatchdayEdition.resultBackground(result,scheme)
            .overlay {
                Canvas { context,size in
                    for i in -12...40 {
                        let x=CGFloat(i)*14
                        var path=Path()
                        path.move(to:CGPoint(x:x,y:0))
                        path.addLine(to:CGPoint(x:x-size.height,y:size.height))
                        context.stroke(path,with:.color(Color.primary.opacity(0.035)),lineWidth:1)
                    }
                }
            }
            .overlay(alignment:.bottomTrailing) {
                Text(score).font(.system(size:93,weight:.black)).tracking(-5)
                    .foregroundStyle(Color.primary.opacity(0.045)).padding(.trailing,6)
            }.clipped().allowsHitTesting(false).accessibilityHidden(true)
    }
}
