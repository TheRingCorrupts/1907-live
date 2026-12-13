package com.theringcorrupts.live1907

import androidx.compose.runtime.*
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle
import java.util.Locale

internal object AppStrings {
    val languages=linkedMapOf("en" to "English","it" to "Italiano","fr" to "Français","es" to "Español","de" to "Deutsch","id" to "Bahasa Indonesia")
    private val codes=languages.keys.toList()
    private val entries=mapOf(
        "translation is optional. manage it in more → local data." to listOf("Traduzione facoltativa. Gestiscila in Altro → Dati locali.","Traduction facultative. Plus → Données locales.","Traducción opcional. Más → Datos locales.","Optionale Übersetzung. Mehr → Lokale Daten.","Terjemahan opsional. Lainnya → Data lokal."),
        "publisher headline retained in its original language." to listOf("Titolo della fonte nella lingua originale.","Titre de la source dans sa langue originale.","Titular de la fuente en su idioma original.","Originalsprache der Quelle beibehalten.","Judul penerbit dalam bahasa asli."),
        "retry translation" to listOf("Riprova traduzione","Réessayer la traduction","Reintentar traducción","Übersetzung erneut versuchen","Coba lagi terjemahan"),
        "the lead story" to listOf("In primo piano","À la une","Noticia destacada","Topmeldung","Berita utama"),
        "language" to listOf("Lingua","Langue","Idioma","Sprache","Bahasa"),
        "preferences" to listOf("Preferenze","Préférences","Preferencias","Einstellungen","Preferensi"),
        "application" to listOf("Applicazione","Application","Aplicación","Anwendung","Aplikasi"),
        "about" to listOf("Informazioni","À propos","Acerca de","Über","Tentang"),
        "the club" to listOf("Il Club","Le Club","El Club","Der Verein","Klub"),
        "since 1907" to listOf("DAL 1907","DEPUIS 1907","DESDE 1907","SEIT 1907","SEJAK 1907"),
        "explore the archive" to listOf("Esplora l'archivio","Explorer les archives","Explorar el archivo","Archiv entdecken","Jelajahi arsip"),
        "a football club, a city, a history." to listOf("Una squadra, una città, una storia.","Un club, une ville, une histoire.","Un club, una ciudad, una historia.","Ein Verein, eine Stadt, eine Geschichte.","Sebuah klub, kota, dan sejarah."),
        "broadcast country" to listOf("Paese di trasmissione","Pays de diffusion","País de emisión","Übertragungsland","Negara siaran"),
        "refresh data" to listOf("Aggiorna dati","Actualiser les données","Actualizar datos","Daten aktualisieren","Perbarui data"),
        "data sources" to listOf("Fonti dei dati","Sources de données","Fuentes de datos","Datenquellen","Sumber data"),
        "local data" to listOf("Dati locali","Données locales","Datos locales","Lokale Daten","Data lokal"),
        "feedback & support" to listOf("Feedback e assistenza","Avis et assistance","Opiniones y soporte","Feedback und Hilfe","Masukan dan dukungan"),
        "privacy policy" to listOf("Informativa privacy","Confidentialité","Política de privacidad","Datenschutzerklärung","Kebijakan privasi"),
        "legal information" to listOf("Informazioni legali","Mentions légales","Información legal","Rechtliche Hinweise","Informasi hukum"),
        "credits" to listOf("Crediti","Crédits","Créditos","Mitwirkende","Kredit"),
        "official website" to listOf("Sito ufficiale","Site officiel","Sitio oficial","Offizielle Website","Situs resmi"),
        "uefa competitions" to listOf("Competizioni UEFA","Compétitions UEFA","Competiciones UEFA","UEFA-Wettbewerbe","Kompetisi UEFA"),
        "version" to listOf("Versione","Version","Versión","Version","Versi"),
        "independent supporter application" to listOf("App indipendente per tifosi","Application indépendante de supporters","Aplicación independiente de aficionados","Unabhängige Fan-App","Aplikasi suporter independen"),
        "saved stories" to listOf("Storie salvate","Récits enregistrés","Historias guardadas","Gespeicherte Geschichten","Cerita tersimpan"),
        "clear saved stories" to listOf("Cancella storie salvate","Effacer les récits enregistrés","Borrar historias guardadas","Gespeicherte Geschichten löschen","Hapus cerita tersimpan"),
        "cancel" to listOf("Annulla","Annuler","Cancelar","Abbrechen","Batal"),
        "enable google translate?" to listOf("Attivare Google Traduttore?","Activer Google Traduction ?","¿Activar Google Traductor?","Google Übersetzer aktivieren?","Aktifkan Google Terjemahan?"),
        "home" to listOf("Home","Accueil","Inicio","Startseite","Beranda"),
        "matches" to listOf("Partite","Matchs","Partidos","Spiele","Pertandingan"),
        "news" to listOf("Notizie","Actualités","Noticias","Nachrichten","Berita"),
        "squad" to listOf("Rosa","Effectif","Plantilla","Kader","Skuad"),
        "more" to listOf("Altro","Plus","Más","Mehr","Lainnya"),
        "men" to listOf("Maschile","Hommes","Masculino","Männer","Putra"),
        "women" to listOf("Femminile","Femmes","Femenino","Frauen","Putri"),
        "fixtures" to listOf("Calendario","Calendrier","Calendario","Spielplan","Jadwal"),
        "results" to listOf("Risultati","Résultats","Resultados","Ergebnisse","Hasil"),
        "standings" to listOf("Classifica","Classement","Clasificación","Tabelle","Klasemen"),
        "overview" to listOf("Panoramica","Aperçu","Resumen","Übersicht","Ringkasan"),
        "lineups" to listOf("Formazioni","Compositions","Alineaciones","Aufstellungen","Susunan pemain"),
        "statistics" to listOf("Statistiche","Statistiques","Estadísticas","Statistiken","Statistik"),
        "all" to listOf("Tutti","Tout","Todos","Alle","Semua"),
        "first team" to listOf("Prima squadra","Équipe première","Primer equipo","Erste Mannschaft","Tim utama"),
        "football" to listOf("Calcio","Football","Fútbol","Fußball","Sepak bola"),
        "transfers" to listOf("Mercato","Transferts","Fichajes","Transfers","Transfer"),
        "academy" to listOf("Settore giovanile","Formation","Cantera","Nachwuchs","Akademi"),
        "club" to listOf("Club","Club","Club","Verein","Klub"),
        "tickets" to listOf("Biglietti","Billets","Entradas","Tickets","Tiket"),
        "matchday" to listOf("Giornata","Jour de match","Jornada","Spieltag","Hari pertandingan"),
        "system" to listOf("Sistema","Système","Sistema","System","Sistem"),
        "light" to listOf("Chiaro","Clair","Claro","Hell","Terang"),
        "dark" to listOf("Scuro","Sombre","Oscuro","Dunkel","Gelap"),
        "appearance" to listOf("Aspetto","Apparence","Apariencia","Darstellung","Tampilan"),
        "app language" to listOf("Lingua dell'app","Langue de l’application","Idioma de la aplicación","App-Sprache","Bahasa aplikasi"),
        "interface language" to listOf("Lingua interfaccia","Langue de l’interface","Idioma de interfaz","Oberflächensprache","Bahasa antarmuka"),
        "news edition" to listOf("Lingua notizie","Langue des actualités","Idioma de noticias","Nachrichtensprache","Bahasa berita"),
        "news translation" to listOf("Traduzione notizie","Traduction des actualités","Traducción de noticias","Nachrichtenübersetzung","Terjemahan berita"),
        "reading language" to listOf("Lingua di lettura","Langue de lecture","Idioma de lectura","Lesesprache","Bahasa bacaan"),
        "story language" to listOf("Lingua dei racconti","Langue des récits","Idioma de historias","Sprache der Geschichten","Bahasa cerita"),
        "refresh" to listOf("Aggiorna","Actualiser","Actualizar","Aktualisieren","Muat ulang"),
        "search news" to listOf("Cerca notizie","Rechercher des actualités","Buscar noticias","Nachrichten suchen","Cari berita"),
        "clear filters" to listOf("Azzera filtri","Effacer les filtres","Borrar filtros","Filter zurücksetzen","Hapus filter"),
        "clear" to listOf("Cancella","Effacer","Borrar","Löschen","Hapus"),
        "find player" to listOf("Cerca giocatore","Chercher un joueur","Buscar jugador","Spieler suchen","Cari pemain"),
        "recent form" to listOf("Forma recente","Forme récente","Forma reciente","Aktuelle Form","Performa terkini"),
        "latest news" to listOf("Ultime notizie","Dernières actualités","Últimas noticias","Neueste Nachrichten","Berita terbaru"),
        "upcoming fixtures" to listOf("Prossime partite","Prochains matchs","Próximos partidos","Nächste Spiele","Jadwal berikutnya"),
        "view fixtures" to listOf("Vedi calendario","Voir le calendrier","Ver calendario","Spielplan ansehen","Lihat jadwal"),
        "see all" to listOf("Vedi tutti","Voir tout","Ver todo","Alle anzeigen","Lihat semua"),
        "explore" to listOf("Esplora","Explorer","Explorar","Entdecken","Jelajahi"),
        "on this day" to listOf("Accadde oggi","Ce jour-là","Tal día como hoy","An diesem Tag","Pada hari ini"),
        "did you know?" to listOf("Lo sapevi?","Le saviez-vous ?","¿Sabías que?","Wusstest du schon?","Tahukah Anda?"),
        "club archive" to listOf("Archivio del club","Archives du club","Archivo del club","Vereinsarchiv","Arsip klub"),
        "history and heritage" to listOf("Storia e tradizione","Histoire et patrimoine","Historia y legado","Geschichte und Tradition","Sejarah dan warisan"),
        "from the archive" to listOf("Dall'archivio","Des archives","Del archivo","Aus dem Archiv","Dari arsip"),
        "search history" to listOf("Cerca nella storia","Rechercher dans l’histoire","Buscar en la historia","Archiv durchsuchen","Cari sejarah"),
        "sources" to listOf("Fonti","Sources","Fuentes","Quellen","Sumber"),
        "available offline" to listOf("Disponibile offline","Disponible hors ligne","Disponible sin conexión","Offline verfügbar","Tersedia offline"),
        "app updates" to listOf("Aggiornamenti app","Mises à jour","Actualizaciones","App-Updates","Pembaruan aplikasi"),
        "check for updates" to listOf("Verifica aggiornamenti","Rechercher des mises à jour","Buscar actualizaciones","Updates suchen","Periksa pembaruan"),
        "download and install" to listOf("Scarica e installa","Télécharger et installer","Descargar e instalar","Herunterladen und installieren","Unduh dan instal"),
        "install update" to listOf("Installa aggiornamento","Installer la mise à jour","Instalar actualización","Update installieren","Instal pembaruan"),
        "update available" to listOf("Aggiornamento disponibile","Mise à jour disponible","Actualización disponible","Update verfügbar","Pembaruan tersedia"),
        "checking…" to listOf("Verifica…","Vérification…","Comprobando…","Wird geprüft…","Memeriksa…"),
        "full time" to listOf("Fine partita","Terminé","Finalizado","Abpfiff","Selesai"),
        "in play" to listOf("In corso","En cours","En juego","Läuft","Berlangsung"),
        "half time" to listOf("Intervallo","Mi-temps","Descanso","Halbzeit","Paruh waktu"),
        "win" to listOf("Vittoria","Victoire","Victoria","Sieg","Menang"),
        "draw" to listOf("Pareggio","Nul","Empate","Unentschieden","Seri"),
        "defeat" to listOf("Sconfitta","Défaite","Derrota","Niederlage","Kalah"),
        "next fixture" to listOf("Prossima partita","Prochain match","Próximo partido","Nächstes Spiel","Pertandingan berikutnya"),
        "completed match" to listOf("Partita conclusa","Match terminé","Partido terminado","Beendetes Spiel","Pertandingan selesai"),
        "match centre" to listOf("Centro partita","Centre de match","Centro de partido","Matchcenter","Pusat pertandingan"),
        "match preview" to listOf("ANTEPRIMA PARTITA","AVANT-MATCH","PREVIA","SPIELVORSCHAU","PRATINJAU"),
        "match information" to listOf("Informazioni partita","Informations du match","Información del partido","Spielinformationen","Informasi pertandingan"),
        "match at a glance" to listOf("Partita in sintesi","Le match en bref","Partido en resumen","Spiel im Überblick","Sekilas pertandingan"),
        "match timeline" to listOf("Cronologia partita","Chronologie du match","Cronología del partido","Spielverlauf","Linimasa pertandingan"),
        "match statistics" to listOf("Statistiche partita","Statistiques du match","Estadísticas del partido","Spielstatistiken","Statistik pertandingan"),
        "before kickoff" to listOf("Prima del calcio d'inizio","Avant le coup d’envoi","Antes del inicio","Vor dem Anpfiff","Sebelum sepak mula"),
        "match has not started" to listOf("Partita non iniziata","Le match n’a pas commencé","El partido no ha empezado","Spiel noch nicht begonnen","Pertandingan belum dimulai"),
        "league position" to listOf("Posizione in classifica","Position au classement","Posición en la tabla","Tabellenplatz","Posisi klasemen"),
        "como · recent form" to listOf("Como · forma recente","Como · forme récente","Como · forma reciente","Como · aktuelle Form","Como · performa terkini"),
        "lineup status" to listOf("Stato formazioni","État des compositions","Estado de alineaciones","Aufstellungsstatus","Status susunan pemain"),
        "confirmed" to listOf("Confermata","Confirmée","Confirmada","Bestätigt","Terkonfirmasi"),
        "predicted" to listOf("Probabile","Prévisionnelle","Probable","Voraussichtlich","Prediksi"),
        "not available" to listOf("Non disponibile","Indisponible","No disponible","Nicht verfügbar","Tidak tersedia"),
        "pitch" to listOf("Campo","Terrain","Campo","Spielfeld","Lapangan"),
        "list" to listOf("Elenco","Liste","Lista","Liste","Daftar"),
        "substitutions" to listOf("Sostituzioni","Remplacements","Sustituciones","Auswechslungen","Pergantian"),
        "goal" to listOf("Gol","But","Gol","Tor","Gol"),
        "own goal" to listOf("Autogol","But contre son camp","Autogol","Eigentor","Gol bunuh diri"),
        "penalty" to listOf("Rigore","Penalty","Penalti","Elfmeter","Penalti"),
        "yellow card" to listOf("Cartellino giallo","Carton jaune","Tarjeta amarilla","Gelbe Karte","Kartu kuning"),
        "red card" to listOf("Cartellino rosso","Carton rouge","Tarjeta roja","Rote Karte","Kartu merah"),
        "second yellow" to listOf("Secondo giallo","Deuxième jaune","Segunda amarilla","Gelb-Rot","Kuning kedua"),
        "substitution" to listOf("Sostituzione","Remplacement","Sustitución","Auswechslung","Pergantian"),
        "where to watch" to listOf("Dove vederla","Où regarder","Dónde ver","Übertragung","Tempat menonton"),
        "official match report" to listOf("Resoconto ufficiale","Compte rendu officiel","Crónica oficial","Offizieller Spielbericht","Laporan resmi"),
        "official broadcast information" to listOf("Info TV ufficiali","Informations TV officielles","Información oficial de TV","Offizielle TV-Infos","Informasi siaran resmi"),
        "lineups unavailable" to listOf("Formazioni non disponibili","Compositions indisponibles","Alineaciones no disponibles","Aufstellungen nicht verfügbar","Susunan pemain tidak tersedia"),
        "showing saved match data" to listOf("Dati partita salvati","Données du match enregistrées","Datos guardados del partido","Gespeicherte Spieldaten","Data pertandingan tersimpan"),
        "some match data is unavailable" to listOf("Alcuni dati non disponibili","Certaines données indisponibles","Algunos datos no disponibles","Einige Spieldaten fehlen","Sebagian data tidak tersedia"),
        "player profile" to listOf("Profilo giocatore","Profil du joueur","Perfil del jugador","Spielerprofil","Profil pemain"),
        "coach profile" to listOf("Profilo allenatore","Profil de l'entraîneur","Perfil del entrenador","Trainerprofil","Profil pelatih"),
        "coach profile and statistics" to listOf("Profilo e statistiche allenatore","Profil et statistiques de l'entraîneur","Perfil y estadísticas del entrenador","Trainerprofil und Statistik","Profil dan statistik pelatih"),
        "interim coach" to listOf("Allenatore ad interim","Entraîneur intérimaire","Entrenador interino","Interimstrainer","Pelatih sementara"),
        "head coach" to listOf("ALLENATORE","ENTRAÎNEUR","ENTRENADOR","TRAINER","PELATIH"),
        "players" to listOf("GIOCATORI","JOUEURS","JUGADORES","SPIELER","PEMAIN"),
        "average age" to listOf("ETÀ MEDIA","ÂGE MOYEN","EDAD MEDIA","DURCHSCHNITTSALTER","USIA RATA-RATA"),
        "no matching players" to listOf("Nessun giocatore trovato","Aucun joueur trouvé","No hay jugadores","Keine Spieler gefunden","Tidak ada pemain yang cocok"),
        "season" to listOf("Stagione","Saison","Temporada","Saison","Musim"),
        "competition" to listOf("Competizione","Compétition","Competición","Wettbewerb","Kompetisi"),
        "covered history" to listOf("Storico disponibile","Historique couvert","Historial cubierto","Erfasste Historie","Riwayat tercakup"),
        "appearances" to listOf("Presenze","Matchs joués","Partidos jugados","Einsätze","Penampilan"),
        "minutes" to listOf("Minuti","Minutes","Minutos","Minuten","Menit"),
        "goals" to listOf("Gol","Buts","Goles","Tore","Gol"),
        "assists" to listOf("Assist","Passes décisives","Asistencias","Vorlagen","Asis"),
        "clean sheets" to listOf("Porte inviolate","Matchs sans encaisser","Porterías a cero","Zu null","Nirbobol"),
        "starts" to listOf("Da titolare","Titularisations","Titularidades","Startelfeinsätze","Starter"),
        "wins" to listOf("Vittorie","Victoires","Victorias","Siege","Menang"),
        "draws" to listOf("Pareggi","Nuls","Empates","Unentschieden","Seri"),
        "losses" to listOf("Sconfitte","Défaites","Derrotas","Niederlagen","Kalah"),
        "saves" to listOf("Parate","Arrêts","Paradas","Paraden","Penyelamatan"),
        "read original article ↗" to listOf("Leggi articolo originale ↗","Lire l’article original ↗","Leer artículo original ↗","Originalartikel lesen ↗","Baca artikel asli ↗"),
        "translate news automatically" to listOf("Traduci notizie automaticamente","Traduire automatiquement les actualités","Traducir noticias automáticamente","Nachrichten automatisch übersetzen","Terjemahkan berita otomatis"),
        "clear saved translations" to listOf("Cancella traduzioni salvate","Effacer les traductions enregistrées","Borrar traducciones guardadas","Gespeicherte Übersetzungen löschen","Hapus terjemahan tersimpan"),
        "translation privacy information" to listOf("Privacy traduzione","Confidentialité de la traduction","Privacidad de traducción","Datenschutz der Übersetzung","Privasi terjemahan"),
        "show original text" to listOf("Mostra testo originale","Afficher le texte original","Mostrar texto original","Originaltext anzeigen","Tampilkan teks asli"),
        "use selected edition" to listOf("Usa lingua selezionata","Utiliser la langue choisie","Usar idioma seleccionado","Gewählte Sprache verwenden","Gunakan bahasa pilihan"),
        "preparing translation · wi-fi may be required" to listOf("Traduzione in preparazione · potrebbe servire Wi-Fi","Préparation de la traduction · Wi-Fi requis si nécessaire","Preparando traducción · puede requerir Wi-Fi","Übersetzung wird vorbereitet · WLAN eventuell erforderlich","Menyiapkan terjemahan · mungkin perlu Wi-Fi"),
        "translation unavailable · original text shown" to listOf("Traduzione non disponibile · testo originale","Traduction indisponible · texte original","Traducción no disponible · texto original","Übersetzung nicht verfügbar · Originaltext","Terjemahan tidak tersedia · teks asli"),
        "not now" to listOf("Non ora","Pas maintenant","Ahora no","Nicht jetzt","Nanti saja"),
        "translate with google" to listOf("Traduci con Google","Traduire avec Google","Traducir con Google","Mit Google übersetzen","Terjemahkan dengan Google"),
        "no stories found." to listOf("Nessun racconto trovato.","Aucun récit trouvé.","No se encontraron historias.","Keine Geschichten gefunden.","Tidak ada cerita ditemukan."),
        "match unavailable" to listOf("Partita non disponibile","Match indisponible","Partido no disponible","Spiel nicht verfügbar","Pertandingan tidak tersedia"),
        "player unavailable" to listOf("Giocatore non disponibile","Joueur indisponible","Jugador no disponible","Spieler nicht verfügbar","Pemain tidak tersedia"),
        "coach unavailable" to listOf("Allenatore non disponibile","Entraîneur indisponible","Entrenador no disponible","Trainer nicht verfügbar","Pelatih tidak tersedia")
    )
    fun resolve(code:String)=code.takeIf{it in languages}?: "en"
    fun text(key:String,code:String):String {
        val index=codes.indexOf(code)-1
        if(index<0)return key
        val translated=entries[key.lowercase(Locale.ROOT)]?.getOrNull(index)?:return key
        return if(key.length>2&&key==key.uppercase(Locale.ROOT))translated.uppercase(Locale.forLanguageTag(code)) else translated
    }
    fun date(value:String,code:String):String=runCatching{LocalDate.parse(value).format(DateTimeFormatter.ofLocalizedDate(FormatStyle.MEDIUM).withLocale(Locale.forLanguageTag(resolve(code))))}.getOrDefault(value)
}
internal val LocalAppLanguage=compositionLocalOf{"en"}
@Composable internal fun tr(key:String):String=AppStrings.text(key,LocalAppLanguage.current)
@Composable internal fun appDate(value:String):String=AppStrings.date(value,LocalAppLanguage.current)
@Composable internal fun AppLanguagePicker(language:String,onChange:(String)->Unit) {
    var expanded by remember{mutableStateOf(false)}
    Box {
        OutlinedButton(onClick={expanded=true}){Text(AppStrings.languages[language]?:"English")}
        DropdownMenu(expanded=expanded,onDismissRequest={expanded=false}){
            AppStrings.languages.forEach{(code,label)->DropdownMenuItem(text={Text(label)},onClick={onChange(code);expanded=false})}
        }
    }
}
