package com.theringcorrupts.live1907

import android.util.Xml
import org.xmlpull.v1.XmlPullParser
import org.json.JSONObject
import java.io.StringReader
import java.time.*
import java.time.format.DateTimeFormatter
import java.util.Locale

internal object PublisherFeed {
    // Only reduced RSS headlines and original links; no HTML articles or photographs.
    fun read(xml:String,website:String,today:LocalDate,forced:String="",section:String=""):List<JSONObject> {
        require(xml.length<=2_000_000 && !Regex("<!DOCTYPE|<!ENTITY",RegexOption.IGNORE_CASE).containsMatchIn(xml))
        val parser=Xml.newPullParser()
        parser.setFeature(XmlPullParser.FEATURE_PROCESS_DOCDECL,false)
        parser.setInput(StringReader(xml))
        val output=mutableListOf<JSONObject>()
        var inside=false;var itemDepth=0;var field="";var fieldDepth=0
        var title="";var link="";var date="";var metadata=""
        var root=false;var seen=0
        while(parser.eventType!=XmlPullParser.END_DOCUMENT && seen<150) {
            when(parser.eventType) {
                XmlPullParser.START_TAG -> {
                    val tag=parser.name.substringAfter(':').lowercase(Locale.ROOT)
                    if(tag=="rss"||tag=="feed")root=true
                    if(!inside&&(tag=="item"||tag=="entry")) {
                        inside=true;itemDepth=parser.depth;title="";link="";date="";metadata="";field=""
                    } else if(inside&&parser.depth==itemDepth+1) {
                        field=tag;fieldDepth=parser.depth
                        if(tag=="link"&&(parser.getAttributeValue(null,"rel") ?: "alternate")=="alternate") parser.getAttributeValue(null,"href")?.let{link=it}
                    }
                }
                XmlPullParser.TEXT,XmlPullParser.CDSECT -> if(inside&&field.isNotEmpty()) {
                    val value=parser.text.orEmpty().take(500)
                    when(field){"title"->title=(title+value).take(500);"link"->link=(link+value).take(2000);"pubdate","published","updated","date"->date=(date+value).take(150);"category"->metadata=(metadata+" "+value).take(500)}
                }
                XmlPullParser.END_TAG -> {
                    if(inside&&parser.depth==itemDepth) {
                        seen++;inside=false
                        val headline=title.replace(Regex("<[^>]+>"),"").trim()
                        val day=runCatching{ZonedDateTime.parse(date.trim(),DateTimeFormatter.RFC_1123_DATE_TIME).toLocalDate()}.getOrNull()
                            ?:runCatching{OffsetDateTime.parse(date.trim()).toLocalDate()}.getOrNull()
                            ?:runCatching{LocalDate.parse(date.trim())}.getOrNull()
                        val url=link.trim()
                        val relevantWomen=forced!="Women"||Regex("como 1907|1907 women|como femminil|lariane",RegexOption.IGNORE_CASE).containsMatchIn(headline+" "+metadata)
                        if(headline.length in 4..350&&day!=null&&NewsRules.recent(day.toString(),today)&&NewsRules.allowed(url,website)&&NewsRules.feedSection(url,section)&&relevantWomen) {
                            val key=NewsRules.key(url)
                            if(key!=null)output.add(JSONObject().put("id","rss-"+key).put("title",headline).put("titleIT",headline).put("date",day.toString())
                                .put("publisher",NewsRules.directPublisher).put("category",NewsRules.category(headline,metadata,forced)).put("url",url).put("urlIT",url).put("credit","RSS"))
                        }
                        field=""
                    } else if(inside&&parser.depth==fieldDepth)field=""
                }
            }
            parser.next()
        }
        require(root)
        return output.distinctBy{it.optString("id")}.sortedByDescending{it.optString("date")}.take(100)
    }
}
