import SwiftUI

struct LiveObservation:Equatable,Codable {
    let status:String
    let home:Int?
    let away:Int?
    let minute:Int?
    let checked:Date
    let updated:Date?
    var source:String = "Football-Data.org"
    var stale:Bool = false
    var clock:String? = nil
    static func key(_ match:Match)->String {match.competition+"|"+match.date+"|"+match.home+"|"+match.away}
    var isPlaying:Bool {["LIVE","IN_PLAY","PAUSED"].contains(status)}
    var isConfirmedFinal:Bool {status=="FINISHED" && !stale && home.map{$0>=0}==true && away.map{$0>=0}==true}
    // A verified full-time score must not regress to a delayed in-play report.
    static func preferred(previous:Self?,incoming:Self)->Self {
        guard let previous else{return incoming}
        if previous.isConfirmedFinal {return previous}
        if incoming.isConfirmedFinal {return incoming}
        if previous.source=="PitchAPI" && incoming.source != "PitchAPI" {return previous}
        if let old=previous.updated,let new=incoming.updated,new<old {return previous}
        return incoming
    }
    func awaitingFinal(kickoff:Date?,now:Date)->Bool {
        guard isPlaying,let kickoff,now.timeIntervalSince(kickoff)>=125*60 else{return false}
        return source != "PitchAPI" || stale || now.timeIntervalSince(checked)>180 || now.timeIntervalSince(updated ?? .distantPast)>90
    }
    func presentation(kickoff:Date?,now:Date=Date())->Self {
        guard awaitingFinal(kickoff:kickoff,now:now) else{return self}
        return Self(status:"AWAITING_FINAL",home:home,away:away,minute:nil,checked:checked,updated:updated,source:source,stale:stale,clock:nil)
    }
    // PitchAPI supplies minutes, not exact elapsed seconds. Advance by at most
    // one explicitly estimated minute during a fresh observation, never across
    // a regulation boundary, during added time, or from the delayed fallback.
    func displayMinute(at now:Date)->String? {
        let reported=clock ?? minute.map{"\($0)′"}
        guard ["LIVE","IN_PLAY"].contains(status),source=="PitchAPI",!stale,
              let updated,let minute,(1...89).contains(minute),minute != 45,
              let reported,!reported.contains("+"),
              now.timeIntervalSince(checked)<=90 else{return reported}
        let elapsed=now.timeIntervalSince(updated)
        guard elapsed>=60,elapsed<=90 else{return reported}
        return "≈\(minute+1)′"
    }
    func isOutdated(at now:Date)->Bool {
        stale || now.timeIntervalSince(checked)>180 ||
        (source=="PitchAPI" && isPlaying && now.timeIntervalSince(updated ?? .distantPast)>90)
    }
    var score:String? {
        guard let home,let away else{return nil}
        return "\(home) – \(away)"
    }
    static func make(status:String,home:Int?,away:Int?,minute:Int?,checked:Date,updated:String?)->Self? {
        guard ["LIVE","IN_PLAY","PAUSED","FINISHED","SUSPENDED","POSTPONED","CANCELLED"].contains(status) else{return nil}
        let valid=home.map{$0>=0}==true && away.map{$0>=0}==true
        if status=="FINISHED" && !valid{return nil}
        return Self(status:status,home:valid ? home:nil,away:valid ? away:nil,minute:minute.flatMap{(0...150).contains($0) ? $0:nil},checked:checked,updated:updated.flatMap{ISO8601DateFormatter().date(from:$0)})
    }
}
enum MatchdaySelection {
    static let pendingLimit:TimeInterval=6*3600
    static func eligible(score:String?,status:String?,observationStatus:String?=nil)->Bool {
        score==nil && !["FINISHED","POSTPONED","SUSPENDED","CANCELLED","AWARDED"].contains(status ?? "") &&
        !["FINISHED","POSTPONED","SUSPENDED","CANCELLED"].contains(observationStatus ?? "")
    }
    static func pending(kickoff:Date?,now:Date,score:String?,status:String?,observationStatus:String?=nil)->Bool {
        guard eligible(score:score,status:status,observationStatus:observationStatus),let kickoff else{return false}
        let elapsed=now.timeIntervalSince(kickoff)
        return elapsed>=0 && elapsed<pendingLimit
    }
}
struct MatchGoal:Hashable {
    let player:String
    let minute:Int
    let added:Int
    let side:String
    let type:String
    var minuteLabel:String {String(minute)+(added>0 ? "+"+String(added):"")+"′"}
    static func validated(_ goals:[Self],home:Int,away:Int)->[Self]? {
        guard home>=0,away>=0,home<=30,away<=30 else{return nil}
        let unique=Array(Set(goals))
        guard unique.count==home+away,
              unique.allSatisfy({!$0.player.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty &&
                (0...150).contains($0.minute) && (0...30).contains($0.added) &&
                ["home","away"].contains($0.side) && ["goal","penalty","own_goal"].contains($0.type)}) else{return nil}
        // Own-goal side semantics can differ across feeds; do not infer team
        // attribution. Render a neutral chronological list for such a match.
        if !unique.contains(where:{$0.type=="own_goal"}) {
            guard unique.filter({$0.side=="home"}).count==home,
                  unique.filter({$0.side=="away"}).count==away else{return nil}
        }
        return unique.sorted{($0.minute,$0.added,$0.player)<($1.minute,$1.added,$1.player)}
    }
}

