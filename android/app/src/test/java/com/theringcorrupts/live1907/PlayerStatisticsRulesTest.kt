package com.theringcorrupts.live1907

import org.junit.Assert.*
import org.junit.Test

class PlayerStatisticsRulesTest {
    @Test fun unknownAndZeroStayDistinct(){
        assertFalse(PlayerStatisticsRules.visible("goals",null))
        assertFalse(PlayerStatisticsRules.visible("goals",0.0))
        assertTrue(PlayerStatisticsRules.visible("cleanSheets",0.0))
        assertTrue(PlayerStatisticsRules.visible("appearances",0.0))
    }
    @Test fun rejectsImpossibleAppearancesAndWithholdsMinutes(){
        assertNull(PlayerStatisticsRules.checked(mapOf("appearances" to 12.0),10,false))
        val checked=PlayerStatisticsRules.checked(mapOf("appearances" to 2.0,"minutes" to 301.0,"goals" to null),10,false)!!
        assertFalse(checked.containsKey("minutes"));assertFalse(checked.containsKey("goals"))
    }
    @Test fun coachRecordMustReconcile(){
        val checked=PlayerStatisticsRules.checked(mapOf("matches" to 3.0,"wins" to 2.0,"draws" to 2.0,"losses" to 0.0,"winRate" to 80.0),5,true)!!
        assertFalse(checked.containsKey("wins"));assertFalse(checked.containsKey("winRate"))
    }
    @Test fun accentInsensitiveIdentity(){assertEquals(PlayerStatisticsRules.identity("Cesc Fàbregas"),PlayerStatisticsRules.identity("CESC FABREGAS"))}
}
