package com.theringcorrupts.live1907
import java.time.Instant
import org.junit.Assert.*
import org.junit.Test
class StatisticsCoverageTest {
    private val now=Instant.parse("2026-12-12T20:00:00Z")
    private fun scope(id:String="history",covered:Int=10,complete:Boolean=true)=StatScope(id,"2026/27","Serie A",covered,if(complete)covered else covered+1,complete,emptyList(),emptyList())
    @Test fun previousCompleteCoverageIsProtected(){
        val old=StatSnapshot(now,listOf(scope()))
        assertFalse(StatSnapshot(now.plusSeconds(60),listOf(scope(covered=9))).preservesCoverage(old))
        assertFalse(StatSnapshot(now.plusSeconds(60),listOf(scope(complete=false))).preservesCoverage(old))
        assertFalse(StatSnapshot(now.plusSeconds(60),listOf(scope(id="other"))).preservesCoverage(old))
        assertFalse(StatSnapshot(now.minusSeconds(1),listOf(scope())).preservesCoverage(old))
        assertTrue(StatSnapshot(now.plusSeconds(60),listOf(scope(covered=11))).preservesCoverage(old))
    }
}
