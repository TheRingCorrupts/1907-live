package com.theringcorrupts.live1907

import org.junit.Assert.*
import org.junit.Test
import java.time.LocalDate

class ArchiveRulesTest {
    private val today=LocalDate.parse("2026-12-12")
    private val old=ArchiveIndex("old","matches",1980,LocalDate.parse("1980-12-12"),listOf("Milan"))
    private val undated=ArchiveIndex("undated","origins",1907,null,emptyList())
    private val future=ArchiveIndex("future","matches",2027,LocalDate.parse("2027-12-12"),listOf("Milan"))
    @Test fun exactHistoricalAnniversary(){
        assertEquals(listOf(old),ArchiveRules.anniversaries(listOf(old,undated,future),today))
    }
    @Test fun dailyFactExcludesAnniversaryAndFuture(){
        assertEquals(undated,ArchiveRules.daily(listOf(old,undated,future),today))
    }
    @Test fun relatedAndSearchRespectIdentity(){
        assertEquals(listOf(old),ArchiveRules.related(listOf(old,undated),"MILAN",false))
        assertTrue(ArchiveRules.related(listOf(old),"Milan",true).isEmpty())
        assertTrue(ArchiveRules.matches("fabregas 2022","Cesc Fàbregas","2022"))
    }
}
