import Foundation
enum PitchStatWords {
    private static let rows:[String:(Int,[String])] = [
        "ballpossesion": (0, ["Ball possession","Possesso palla","Possession","Posesión","Ballbesitz","Penguasaan bola"]),
        "possession": (0, ["Ball possession","Possesso palla","Possession","Posesión","Ballbesitz","Penguasaan bola"]),
        "ballpossession": (0, ["Ball possession","Possesso palla","Possession","Posesión","Ballbesitz","Penguasaan bola"]),
        "expectedgoals": (1, ["Expected goals (xG)","Gol attesi (xG)","Buts attendus (xG)","Goles esperados (xG)","Erwartete Tore (xG)","Gol harapan (xG)"]),
        "totalshots": (2, ["Total shots","Tiri totali","Tirs totaux","Tiros totales","Schüsse gesamt","Total tembakan"]),
        "shots": (2, ["Total shots","Tiri totali","Tirs totaux","Tiros totales","Schüsse gesamt","Total tembakan"]),
        "shotsontarget": (3, ["Shots on target","Tiri in porta","Tirs cadrés","Tiros a puerta","Schüsse aufs Tor","Tembakan tepat sasaran"]),
        "bigchance": (4, ["Big chances","Grandi occasioni","Grosses occasions","Grandes ocasiones","Großchancen","Peluang besar"]),
        "accuratepasses": (5, ["Accurate passes","Passaggi riusciti","Passes réussies","Pases precisos","Angekommene Pässe","Umpan akurat"]),
        "corners": (6, ["Corners","Calci d’angolo","Corners","Córneres","Ecken","Tendangan sudut"]),
        "fouls": (7, ["Fouls committed","Falli commessi","Fautes commises","Faltas cometidas","Begangene Fouls","Pelanggaran"]),
        "yellowcards": (8, ["Yellow cards","Cartellini gialli","Cartons jaunes","Tarjetas amarillas","Gelbe Karten","Kartu kuning"]),
        "redcards": (9, ["Red cards","Cartellini rossi","Cartons rouges","Tarjetas rojas","Rote Karten","Kartu merah"]),
        "clearances": (10, ["Clearances","Respinte","Dégagements","Despejes","Klärungsaktionen","Sapuan"]),
        "interceptions": (11, ["Interceptions","Intercetti","Interceptions","Intercepciones","Abgefangene Bälle","Intersepsi"]),
        "keepersaves": (12, ["Keeper saves","Parate","Arrêts","Paradas","Paraden","Penyelamatan"]),
        "matchstatsheaderstackles": (13, ["Tackles","Contrasti","Tacles","Entradas","Tacklings","Tekel"]),
        "tackles": (13, ["Tackles","Contrasti","Tacles","Entradas","Tacklings","Tekel"]),
        "shotblocks": (14, ["Blocks","Tiri bloccati in difesa","Contres","Bloqueos","Geblockte Schüsse","Blok"]),
        "aerialswon": (15, ["Aerial duels won","Duelli aerei vinti","Duels aériens gagnés","Duelos aéreos ganados","Gewonnene Luftduelle","Duel udara dimenangkan"]),
        "dribblessucceeded": (16, ["Successful dribbles","Dribbling riusciti","Dribbles réussis","Regates completados","Erfolgreiche Dribblings","Dribel sukses"]),
        "duelwon": (17, ["Duels won","Duelli vinti","Duels gagnés","Duelos ganados","Gewonnene Duelle","Duel dimenangkan"]),
        "groundduelswon": (18, ["Ground duels won","Duelli a terra vinti","Duels au sol gagnés","Duelos terrestres ganados","Gewonnene Bodenduelle","Duel darat dimenangkan"]),
        "expectedgoalsnonpenalty": (19, ["Non-penalty xG","xG senza rigori","xG hors penalty","xG sin penaltis","xG ohne Elfmeter","xG tanpa penalti"]),
        "expectedgoalsontarget": (20, ["xG on target (xGOT)","xG in porta (xGOT)","xG cadrés (xGOT)","xG a puerta (xGOT)","xG aufs Tor (xGOT)","xG tepat sasaran (xGOT)"]),
        "expectedgoalsopenplay": (21, ["Open play xG","xG su azione","xG dans le jeu","xG en juego abierto","xG aus dem Spiel","xG permainan terbuka"]),
        "expectedgoalssetplay": (22, ["Set play xG","xG da palla inattiva","xG sur coups de pied arrêtés","xG a balón parado","xG nach Standards","xG bola mati"]),
        "offsides": (23, ["Offsides","Fuorigioco","Hors-jeu","Fueras de juego","Abseits","Offside"]),
        "accuratecrosses": (24, ["Accurate crosses","Cross riusciti","Centres réussis","Centros precisos","Angekommene Flanken","Umpan silang akurat"]),
        "longballsaccurate": (25, ["Accurate long balls","Lanci lunghi riusciti","Longs ballons réussis","Balones largos precisos","Angekommene lange Bälle","Umpan panjang akurat"]),
        "oppositionhalfpasses": (26, ["Opposition half","Passaggi nella metà campo avversaria","Passes dans le camp adverse","Pases en campo rival","Pässe in der gegnerischen Hälfte","Umpan di area lawan"]),
        "ownhalfpasses": (27, ["Own half","Passaggi nella propria metà campo","Passes dans son camp","Pases en campo propio","Pässe in eigener Hälfte","Umpan di area sendiri"]),
        "passes": (28, ["Passes","Passaggi","Passes","Pases","Pässe","Umpan"]),
        "playerthrows": (29, ["Throw-ins","Rimesse laterali","Touches","Saques de banda","Einwürfe","Lemparan ke dalam"]),
        "touchesoppbox": (30, ["Touches in opposition box","Tocchi in area avversaria","Touches dans la surface adverse","Toques en el área rival","Ballkontakte im gegnerischen Strafraum","Sentuhan di kotak penalti lawan"]),
        "shotsofftarget": (31, ["Shots off target","Tiri fuori","Tirs non cadrés","Tiros fuera","Schüsse neben das Tor","Tembakan meleset"]),
        "blockedshots": (32, ["Blocked shots","Tiri respinti","Tirs contrés","Tiros bloqueados","Geblockte Torschüsse","Tembakan diblok"]),
        "shotsinsidebox": (33, ["Shots inside box","Tiri da dentro l’area","Tirs dans la surface","Tiros dentro del área","Schüsse im Strafraum","Tembakan di dalam kotak"]),
        "shotsoutsidebox": (34, ["Shots outside box","Tiri da fuori area","Tirs hors surface","Tiros fuera del área","Schüsse außerhalb des Strafraums","Tembakan di luar kotak"]),
        "shotswoodwork": (35, ["Hit woodwork","Legni colpiti","Montants touchés","Tiros al poste","Aluminiumtreffer","Mengenai tiang"]),
        "bigchancemissedtitle": (36, ["Big chances missed","Grandi occasioni sprecate","Grosses occasions manquées","Grandes ocasiones falladas","Vergebene Großchancen","Peluang besar terlewat"]),
    ]
    private static func key(_ value:String)->String {value.lowercased().filter{$0.isASCII && ($0.isLetter || $0.isNumber)}}
    static func priority(_ value:String)->Int {rows[key(value)]?.0 ?? 999}
    static func title(key value:String,fallback:String,language:String)->String {
        guard let row=rows[key(value)],let index=InterfaceLanguage.codes.firstIndex(of:language) else{return fallback}
        return row.1[index]
    }
    static func value(_ raw:String,key value:String,language:String)->String {
        if ["ballpossesion","ballpossession","possession"].contains(key(value)),Double(raw) != nil {return raw+"%"}
        if raw.contains("."),let number=Double(raw) {return number.formatted(.number.precision(.fractionLength(2)).locale(InterfaceLanguage.locale(language)))}
        return raw
    }
}
