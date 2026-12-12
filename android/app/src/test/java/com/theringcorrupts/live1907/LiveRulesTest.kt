package com.theringcorrupts.live1907

import java.time.Instant
import org.junit.Assert.*
import org.junit.Test

class LiveRulesTest {
    private val now = Instant.parse("2026-12-09T19:00:00Z")
    private fun score(status: String = "IN_PLAY", source: String = "PitchAPI", checked: Instant = now, updated: Instant? = now) =
        LiveScore(status,2,1,80,null,checked,updated,source)

    @Test fun pollingWindowHasBoundaries() {
        assertTrue(LiveRules.inWindow(now.plusSeconds(900),now))
        assertFalse(LiveRules.inWindow(now.plusSeconds(901),now))
        assertTrue(LiveRules.inWindow(now.minusSeconds(14400),now))
        assertFalse(LiveRules.inWindow(now.minusSeconds(14401),now))
    }
    @Test fun completedMatchNeverRegresses() {
        val final=score("FINISHED")
        assertEquals(final,LiveRules.preferred(final,score(),now))
        assertEquals(final,LiveRules.preferred(score(),final,now))
    }
    @Test fun stalePitchDoesNotBlockFallback() {
        val old=score(updated=now.minusSeconds(91))
        val delayed=score(source="Football-Data.org")
        assertFalse(old.fresh(now))
        assertEquals(delayed,LiveRules.preferred(old,delayed,now))
    }
    @Test fun freshPitchPreferredOverDelayedInPlay() {
        val pitch=score()
        assertEquals(pitch,LiveRules.preferred(pitch,score(source="Football-Data.org"),now))
    }
    @Test fun staleReportDoesNotPretendToBeLive() {
        val old=score(updated=now.minusSeconds(91))
        assertEquals("Last report · may be stale",old.displayStatus(now.minusSeconds(3000),now))
        assertEquals("Awaiting final result",old.displayStatus(now.minusSeconds(7500),now))
    }
    @Test fun delayedInPlayNeverAssumesFullTime() {
        val delayed=score(source="Football-Data.org")
        assertEquals("Awaiting final result",delayed.displayStatus(now.minusSeconds(7500),now))
        assertFalse(delayed.final)
    }
    @Test fun matchKickoffMustBeClose() {
        assertTrue(LiveRules.sameKickoff(now,now.plusSeconds(119)))
        assertFalse(LiveRules.sameKickoff(now,now.plusSeconds(120)))
    }
    @Test fun finalRequiresBothScores() {
        assertFalse(score("FINISHED").copy(away=null).final)
        assertFalse(score("FINISHED").copy(home=-1).final)
    }
    @Test fun olderSameSourceReportDoesNotWin() {
        val old=score()
        val incoming=score(updated=now.minusSeconds(10)).copy(home=1)
        assertEquals(old,LiveRules.preferred(old,incoming,now))
    }

    @Test fun outOfRangeScoreIsNotFinal(){
        assertFalse(score("FINISHED").copy(home=31).final)
        assertFalse(score().copy(away=31).hasScore)
        assertEquals(score(),LiveRules.preferred(score(),score("FINISHED").copy(home=31),now))
    }
}
