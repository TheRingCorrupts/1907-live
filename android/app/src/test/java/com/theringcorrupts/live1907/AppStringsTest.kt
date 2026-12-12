package com.theringcorrupts.live1907
import org.junit.Assert.*
import org.junit.Test
class AppStringsTest {
 @Test fun languagesAndFallback(){
    assertEquals(6,AppStrings.languages.size)
    assertEquals("Partite",AppStrings.text("Matches","it"))
    assertEquals("SPIELE",AppStrings.text("MATCHES","de"))
    assertEquals("Como 1907",AppStrings.text("Como 1907","fr"))
    assertEquals("en",AppStrings.resolve("unknown"))
 }
 @Test fun localizedDates(){
    assertNotEquals(AppStrings.date("2026-12-12","en"),AppStrings.date("2026-12-12","it"))
    assertEquals("TBD",AppStrings.date("TBD","fr"))
 }
}
