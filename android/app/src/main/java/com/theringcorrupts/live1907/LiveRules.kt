package com.theringcorrupts.live1907

import java.time.Instant
import java.time.Duration

internal data class LiveScore(
    val status: String, val home: Int?, val away: Int?, val minute: Int?,
    val clock: String?, val checked: Instant, val updated: Instant?, val source: String
) {
    val final: Boolean get() = status == "FINISHED" && home != null && away != null && home >= 0 && away >= 0
    val hasScore: Boolean get() = home != null && away != null && home >= 0 && away >= 0
    val playing: Boolean get() = status in setOf("IN_PLAY","LIVE","PAUSED")
    fun fresh(now: Instant): Boolean {
        if(final) return true
        if(Duration.between(checked,now).seconds !in -30..180) return false
        if(source == "PitchAPI" && playing) {
            val stamp = updated ?: return false
            if(Duration.between(stamp,now).seconds !in -30..90) return false
        }
        return true
    }
    fun displayStatus(kickoff: Instant?, now: Instant): String {
        if(final) return "Full time"
        if(playing && kickoff != null && Duration.between(kickoff,now).seconds >= 125*60 &&
            (source != "PitchAPI" || !fresh(now))) return "Awaiting final result"
        if(!fresh(now)) return "Last report · may be stale"
        return when(status) {
            "PAUSED" -> "Half time"
            "IN_PLAY","LIVE" -> "In play" + (clock?.let { " · "+it } ?: minute?.let { " · "+it+"′" } ?: "")
            "SUSPENDED" -> "Suspended"
            "POSTPONED" -> "Postponed"
            "CANCELLED" -> "Cancelled"
            else -> "Awaiting result"
        }
    }
}

internal object LiveRules {
    fun inWindow(kickoff: Instant, now: Instant): Boolean =
        Duration.between(kickoff,now).seconds in -900..14400
    fun preferred(old: LiveScore?, incoming: LiveScore, now: Instant): LiveScore {
        if(old == null) return incoming
        if(old.final) return old
        if(incoming.final) return incoming
        if(old.source == "PitchAPI" && incoming.source != "PitchAPI" && old.fresh(now)) return old
        if(old.source == incoming.source && old.updated != null && incoming.updated != null && incoming.updated < old.updated) return old
        return incoming
    }
    fun sameKickoff(a: Instant,b: Instant): Boolean = kotlin.math.abs(Duration.between(a,b).seconds) < 120
}
