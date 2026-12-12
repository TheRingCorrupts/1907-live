package com.theringcorrupts.live1907

import org.junit.Assert.*
import org.junit.Test

class PerformanceRulesTest {
    @Test fun idlePollingIsSlower(){assertEquals(15000L,PerformanceRules.pollDelay(true));assertEquals(60000L,PerformanceRules.pollDelay(false))}
    @Test fun lineupProfileRequiresBothNameAndShirt(){
        val roster=listOf("Nico Paz" to "10","Robert Sánchez" to "97")
        assertEquals("Robert Sánchez",PerformanceRules.matchingPlayer("Robert Sanchez","97",roster))
        assertNull(PerformanceRules.matchingPlayer("Nico Paz","97",roster))
        assertNull(PerformanceRules.matchingPlayer("Paz","10",roster))
        assertNull(PerformanceRules.matchingPlayer("Nico Paz","10",roster+("Nico Paz" to "10")))
    }
}
