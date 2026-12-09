import SwiftUI

enum ClubArchiveLabels {
    static func text(_ key: String, _ language: String) -> String {
        let labels: [String:[String]] = [
            "club":["The Club","Il Club","Le Club","El Club","Der Verein","Klub"],
            "about":["About Como","Il Como","À propos de Como","Sobre el Como","Über Como","Tentang Como"],
            "intro":["A football club, a city, a history.","Una squadra, una città, una storia.","Un club, une ville, une histoire.","Un club, una ciudad, una historia.","Ein Verein, eine Stadt, eine Geschichte.","Satu klub, satu kota, satu sejarah."],
            "exploreIntro":["Discover the origins, people and moments that shaped Como.","Scopri le origini, i protagonisti e i momenti che hanno scritto la storia del Como.","Découvrez les origines, les figures et les moments qui ont marqué Como.","Descubre los orígenes, protagonistas y momentos que marcaron al Como.","Entdecke die Ursprünge, Menschen und Momente, die Como geprägt haben.","Temukan asal-usul, tokoh, dan momen yang membentuk sejarah Como."],
            "since":["Since 1907","Dal 1907","Depuis 1907","Desde 1907","Seit 1907","Sejak 1907"],
            "origins":["Origins","Origini","Origines","Orígenes","Ursprünge","Asal-usul"],
            "archive":["Club Archive","Archivio storico","Archives du club","Archivo del club","Vereinsarchiv","Arsip klub"],
            "people":["Notable figures","Protagonisti","Personnalités","Figuras destacadas","Persönlichkeiten","Tokoh penting"],
            "stadium":["Sinigaglia","Sinigaglia","Sinigaglia","Sinigaglia","Sinigaglia","Sinigaglia"],
            "honours":["Milestones & honours","Traguardi e trofei","Jalons et palmarès","Hitos y palmarés","Meilensteine und Erfolge","Pencapaian dan gelar"],
            "matches":["Memorable matches","Partite memorabili","Matchs mémorables","Partidos memorables","Denkwürdige Spiele","Laga bersejarah"],
            "culture":["Supporter culture","Cultura del tifo","Culture des supporters","Cultura de la afición","Fankultur","Budaya suporter"],
            "women":["Women's football","Calcio femminile","Football féminin","Fútbol femenino","Frauenfußball","Sepak bola putri"],
            "all":["All stories","Tutte le storie","Toutes les histoires","Todas las historias","Alle Geschichten","Semua cerita"],
            "saved":["Saved","Salvati","Enregistrés","Guardados","Gespeichert","Tersimpan"],
            "save":["Save story","Salva storia","Enregistrer","Guardar historia","Speichern","Simpan cerita"],
            "unsave":["Remove saved story","Rimuovi dai salvati","Retirer des favoris","Quitar de guardados","Nicht mehr speichern","Hapus dari simpanan"],
            "today":["On This Day","Accadde oggi","Ce jour-là","Tal día como hoy","An diesem Tag","Hari ini dalam sejarah"],
            "fact":["Did You Know?","Lo sapevi?","Le saviez-vous ?","¿Sabías que…?","Schon gewusst?","Tahukah kamu?"],
            "browse":["Explore the archive","Esplora l'archivio","Explorer les archives","Explorar el archivo","Archiv erkunden","Jelajahi arsip"],
            "source":["Sources","Fonti","Sources","Fuentes","Quellen","Sumber"],
            "search":["Search history","Cerca nella storia","Rechercher","Buscar en la historia","Geschichte durchsuchen","Cari sejarah"],
            "empty":["No stories found.","Nessuna storia trovata.","Aucune histoire trouvée.","No se encontraron historias.","Keine Geschichten gefunden.","Tidak ada cerita ditemukan."],
            "independent":["Independent editorial content by 1907+. Not affiliated with Como 1907.","Contenuti editoriali indipendenti di 1907+. Non affiliato al Como 1907.","Contenu éditorial indépendant de 1907+. Non affilié à Como 1907.","Contenido editorial independiente de 1907+. Sin afiliación al Como 1907.","Unabhängige redaktionelle Inhalte von 1907+. Nicht mit Como 1907 verbunden.","Konten editorial independen 1907+. Tidak berafiliasi dengan Como 1907."],
            "offline":["Available offline","Disponibile offline","Disponible hors ligne","Disponible sin conexión","Offline verfügbar","Tersedia offline"],
            "past":["From the archive","Dall'archivio","Dans les archives","Del archivo","Aus dem Archiv","Dari arsip"],
            "close":["Done","Fine","Terminé","Listo","Fertig","Selesai"],
            "privacy":["Privacy","Privacy","Confidentialité","Privacidad","Datenschutz","Privasi"],
            "terms":["Terms of use","Condizioni d'uso","Conditions d'utilisation","Condiciones de uso","Nutzungsbedingungen","Ketentuan penggunaan"],
            "credits":["Sources & credits","Fonti e crediti","Sources et crédits","Fuentes y créditos","Quellen und Nachweise","Sumber dan kredit"],
            "support":["Support","Assistenza","Assistance","Ayuda","Support","Bantuan"],
            "localData":["Local data","Dati locali","Données locales","Datos locales","Lokale Daten","Data lokal"],
            "clearTranslations":["Clear saved headline translations","Cancella le traduzioni dei titoli salvate","Effacer les traductions de titres enregistrées","Borrar traducciones de titulares guardadas","Gespeicherte Schlagzeilenübersetzungen löschen","Hapus terjemahan judul tersimpan"],
            "clearBookmarks":["Clear saved stories","Cancella le storie salvate","Effacer les histoires enregistrées","Borrar historias guardadas","Gespeicherte Geschichten löschen","Hapus cerita tersimpan"],
            "clear":["Clear","Cancella","Effacer","Borrar","Löschen","Hapus"],
            "cancel":["Cancel","Annulla","Annuler","Cancelar","Abbrechen","Batal"],
            "localInfo":["Saved stories and headline translations are stored on this device. Clearing them does not remove football data or change preferences.","Storie salvate e traduzioni dei titoli sono conservate sul dispositivo. La cancellazione non rimuove i dati calcistici né cambia le preferenze.","Les histoires et traductions de titres sont stockées sur cet appareil. Leur suppression ne modifie ni les données footballistiques ni les préférences.","Las historias y traducciones de titulares se guardan en este dispositivo. Borrarlas no elimina los datos de fútbol ni cambia las preferencias.","Geschichten und Schlagzeilenübersetzungen werden auf diesem Gerät gespeichert. Das Löschen verändert weder Fußballdaten noch Einstellungen.","Cerita dan terjemahan judul disimpan di perangkat ini. Menghapusnya tidak menghilangkan data sepak bola atau mengubah preferensi."],
            "aboutText":["Founded in 1907, Como is an Italian football club with deep roots in its city and the Sinigaglia stadium. Its story spans success, setbacks and renewal. This independent archive brings together selected moments from the men's and women's teams, with sources for further reading.","Fondato nel 1907, il Como è una società calcistica italiana legata alla città e allo stadio Sinigaglia. La sua storia attraversa successi, difficoltà e ripartenze. Questo archivio indipendente raccoglie momenti delle squadre maschile e femminile, con fonti per approfondire.","Fondé en 1907, Como est un club italien profondément lié à sa ville et au stade Sinigaglia. Son histoire mêle succès, difficultés et renouveau. Ces archives indépendantes présentent des moments des équipes masculine et féminine, avec des sources pour approfondir.","Fundado en 1907, el Como es un club italiano arraigado en su ciudad y en el estadio Sinigaglia. Su historia reúne éxitos, dificultades y nuevos comienzos. Este archivo independiente recoge momentos de los equipos masculino y femenino, con fuentes para ampliar información.","Como wurde 1907 gegründet und ist eng mit seiner Stadt und dem Sinigaglia-Stadion verbunden. Seine Geschichte umfasst Erfolge, Rückschläge und Neuanfänge. Dieses unabhängige Archiv sammelt ausgewählte Momente der Männer- und Frauenmannschaften mit weiterführenden Quellen.","Didirikan pada 1907, Como adalah klub sepak bola Italia yang erat terkait dengan kota dan Stadion Sinigaglia. Sejarahnya mencakup keberhasilan, kesulitan, dan kebangkitan. Arsip independen ini memuat momen pilihan tim putra dan putri dengan sumber untuk bacaan lanjutan."]
        ]
        let index = InterfaceLanguage.codes.firstIndex(of: language) ?? 0
        return labels[key]?[index] ?? key
    }
    static let categories = ["origins","stadium","people","honours","matches","culture","women"]
    static func symbol(_ key: String) -> String {
        switch key {
        case "origins": return "clock.arrow.circlepath"
        case "stadium": return "sportscourt"
        case "people": return "person.2"
        case "honours": return "trophy"
        case "matches": return "soccerball"
        case "women": return "figure.run"
        case "culture": return "flag"
        case "saved": return "bookmark"
        default: return "books.vertical"
        }
    }
}

