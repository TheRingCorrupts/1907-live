import SwiftUI

struct LiveObservation:Equatable {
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
@MainActor
final class LiveMatchUpdates:ObservableObject {
    @Published private(set) var observations:[String:LiveObservation]=[:]
    func observation(for match:Match)->LiveObservation? {observations[LiveObservation.key(match)]}
    func replace(_ values:[String:LiveObservation]) {
        if observations != values {observations=values}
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
                    if observation.isPlaying {Circle().fill(.red).frame(width:6,height:6)}
                    Text(label).font(AppFont.font(.caption,weight:.semibold))
                }.foregroundStyle(observation.isPlaying ? ResultTone.color("L",scheme):.secondary)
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
