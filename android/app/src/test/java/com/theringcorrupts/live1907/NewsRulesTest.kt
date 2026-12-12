package com.theringcorrupts.live1907

import org.junit.Assert.*
import org.junit.Test
import java.time.LocalDate

class NewsRulesTest {
    @Test fun validatesPublisherHost() {
        val website="https://www.example.org/como/"
        assertTrue(NewsRules.allowed("https://example.org/article",website))
        assertFalse(NewsRules.allowed("https://example.org.evil.test/article",website))
        assertFalse(NewsRules.allowed("https://user@example.org/article",website))
        assertFalse(NewsRules.allowed("https://example.org:8443/article",website))
        assertFalse(NewsRules.allowed("http://example.org/article",website))
    }
    @Test fun deduplicatesTrackingLinks() {
        assertEquals(NewsRules.key("https://www.example.org/article/?utm_source=test"),NewsRules.key("https://example.org/article"))
        assertNotEquals(NewsRules.key("https://example.org/article?id=1"),NewsRules.key("https://example.org/article?id=2"))
    }
    @Test fun recentDatesOnly() {
        val today=LocalDate.parse("2026-12-12")
        assertTrue(NewsRules.recent("2026-12-01",today))
        assertFalse(NewsRules.recent("2026-10-01",today))
        assertFalse(NewsRules.recent("2027-01-01",today))
        assertFalse(NewsRules.recent("invalid",today))
    }

    @Test fun categoriesKeepYouthAndWomenSeparate(){
        assertEquals("Women",NewsRules.category("Como femminile: vittoria"))
        assertEquals("Academy",NewsRules.category("Primavera: convocati"))
        assertEquals("Transfers",NewsRules.category("Calciomercato: nuova trattativa"))
        assertEquals("Tickets",NewsRules.category("Biglietti Como"))
        assertEquals("Club",NewsRules.normalizedCategory("Stadium"))
        assertFalse("TUTTOmercatoWEB" in NewsRules.permittedAutomatic)
    }
}