struct MatchdayPreview {
    let now:Date
    let observation:LiveObservation?
    let goals:[MatchGoal]
}

@MainActor
final class LiveMatchUpdates:ObservableObject {
    private let cacheKey="1907.confirmed-finals.v1"
    @Published private(set) var observations:[String:LiveObservation]=[:]
    private struct Scorers:Equatable {
        let score:String
        let goals:[MatchGoal]
    }
    @Published private var scorerCache:[String:Scorers]=[:]
    private var scorerAttempts:[String:Date]=[:]
    private var scorerLoading=Set<String>()
    func scorers(for match:Match)->[MatchGoal] {
        let resolved=resolved(match)
        let score=observation(for:match)?.score ?? resolved.score
        guard let entry=scorerCache[LiveObservation.key(match)],entry.score==score else{return []}
        return entry.goals
    }
    func acceptScorers(_ detail:PitchDetail,for match:Match) {
        guard detail.matches(match),!detail.stale,detail.status != "not_started" else{return}
        let final=resolved(match)
        let live=observation(for:match)
        guard let home=live?.home ?? final.homeScore,let away=live?.away ?? final.awayScore,
              (0...30).contains(home),(0...30).contains(away),home+away>0 else{return}
        let events:[MatchGoal]=detail.events.compactMap{event -> MatchGoal? in
            guard ["goal","own_goal","penalty"].contains(event.type),
                  let player=event.player,let side=event.side else{return nil}
            return MatchGoal(player:player,minute:event.minute,added:event.added,side:side,type:event.type)
        }
        guard let goals=MatchGoal.validated(events,home:home,away:away) else{return}
        let key=LiveObservation.key(match)
        let entry=Scorers(score:"\(home) – \(away)",goals:goals)
        guard scorerCache[key] != entry else{return}
        if scorerCache.count>=24 && scorerCache[key]==nil {scorerCache.removeAll(keepingCapacity:true)}
        scorerCache[key]=entry
    }
    func refreshScorers(for match:Match) async {
        guard !InternalBeta.enabled else { return }
        guard ["Serie A","UEFA Champions League"].contains(match.competition),
              let kickoff=match.kickoff,Date().timeIntervalSince(kickoff)>=0,
              Date().timeIntervalSince(kickoff)<6*3600 else{return}
        let final=resolved(match),live=observation(for:match)
        guard let home=live?.home ?? final.homeScore,let away=live?.away ?? final.awayScore,
              (0...30).contains(home),(0...30).contains(away),home+away>0 else{return}
        let key=LiveObservation.key(match)
        let retryInterval:TimeInterval=30
        let attemptedRecently=scorerAttempts[key].map{Date().timeIntervalSince($0)<retryInterval} ?? false
        guard !scorerLoading.contains(key),!attemptedRecently else{return}
        if scorerAttempts.count>48 {scorerAttempts=scorerAttempts.filter{Date().timeIntervalSince($0.value)<6*3600}}
        scorerAttempts[key]=Date();scorerLoading.insert(key)
        defer {scorerLoading.remove(key)}
        let date=String(ISO8601DateFormatter().string(from:kickoff).prefix(10))
        do {
            let payload=try await WorkerFootball.fetch("pitch/details/"+date,as:PitchDetail.Payload.self)
            guard !Task.isCancelled else{scorerAttempts.removeValue(forKey:key);return}
            guard payload.provider=="PitchAPI" else{return}
            let entries=payload.matches.filter{$0.matches(match)}
            if entries.count==1,let detail=entries.first {acceptScorers(detail,for:match)}
        } catch {if Task.isCancelled {scorerAttempts.removeValue(forKey:key)}}
    }
    init() {
        guard !InternalBeta.enabled else { return }
        if let bytes=UserDefaults.standard.data(forKey:cacheKey),
           let saved=try? JSONDecoder().decode([String:LiveObservation].self,from:bytes) {
            observations=saved.filter{$0.value.isConfirmedFinal}
        }
    }
    func resolved(_ match:Match)->Match {
        guard match.score==nil,let final=observations[LiveObservation.key(match)],final.isConfirmedFinal else{return match}
        return match.withFinalScore(final)
    }
    func observation(for match:Match)->LiveObservation? {
        guard match.score==nil,let value=observations[LiveObservation.key(match)],!value.isConfirmedFinal else{return nil}
        return value.presentation(kickoff:match.kickoff)
    }
    func replace(_ values:[String:LiveObservation]) {
        let oldFinals=observations.filter{$0.value.isConfirmedFinal}
        var merged=values
        for (key,value) in oldFinals {merged[key]=value}
        let finals=merged.filter{$0.value.isConfirmedFinal}.sorted{$0.value.checked>$1.value.checked}
        for entry in finals.dropFirst(32) {merged.removeValue(forKey:entry.key)}
        let saved=merged.filter{$0.value.isConfirmedFinal}
        if oldFinals != saved,let bytes=try? JSONEncoder().encode(saved) {
            UserDefaults.standard.set(bytes,forKey:cacheKey)
        }
        if observations != merged {observations=merged}
    }
}
struct LiveMatchLabel:View {
    let observation:LiveObservation
    let lang:String
    @Environment(\.colorScheme) private var scheme
    private func label(at now:Date)->String {
        switch observation.status {
        case "PAUSED":return Words.get("Break","Intervallo",lang)
        case "FINISHED":return Words.get("Full time","Finale",lang)
        case "AWAITING_FINAL":return Words.get("Awaiting final result","In attesa del risultato finale",lang)
        case "SUSPENDED":return Words.get("Suspended","Sospesa",lang)
        case "POSTPONED":return Words.get("Postponed","Rinviata",lang)
        case "CANCELLED":return Words.get("Cancelled","Annullata",lang)
        default:return Words.get("In play","In corso",lang)+(observation.displayMinute(at:now).map{" · "+$0} ?? "")
        }
    }
    var showSource=true
    var body:some View {
        TimelineView(.periodic(from:.now,by:5)) {context in
            VStack(alignment:.center,spacing:3) {
                HStack(spacing:5) {
                    if observation.isPlaying {Circle().fill(ResultTone.color("L",scheme)).frame(width:6,height:6)}
                    Text(label(at:context.date)).font(AppFont.font(.caption,weight:.semibold))
                }.foregroundStyle(.secondary)
                if showSource {LiveSourceCaption(observation:observation,lang:lang)}
                if observation.isOutdated(at:context.date) {Text(Words.get("Last check may be stale","Ultimo controllo non recente",lang)).font(AppFont.font(.caption2)).foregroundStyle(.secondary)}

            }
        }
    }
}

