package com.theringcorrupts.live1907

import java.net.URI
import java.time.LocalDate
import java.util.Locale

internal object NewsRules {
    // Broad national feeds remain paused on Android; local and official editorial links stay available.
    val pausedPublishers = setOf("Sky Sport","Corriere dello Sport")
    val categories = setOf("Football","Matchday","Transfers","Stadium","Academy","Women","Club","Tickets")
    private fun host(value: String) = value.lowercase(Locale.ROOT).removePrefix("www.")
    fun allowed(link:String, website:String):Boolean = runCatching {
        val uri=URI(link)
        val source=URI(website)
        uri.scheme=="https" && uri.host!=null && uri.userInfo==null && uri.port==-1 &&
            source.scheme=="https" && source.host!=null && host(uri.host)==host(source.host)
    }.getOrDefault(false)
    fun key(link:String):String? = runCatching {
        val uri=URI(link)
        require(uri.scheme=="https" && uri.host!=null && uri.userInfo==null && uri.port==-1)
        val query=uri.rawQuery?.split("&")?.filterNot { it.startsWith("utm_",true) || it.startsWith("fbclid=",true) || it.startsWith("gclid=",true) }?.joinToString("&").orEmpty()
        host(uri.host)+uri.rawPath.orEmpty().trimEnd('/')+if(query.isEmpty()) "" else "?"+query
    }.getOrNull()
    fun recent(date:String,today:LocalDate):Boolean = runCatching {
        val d=LocalDate.parse(date)
        !d.isBefore(today.minusDays(30)) && !d.isAfter(today.plusDays(1))
    }.getOrDefault(false)
}
