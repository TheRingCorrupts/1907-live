package com.theringcorrupts.live1907

// Bundled editorial translations; exact source match, never RSS.
internal object EditorialGerman {
    private val texts=mapOf(
        "Christmas Pack ’26: tickets for Lecce, Lazio and Napoli" to "Weihnachtspaket ’26: Tickets für Lecce, Lazio und Neapel",
        "The three-match pack covers Lecce (3 January), Lazio (10 January) and Napoli (24 January, date and time provisional). Priority sales close on 12 December at 12:00 CET; general sales open on 15 December at 15:00 CET, subject to availability. See the official announcement for eligibility and payment rules." to "Das Dreierpaket umfasst Lecce (3. Januar), Lazio (10. Januar) und Neapel (24. Januar, Datum und Uhrzeit vorläufig). Der Vorverkauf mit Vorrang endet am 12. Dezember um 12:00 Uhr MEZ; der freie Verkauf beginnt am 15. Dezember um 15:00 Uhr MEZ, sofern Tickets verfügbar sind. Die offizielle Mitteilung enthält die Voraussetzungen und Zahlungsbedingungen.",
        "Women's team: official club statement" to "Frauenmannschaft: offizielle Vereinsmitteilung",
        "Women: free admission to Moncalieri friendly on 5 December" to "Frauen: freier Eintritt zum Testspiel gegen Moncalieri am 5. Dezember",
        "Event date: 5 December, noon, SNEF Lambrone in Erba. The club announced free admission." to "Das Spiel ist für den 5. Dezember um 12 Uhr im SNEF Lambrone in Erba angesetzt. Der Verein kündigte freien Eintritt an.",
        "Calcio Como reports Varela is not a January target" to "Calcio Como berichtet: Varela ist kein Transferziel für Januar",
        "The local outlet reports that Monza striker Gustavo Varela is not a January target, contrary to earlier speculation. This is reporting, not a club announcement." to "Das Lokalmedium berichtet, dass Monzas Stürmer Gustavo Varela entgegen früheren Spekulationen kein Transferziel für Januar sei. Es handelt sich um einen Medienbericht, nicht um eine Vereinsmitteilung.",
        "Fàbregas enters Premier League Hall of Fame" to "Fàbregas wird in die Hall of Fame der Premier League aufgenommen",
        "The club confirmed its head coach's inclusion in the Premier League's 2026 Hall of Fame class." to "Der Verein bestätigte die Aufnahme seines Cheftrainers in den Jahrgang 2026 der Hall of Fame der Premier League.",
        "Fàbregas previews the Monza derby" to "Fàbregas blickt auf das Derby gegen Monza voraus",
        "Watch the coach's pre-match press conference, covering the derby, the cup defeat and his Hall of Fame recognition." to "Die Pressekonferenz des Trainers vor dem Spiel behandelt das Derby, das Pokalaus und seine Aufnahme in die Hall of Fame.",
        "Squad update: Diao and Addai return" to "Kaderupdate: Diao und Addai kehren zurück",
        "The squad for Monza includes returning players; Luis Milla remains unavailable." to "Im Kader für das Spiel gegen Monza stehen zurückkehrende Spieler; Luis Milla fällt weiterhin aus.",
        "Local report discusses another attacking option in England" to "Lokalmedium berichtet über eine weitere Angriffsoption in England",
        "The outlet reports another potential forward option in England alongside previously reported names. No agreement has been announced." to "Das Medium berichtet neben bereits genannten Spielern über eine weitere mögliche Angriffsoption in England. Eine Einigung wurde nicht bekannt gegeben.",
        "Primavera advance past Milan on penalties" to "Primavera setzt sich im Elfmeterschießen gegen Milan durch",
        "The youth side qualified for the last 16 of the cup after winning the shootout 5–4." to "Die Nachwuchsmannschaft erreichte nach einem 5:4 im Elfmeterschießen das Pokalachtelfinale.",
        "Ludi discusses January plans and Kean's recovery" to "Ludi spricht über Januarpläne und Keans Genesung",
        "The sporting director said the club would assess Kean's recovery before deciding whether to recruit another striker. No signing was announced." to "Der Sportdirektor erklärte, der Verein werde Keans Genesung abwarten, bevor über die Verpflichtung eines weiteren Stürmers entschieden werde. Eine Verpflichtung wurde nicht bekannt gegeben.",
        "Reports link Como with Emegha, Zirkzee and Camello" to "Medien bringen Como mit Emegha, Zirkzee und Camello in Verbindung",
        "The outlet reports three possible January attacking targets following Kean's injury. These are reported names, not confirmed negotiations." to "Das Medium nennt nach Keans Verletzung drei mögliche Angriffsziele für Januar. Es handelt sich um in den Medien genannte Spieler, nicht um bestätigte Verhandlungen.",
        "Falsini discusses Primavera development" to "Falsini spricht über die Entwicklung der Primavera",
        "The youth coach discussed the team's progress ahead of the Milan cup tie." to "Der Nachwuchstrainer sprach vor dem Pokalspiel gegen Milan über die Fortschritte seiner Mannschaft.",
        "Coppa Italia: Como eliminated by Cremonese" to "Coppa Italia: Como scheidet gegen Cremonese aus",
        "Como were eliminated from the Coppa Italia after a 2–0 home defeat to Cremonese in the round of 16 on 2 December." to "Como schied am 2. Dezember nach einer 0:2-Heimniederlage gegen Cremonese im Achtelfinale aus der Coppa Italia aus.",
        "Como–Cremonese: cup match information" to "Como–Cremonese: Informationen zum Pokalspiel",
        "Como hosted Cremonese at the Sinigaglia on 2 December in the Coppa Italia round of 16. The match was scheduled for 21:00 CET." to "Como empfing Cremonese am 2. Dezember im Achtelfinale der Coppa Italia im Sinigaglia. Der Anstoß war für 21:00 Uhr MEZ angesetzt.",
        "Monza away tickets: sale restrictions for Como residents" to "Auswärtstickets gegen Monza: Verkaufsbeschränkungen für Einwohner von Como",
        "The club announced restrictions for the 5 December derby: residents of Como province cannot purchase tickets in any sector. Away-sector purchases closed at 19:00 on 4 December. See the official notice for eligibility rules." to "Der Verein kündigte Beschränkungen für das Derby am 5. Dezember an: Einwohner der Provinz Como dürfen in keinem Bereich Tickets kaufen. Der Verkauf für den Gästebereich endete am 4. Dezember um 19:00 Uhr. Die offizielle Mitteilung enthält die genauen Voraussetzungen.",
        "Ludi responds to Esposito and Camello speculation" to "Ludi reagiert auf Spekulationen um Esposito und Camello",
        "Ludi praised both forwards but said a decision depends on Kean's condition and the team's needs. Neither move was confirmed." to "Ludi lobte beide Stürmer, erklärte jedoch, dass die Entscheidung von Keans Zustand und dem Bedarf der Mannschaft abhänge. Keiner der Transfers wurde bestätigt.",
        "Sinigaglia: proposed 80-year concession" to "Sinigaglia: vorgeschlagene Konzession über 80 Jahre",
        "Local reporting describes an 80-year concession in the proposed stadium plan. These are reported proposal details, not a final approval." to "Lokalmedien berichten über eine 80-jährige Konzession im vorgeschlagenen Stadionprojekt. Dies sind berichtete Projektdetails, keine endgültige Genehmigung.",
        "Primavera earn a draw at Parma" to "Primavera holt ein Unentschieden in Parma",
        "Como drew 2–2, with a late equaliser from Broggian." to "Como spielte dank eines späten Ausgleichs von Broggian 2:2.",
        "Revised Sinigaglia proposal removes hotel" to "Überarbeiteter Sinigaglia-Entwurf sieht kein Hotel mehr vor",
        "The reported revision reduces commercial space and removes the hotel, with projected investment more than 40% lower." to "Die laut Medien überarbeitete Planung reduziert die Gewerbeflächen und streicht das Hotel. Die geplanten Investitionen fallen um mehr als 40 % geringer aus.",
        "Como 1907 Women–Parma ticket information" to "Como 1907 Frauen–Parma: Ticketinformationen",
        "Sale start: 26 November at 15:00. Match: 13 December at 15:00 in Erba. Check the official shop for current availability." to "Verkaufsbeginn: 26. November um 15:00 Uhr. Spiel: 13. Dezember um 15:00 Uhr in Erba. Die aktuelle Verfügbarkeit steht im offiziellen Ticketshop.",
        "Bologna home match: ticket information" to "Heimspiel gegen Bologna: Ticketinformationen",
        "General sale for the home sectors began on 19 November at 15:00 CET. Como host Bologna at the Sinigaglia on 12 December at 20:45 CET. The club's announcement also lists territorial restrictions and accessible ticketing information." to "Der freie Verkauf für die Heimbereiche begann am 19. November um 15:00 Uhr MEZ. Como empfängt Bologna am 12. Dezember um 20:45 Uhr MEZ im Sinigaglia. Die Vereinsmitteilung enthält auch regionale Beschränkungen und Informationen zu barrierefreien Tickets.",
        "Real Betis away ticket sales procedure" to "Ticketverkauf für das Auswärtsspiel gegen Real Betis",
        "Initial sales phase began 18 November for the match on 9 December. The official announcement lists prices, identification and entry rules; availability is not guaranteed." to "Die erste Verkaufsphase für das Spiel am 9. Dezember begann am 18. November. Die offizielle Mitteilung nennt Preise sowie Ausweis- und Zutrittsregeln; die Verfügbarkeit ist nicht garantiert.",
        "Calcio Como disputes Camello transfer links" to "Calcio Como widerspricht Transfergerüchten um Camello",
        "The outlet reported in November that Camello was unlikely to be the January addition. Later reports have again linked him with Como; the situation is unconfirmed." to "Das Medium berichtete im November, dass Camellos Verpflichtung im Januar unwahrscheinlich sei. Spätere Berichte brachten ihn erneut mit Como in Verbindung; die Lage bleibt unbestätigt."
    )
    fun lookup(english:String,credit:String,target:String,original:Boolean=false):NewsField? {
        if(target!="de"||original||credit !in setOf("1907 Plus","1907 Live"))return null
        return texts[english.trim()]?.let{NewsField(it,"de")}
    }
}
