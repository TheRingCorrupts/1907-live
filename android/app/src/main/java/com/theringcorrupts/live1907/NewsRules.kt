package com.theringcorrupts.live1907

import java.net.URI
import java.time.LocalDate
import java.util.Locale

internal object NewsRules {
    // Launch scope; other publisher integrations remain in the repository.
    val pausedPublishers = setOf("Sky Sport","Corriere dello Sport")
    // RSS permission is publisher-specific; TUTTOmercatoWEB is a different publisher.
    val directPublisher = "Tutto Calcio Como"
    // Editorial credit denotes our own writing; RSS permission alone is not translation permission.
    fun canTranslate(credit:String,rights:String):Boolean =
        credit in setOf("1907 Plus","1907 Live") || rights=="authorized"
    fun editorialSummary(credit:String,rights:String):Boolean =
        credit in setOf("1907 Plus","1907 Live") || rights=="authorized"
    val permittedAutomatic = setOf(directPublisher)
    val permittedFeedNames=setOf(directPublisher,"Tutto Calcio Como · Transfers","Tutto Calcio Como · Academy","Tutto Calcio Como · Women")
    private val officialPublishers=setOf("Como 1907","Como 1907 (IT)","Official tickets")
    fun launchAllowed(publisher:String,url:String):Boolean = when {
        publisher in permittedFeedNames -> allowed(url,"https://tuttocalciocomo.it/")
        publisher in officialPublishers -> allowed(url,"https://comofootball.com/") || allowed(url,"https://tickets.comofootball.com/")
        else -> false
    }
    val languages=linkedMapOf("en" to "English","it" to "Italian","fr" to "French","es" to "Spanish","de" to "German","id" to "Indonesian")
    fun fold(text:String)=java.text.Normalizer.normalize(text,java.text.Normalizer.Form.NFD).replace(Regex("\\p{M}+"),"").lowercase(Locale.ROOT).replace(Regex("\\s+")," ").trim()
    fun translationUrl(text:String,source:String,target:String):String? {
        if(source !in languages||target !in languages||source==target||text.length !in 4..2000)return null
        return "https://translate.google.com/?sl="+source+"&tl="+target+"&text="+java.net.URLEncoder.encode(text,"UTF-8")+"&op=translate"
    }
    fun feedSection(link:String,required:String):Boolean=runCatching {
        required.isBlank()||URI(link).path.split('/').firstOrNull{it.isNotBlank()}==required
    }.getOrDefault(false)
    fun sameTitleKey(publisher:String,date:String,title:String):String? {
        val normalized=fold(title).replace(Regex("[^\\p{L}\\p{N}]+")," ").trim()
        return if(normalized.length>=30&&publisher.isNotBlank()&&date.isNotBlank())fold(publisher)+"|"+date+"|"+normalized else null
    }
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
    fun category(title:String,metadata:String="",forced:String=""):String {
        val t=java.text.Normalizer.normalize(title+" "+metadata,java.text.Normalizer.Form.NFD).replace(Regex("\\p{M}+"),"").lowercase(Locale.ROOT)
        return when {
            Regex("bigliett|ticket|abbonament|settore ospiti|christmas pack").containsMatchIn(t)->"Tickets"
            forced=="Women"||Regex("femminil|women|lariane").containsMatchIn(t)->"Women"
            forced=="Academy"||Regex("primavera|academy|giovanil|under [0-9]+|\\bu[0-9]+\\b|youth").containsMatchIn(t)->"Academy"
            forced=="Transfers"->"Transfers"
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
