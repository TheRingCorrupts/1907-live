package com.theringcorrupts.live1907

import java.text.Normalizer
import java.util.Locale
import java.time.Instant

internal object PlayerStatisticsRules {
    private val counts=setOf("appearances","starts","minutes","goals","assists","cleanSheets","matches","wins","draws","losses","goalsFor","goalsAgainst","saves","clearances","interceptions","touches","chancesCreated","yellowCards","redCards")
    fun identity(name:String)=Normalizer.normalize(name.trim(),Normalizer.Form.NFD).replace(Regex("\\p{M}+"),"").lowercase(Locale.ROOT).replace(Regex("\\s+")," ")
    fun checked(raw:Map<String,Double?>,covered:Int,coach:Boolean):Map<String,Double>? {
        val valid=raw.mapNotNull{(key,value)->value?.takeIf{it.isFinite()&&it>=0&&(key !in counts||it%1.0==0.0)}?.let{key to it}}.toMap().toMutableMap()
        val total=valid[if(coach)"matches" else "appearances"] ?: return null
        if(covered<=0||total>covered) return null
        for(key in listOf("starts","cleanSheets","wins","draws","losses")) if((valid[key] ?: 0.0)>total) valid.remove(key)
        if((valid["minutes"] ?: 0.0)>total*150) valid.remove("minutes")
        if(coach) {
            val w=valid["wins"];val d=valid["draws"];val l=valid["losses"]
            if(w==null||d==null||l==null||w+d+l!=total) listOf("wins","draws","losses","winRate","pointsPerLeagueMatch").forEach{valid.remove(it)}
        }
        if((valid["winRate"] ?: 0.0)>100) valid.remove("winRate")
        if((valid["pointsPerLeagueMatch"] ?: 0.0)>3) valid.remove("pointsPerLeagueMatch")
        if((valid["averageRating"] ?: 0.0)>10) valid.remove("averageRating")
        return valid
    }
    fun visible(key:String,value:Double?,coach:Boolean=false)=value!=null&&value.isFinite()&&value>=0&&(coach||key=="appearances"||key=="cleanSheets"||value>0)
}
