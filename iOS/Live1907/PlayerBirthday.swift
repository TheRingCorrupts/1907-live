import Foundation
enum PlayerBirthday {
    private static let birthDates:NSCache<NSString,NSDate> = {let c=NSCache<NSString,NSDate>();c.countLimit=512;return c}()
    static func calendar()->Calendar {
        var c=Calendar(identifier:.gregorian)
        c.timeZone=TimeZone(identifier:"Europe/Rome") ?? .current
        return c
    }
    static func date(_ raw:String?)->Date? {
        guard let raw else{return nil}
        if let cached=birthDates.object(forKey:raw as NSString){return cached as Date}
        let f=DateFormatter();f.calendar=calendar();f.locale=Locale(identifier:"en_US_POSIX");f.timeZone=calendar().timeZone;f.dateFormat="yyyy-MM-dd";f.isLenient=false
        guard let d=f.date(from:raw),f.string(from:d)==raw else{return nil}
        birthDates.setObject(d as NSDate,forKey:raw as NSString)
        return d
    }
    static func age(_ raw:String?,now:Date=Date())->Int? {
        guard let born=date(raw),born<=now else{return nil}
        let years=calendar().dateComponents([.year],from:born,to:now).year
        guard let years,(14...70).contains(years) else{return nil}
        return years
    }
    static func next(_ raw:String?,now:Date=Date())->Date? {
        guard let born=date(raw),born<=now,let years=calendar().dateComponents([.year],from:born,to:now).year,(14...70).contains(years) else{return nil}
        let c=calendar(),today=c.startOfDay(for:now),parts=c.dateComponents([.month,.day],from:born)
        if c.component(.month,from:today)==parts.month && c.component(.day,from:today)==parts.day {return today}
        return c.nextDate(after:today,matching:parts,matchingPolicy:.nextTimePreservingSmallerComponents).map{c.startOfDay(for:$0)}
    }
    static func daysUntil(_ raw:String?,now:Date=Date())->Int? {
        guard let next=next(raw,now:now) else{return nil}
        return calendar().dateComponents([.day],from:calendar().startOfDay(for:now),to:next).day
    }
    static func nextLabel(_ raw:String?,language:String)->String {
        guard let next=next(raw) else{return "—"}
        let f=DateFormatter();f.locale=InterfaceLanguage.locale(language);f.timeZone=calendar().timeZone;f.setLocalizedDateFormatFromTemplate("d MMM")
        return f.string(from:next)
    }
    static func fullLabel(_ raw:String?,language:String)->String {
        guard let born=date(raw) else{return "—"}
        let f=DateFormatter();f.locale=InterfaceLanguage.locale(language);f.timeZone=calendar().timeZone;f.setLocalizedDateFormatFromTemplate("d MMMM yyyy")
        return f.string(from:born)
    }
    static func nationality(_ profile:PlayerProfile?,language:String)->String? {
        guard let profile else{return nil}
        guard let code=profile.countryCode else{return profile.nationality}
        if code=="GB",let name=profile.nationality,name=="England" {return name}
        return InterfaceLanguage.locale(language).localizedString(forRegionCode:code) ?? profile.nationality
    }
}

extension Player {
    var ageToday: Int? { PlayerBirthday.age(profile?.birthDate) }
}
