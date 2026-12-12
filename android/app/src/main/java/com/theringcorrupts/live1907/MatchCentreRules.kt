package com.theringcorrupts.live1907

import java.time.Duration
import java.time.Instant
import java.util.Locale
import kotlin.math.abs
import kotlin.math.roundToInt

internal data class PitchPoint(val x:Double,val y:Double)
internal object MatchCentreRules {
    fun isComo(team:String)=team.trim().lowercase(Locale.ROOT) in setOf("como","como 1907","como 1907 femminile","como 1907 women","como women")
    fun sameTeam(a:String,b:String)=a.trim().equals(b.trim(),true)||(isComo(a)&&isComo(b))
    fun formation(raw:List<PitchPoint>):List<PitchPoint>? {
        if(raw.size!=11 || raw.any{!it.x.isFinite() || !it.y.isFinite() || it.x !in 0.0..1.0 || it.y !in 0.0..1.0}) return null
        val keeper=raw.first()
        val xDepth=abs(keeper.x-.5)>abs(keeper.y-.5)
        val depth=if(xDepth) keeper.x else keeper.y
        if(abs(depth-.5)<=.2) return null
        val points=raw.map {p ->
            val across=if(xDepth) p.y else p.x
            val d=if(xDepth) p.x else p.y
            PitchPoint(across,if(depth<.5) 1-d else d)
        }
        if(points.drop(1).none{abs(it.y-points.first().y)>.35} ||
            points.map{(it.x*100).roundToInt() to (it.y*100).roundToInt()}.distinct().size!=11) return null
        return points
    }
    fun ratio(home:String,away:String):Float? {
        fun number(s:String)=s.trim().substringBefore(' ').removeSuffix("%").toDoubleOrNull()?.takeIf{it.isFinite()&&it>=0}
        val h=number(home) ?: return null
        val a=number(away) ?: return null
        return if(h+a>0 && (h+a).isFinite()) (h/(h+a)).toFloat() else null
    }
    fun nextPoll(kickoff:Instant,now:Instant,finished:Boolean,incomplete:Boolean,attempts:Int):Long? {
        val delta=Duration.between(kickoff,now).seconds
        if(delta < -172800 || delta > 14400 || (finished && (!incomplete || attempts>=20))) return null
        return when {delta>=-3600 -> 30_000L;delta>=-7200 -> 120_000L;else -> 900_000L}
    }
    fun statPriority(key:String):Int = when(key.lowercase(Locale.ROOT).filter{it.isLetterOrDigit()}) {
        "ballpossesion","ballpossession","possession" -> 0
        "expectedgoals" -> 1
        "totalshots","shots" -> 2
        "shotsontarget" -> 3
        "bigchance","bigchances" -> 4
        "accuratepasses" -> 5
        "corners" -> 6
        "fouls" -> 7
        "yellowcards" -> 8
        "redcards" -> 9
        else -> 100
    }
}
