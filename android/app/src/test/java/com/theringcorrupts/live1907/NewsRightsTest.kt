package com.theringcorrupts.live1907
import org.junit.Assert.*
import org.junit.Test
class NewsRightsTest {
    @Test fun launchOnlyPermitsOfficialComoAndTutto(){
        assertTrue(NewsRules.launchAllowed("Como 1907","https://www.comofootball.com/en/example/"))
        assertTrue(NewsRules.launchAllowed("Tutto Calcio Como · Women","https://www.tuttocalciocomo.it/women/example"))
        assertFalse(NewsRules.launchAllowed("Calcio Como","https://www.calciocomo.it/example"))
        assertFalse(NewsRules.launchAllowed("TUTTOmercatoWEB","https://www.tuttomercatoweb.com/example"))
        assertFalse(NewsRules.launchAllowed("Como 1907","https://www.calciocomo.it/example"))
        assertFalse(NewsRules.launchAllowed("Tutto Calcio Como","https://tuttocalciocomo.it.evil.example/story"))
    }
    @Test fun rssPermissionDoesNotGrantTranslationOrSummary(){
        assertFalse(NewsRules.canTranslate("RSS",""))
        assertFalse(NewsRules.editorialSummary("RSS",""))
        assertFalse(NewsRules.canTranslate("Unknown","pending"))
        assertTrue(NewsRules.canTranslate("RSS","authorized"))
        assertTrue(NewsRules.canTranslate("1907 Plus",""))
        assertTrue(NewsRules.editorialSummary("1907 Live",""))
    }
}
