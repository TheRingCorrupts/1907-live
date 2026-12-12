package com.theringcorrupts.live1907

import java.time.LocalDate
import org.junit.Assert.*
import org.junit.Test

class SquadRulesTest {
    private val today=LocalDate.parse("2026-12-12")
    @Test fun ageUsesBirthdayAndUnknownStaysUnknown() {
        assertEquals(26,SquadRules.age("2000-12-12",today))
        assertEquals(25,SquadRules.age("2000-12-13",today))
        assertNull(SquadRules.age("",today))
        assertNull(SquadRules.age("2027-01-01",today))
    }
    @Test fun birthdayCrossesCalendarYear() {
        assertEquals(0,SquadRules.daysUntilBirthday("2000-12-12",today))
        assertEquals(1,SquadRules.daysUntilBirthday("2000-12-13",today))
        assertEquals(20,SquadRules.daysUntilBirthday("2000-01-01",today))
        assertNull(SquadRules.daysUntilBirthday("bad",today))
    }
}
