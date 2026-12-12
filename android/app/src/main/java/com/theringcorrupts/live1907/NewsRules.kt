package com.theringcorrupts.live1907

import java.net.URI
import java.time.LocalDate
import java.util.Locale

internal object NewsRules {
    // Broad national feeds remain paused on Android; local and official editorial links stay available.
    val pausedPublishers = setOf("Sky Sport","Corriere dello Sport")
    // RSS permission is publisher-specific; TUTTOmercatoWEB is a different publisher.
    val directPublisher = "Tutto Calcio Como"
    val permittedAutomatic = setOf(directPublisher)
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
    fun category(title:String,metadata:String=""):String {
        val t=java.text.Normalizer.normalize(title+" "+metadata,java.text.Normalizer.Form.NFD).replace(Regex("\\p{M}+"),"").lowercase(Locale.ROOT)
        return when {
            Regex("bigliett|ticket|abbonament|settore ospiti|christmas pack").containsMatchIn(t)->"Tickets"
            Regex("femminil|women|lariane").containsMatchIn(t)->"Women"
            Regex("primavera|academy|giovanil|under [0-9]+|\\bu[0-9]+\\b|youth").containsMatchIn(t)->"Academy"
            Regex("calciomercato|\\bmercato\\b|trattativ|prestito|cessione|ceduto|signing|rumou?r|nel mirino|rinnovo|transfer").containsMatchIn(t)->"Transfers"
            Regex("sinigaglia.*progetto|riqualific|partnership|sponsor|hall of fame|societa").containsMatchIn(t)->"Club"
            Regex("conferenza|press conference|match report|preview|pagelle|derby|convocat|matchday").containsMatchIn(t)->"Matchday"
            else->"Football"
        }
    }
    fun displayCategory(key:String)=when(key){"Football"->"First team";"Stadium"->"Club";else->key}
    fun normalizedCategory(key:String)=if(key=="Stadium") "Club" else key
    fun recent(date:String,today:LocalDate):Boolean = runCatching {
        val d=LocalDate.parse(date)
        !d.isBefore(today.minusDays(30)) && !d.isAfter(today.plusDays(1))
    }.getOrDefault(false)
}