struct ArchiveStoryRow: View {
    let entry: ClubArchiveEntry
    @AppStorage("language") private var lang = "en"
    @Environment(\.colorScheme) private var scheme
    var body: some View {
        HStack(alignment: .center, spacing: 12) {
            Text(String(entry.year))
                .font(AppFont.font(.headline,weight:.semibold)).monospacedDigit()
                .foregroundStyle(Heritage.controlText(scheme))
                .frame(minWidth: 48, alignment: .leading)
            VStack(alignment: .leading, spacing: 4) {
                Text(ClubArchiveLabels.text(entry.category,lang)).font(AppFont.font(.caption2)).foregroundStyle(.secondary)
                Text(entry.title(lang)).font(AppFont.font(.subheadline,weight:.semibold)).foregroundStyle(.primary)
            }
            Spacer(minLength: 4)
            Image(systemName:"chevron.right").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
        }.padding(.vertical,8).frame(minHeight:44).contentShape(Rectangle())
        .accessibilityElement(children:.combine)
    }
}

struct ClubArchiveReader: View {
    let entry: ClubArchiveEntry
    @AppStorage("language") private var lang = "en"
    @AppStorage("clubArchiveSaved") private var saved = ""
    @Environment(\.colorScheme) private var scheme
    private var isSaved: Bool { saved.split(separator:",").contains(Substring(entry.id)) }
    private func toggleSaved() {
        var ids = Set(saved.split(separator:",").map(String.init))
        if ids.contains(entry.id) { ids.remove(entry.id) } else { ids.insert(entry.id) }
        saved = ids.sorted().joined(separator:",")
    }
    var body: some View {
        ScrollView {
            VStack(alignment:.leading,spacing:18) {
                VStack(alignment:.leading,spacing:8) {
                    Label(ClubArchiveLabels.text(entry.category,lang),systemImage:ClubArchiveLabels.symbol(entry.category))
                        .font(AppFont.font(.caption,weight:.semibold)).foregroundStyle(Heritage.controlText(scheme))
                    Text(String(entry.year)).font(AppFont.font(.largeTitle,weight:.bold)).monospacedDigit().foregroundStyle(Heritage.controlText(scheme))
                    Text(entry.title(lang)).font(AppFont.font(.largeTitle,weight:.semibold)).accessibilityAddTraits(.isHeader)
                    Label(ClubArchiveLabels.text("offline",lang),systemImage:"checkmark.circle").font(AppFont.font(.caption)).foregroundStyle(.secondary)
                }
                Divider()
                ForEach(Array(entry.body(lang).components(separatedBy:"\n\n").enumerated()),id:\.offset) { pair in
                    Text(pair.element).font(AppFont.font(.body)).lineSpacing(6).fixedSize(horizontal:false,vertical:true)
                }
                Divider()
                Text(ClubArchiveLabels.text("source",lang)).font(AppFont.font(.headline)).accessibilityAddTraits(.isHeader)
                ForEach(entry.sources,id:\.self) { source in
                    Link(destination:source.url) {
                        HStack(alignment:.top) {
                            Text(source.name).font(AppFont.font(.subheadline,weight:.medium))
                            Spacer()
                            Image(systemName:"arrow.up.right").font(.caption)
                        }.foregroundStyle(Heritage.controlText(scheme)).frame(minHeight:44,alignment:.leading)
                    }
                }
                Text(ClubArchiveLabels.text("independent",lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
            }.frame(maxWidth:680,alignment:.leading).padding(20).frame(maxWidth:.infinity)
        }
        .background((scheme == .dark ? Heritage.night : Heritage.ivory).ignoresSafeArea())
        .navigationTitle(ClubArchiveLabels.text("archive",lang))
        .navigationBarTitleDisplayMode(.inline).toolbar(.visible,for:.navigationBar)
        .toolbar {
            ToolbarItem(placement:.topBarTrailing) {
                Button(action:toggleSaved) { Image(systemName:isSaved ? "bookmark.fill" : "bookmark") }
                    .accessibilityLabel(ClubArchiveLabels.text(isSaved ? "unsave" : "save",lang))
            }
        }
    }
}

struct ClubArchiveLibrary: View {
    let initialCategory: String
    @AppStorage("language") private var lang = "en"
    @AppStorage("clubArchiveSaved") private var saved = ""
    @Environment(\.colorScheme) private var scheme
    @State private var category: String
    @State private var query = ""
    init(initialCategory: String = "all") {
        self.initialCategory = initialCategory
        _category = State(initialValue:initialCategory)
    }
    private var filtered: [ClubArchiveEntry] {
        let ids = Set(saved.split(separator:",").map(String.init))
        let search = query.trimmingCharacters(in:.whitespacesAndNewlines)
        return ClubArchive.entries.filter { entry in
            let matchesCategory = category == "all" || (category == "saved" ? ids.contains(entry.id) : entry.category == category)
            let matchesQuery = search.isEmpty || entry.title(lang).localizedCaseInsensitiveContains(search) || entry.body(lang).localizedCaseInsensitiveContains(search) || String(entry.year).contains(search)
            return matchesCategory && matchesQuery
        }
    }
    var body: some View {
        ScrollView {
            VStack(alignment:.leading,spacing:14) {
                EditionTitle(title:ClubArchiveLabels.text(initialCategory == "all" ? "archive" : initialCategory,lang))
                TextField(ClubArchiveLabels.text("search",lang),text:$query)
                    .font(AppFont.font(.body)).padding(12)
                    .background(Heritage.controlSurface(scheme),in:RoundedRectangle(cornerRadius:10))
                ScrollView(.horizontal,showsIndicators:false) {
                    HStack(spacing:8) {
                        ForEach(["all","saved"]+ClubArchiveLabels.categories,id:\.self) { item in
                            Button { category = item } label: {
                                Text(ClubArchiveLabels.text(item,lang)).font(AppFont.font(.caption,weight:.semibold))
                                    .padding(.horizontal,12).frame(minHeight:44)
                                    .foregroundStyle(category == item ? Heritage.controlText(scheme) : Color.primary)
                                    .background(category == item ? Heritage.selectedControl(scheme) : Heritage.controlSurface(scheme),in:Capsule())
                            }.buttonStyle(.plain).accessibilityAddTraits(category == item ? [.isSelected] : [])
                        }
                    }
                }
                if filtered.isEmpty {
                    Text(ClubArchiveLabels.text("empty",lang)).foregroundStyle(.secondary).padding(.vertical,24)
                } else {
                    Surface {
                        LazyVStack(spacing:0) {
                            ForEach(filtered) { entry in
                                NavigationLink(destination:ClubArchiveReader(entry:entry)) { ArchiveStoryRow(entry:entry) }.buttonStyle(.plain)
                                if entry.id != filtered.last?.id { Divider() }
                            }
                        }
                    }
                }
                Label(ClubArchiveLabels.text("offline",lang),systemImage:"checkmark.circle").font(AppFont.font(.caption)).foregroundStyle(.secondary)
            }.frame(maxWidth:760,alignment:.leading).padding(18).frame(maxWidth:.infinity)
        }
        .background((scheme == .dark ? Heritage.night : Heritage.ivory).ignoresSafeArea())
        .navigationTitle(ClubArchiveLabels.text("archive",lang)).navigationBarTitleDisplayMode(.inline)
        .toolbar(.visible,for:.navigationBar).scrollDismissesKeyboard(.interactively)
    }
}

struct ClubArchiveHomeCards: View {
    @AppStorage("language") private var lang = "en"
    @Environment(\.colorScheme) private var scheme
    @State private var selected: ClubArchiveEntry?
    @State private var showLibrary = false
    var body: some View {
        TimelineView(.everyMinute) { context in
            if !ClubArchive.entries.isEmpty {
                VStack(alignment:.leading,spacing:10) {
                    ForEach(ClubArchive.anniversaries(in:ClubArchive.entries,now:context.date)) { entry in
                        feature(entry,key:"today",icon:"calendar")
                    }
                    if let fact = ClubArchive.fact(in:ClubArchive.entries,now:context.date) {
                        feature(fact,key:"fact",icon:"lightbulb")
                    }
                    Button { showLibrary = true } label: {
                        HStack {
                            Text(ClubArchiveLabels.text("browse",lang)).font(AppFont.font(.subheadline,weight:.semibold))
                            Spacer()
                            Image(systemName:"chevron.right").font(.caption.weight(.semibold))
                        }.foregroundStyle(Heritage.controlText(scheme)).frame(minHeight:44)
                    }.buttonStyle(.plain)
                }
            }
        }
        .sheet(item:$selected) { entry in
            ArchiveModal { ClubArchiveReader(entry:entry) }
                .presentationDragIndicator(.visible)
        }
        .sheet(isPresented:$showLibrary) {
            ArchiveModal { ClubArchiveLibrary() }
                .presentationDragIndicator(.visible)
        }
    }
    private func feature(_ entry:ClubArchiveEntry,key:String,icon:String) -> some View {
        let dark=scheme == .dark
        let paper=Heritage.rgb(key == "today" ? (dark ? 0x192A46:0xA8CBFF):(dark ? 0x302543:0xD3BFFF))
        let ink=Heritage.rgb(key == "today" ? (dark ? 0x83AFFF:0x123F91):(dark ? 0xC4A0FF:0x4C278C))
        return Button { selected = entry } label: {
            VStack(alignment:.leading,spacing:8) {
                Label(ClubArchiveLabels.text(key,lang),systemImage:icon)
                    .font(AppFont.font(.caption,weight:.semibold)).foregroundStyle(ink)
                HStack(alignment:.top,spacing:12) {
                    Text(String(entry.year)).font(AppFont.number(.title2,weight:.bold)).monospacedDigit().foregroundStyle(ink)
                    VStack(alignment:.leading,spacing:5) {
                        Text(entry.title(lang)).font(MatchdayEdition.rowTitle).foregroundStyle(.primary)
                        Text(entry.body(lang)).font(MatchdayEdition.metadata).foregroundStyle(Color.primary.opacity(0.82)).lineLimit(3)
                    }
                    Spacer(minLength:2)
                    Image(systemName:"chevron.right").font(.caption.weight(.semibold)).foregroundStyle(ink)
                }
            }.frame(maxWidth:.infinity,alignment:.leading).padding(12)
            .background {
                paper.overlay(alignment:.trailing) {
                    Text(String(entry.year)).font(.system(size:72,weight:.black))
                        .foregroundStyle(ink.opacity(0.055)).rotationEffect(.degrees(-8))
                        .accessibilityHidden(true).allowsHitTesting(false)
                }
            }.clipped()
        }.buttonStyle(DashboardPressStyle())
    }
}

struct TheClubView: View {
    @AppStorage("language") private var lang = "en"
    @Environment(\.colorScheme) private var scheme
    var body: some View {
        ScrollView {
            VStack(alignment:.leading,spacing:10) {
                VStack(alignment:.leading,spacing:9) {
                    Text(ClubArchiveLabels.text("since",lang).uppercased()).font(MatchdayEdition.eyebrow).tracking(1.5).foregroundStyle(MatchdayEdition.onBlueSecondary)
                    Text("Como 1907").font(.largeTitle.weight(.black)).tracking(-1).foregroundStyle(.white)
                    Text(ClubArchiveLabels.text("intro",lang)).font(MatchdayEdition.headline).foregroundStyle(.white)
                    Text(ClubArchiveLabels.text("exploreIntro",lang)).font(.subheadline).foregroundStyle(MatchdayEdition.onBlueSecondary)
                    NavigationLink(destination:ClubArchiveLibrary()) {
                        HStack {
                            Text(ClubArchiveLabels.text("browse",lang)).font(MatchdayEdition.rowTitle)
                            Spacer()
                            Image(systemName:"arrow.up.right").font(.caption.weight(.bold))
                        }.foregroundStyle(.white).frame(minHeight:44).contentShape(Rectangle())
                    }.buttonStyle(.plain)
                }.frame(maxWidth:.infinity,alignment:.leading).padding(18)
                    .background {EditionBackdrop(watermark:"1907")}.padding(.horizontal,-18)
                ClubArchiveHomeCards()
                EditionSectionLabel(title:ClubArchiveLabels.text("archive",lang))
                VStack(spacing:0) {
                    VStack(spacing:0) {
                        ForEach(["archive","origins","honours","people","stadium","matches","culture","women","saved"],id:\.self) { key in
                            NavigationLink(destination:ClubArchiveLibrary(initialCategory:key == "archive" ? "all" : key)) {
                                HStack(spacing:12) {
                                    Image(systemName:ClubArchiveLabels.symbol(key)).font(.title3).foregroundStyle(Heritage.controlText(scheme)).frame(width:30)
                                    Text(ClubArchiveLabels.text(key,lang)).font(AppFont.font(.subheadline,weight:.semibold)).foregroundStyle(.primary)
                                    Spacer()
                                    Image(systemName:"chevron.right").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                                }.frame(minHeight:48).contentShape(Rectangle())
                            }.buttonStyle(.plain)
                            if key != "saved" { Divider() }
                        }
                    }
                }
                Text(ClubArchiveLabels.text("independent",lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
            }.frame(maxWidth:760,alignment:.leading).padding(18).frame(maxWidth:.infinity)
        }
        .background((scheme == .dark ? Heritage.night : Heritage.ivory).ignoresSafeArea())
        .navigationTitle("Como 1907").navigationBarTitleDisplayMode(.inline)
        .toolbar(.visible,for:.navigationBar)
    }
}

struct ClubArchiveMatchLinks: View {
    let match: Match
    @AppStorage("language") private var lang = "en"
    @State private var selected: ClubArchiveEntry?
    private var related: [ClubArchiveEntry] {
        guard match.home == "Como" || match.away == "Como" else { return [] }
        let opponent = match.home == "Como" ? match.away : match.home
        return ClubArchive.related(in:ClubArchive.entries,opponent:opponent,women:match.competition.localizedCaseInsensitiveContains("women") || match.competition.localizedCaseInsensitiveContains("femminile"))
    }
    var body: some View {
        if !related.isEmpty {
            VStack(alignment:.leading,spacing:6) {
                Text(ClubArchiveLabels.text("past",lang)).font(AppFont.font(.headline))
                Surface {
                    VStack(spacing:0) {
                        ForEach(related) { entry in
                            Button { selected=entry } label: { ArchiveStoryRow(entry:entry) }.buttonStyle(.plain)
                            if entry.id != related.last?.id { Divider() }
                        }
                    }
                }
            }.sheet(item:$selected) { entry in ArchiveModal { ClubArchiveReader(entry:entry) } }
        }
    }
}

private struct ArchiveModal<Content: View>: View {
    @Environment(\.dismiss) private var dismiss
    @AppStorage("language") private var lang = "en"
    @ViewBuilder let content: Content
    var body: some View {
        NavigationStack {
            content.toolbar {
                ToolbarItem(placement:.topBarLeading) {
                    Button(ClubArchiveLabels.text("close",lang)) { dismiss() }
                }
            }
        }
    }
}

struct ArchiveLocalDataView: View {
    @EnvironmentObject private var translations: NewsTranslationStore
    @AppStorage("language") private var lang = "en"
    @AppStorage("clubArchiveSaved") private var saved = ""
    @State private var clearTranslations = false
    @State private var clearBookmarks = false
    var body: some View {
        List {
            Section {
                Text(ClubArchiveLabels.text("localInfo",lang)).font(AppFont.font(.subheadline)).foregroundStyle(.secondary)
                Button(ClubArchiveLabels.text("clearTranslations",lang),role:.destructive) { clearTranslations=true }
                Button(ClubArchiveLabels.text("clearBookmarks",lang),role:.destructive) { clearBookmarks=true }
            }
        }
        .navigationTitle(ClubArchiveLabels.text("localData",lang))
        .navigationBarTitleDisplayMode(.inline).toolbar(.visible,for:.navigationBar)
        .confirmationDialog(ClubArchiveLabels.text("clearTranslations",lang),isPresented:$clearTranslations,titleVisibility:.visible) {
            Button(ClubArchiveLabels.text("clear",lang),role:.destructive) { translations.clearLocalTranslations() }
            Button(ClubArchiveLabels.text("cancel",lang),role:.cancel) {}
        }
        .confirmationDialog(ClubArchiveLabels.text("clearBookmarks",lang),isPresented:$clearBookmarks,titleVisibility:.visible) {
            Button(ClubArchiveLabels.text("clear",lang),role:.destructive) { saved="" }
            Button(ClubArchiveLabels.text("cancel",lang),role:.cancel) {}
        }
    }
}
