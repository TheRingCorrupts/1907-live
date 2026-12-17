import SwiftUI

enum MatchdayEdition {
    static let signature = Heritage.rgb(0x0555B8)
    static let signatureFooter = Heritage.rgb(0x064595)
    static let actionFill = Heritage.rgb(0x0555B8)
    static let onBlueSecondary = Heritage.rgb(0xDBEAFF)
    static let inset:CGFloat=18
    static let sectionSpacing:CGFloat=12
    static var headline:Font {AppFont.font(.title3,weight:.semibold)}
    static var eyebrow:Font {.caption2.weight(.bold)}
    static var rowTitle:Font {AppFont.font(.subheadline,weight:.semibold)}
    static var metadata:Font {.caption2}
    static func isComo(_ name:String)->Bool {
        Match.isComo(name)
    }
    static func resultBackground(_ result:String?,_ scheme:ColorScheme)->Color {
        DashboardPalette.outcome(result,scheme).surface
    }
}

// Flat surfaces keep the existing editorial hierarchy without decorative backgrounds.
struct EditionBackdrop:View {
    var watermark:String = "07"
    var body:some View {
        MatchdayEdition.signature.accessibilityHidden(true).allowsHitTesting(false)
    }
}
struct EditionMatchBackdrop:View {
    @Environment(\.colorScheme) private var scheme
    var body:some View {
        (scheme == .dark ? Heritage.charcoalSurface : Heritage.rgb(0xF2F4F7))
            .accessibilityHidden(true).allowsHitTesting(false)
    }
}
struct EditionRankBackdrop:View {
    var body:some View {
        MatchdayEdition.signature.accessibilityHidden(true).allowsHitTesting(false)
    }
}

struct EditionTitle:View {
    let title:String
    var watermark="07"
    var body:some View {
        Text(title).font(AppFont.font(.title2,weight:.bold)).tracking(-0.4)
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
        let symbols=["house","calendar","newspaper","tshirt","ellipsis"]
        let filledSymbols=["house.fill","calendar","newspaper.fill","tshirt.fill","ellipsis"]
        HStack(spacing:0) {
            ForEach(labels.indices,id:\.self) { index in
                Button {selection=index} label:{
                    VStack(spacing:3) {
                        Group {
                            if index == selection && index == 1 {
                                FilledCalendarTabIcon().fill(style:FillStyle(eoFill:true))
                                    .frame(width:24,height:24)
                            } else {
                                Image(systemName:index == selection ? filledSymbols[index]:symbols[index])
                                    .font(.system(size:23,weight:index == selection ? .semibold:.regular))
                            }
                        }.frame(height:25)
                        Text(labels[index]).font(AppFont.font(.caption2,weight:index == selection ? .semibold:.medium))
                            .lineLimit(2).minimumScaleFactor(0.75)
                    }.foregroundStyle(index == selection ? Heritage.controlText(scheme):Color.secondary)
                     .frame(maxWidth:.infinity,minHeight:54).contentShape(Rectangle())
                }.buttonStyle(.plain)
                 .accessibilityLabel(labels[index])
                 .accessibilityAddTraits(index == selection ? [.isSelected]:[])
            }
        }.background { (scheme == .dark ? Heritage.charcoalSurface:Heritage.paperSurface).ignoresSafeArea(edges:.bottom) }
         .overlay(alignment:.top) {Rectangle().fill(Heritage.border(scheme)).frame(height:1).allowsHitTesting(false)}
    }
}

private struct FilledCalendarTabIcon:Shape {
    func path(in rect:CGRect)->Path {
        let scale=min(rect.width,rect.height)/24
        let x=rect.midX-scale*12,y=rect.midY-scale*12
        func box(_ left:CGFloat,_ top:CGFloat,_ width:CGFloat,_ height:CGFloat)->CGRect {
            CGRect(x:x+left*scale,y:y+top*scale,width:width*scale,height:height*scale)
        }
        var shape=Path()
        shape.addRoundedRect(in:box(2.5,4,19,18),cornerSize:CGSize(width:3*scale,height:3*scale))
        // Binder tabs attach to the body's top. The line and dots are transparent cut-outs.
        shape.addRoundedRect(in:box(7,1.5,2.3,2.5),cornerSize:CGSize(width:1.15*scale,height:1.15*scale))
        shape.addRoundedRect(in:box(14.7,1.5,2.3,2.5),cornerSize:CGSize(width:1.15*scale,height:1.15*scale))
        shape.addRect(box(2.6,9.3,18.8,1.1))
        for column in 0..<3 {
            for row in 0..<2 {
                shape.addEllipse(in:box(6.7+CGFloat(column)*4.3,12.3+CGFloat(row)*4.4,2.2,2.2))
            }
        }
        return shape
    }
}

