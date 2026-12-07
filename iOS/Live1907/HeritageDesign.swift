import SwiftUI

enum Heritage {
    static let ink=Color(red:11/255,green:46/255,blue:75/255)
    static let actionBlue=Color(red:0/255,green:104/255,blue:232/255)
    static let ivory=Color(red:247/255,green:248/255,blue:250/255)
    static let paperSurface=Color.white
    static let lake=Color(red:69/255,green:155/255,blue:255/255)
    static let charcoalSurface=Color(red:26/255,green:31/255,blue:38/255)
    static func controlSurface(_ scheme:ColorScheme)->Color {scheme == .dark ? Color(red:34/255,green:40/255,blue:49/255):Color(red:238/255,green:242/255,blue:247/255)}
    static func selectedControl(_ scheme:ColorScheme)->Color {scheme == .dark ? Color(red:20/255,green:45/255,blue:80/255):Color(red:229/255,green:239/255,blue:255/255)}
    static func controlText(_ scheme:ColorScheme)->Color {scheme == .dark ? lake : actionBlue}
}
struct HeritageMasthead:View {
    @Environment(\.colorScheme) private var scheme
    @AppStorage("language") private var lang="en"
    let women:Binding<Bool>?
    var body:some View {
        VStack(spacing:12) {
            HStack(alignment:.center,spacing:9) {
                Crest(team:"Como",size:37)
                (Text("1907").font(AppFont.font(.title2,weight:.semibold)).foregroundColor(scheme == .dark ? .white : Heritage.ink) + Text("+").font(AppFont.font(.title2,weight:.bold)).foregroundColor(Heritage.controlText(scheme)))
                    .lineLimit(1).minimumScaleFactor(0.75)
                    .accessibilityLabel("1907 Plus")
                Spacer(minLength:6)
                if let women {
                    HStack(spacing:3) {
                        teamButton(Words.get("Men","Uomini",lang),false,women)
                        teamButton(Words.get("Women","Donne",lang),true,women)
                    }.padding(3).background(Heritage.controlSurface(scheme),in:RoundedRectangle(cornerRadius:9))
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
                .padding(.horizontal,9).frame(minHeight:32)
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
    static func matches(_ article:Article,category:String)->Bool {
        if category=="All" {return true}
        if category=="Women" {return isWomen(article)}
        let primary=topic(article)
        let tags=Set((article.feedCategories ?? [])+[primary]).subtracting(["Women","All"])
        if category=="Football" {return tags.subtracting(["Football"]).isEmpty}
        return tags.contains(category)
    }
}
