import SwiftUI

enum Heritage {
    static let ink=Color(red:11/255,green:46/255,blue:75/255)
    static let ivory=Color(red:246/255,green:242/255,blue:232/255)
    static let paperSurface=Color(red:239/255,green:235/255,blue:226/255)
    static let lake=Color(red:134/255,green:182/255,blue:230/255)
    static let charcoalSurface=Color(red:29/255,green:29/255,blue:29/255)
}
struct HeritageMasthead:View {
    @Environment(\.colorScheme) private var scheme
    @AppStorage("language") private var lang="en"
    let women:Binding<Bool>?
    var body:some View {
        VStack(spacing:12) {
            HStack(alignment:.center,spacing:9) {
                Crest(team:"Como",size:37)
                (Text("1907 ").font(.system(.title2,design:.serif).weight(.semibold)) + Text("Live").font(.system(.title2,design:.serif).italic()))
                    .foregroundStyle(scheme == .dark ? Color.white : Heritage.ink)
                    .lineLimit(1).minimumScaleFactor(0.75)
                    .accessibilityLabel("1907 Live")
                Spacer(minLength:6)
                if let women {
                    HStack(spacing:12) {
                        teamButton(Words.get("Men","Uomini",lang),false,women)
                        teamButton(Words.get("Women","Donne",lang),true,women)
                    }
                }
            }
            Divider()
        }
    }
    private func teamButton(_ label:String,_ value:Bool,_ binding:Binding<Bool>)->some View {
        Button {
            binding.wrappedValue=value
        } label:{
            VStack(spacing:6) {
                Text(label).font(.caption.weight(binding.wrappedValue == value ? .semibold : .regular))
                    .foregroundStyle(binding.wrappedValue == value ? (scheme == .dark ? Heritage.lake : Heritage.ink) : .secondary)
                Rectangle().fill(binding.wrappedValue == value ? (scheme == .dark ? Heritage.lake : Heritage.ink) : .clear).frame(height:2)
            }.fixedSize(horizontal:true,vertical:false).padding(.vertical,8).contentShape(Rectangle())
        }.buttonStyle(.plain).accessibilityAddTraits(binding.wrappedValue == value ? [.isSelected] : [])
    }
}
struct HeritagePageTitle:View {
    let title:String
    var body:some View {Text(title).font(.system(.largeTitle,design:.serif).italic()).foregroundStyle(.primary).accessibilityAddTraits(.isHeader)}
}
enum HeritageNews {
    static func includes(_ article:Article,women:Bool)->Bool {
        let text=(article.title+" "+article.titleIT).lowercased()
        let female=article.category=="Women" || text.contains("femminile") || text.contains("como 1907 women") || text.contains("serie a women")
        if female{return women}
        if ["Club","Academy","Tickets"].contains(article.category){return true}
        return !women
    }
}
