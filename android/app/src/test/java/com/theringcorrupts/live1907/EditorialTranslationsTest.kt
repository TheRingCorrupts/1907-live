package com.theringcorrupts.live1907
import org.junit.Assert.*
import org.junit.Test
class EditorialTranslationsTest {
    @Test fun allBundledEditorialLanguagesHaveExactCoverage(){
        val sources=listOf(
            "Christmas Pack ’26: tickets for Lecce, Lazio and Napoli",
            "The three-match pack covers Lecce (3 January), Lazio (10 January) and Napoli (24 January, date and time provisional). Priority sales close on 12 December at 12:00 CET; general sales open on 15 December at 15:00 CET, subject to availability. See the official announcement for eligibility and payment rules.",
            "Women's team: official club statement",
            "Women: free admission to Moncalieri friendly on 5 December",
            "Event date: 5 December, noon, SNEF Lambrone in Erba. The club announced free admission.",
            "Calcio Como reports Varela is not a January target",
            "The local outlet reports that Monza striker Gustavo Varela is not a January target, contrary to earlier speculation. This is reporting, not a club announcement.",
            "Fàbregas enters Premier League Hall of Fame",
            "The club confirmed its head coach's inclusion in the Premier League's 2026 Hall of Fame class.",
            "Fàbregas previews the Monza derby",
            "Watch the coach's pre-match press conference, covering the derby, the cup defeat and his Hall of Fame recognition.",
            "Squad update: Diao and Addai return",
            "The squad for Monza includes returning players; Luis Milla remains unavailable.",
            "Local report discusses another attacking option in England",
            "The outlet reports another potential forward option in England alongside previously reported names. No agreement has been announced.",
            "Primavera advance past Milan on penalties",
            "The youth side qualified for the last 16 of the cup after winning the shootout 5–4.",
            "Ludi discusses January plans and Kean's recovery",
            "The sporting director said the club would assess Kean's recovery before deciding whether to recruit another striker. No signing was announced.",
            "Reports link Como with Emegha, Zirkzee and Camello",
            "The outlet reports three possible January attacking targets following Kean's injury. These are reported names, not confirmed negotiations.",
            "Falsini discusses Primavera development",
            "The youth coach discussed the team's progress ahead of the Milan cup tie.",
            "Coppa Italia: Como eliminated by Cremonese",
            "Como were eliminated from the Coppa Italia after a 2–0 home defeat to Cremonese in the round of 16 on 2 December.",
            "Como–Cremonese: cup match information",
            "Como hosted Cremonese at the Sinigaglia on 2 December in the Coppa Italia round of 16. The match was scheduled for 21:00 CET.",
            "Monza away tickets: sale restrictions for Como residents",
            "The club announced restrictions for the 5 December derby: residents of Como province cannot purchase tickets in any sector. Away-sector purchases closed at 19:00 on 4 December. See the official notice for eligibility rules.",
            "Ludi responds to Esposito and Camello speculation",
            "Ludi praised both forwards but said a decision depends on Kean's condition and the team's needs. Neither move was confirmed.",
            "Sinigaglia: proposed 80-year concession",
            "Local reporting describes an 80-year concession in the proposed stadium plan. These are reported proposal details, not a final approval.",
            "Primavera earn a draw at Parma",
            "Como drew 2–2, with a late equaliser from Broggian.",
            "Revised Sinigaglia proposal removes hotel",
            "The reported revision reduces commercial space and removes the hotel, with projected investment more than 40% lower.",
            "Como 1907 Women–Parma ticket information",
            "Sale start: 26 November at 15:00. Match: 13 December at 15:00 in Erba. Check the official shop for current availability.",
            "Bologna home match: ticket information",
            "General sale for the home sectors began on 19 November at 15:00 CET. Como host Bologna at the Sinigaglia on 12 December at 20:45 CET. The club's announcement also lists territorial restrictions and accessible ticketing information.",
            "Real Betis away ticket sales procedure",
            "Initial sales phase began 18 November for the match on 9 December. The official announcement lists prices, identification and entry rules; availability is not guaranteed.",
            "Calcio Como disputes Camello transfer links",
            "The outlet reported in November that Camello was unlikely to be the January addition. Later reports have again linked him with Como; the situation is unconfirmed."
        )
        assertEquals(45,sources.size)
        for(language in listOf("fr","es","de","id"))for(source in sources){
            val result=EditorialTranslations.lookup(source,"1907 Plus",language)
            assertNotNull("$language: $source",result)
            assertEquals(language,result?.language)
            assertTrue(result?.text?.isNotBlank()==true)
            assertNull(EditorialTranslations.lookup(source,"RSS",language))
            assertNull(EditorialTranslations.lookup(source,"1907 Plus",language,true))
            assertNull(EditorialTranslations.lookup(source+" revised","1907 Plus",language))
        }
    }
}
