package com.theringcorrupts.live1907

import org.junit.Assert.*
import org.junit.Test
import java.time.Instant

class MatchCentreRulesTest {
    @Test fun missingPositionsNeverInventFormation() {
        assertNull(MatchCentreRules.formation(List(11){PitchPoint(.5,.5)}))
        assertNull(MatchCentreRules.formation(emptyList()))
        val raw=listOf(PitchPoint(.05,.5))+List(10){i->PitchPoint(.25+i/5*.5,.1+(i%5)*.2)}
        val points=MatchCentreRules.formation(raw)
        assertNotNull(points)
        assertTrue(points!!.first().y>.9)
    }
    @Test fun statBarsRequireRealNumbers() {
        assertEquals(.6f,MatchCentreRules.ratio("60%","40%")!!,.001f)
        assertNull(MatchCentreRules.ratio("—","0"))
        assertNull(MatchCentreRules.ratio("0","0"))
    }
    @Test fun completedAndOutOfWindowMatchesStopPolling() {
        val now=Instant.parse("2026-12-12T12:00:00Z")
        assertNull(MatchCentreRules.nextPoll(now,now,true,false,1))
        assertNull(MatchCentreRules.nextPoll(now,now,true,true,20))
        assertNull(MatchCentreRules.nextPoll(now.minusSeconds(15000),now,false,false,1))
        assertEquals(30000L,MatchCentreRules.nextPoll(now,now,false,false,1))
    }

    @Test fun recognizesComoAliases(){
        assertTrue(MatchCentreRules.sameTeam("Como 1907 Femminile","Como Women"))
        assertTrue(MatchCentreRules.isComo("Como 1907"))
        assertFalse(MatchCentreRules.sameTeam("Bologna","Como"))
    }
}
