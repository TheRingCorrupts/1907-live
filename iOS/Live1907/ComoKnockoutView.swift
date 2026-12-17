import SwiftUI

// Only confirmed Como fixtures are available in the existing snapshot.
// Do not infer opponents, winners, draws or the full competition bracket.
struct ComoKnockoutView: View {
    let matches:[Match]
    let season:String?
    @Environment(\.colorScheme) private var scheme
    @EnvironmentObject private var liveUpdates:LiveMatchUpdates
    @AppStorage("language") private var lang=InterfaceLanguage.deviceDefault
    private let stages=[["PLAYOFFS","PLAYOFF_ROUND_1","PLAYOFF_ROUND_2"],["LAST_16"],["QUARTER_FINALS"],["SEMI_FINALS"],["FINAL"]]
    private var labels:[String] {
        [Words.get("Playoffs","Spareggi",lang),Words.get("Round of 16","Ottavi di finale",lang),Words.get("Quarter-finals","Quarti di finale",lang),Words.get("Semi-finals","Semifinali",lang),Words.get("Final","Finale",lang)]
    }
    private func fixtures(_ index:Int)->[Match] {
        matches.filter { match in
            match.competition=="UEFA Champions League" &&
            (MatchdayEdition.isComo(match.home) || MatchdayEdition.isComo(match.away)) &&
            stages[index].contains(match.stage ?? "") && match.status != "CANCELLED"
        }.map{liveUpdates.resolved($0)}.sorted{($0.date,$0.time,$0.id)<($1.date,$1.time,$1.id)}
    }
    private func opponent(_ match:Match)->String {
        MatchdayEdition.isComo(match.home) ? match.away : match.home
    }
    // A one-leg score or an incomplete tie must not be presented as an aggregate.
    private func aggregate(_ legs:[Match])->String? {
        guard legs.count==2,let first=legs.first,let last=legs.last,
              opponent(first)==opponent(last),
              MatchdayEdition.isComo(first.home) != MatchdayEdition.isComo(last.home),
              legs.allSatisfy({$0.status=="FINISHED" && $0.homeScore != nil && $0.awayScore != nil}) else{return nil}
        let como=legs.reduce(0){$0+(MatchdayEdition.isComo($1.home) ? ($1.homeScore ?? 0):($1.awayScore ?? 0))}
        let other=legs.reduce(0){$0+(MatchdayEdition.isComo($1.home) ? ($1.awayScore ?? 0):($1.homeScore ?? 0))}
        return "\(como):\(other)"
    }
    var body:some View {
        let groups=stages.indices.map{fixtures($0)}
        let current=groups.lastIndex(where:{ !$0.isEmpty })
        VStack(alignment:.leading,spacing:12) {
            VStack(spacing:0) {
                VStack(alignment:.leading,spacing:10) {
                    HStack {
                        Text("UEFA CHAMPIONS LEAGUE").font(MatchdayEdition.eyebrow).tracking(1)
                        Spacer()
                        if let season {Text(season).font(.caption2).foregroundStyle(MatchdayEdition.onBlueSecondary)}
                    }
                    Rectangle().fill(.white.opacity(0.23)).frame(height:1)
                    Text(current.map{labels[$0].uppercased()} ?? Words.get("Knockout phase","Fase finale",lang).uppercased()).font(MatchdayEdition.eyebrow).tracking(1).foregroundStyle(MatchdayEdition.onBlueSecondary)
                    if let current,let first=groups[current].first {
                        HStack(alignment:.center,spacing:12) {
                            VStack(alignment:.leading,spacing:3) {
                                Text("COMO").font(.largeTitle.weight(.black)).tracking(-1)
                                Text(Words.team(opponent(first),lang)).font(.title3.weight(.semibold)).foregroundStyle(MatchdayEdition.onBlueSecondary)
                            }.frame(maxWidth:.infinity,alignment:.leading)
                            if let total=aggregate(groups[current]) {
                                VStack(alignment:.trailing,spacing:3) {
                                    Text(total).font(.system(size:44,weight:.black)).monospacedDigit().minimumScaleFactor(0.5).lineLimit(1)
                                    Text(Words.get("Aggregate","Totale",lang)).font(.caption2).foregroundStyle(MatchdayEdition.onBlueSecondary)
                                }
                            }
                        }
                    } else {
                        Text("COMO 1907").font(.largeTitle.weight(.black)).tracking(-1)
                        Text(Words.get("No confirmed knockout fixtures","Nessuna partita della fase finale confermata",lang)).font(.subheadline).foregroundStyle(MatchdayEdition.onBlueSecondary)
                    }
                    HStack(alignment:.bottom,spacing:3) {
                        ForEach(stages.indices,id:\.self) { index in
                            VStack(alignment:.leading,spacing:5) {
                                Rectangle().fill(current==index ? Color.white: !groups[index].isEmpty ? Color.white.opacity(0.65):Color.white.opacity(0.22))
                                    .frame(height:current==index ? 16:6)
                                Text(labels[index]).font(.system(size:9,weight:current==index ? .bold:.medium)).lineLimit(2).minimumScaleFactor(0.7)
                            }.frame(maxWidth:.infinity,alignment:.leading)
                        }
                    }.accessibilityHidden(true)
                }.padding(.horizontal,18).padding(.vertical,14)
                    .frame(maxWidth:.infinity,alignment:.leading).background{EditionBackdrop(watermark:"1907")}
                HStack {
                    Text(Words.get("Como's European campaign","Il percorso europeo del Como",lang)).font(.caption.weight(.semibold))
                    Spacer()
                }.padding(.horizontal,18).padding(.vertical,9).background(MatchdayEdition.signatureFooter)
            }.foregroundStyle(.white).padding(.horizontal,-18)
            ForEach(stages.indices,id:\.self) { index in
                if !groups[index].isEmpty {
                    EditionSectionLabel(title:labels[index])
                    ForEach(groups[index]) { match in
                        MatchRow(match:match)
                        Divider()
                    }
                }
            }
            Text(Words.get("Full competition bracket not available","Tabellone completo non disponibile",lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
        }
    }
}