struct EditionSectionLabel:View {
    let title:String
    @Environment(\.colorScheme) private var scheme
    var body:some View {
        VStack(alignment:.leading,spacing:6) {
            Text(title).font(MatchdayEdition.eyebrow).tracking(0.2)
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
    @Environment(\.colorScheme) private var scheme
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
    @ScaledMetric(relativeTo:.largeTitle) private var rankSize:CGFloat=36
    @ScaledMetric(relativeTo:.title) private var metricSize:CGFloat=24
    private func zone(_ position:Int)->FootballZone? {
        champions ? FootballZone.european(position):FootballZone.domestic(position,women:women)
    }
    private func ink(_ value:FootballZone?)->Color {
        value?.accent(scheme) ?? Heritage.controlSurface(scheme)
    }
    private var rankText:Color {
        zone(position)?.color(scheme) ?? Heritage.controlText(scheme)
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
            Text(String(position))
                .font(AppFont.fixed(rankSize,weight:.bold)).tracking(-0.7).monospacedDigit()
                .foregroundStyle(rankText)
                .fixedSize(horizontal:true,vertical:false).layoutPriority(2)
            if let teamCount {
                Text("/ "+String(teamCount)).font(.headline.weight(.semibold))
                    .foregroundStyle(Heritage.muted(scheme)).fixedSize()
            }
        }.fixedSize(horizontal:true,vertical:false).layoutPriority(2)
            .accessibilityLabel(InterfaceLanguage.rankLabel(position,language:lang)+(teamCount.map{" / "+String($0)} ?? ""))
    }
    private func metric(_ value:Int,_ label:String)->some View {
        VStack(alignment:.center,spacing:3) {
            Text(String(value)).font(AppFont.fixed(metricSize,weight:.bold)).monospacedDigit()
                .frame(minHeight:rankSize*1.25,alignment:.center).fixedSize(horizontal:true,vertical:false)
            Text(label).font(.caption2.weight(.medium)).foregroundStyle(Heritage.muted(scheme))
                .multilineTextAlignment(.center).fixedSize(horizontal:false,vertical:true)
        }.frame(minWidth:0,maxWidth:.infinity,alignment:.center)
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
                                Text(String(position)).font(AppFont.fixed(9,weight:.semibold)).foregroundStyle(rankText).fixedSize()
                            }
                            RoundedRectangle(cornerRadius:2).fill(position==self.position && zone(position)==nil ? Heritage.controlText(scheme):ink(zone(position)))
                                .frame(width:width,height:position==self.position ? 16:5)
                        }.frame(width:width)
                    }
                }.frame(maxWidth:.infinity,maxHeight:.infinity,alignment:.bottomLeading)
            }.frame(height:28).accessibilityHidden(true)
            ViewThatFits(in:.horizontal) {
                HStack(spacing:12) {ForEach(legendZones,id:\.self) {value in legend(value)}}
                VStack(alignment:.leading,spacing:4) {ForEach(legendZones,id:\.self) {value in legend(value)}}
            }.foregroundStyle(Heritage.muted(scheme))
        }
    }
    private func legend(_ value:FootballZone)->some View {
        HStack(spacing:4) {
            Rectangle().fill(ink(value)).frame(width:3,height:9)
            Text(shortLabel(value)).font(.caption2.weight(.medium)).fixedSize(horizontal:true,vertical:false)
        }.accessibilityLabel(value.label(lang))
    }
    var body:some View {
        VStack(alignment:.leading,spacing:10) {
            HStack(alignment:.center,spacing:8) {
                Text(champions ? Words.competition("UEFA Champions League",lang):women ? Words.competition("Serie A Women",lang):"Serie A")
                    .font(AppFont.font(.headline,weight:.semibold)).foregroundStyle(.primary)
                Spacer(minLength:4)
                if let season {Text(season).font(AppFont.font(.caption)).foregroundStyle(Heritage.muted(scheme))}
                if showsTableLink {
                    Image(systemName:"arrow.up.right").font(.caption.weight(.semibold))
                        .foregroundStyle(Heritage.controlText(scheme))
                        .accessibilityLabel(Words.get("Full table","Completa",lang))
                }
            }
            ViewThatFits(in:.horizontal) {
                HStack(alignment:.top,spacing:4) {
                    VStack(spacing:3) {
                        rank.frame(minHeight:rankSize*1.25)
                        Text(Words.get("League position","Posizione",lang))
                            .font(.caption2.weight(.medium)).foregroundStyle(Heritage.muted(scheme))
                            .multilineTextAlignment(.center).fixedSize(horizontal:false,vertical:true)
                    }.frame(minWidth:0,maxWidth:.infinity)
                    metric(points,Words.get("Points","Punti",lang))
                    metric(played,Words.get("played","giocate",lang))
                }
                VStack(alignment:.leading,spacing:8) {
                    rank
                    ViewThatFits(in:.horizontal) {
                        HStack {metric(points,Words.get("Points","Punti",lang));metric(played,Words.get("played","giocate",lang))}
                        VStack(alignment:.leading,spacing:8) {metric(points,Words.get("Points","Punti",lang));metric(played,Words.get("played","giocate",lang))}
                    }
                }
            }
            if let teamCount {tracker(teamCount)}
            ViewThatFits(in:.horizontal) {
                HStack(alignment:.center,spacing:8) {
                    zoneLabel
                    Spacer(minLength:4)
                    updatedLabel
                }
                VStack(alignment:.leading,spacing:4) {
                    zoneLabel
                    updatedLabel
                }
            }
        }.foregroundStyle(.primary)
         .frame(maxWidth:.infinity,alignment:.leading)
         .padding(.vertical,7)
    }
    private var zoneLabel:some View {
        HStack(spacing:6) {
            if let current=zone(position) {
                Rectangle().fill(current.accent(scheme)).frame(width:3,height:14)
                Text(current.label(lang)).font(.caption.weight(.semibold)).foregroundStyle(current.color(scheme))
            } else {
                Text(Words.get("Outside qualification zones","Fuori dalle zone di qualificazione",lang))
                    .font(.caption.weight(.medium)).foregroundStyle(Heritage.muted(scheme))
            }
        }
    }
    @ViewBuilder private var updatedLabel:some View {
        if let asOf {
            Text(Words.get("Updated","Agg.",lang)+" "+Words.date(asOf,lang))
                .font(.caption2).foregroundStyle(Heritage.muted(scheme))
        }
    }
}

