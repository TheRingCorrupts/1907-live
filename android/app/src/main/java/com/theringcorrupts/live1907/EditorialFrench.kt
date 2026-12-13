package com.theringcorrupts.live1907

// French edition of existing 1907 Plus editorial copy only.
// Exact source text prevents stale translations being applied to revised reports.
// These are bundled editorial translations, not Google ML Kit output.
internal object EditorialFrench {
    private val texts=mapOf(
        "Christmas Pack ’26: tickets for Lecce, Lazio and Napoli" to "Pack de Noël ’26 : billets pour Lecce, la Lazio et Naples",
        "The three-match pack covers Lecce (3 January), Lazio (10 January) and Napoli (24 January, date and time provisional). Priority sales close on 12 December at 12:00 CET; general sales open on 15 December at 15:00 CET, subject to availability. See the official announcement for eligibility and payment rules." to "Le pack de trois matchs comprend Lecce (3 janvier), la Lazio (10 janvier) et Naples (24 janvier, date et horaire provisoires). La vente prioritaire se termine le 12 décembre à 12 h (CET) ; la vente générale commence le 15 décembre à 15 h (CET), sous réserve de disponibilité. Consultez le communiqué officiel pour les conditions d'éligibilité et de paiement.",
        "Women's team: official club statement" to "Équipe féminine : communiqué officiel du club",
        "Women: free admission to Moncalieri friendly on 5 December" to "Féminines : entrée gratuite pour le match amical contre Moncalieri le 5 décembre",
        "Event date: 5 December, noon, SNEF Lambrone in Erba. The club announced free admission." to "Le match aura lieu le 5 décembre à midi, au SNEF Lambrone à Erba. Le club a annoncé que l'entrée serait gratuite.",
        "Calcio Como reports Varela is not a January target" to "Calcio Como indique que Varela n'est pas une cible pour janvier",
        "The local outlet reports that Monza striker Gustavo Varela is not a January target, contrary to earlier speculation. This is reporting, not a club announcement." to "Le média local indique que l'attaquant de Monza Gustavo Varela n'est pas une cible pour janvier, contrairement aux spéculations précédentes. Il s'agit d'une information de presse, et non d'une annonce du club.",
        "Fàbregas enters Premier League Hall of Fame" to "Fàbregas entre au Hall of Fame de la Premier League",
        "The club confirmed its head coach's inclusion in the Premier League's 2026 Hall of Fame class." to "Le club a confirmé l'entrée de son entraîneur dans la promotion 2026 du Hall of Fame de la Premier League.",
        "Fàbregas previews the Monza derby" to "Fàbregas évoque le derby contre Monza",
        "Watch the coach's pre-match press conference, covering the derby, the cup defeat and his Hall of Fame recognition." to "Retrouvez la conférence de presse d'avant-match de l'entraîneur, qui aborde le derby, la défaite en coupe et son entrée au Hall of Fame.",
        "Squad update: Diao and Addai return" to "Point sur l'effectif : Diao et Addai de retour",
        "The squad for Monza includes returning players; Luis Milla remains unavailable." to "Le groupe pour le match contre Monza compte des joueurs de retour ; Luis Milla reste indisponible.",
        "Local report discusses another attacking option in England" to "Un média local évoque une autre piste offensive en Angleterre",
        "The outlet reports another potential forward option in England alongside previously reported names. No agreement has been announced." to "Le média évoque une autre piste offensive en Angleterre, en plus des noms déjà cités. Aucun accord n'a été annoncé.",
        "Primavera advance past Milan on penalties" to "La Primavera élimine Milan aux tirs au but",
        "The youth side qualified for the last 16 of the cup after winning the shootout 5–4." to "Les jeunes se sont qualifiés pour les huitièmes de finale de la coupe après avoir remporté la séance de tirs au but 5–4.",
        "Ludi discusses January plans and Kean's recovery" to "Ludi évoque le mercato de janvier et le rétablissement de Kean",
        "The sporting director said the club would assess Kean's recovery before deciding whether to recruit another striker. No signing was announced." to "Le directeur sportif a indiqué que le club évaluerait le rétablissement de Kean avant de décider de recruter ou non un autre attaquant. Aucune recrue n'a été annoncée.",
        "Reports link Como with Emegha, Zirkzee and Camello" to "Des médias associent Como à Emegha, Zirkzee et Camello",
        "The outlet reports three possible January attacking targets following Kean's injury. These are reported names, not confirmed negotiations." to "Le média évoque trois cibles offensives possibles pour janvier après la blessure de Kean. Il s'agit de noms cités dans la presse, et non de négociations confirmées.",
        "Falsini discusses Primavera development" to "Falsini évoque la progression de la Primavera",
        "The youth coach discussed the team's progress ahead of the Milan cup tie." to "L'entraîneur des jeunes a évoqué les progrès de son équipe avant le match de coupe contre Milan.",
        "Coppa Italia: Como eliminated by Cremonese" to "Coupe d'Italie : Como éliminé par Cremonese",
        "Como were eliminated from the Coppa Italia after a 2–0 home defeat to Cremonese in the round of 16 on 2 December." to "Como a été éliminé de la Coupe d'Italie après une défaite 2–0 à domicile face à Cremonese en huitièmes de finale, le 2 décembre.",
        "Como–Cremonese: cup match information" to "Como–Cremonese : informations sur le match de coupe",
        "Como hosted Cremonese at the Sinigaglia on 2 December in the Coppa Italia round of 16. The match was scheduled for 21:00 CET." to "Como a reçu Cremonese au Sinigaglia le 2 décembre en huitièmes de finale de la Coupe d'Italie. Le coup d'envoi était prévu à 21 h (CET).",
        "Monza away tickets: sale restrictions for Como residents" to "Billets pour le déplacement à Monza : restrictions pour les résidents de Como",
        "The club announced restrictions for the 5 December derby: residents of Como province cannot purchase tickets in any sector. Away-sector purchases closed at 19:00 on 4 December. See the official notice for eligibility rules." to "Le club a annoncé des restrictions pour le derby du 5 décembre : les résidents de la province de Como ne peuvent acheter de billets dans aucun secteur. La vente du secteur visiteurs s'est terminée le 4 décembre à 19 h. Consultez l'avis officiel pour les conditions d'éligibilité.",
        "Ludi responds to Esposito and Camello speculation" to "Ludi réagit aux rumeurs concernant Esposito et Camello",
        "Ludi praised both forwards but said a decision depends on Kean's condition and the team's needs. Neither move was confirmed." to "Ludi a salué les qualités des deux attaquants, tout en précisant que la décision dépendrait de l'état de Kean et des besoins de l'équipe. Aucun transfert n'a été confirmé.",
        "Sinigaglia: proposed 80-year concession" to "Sinigaglia : projet de concession de 80 ans",
        "Local reporting describes an 80-year concession in the proposed stadium plan. These are reported proposal details, not a final approval." to "La presse locale évoque une concession de 80 ans dans le projet de stade. Il s'agit de détails du projet rapportés par la presse, et non d'une approbation définitive.",
        "Primavera earn a draw at Parma" to "La Primavera obtient un match nul à Parme",
        "Como drew 2–2, with a late equaliser from Broggian." to "Como a fait match nul 2–2 grâce à une égalisation tardive de Broggian.",
        "Revised Sinigaglia proposal removes hotel" to "Le projet révisé du Sinigaglia supprime l'hôtel",
        "The reported revision reduces commercial space and removes the hotel, with projected investment more than 40% lower." to "La révision évoquée par la presse réduit les espaces commerciaux et supprime l'hôtel, avec un investissement prévisionnel inférieur de plus de 40 %.",
        "Como 1907 Women–Parma ticket information" to "Como 1907 féminines–Parme : informations sur les billets",
        "Sale start: 26 November at 15:00. Match: 13 December at 15:00 in Erba. Check the official shop for current availability." to "Début de la vente : 26 novembre à 15 h. Match : 13 décembre à 15 h à Erba. Consultez la billetterie officielle pour connaître les disponibilités.",
        "Bologna home match: ticket information" to "Réception de Bologne : informations sur les billets",
        "General sale for the home sectors began on 19 November at 15:00 CET. Como host Bologna at the Sinigaglia on 12 December at 20:45 CET. The club's announcement also lists territorial restrictions and accessible ticketing information." to "La vente générale des secteurs locaux a commencé le 19 novembre à 15 h (CET). Como reçoit Bologne au Sinigaglia le 12 décembre à 20 h 45 (CET). Le communiqué du club précise aussi les restrictions territoriales et les informations relatives aux places accessibles.",
        "Real Betis away ticket sales procedure" to "Modalités de vente des billets pour le déplacement au Real Betis",
        "Initial sales phase began 18 November for the match on 9 December. The official announcement lists prices, identification and entry rules; availability is not guaranteed." to "La première phase de vente a commencé le 18 novembre pour le match du 9 décembre. Le communiqué officiel précise les tarifs, les règles d'identification et d'accès ; la disponibilité n'est pas garantie.",
        "Calcio Como disputes Camello transfer links" to "Calcio Como conteste les rumeurs de transfert de Camello",
        "The outlet reported in November that Camello was unlikely to be the January addition. Later reports have again linked him with Como; the situation is unconfirmed." to "En novembre, le média indiquait qu'une arrivée de Camello en janvier était peu probable. Des articles ultérieurs l'ont de nouveau associé à Como ; la situation reste non confirmée."
    )
    fun lookup(english:String,credit:String,target:String,original:Boolean=false):NewsField? {
        if(target!="fr"||original||credit !in setOf("1907 Plus","1907 Live"))return null
        return texts[english.trim()]?.let{NewsField(it,"fr")}
    }
}
