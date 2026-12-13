package com.theringcorrupts.live1907

// Bundled editorial translations; exact source match, never RSS.
internal object EditorialSpanish {
    private val texts=mapOf(
        "Christmas Pack ’26: tickets for Lecce, Lazio and Napoli" to "Pack de Navidad ’26: entradas para Lecce, Lazio y Nápoles",
        "The three-match pack covers Lecce (3 January), Lazio (10 January) and Napoli (24 January, date and time provisional). Priority sales close on 12 December at 12:00 CET; general sales open on 15 December at 15:00 CET, subject to availability. See the official announcement for eligibility and payment rules." to "El paquete de tres partidos incluye al Lecce (3 de enero), la Lazio (10 de enero) y el Nápoles (24 de enero, fecha y hora provisionales). La venta prioritaria termina el 12 de diciembre a las 12:00 CET; la venta general comienza el 15 de diciembre a las 15:00 CET, según disponibilidad. Consulta el anuncio oficial para conocer los requisitos y las condiciones de pago.",
        "Women's team: official club statement" to "Equipo femenino: comunicado oficial del club",
        "Women: free admission to Moncalieri friendly on 5 December" to "Femenino: entrada gratuita para el amistoso contra Moncalieri del 5 de diciembre",
        "Event date: 5 December, noon, SNEF Lambrone in Erba. The club announced free admission." to "El encuentro está previsto para el 5 de diciembre a mediodía, en el SNEF Lambrone de Erba. El club anunció que la entrada sería gratuita.",
        "Calcio Como reports Varela is not a January target" to "Calcio Como informa de que Varela no es un objetivo para enero",
        "The local outlet reports that Monza striker Gustavo Varela is not a January target, contrary to earlier speculation. This is reporting, not a club announcement." to "El medio local informa de que Gustavo Varela, delantero del Monza, no es un objetivo para enero, al contrario de las especulaciones anteriores. Es una información periodística, no un anuncio del club.",
        "Fàbregas enters Premier League Hall of Fame" to "Fàbregas entra en el Salón de la Fama de la Premier League",
        "The club confirmed its head coach's inclusion in the Premier League's 2026 Hall of Fame class." to "El club confirmó la inclusión de su entrenador en la promoción de 2026 del Salón de la Fama de la Premier League.",
        "Fàbregas previews the Monza derby" to "Fàbregas analiza el derbi contra el Monza",
        "Watch the coach's pre-match press conference, covering the derby, the cup defeat and his Hall of Fame recognition." to "Consulta la rueda de prensa previa al partido del entrenador, sobre el derbi, la derrota en copa y su ingreso en el Salón de la Fama.",
        "Squad update: Diao and Addai return" to "Actualidad de la plantilla: regresan Diao y Addai",
        "The squad for Monza includes returning players; Luis Milla remains unavailable." to "La convocatoria para el Monza incluye a jugadores que regresan; Luis Milla sigue indisponible.",
        "Local report discusses another attacking option in England" to "Un medio local habla de otra opción ofensiva en Inglaterra",
        "The outlet reports another potential forward option in England alongside previously reported names. No agreement has been announced." to "El medio informa de otra posible opción ofensiva en Inglaterra, además de los nombres mencionados anteriormente. No se ha anunciado ningún acuerdo.",
        "Primavera advance past Milan on penalties" to "La Primavera elimina al Milan en los penaltis",
        "The youth side qualified for the last 16 of the cup after winning the shootout 5–4." to "El equipo juvenil se clasificó para los octavos de final de la copa tras ganar la tanda de penaltis por 5–4.",
        "Ludi discusses January plans and Kean's recovery" to "Ludi habla de los planes de enero y la recuperación de Kean",
        "The sporting director said the club would assess Kean's recovery before deciding whether to recruit another striker. No signing was announced." to "El director deportivo afirmó que el club evaluaría la recuperación de Kean antes de decidir si ficha a otro delantero. No se anunció ningún fichaje.",
        "Reports link Como with Emegha, Zirkzee and Camello" to "Diversas informaciones vinculan al Como con Emegha, Zirkzee y Camello",
        "The outlet reports three possible January attacking targets following Kean's injury. These are reported names, not confirmed negotiations." to "El medio menciona tres posibles objetivos ofensivos para enero tras la lesión de Kean. Son nombres publicados por la prensa, no negociaciones confirmadas.",
        "Falsini discusses Primavera development" to "Falsini habla de la evolución de la Primavera",
        "The youth coach discussed the team's progress ahead of the Milan cup tie." to "El entrenador juvenil analizó la evolución del equipo antes del encuentro de copa contra el Milan.",
        "Coppa Italia: Como eliminated by Cremonese" to "Copa de Italia: el Como cae eliminado ante la Cremonese",
        "Como were eliminated from the Coppa Italia after a 2–0 home defeat to Cremonese in the round of 16 on 2 December." to "El Como quedó eliminado de la Copa de Italia tras perder 0–2 en casa ante la Cremonese en octavos de final el 2 de diciembre.",
        "Como–Cremonese: cup match information" to "Como–Cremonese: información del partido de copa",
        "Como hosted Cremonese at the Sinigaglia on 2 December in the Coppa Italia round of 16. The match was scheduled for 21:00 CET." to "El Como recibió a la Cremonese en el Sinigaglia el 2 de diciembre, en octavos de final de la Copa de Italia. El inicio estaba previsto a las 21:00 CET.",
        "Monza away tickets: sale restrictions for Como residents" to "Entradas para el Monza: restricciones de venta para residentes en Como",
        "The club announced restrictions for the 5 December derby: residents of Como province cannot purchase tickets in any sector. Away-sector purchases closed at 19:00 on 4 December. See the official notice for eligibility rules." to "El club anunció restricciones para el derbi del 5 de diciembre: los residentes de la provincia de Como no pueden comprar entradas en ningún sector. La venta del sector visitante terminó el 4 de diciembre a las 19:00. Consulta el aviso oficial para conocer los requisitos.",
        "Ludi responds to Esposito and Camello speculation" to "Ludi responde a los rumores sobre Esposito y Camello",
        "Ludi praised both forwards but said a decision depends on Kean's condition and the team's needs. Neither move was confirmed." to "Ludi elogió a ambos delanteros, pero afirmó que la decisión depende del estado de Kean y de las necesidades del equipo. No se confirmó ninguno de los dos fichajes.",
        "Sinigaglia: proposed 80-year concession" to "Sinigaglia: propuesta de concesión de 80 años",
        "Local reporting describes an 80-year concession in the proposed stadium plan. These are reported proposal details, not a final approval." to "La prensa local describe una concesión de 80 años en el proyecto del estadio. Son detalles de la propuesta publicados por la prensa, no una aprobación definitiva.",
        "Primavera earn a draw at Parma" to "La Primavera consigue un empate en Parma",
        "Como drew 2–2, with a late equaliser from Broggian." to "El Como empató 2–2 gracias a un gol tardío de Broggian.",
        "Revised Sinigaglia proposal removes hotel" to "El proyecto revisado del Sinigaglia elimina el hotel",
        "The reported revision reduces commercial space and removes the hotel, with projected investment more than 40% lower." to "La revisión descrita por la prensa reduce el espacio comercial y elimina el hotel, con una inversión prevista más de un 40 % inferior.",
        "Como 1907 Women–Parma ticket information" to "Como 1907 femenino–Parma: información sobre entradas",
        "Sale start: 26 November at 15:00. Match: 13 December at 15:00 in Erba. Check the official shop for current availability." to "Inicio de la venta: 26 de noviembre a las 15:00. Partido: 13 de diciembre a las 15:00 en Erba. Consulta la tienda oficial para conocer la disponibilidad.",
        "Bologna home match: ticket information" to "Partido en casa contra el Bolonia: información sobre entradas",
        "General sale for the home sectors began on 19 November at 15:00 CET. Como host Bologna at the Sinigaglia on 12 December at 20:45 CET. The club's announcement also lists territorial restrictions and accessible ticketing information." to "La venta general para los sectores locales comenzó el 19 de noviembre a las 15:00 CET. El Como recibe al Bolonia en el Sinigaglia el 12 de diciembre a las 20:45 CET. El anuncio del club también recoge las restricciones territoriales y la información sobre entradas accesibles.",
        "Real Betis away ticket sales procedure" to "Procedimiento de venta de entradas para visitar al Real Betis",
        "Initial sales phase began 18 November for the match on 9 December. The official announcement lists prices, identification and entry rules; availability is not guaranteed." to "La primera fase de venta comenzó el 18 de noviembre para el partido del 9 de diciembre. El anuncio oficial detalla los precios y las normas de identificación y acceso; la disponibilidad no está garantizada.",
        "Calcio Como disputes Camello transfer links" to "Calcio Como cuestiona los rumores de fichaje de Camello",
        "The outlet reported in November that Camello was unlikely to be the January addition. Later reports have again linked him with Como; the situation is unconfirmed." to "En noviembre, el medio informó de que era poco probable que Camello llegara en enero. Informaciones posteriores lo han vuelto a vincular con el Como; la situación sigue sin confirmarse."
    )
    fun lookup(english:String,credit:String,target:String,original:Boolean=false):NewsField? {
        if(target!="es"||original||credit !in setOf("1907 Plus","1907 Live"))return null
        return texts[english.trim()]?.let{NewsField(it,"es")}
    }
}
