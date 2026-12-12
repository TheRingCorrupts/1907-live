package com.theringcorrupts.live1907

import java.time.Instant
import org.junit.Assert.*
import org.junit.Test

class MatchdayRulesTest {
    private val now = Instant.parse("2026-12-09T19:00:00Z")
    private fun score(minute:Int=60,status:String="IN_PLAY",source:String="PitchAPI",elapsed:Long=65,clock:String?=null) =
        LiveScore(status,1,0,minute,clock,now.minusSeconds(elapsed),now.minusSeconds(elapsed),source)
    @Test fun kickoffGapRetainsMatchUntilSixHours() {
        assertTrue(MatchdayRules.pending(now,now,false,"TIMED",null))
        assertTrue(MatchdayRules.pending(now.minusSeconds(21599),now,false,"TIMED",null))
        assertFalse(MatchdayRules.pending(now.minusSeconds(21600),now,false,"TIMED",null))
        assertFalse(MatchdayRules.pending(now.plusSeconds(1),now,false,"TIMED",null))
    }
    @Test fun finalAndPostponedCannotBeCurrent() {
        assertFalse(MatchdayRules.pending(now,now,true,"FINISHED",null))
        assertFalse(MatchdayRules.pending(now,now,false,"POSTPONED",null))
        assertFalse(MatchdayRules.pending(now,now,false,"TIMED","FINISHED"))
    }
    @Test fun clockEstimateNeverInventsSecondsOrMultipleMinutes() {
        assertEquals("≈61′",score().displayMinute(now))
        assertEquals("60′",score(elapsed=59).displayMinute(now))
        assertNull(score(elapsed=91).displayMinute(now))
    }
    @Test fun noEstimateAtBoundariesOrFromFallback() {
        assertEquals("45′",score(minute=45).displayMinute(now))
        assertEquals("90′",score(minute=90).displayMinute(now))
        assertEquals("45+2′",score(minute=44,clock="45+2′").displayMinute(now))
        assertEquals("60′",score(source="Football-Data.org").displayMinute(now))
        assertNull(score(status="PAUSED").displayMinute(now))
    }
    private val goal=MatchGoal("Example 9",30,0,"home","goal")
    private val away=MatchGoal("Example 12",58,0,"away","goal")
    @Test fun goalsMustReconcileWithScoreAndTeam() {
        assertNotNull(GoalRules.validate(listOf(goal,away),1,1))
        assertNull(GoalRules.validate(listOf(goal),1,1))
        assertNull(GoalRules.validate(listOf(goal,away),2,0))
        assertNull(GoalRules.validate(listOf(goal.copy(player="")),1,0))
        assertNull(GoalRules.validate(listOf(goal.copy(minute=151)),1,0))
    }
    @Test fun duplicateEventsAreNotDoubleCounted() {
        assertNotNull(GoalRules.validate(listOf(goal,goal),1,0))
        assertNull(GoalRules.validate(listOf(goal,goal),2,0))
    }
    @Test fun ownGoalsCanUseNeutralChronologicalList() {
        val own=away.copy(type="own_goal",added=2)
        val valid=GoalRules.validate(listOf(own,goal),2,0)
        assertEquals(listOf(goal,own),valid?.goals)
        assertTrue(own.label.contains("58+2′"))
    }

    @org.junit.Test fun finalScoresRequireTerminalStatus() {
        org.junit.Assert.assertTrue(MatchdayRules.confirmedFinal("FINISHED",2,1))
        org.junit.Assert.assertTrue(MatchdayRules.confirmedFinal("",1,0))
        org.junit.Assert.assertFalse(MatchdayRules.confirmedFinal("TIMED",0,0))
        org.junit.Assert.assertFalse(MatchdayRules.confirmedFinal("IN_PLAY",2,1))
        org.junit.Assert.assertFalse(MatchdayRules.confirmedFinal("FINISHED",-1,0))
    }
}
