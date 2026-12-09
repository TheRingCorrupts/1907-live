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
@MainActor
final class LiveMatchUpdates:ObservableObject {
    private let cacheKey="1907.confirmed-finals.v1"
    @Published private(set) var observations:[String:LiveObservation]=[:]
    init() {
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
    private var label:String {
        switch observation.status {
        case "PAUSED":return Words.get("Break","Intervallo",lang)
        case "FINISHED":return Words.get("Full time","Finale",lang)
        case "AWAITING_FINAL":return Words.get("Awaiting final result","In attesa del risultato finale",lang)
        case "SUSPENDED":return Words.get("Suspended","Sospesa",lang)
        case "POSTPONED":return Words.get("Postponed","Rinviata",lang)
        case "CANCELLED":return Words.get("Cancelled","Annullata",lang)
        default:return Words.get("In play","In corso",lang)+(observation.clock.map{" · "+$0} ?? observation.minute.map{" · \($0)′"} ?? "")
        }
    }
    var showSource=true
    var body:some View {
        TimelineView(.periodic(from:.now,by:30)) {context in
            VStack(alignment:.center,spacing:3) {
                HStack(spacing:5) {
                    if observation.isPlaying {Circle().fill(ResultTone.color("L",scheme)).frame(width:6,height:6)}
                    Text(label).font(AppFont.font(.caption,weight:.semibold))
                }.foregroundStyle(.secondary)
                if showSource {LiveSourceCaption(observation:observation,lang:lang)}
                if observation.stale || context.date.timeIntervalSince(observation.checked)>180 || (observation.source=="PitchAPI" && observation.isPlaying && context.date.timeIntervalSince(observation.updated ?? .distantPast)>90) {Text(Words.get("Last check may be stale","Ultimo controllo non recente",lang)).font(AppFont.font(.caption2)).foregroundStyle(.secondary)}

            }
        }
    }
}

struct LiveSourceCaption:View {
    let observation:LiveObservation
    let lang:String
    var body:some View {
        Text((observation.source=="PitchAPI" ? "PitchAPI" : Words.get("Delayed · Football-Data.org","Differita · Football-Data.org",lang))+" · "+observation.checked.formatted(date:.omitted,time:.shortened))
            .font(AppFont.font(.caption2)).foregroundStyle(.secondary)
    }
}
