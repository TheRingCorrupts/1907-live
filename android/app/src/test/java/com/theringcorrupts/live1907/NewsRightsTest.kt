package com.theringcorrupts.live1907
import org.junit.Assert.*
import org.junit.Test
class NewsRightsTest {
    @Test fun rssPermissionDoesNotGrantTranslationOrSummary(){
        assertFalse(NewsRules.canTranslate("RSS",""))
        assertFalse(NewsRules.editorialSummary("RSS",""))
        assertFalse(NewsRules.canTranslate("Unknown","pending"))
        assertTrue(NewsRules.canTranslate("RSS","authorized"))
        assertTrue(NewsRules.canTranslate("1907 Plus",""))
        assertTrue(NewsRules.editorialSummary("1907 Live",""))
    }
}
