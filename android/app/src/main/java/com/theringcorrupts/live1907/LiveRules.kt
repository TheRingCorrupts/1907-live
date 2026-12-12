package com.theringcorrupts.live1907

import java.time.Instant
import java.time.Duration

internal data class LiveScore(
    val status: String, val home: Int?, val away: Int?, val minute: Int?,
    val clock: String?, val checked: Instant, val updated: Instant?, val source: String
) {
    val final: Boolean get() = status == "FINISHED" && home != null && away != null && home in 0..30 && away in 0..30
    val hasScore: Boolean get() = home != null && away != null && home in 0..30 && away in 0..30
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
    fun displayMinute(now: Instant): String? {
        val reported = clock ?: minute?.let { "$it′" }
        if(!fresh(now) || status !in setOf("LIVE","IN_PLAY")) return null
        val m=minute ?: return reported
        val stamp=updated ?: return reported
        if(source != "PitchAPI" || m !in 1..89 || m == 45 || reported?.contains("+")==true ||
            Duration.between(checked,now).seconds !in 0..90) return reported
        return if(Duration.between(stamp,now).seconds in 60..90) "≈"+(m+1)+"′" else reported
    }
    fun displayStatus(kickoff: Instant?, now: Instant): String {
        if(final) return "Full time"
        if(playing && kickoff != null && Duration.between(kickoff,now).seconds >= 125*60 &&
            (source != "PitchAPI" || !fresh(now))) return "Awaiting final result"
        if(!fresh(now)) return "Last report · may be stale"
        return when(status) {
            "PAUSED" -> "Half time"
            "IN_PLAY","LIVE" -> "In play" + (displayMinute(now)?.let { " · "+it } ?: "")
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
        if(incoming.status=="FINISHED"&&!incoming.final)return old
        if(incoming.final) return incoming
        if(old.source == "PitchAPI" && incoming.source != "PitchAPI" && old.fresh(now)) return old
        if(old.source == incoming.source && old.updated != null && incoming.updated != null && incoming.updated < old.updated) return old
        return incoming
    }
    fun sameKickoff(a: Instant,b: Instant): Boolean = kotlin.math.abs(Duration.between(a,b).seconds) < 120
}

internal object MatchdayRules {
    private val terminal = setOf("FINISHED","POSTPONED","SUSPENDED","CANCELLED","AWARDED")
    // Legacy editorial fixtures omit a status; only explicit finals or legacy completed scores qualify.
    fun confirmedFinal(status:String,home:Int,away:Int):Boolean =
        home in 0..30 && away in 0..30 && status in setOf("","FINISHED","AWARDED")
    fun eligible(finished: Boolean, status: String, observed: String?): Boolean =
        !finished && status !in terminal && observed !in terminal
    fun pending(kickoff: Instant?, now: Instant, finished: Boolean, status: String, observed: String?): Boolean =
        eligible(finished,status,observed) && kickoff != null && Duration.between(kickoff,now).seconds in 0 until 21600
}
internal data class MatchGoal(val player: String, val minute: Int, val added: Int, val side: String, val type: String) {
    val label: String get() = player+" "+minute+(if(added>0) "+$added" else "")+"′"+when(type) {
        "penalty" -> " (Penalty)"
        "own_goal" -> " (Own goal)"
        else -> ""
    }
}
internal data class VerifiedGoals(val home: Int, val away: Int, val goals: List<MatchGoal>)
internal object GoalRules {
    fun validate(goals: List<MatchGoal>, home: Int, away: Int): VerifiedGoals? {
        if(home !in 0..30 || away !in 0..30) return null
        val unique=goals.distinct()
        if(unique.size != home+away || unique.any { it.player.isBlank() || it.minute !in 0..150 ||
            it.added !in 0..30 || it.side !in setOf("home","away") || it.type !in setOf("goal","penalty","own_goal") }) return null
        if(unique.none { it.type=="own_goal" } && (unique.count { it.side=="home" } != home ||
            unique.count { it.side=="away" } != away)) return null
        return VerifiedGoals(home,away,unique.sortedWith(compareBy({it.minute},{it.added},{it.player})))
    }
}