struct EditionResultBackdrop:View {
    let result:String?
    let score:String
    @Environment(\.colorScheme) private var scheme
    var body:some View {
        MatchdayEdition.resultBackground(result,scheme)
            .allowsHitTesting(false).accessibilityHidden(true)
    }
}

// The day appears once. Weekday and month remain independent, so narrow cells
// never wrap the full date or shift the team column across fixtures.
struct FixtureDateColumn:View {
    let day:String
    let lang:String
    var compact=false
    var showsFullTime=false
    private static let dateParts:NSCache<NSString,NSArray> = {
        let cache=NSCache<NSString,NSArray>();cache.countLimit=512;return cache
    }()
    private var parts:(weekday:String,number:String,month:String) {
        let key=(lang+"|"+day) as NSString
        if let values=Self.dateParts.object(forKey:key) as? [String],values.count==3 {
            return (values[0],values[1],values[2])
        }
        let parser=DateFormatter()
        parser.locale=Locale(identifier:"en_US_POSIX")
        parser.timeZone=TimeZone(secondsFromGMT:0)
        parser.dateFormat="yyyy-MM-dd"
        guard let date=parser.date(from:day) else{return ("",day,"")}
        parser.locale=InterfaceLanguage.locale(lang)
        parser.dateFormat="EEE"; let weekday=parser.string(from:date)
        parser.dateFormat="dd"; let number=parser.string(from:date)
        parser.dateFormat="MMM"; let month=parser.string(from:date)
        Self.dateParts.setObject([weekday,number,month] as NSArray,forKey:key)
        return (weekday,number,month)
    }
    var body:some View {
        let date=parts
        VStack(alignment:showsFullTime ? .leading:.center,spacing:2) {
            if compact {
                Text(date.number+" "+date.month).font(AppFont.font(.caption,weight:.semibold)).foregroundStyle(.secondary).lineLimit(1).minimumScaleFactor(0.65)
                Text(showsFullTime ? Words.get("FT","FIN",lang):date.weekday).font(.caption2.weight(.medium)).foregroundStyle(.secondary).lineLimit(1)
            } else {
                Text(date.weekday).font(.caption2.weight(.medium)).foregroundStyle(.secondary)
                    .lineLimit(1).minimumScaleFactor(0.65)
                Text(date.number).font(AppFont.number(.title2,weight:.bold)).foregroundStyle(.primary)
                    .lineLimit(1).minimumScaleFactor(0.65)
                Text(date.month).font(.caption2.weight(.medium)).foregroundStyle(.secondary)
                    .lineLimit(1).minimumScaleFactor(0.65)
            }
        }.frame(width:showsFullTime ? 58:compact ? 52:58,alignment:showsFullTime ? .leading:.center).accessibilityElement(children:.ignore)
            .accessibilityLabel(Words.date(day,lang)+(showsFullTime ? ", "+Words.get("Full time","Finale",lang):""))
    }
}
