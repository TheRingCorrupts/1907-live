import Foundation
enum PitchClient {
    struct Payload:Decodable {
        let provider:String
        let matches:[Entry]
    }
    struct Entry:Decodable {
        let competition:String
        let home:String
        let away:String
        let kickoff:String
        let status:String
        let homeScore:Int?
        let awayScore:Int?
        let minute:Int?
        let clock:String?
        let updated:String?
        let stale:Bool
        func observation()->LiveObservation? {
            guard var item=LiveObservation.make(status:status,home:homeScore,away:awayScore,minute:minute,checked:Date(),updated:updated) else{return nil}
            item.source="PitchAPI";item.stale=stale;item.clock=clock
            if let updated,let stamp=ISO8601DateFormatter().date(from:updated) ?? Self.fractional(updated) {
                item=LiveObservation(status:item.status,home:item.home,away:item.away,minute:item.minute,checked:item.checked,updated:stamp,source:item.source,stale:item.stale,clock:item.clock)
            }
            return item
        }
        static func fractional(_ raw:String)->Date? {
            let parser=ISO8601DateFormatter();parser.formatOptions=[.withInternetDateTime,.withFractionalSeconds];return parser.date(from:raw)
        }
        func matches(_ match:Match)->Bool {
            guard competition==match.competition,let stamp=ISO8601DateFormatter().date(from:kickoff) ?? Self.fractional(kickoff),let target=match.kickoff,abs(stamp.timeIntervalSince(target))<120 else{return false}
            let known:Set<String>=[match.home,match.away]
            func label(_ name:String)->String {
                WorkerFootball.label(WorkerFootball.Team(id:0,name:name,shortName:nil,crest:nil),known:known)
            }
            return label(home)==match.home && label(away)==match.away
        }
    }
}