struct LiveSourceCaption:View {
    let observation:LiveObservation
    let lang:String
    var onBlue=false
    var body:some View {
        Text((observation.source=="PitchAPI" ? "PitchAPI" : Words.get("Delayed · Football-Data.org","Differita · Football-Data.org",lang))+" · "+observation.checked.formatted(date:.omitted,time:.shortened))
            .font(AppFont.font(.caption2)).foregroundStyle(onBlue ? MatchdayEdition.onBlueSecondary:Color.secondary)
    }
}

struct ScoreboardLiveBadge:View {
    let observation:LiveObservation
    let lang:String
    var previewNow:Date?=nil
    var onBlue=true
    private func title(at now:Date)->String {
        switch observation.status {
        case "PAUSED":return Words.get("Break","Intervallo",lang)
        case "FINISHED":return Words.get("Full time","Finale",lang)
        case "AWAITING_FINAL":return Words.get("Awaiting final result","In attesa del risultato finale",lang)
        case "POSTPONED":return Words.get("Postponed","Rinviata",lang)
        case "SUSPENDED":return Words.get("Suspended","Sospesa",lang)
        case "CANCELLED":return Words.get("Cancelled","Annullata",lang)
        default:return Words.get("In play","In corso",lang)
        }
    }
    private func badge(at now:Date)->some View {
        VStack(alignment:.trailing,spacing:4) {
            HStack(spacing:5) {
                if observation.isPlaying && observation.status != "PAUSED" {
                    Circle().fill(observation.isOutdated(at:now) ? Color.orange:Color(red:1,green:0.38,blue:0.43)).frame(width:8,height:8)
                }
                Text(title(at:now).uppercased()).font(.caption2.weight(.bold)).multilineTextAlignment(.trailing)
            }
            if ["LIVE","IN_PLAY"].contains(observation.status),let minute=observation.displayMinute(at:now) {
                Text(minute).font(.title2.weight(.heavy)).monospacedDigit()
            }
            if observation.isOutdated(at:now) {
                Text(Words.get("Last check may be stale","Ultimo controllo non recente",lang)).font(.caption2).multilineTextAlignment(.trailing)
            }
        }.foregroundStyle(onBlue ? Color.white:Color.primary).accessibilityElement(children:.combine)
    }
    var body:some View {
        if let previewNow {badge(at:previewNow)}
        else {TimelineView(.periodic(from:.now,by:5)) {context in badge(at:context.date)}}
    }
}
struct ScoreboardGoals:View {
    let goals:[MatchGoal]
    let home:String
    let away:String
    let lang:String
    private func scorer(_ goal:MatchGoal)->String {
        let kind=goal.type=="own_goal" ? " ("+Words.get("Own goal","Autogol",lang)+")" :
            goal.type=="penalty" ? " ("+Words.get("Penalty","Rigore",lang)+")":""
        return goal.player+" "+goal.minuteLabel+kind
    }
    private func group(_ side:String,team:String)->some View {
        VStack(alignment:.leading,spacing:4) {
            Text(Words.team(team,lang).uppercased()).font(.caption2.weight(.bold)).opacity(0.8)
            ForEach(goals.filter{$0.side==side},id:\.self) {goal in
                Text(scorer(goal)).font(.caption.weight(.medium)).fixedSize(horizontal:false,vertical:true)
            }
        }.frame(maxWidth:.infinity,alignment:.leading)
    }
    var body:some View {
        if !goals.isEmpty {
            if goals.contains(where:{$0.type=="own_goal"}) {
                VStack(alignment:.leading,spacing:4) {
                    ForEach(goals,id:\.self) {goal in Text(scorer(goal)).font(.caption.weight(.medium))}
                }.frame(maxWidth:.infinity,alignment:.leading)
            } else {
                ViewThatFits(in:.horizontal) {
                    HStack(alignment:.top,spacing:12) {
                        if goals.contains(where:{$0.side=="home"}) {group("home",team:home)}
                        if goals.contains(where:{$0.side=="away"}) {group("away",team:away)}
                    }
                    VStack(alignment:.leading,spacing:8) {
                        if goals.contains(where:{$0.side=="home"}) {group("home",team:home)}
                        if goals.contains(where:{$0.side=="away"}) {group("away",team:away)}
                    }
                }
            }
        }
    }
}
