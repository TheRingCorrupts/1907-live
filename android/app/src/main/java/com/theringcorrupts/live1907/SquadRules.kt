package com.theringcorrupts.live1907

import java.time.LocalDate
import java.time.Period
import java.time.temporal.ChronoUnit

internal object SquadRules {
    private fun birth(value:String,today:LocalDate):LocalDate? = runCatching {LocalDate.parse(value)}.getOrNull()?.takeIf {
        !it.isAfter(today) && Period.between(it,today).years in 0..100
    }
    fun age(value:String,today:LocalDate):Int? = birth(value,today)?.let {Period.between(it,today).years}
    fun daysUntilBirthday(value:String,today:LocalDate):Int? = birth(value,today)?.let {date ->
        val thisYear=date.withYear(today.year)
        val next=if(thisYear.isBefore(today)) date.withYear(today.year+1) else thisYear
        ChronoUnit.DAYS.between(today,next).toInt()
    }
}
