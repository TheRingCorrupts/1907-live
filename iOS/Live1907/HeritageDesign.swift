import SwiftUI

enum Heritage {
    static func rgb(_ hex:UInt32)->Color {
        Color(red:Double((hex >> 16) & 255)/255,green:Double((hex >> 8) & 255)/255,blue:Double(hex & 255)/255)
    }
    static let ink=rgb(0x0B2E4B)
    static let actionBlue=rgb(0x0068E8)
    static let lake=rgb(0x459BFF)
    static let ivory=rgb(0xF7F8FA)
    static let paperSurface=Color.white
    static let charcoalSurface=rgb(0x1A1F26)
    static let night=rgb(0x101317)
    static func controlSurface(_ scheme:ColorScheme)->Color {scheme == .dark ? rgb(0x222831):rgb(0xEEF2F7)}
    static func selectedControl(_ scheme:ColorScheme)->Color {scheme == .dark ? rgb(0x142D50):rgb(0xE5EFFF)}
    static func controlText(_ scheme:ColorScheme)->Color {scheme == .dark ? lake : actionBlue}
    static func teamText(_ team:String,_ scheme:ColorScheme)->Color {
        let key = team.lowercased().trimmingCharacters(in:.whitespacesAndNewlines)
        return ["como","como 1907","como 1907 femminile","como 1907 women","como women"].contains(key) ? controlText(scheme) : Color.primary
    }
    static func buttonText(_ scheme:ColorScheme)->Color {scheme == .dark ? night : .white}
    static func muted(_ scheme:ColorScheme)->Color {scheme == .dark ? rgb(0xA6AFBD):rgb(0x626D7B)}
    static func border(_ scheme:ColorScheme)->Color {scheme == .dark ? rgb(0x303844):rgb(0xDEE4EC)}
    static func europa(_ scheme:ColorScheme)->Color {scheme == .dark ? rgb(0xFFAD42):rgb(0xBC4900)}
    static func positive(_ scheme:ColorScheme)->Color {scheme == .dark ? rgb(0x39D98A):rgb(0x087F4B)}
    static func negative(_ scheme:ColorScheme)->Color {scheme == .dark ? rgb(0xFF667D):rgb(0xD01E36)}
    // Text colours remain contrast-safe; decorative indicators use brighter pigments.
    static func europaAccent(_ scheme:ColorScheme)->Color {scheme == .dark ? europa(scheme):rgb(0xFF9500)}
    static func positiveAccent(_ scheme:ColorScheme)->Color {scheme == .dark ? positive(scheme):rgb(0x28C76F)}
    static func negativeAccent(_ scheme:ColorScheme)->Color {scheme == .dark ? negative(scheme):rgb(0xFF3B30)}
    static func playoffAccent(_ scheme:ColorScheme)->Color {scheme == .dark ? playoff(scheme):rgb(0x9B73FF)}
    static func playoff(_ scheme:ColorScheme)->Color {scheme == .dark ? rgb(0xB9A1FF):rgb(0x6D49C8)}
}
struct HeritageMasthead:View {
    @Environment(\.colorScheme) private var scheme
    @AppStorage("language") private var lang="en"
    let women:Binding<Bool>?
    var body:some View {
        VStack(spacing:8) {
            HStack(alignment:.center,spacing:9) {
                Crest(team:"Como",size:34)
                (Text("1907").font(AppFont.font(.title2,weight:.semibold)).foregroundColor(scheme == .dark ? .white : Heritage.ink) + Text("+").font(AppFont.font(.title2,weight:.bold)).foregroundColor(Heritage.controlText(scheme)))
                    .lineLimit(1).minimumScaleFactor(0.75)
                    .accessibilityLabel("1907 Plus")
                Spacer(minLength:6)
                if let women {
                    HStack(spacing:3) {
                        teamButton(Words.get("Men","Uomini",lang),false,women)
                        teamButton(Words.get("Women","Donne",lang),true,women)
                    }.padding(3).background(Heritage.controlSurface(scheme),in:RoundedRectangle(cornerRadius:9))
                        .sensoryFeedback(.selection,trigger:women.wrappedValue)
                }
            }
            Divider()
        }
    }
    private func teamButton(_ label:String,_ value:Bool,_ binding:Binding<Bool>)->some View {
        Button {
            binding.wrappedValue=value
        } label:{
            Text(label).font(AppFont.font(.caption,weight:binding.wrappedValue == value ? .semibold : .regular))
                .foregroundStyle(binding.wrappedValue == value ? Heritage.controlText(scheme) : Color.secondary)
                .lineLimit(1).minimumScaleFactor(0.75)
                .padding(.horizontal,9).frame(minHeight:36)
                .background(binding.wrappedValue == value ? Heritage.selectedControl(scheme) : .clear,in:RoundedRectangle(cornerRadius:7))
                .contentShape(Rectangle())
        }.buttonStyle(.plain).accessibilityAddTraits(binding.wrappedValue == value ? [.isSelected] : [])
    }
}
struct HeritagePageTitle:View {
    let title:String
    var body:some View {Text(title).font(AppFont.font(.largeTitle,weight:.semibold)).foregroundStyle(.primary).accessibilityAddTraits(.isHeader)}
}
enum HeritageNews {
    static func isWomen(_ article:Article)->Bool {
        let text=(article.title+" "+article.titleIT+" "+(article.publisher ?? "")+" "+article.url.path+" "+article.urlIT.path).lowercased()
        return article.category=="Women" || (article.feedCategories ?? []).contains("Women") || (article.feedPublishers ?? []).contains(where:{$0.hasSuffix(" · Women")}) || text.range(of:#"\b(women(?:['’]s)?|femminil\w*|lariane)\b"#,options:.regularExpression) != nil
    }
    static func includes(_ article:Article,women:Bool)->Bool {
        if isWomen(article){return women}
        if women {return false}
        return true
    }
    static func publisherName(_ name:String?)->String {
        let source=name ?? "Como 1907"
        if source=="Como 1907 (IT)" {return "Como 1907"}
        return source.components(separatedBy:" · ").first ?? source
    }
    static func sourceNames(_ article:Article)->Set<String> {
        Set(([article.publisher].compactMap{$0}+(article.feedPublishers ?? [])).map{publisherName($0)}+[publisherName(article.publisher)])
    }
    static func topic(_ article:Article)->String {
        guard article.category=="Women" else{return article.category}
        let text=article.title+" "+article.titleIT
        let inferred=NewsCategory.classify(text,url:article.url,ignoreWomen:true)
        if inferred != "Football" {return inferred}
        let lower=text.lowercased()
        if lower.range(of:#"\b(friendly|friendlies|amichevol\w*|match|partit\w*|gara|gare|fixture\w*|kick.off|calendario|risultat\w*|victory|vittori\w*|draw|pareggi\w*|sconfitt\w*|highlights|full.time|preview|report|convocat\w*)\b"#,options:.regularExpression) != nil {return "Matchday"}
        return "Football"
    }
    static func matchingCategories(_ article:Article)->Set<String> {
        let primary=topic(article)
        let tags=Set((article.feedCategories ?? [])+[primary]).subtracting(["Women","All"])
        var result=tags.subtracting(["Football"])
        if result.isEmpty {result.insert("Football")}
        result.insert("All")
        if isWomen(article) {result.insert("Women")}
        return result
    }
    static func matches(_ article:Article,category:String)->Bool {
        matchingCategories(article).contains(category)
    }
    static func index(_ articles:[Article],categories:[String],filter:String)->([String:Int],[Article],[String:Int]) {
        var categoryCounts = Dictionary(uniqueKeysWithValues:categories.map { ($0,0) })
        var tagged = [Article]()
        var sourceCounts = [String:Int]()
        for article in articles {
            let matching = matchingCategories(article)
            for category in categories where matching.contains(category) { categoryCounts[category,default:0] += 1 }
            if matching.contains(filter) {
                tagged.append(article)
                for source in sourceNames(article) { sourceCounts[source,default:0] += 1 }
            }
        }
        return (categoryCounts,tagged,sourceCounts)
    }
}
