package com.theringcorrupts.live1907

internal object PerformanceRules {
    fun pollDelay(hasCandidates:Boolean)=if(hasCandidates)15_000L else 60_000L
    fun matchingPlayer(name:String,number:String,roster:List<Pair<String,String>>):String? {
        val normalized=PlayerStatisticsRules.identity(name)
        if(normalized.isBlank()||number.toIntOrNull()==null)return null
        return roster.filter{(candidate,shirt)->shirt.toIntOrNull()==number.toIntOrNull() && PlayerStatisticsRules.identity(candidate)==normalized}.singleOrNull()?.first
    }
}
