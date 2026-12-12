package com.theringcorrupts.live1907

import android.content.Context
import org.json.JSONObject
import org.json.JSONArray
import java.time.Instant
import java.util.Locale
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private fun JSONObject.text(k:String)=if(isNull(k)) "" else optString(k).trim()
private fun JSONObject.objects(k:String):List<JSONObject> = optJSONArray(k)?.let{a -> (0 until a.length()).mapNotNull{a.optJSONObject(it)}}.orEmpty()
private fun JSONObject.strings(k:String):List<String> = optJSONArray(k)?.let{a -> (0 until a.length()).mapNotNull{a.opt(it) as? String}}.orEmpty()
private fun JSONObject.whole(k:String,max:Int):Int? = (opt(k) as? Number)?.toDouble()?.takeIf{it.isFinite()&&it>=0&&it<=max&&it==it.toInt().toDouble()}?.toInt()
private fun JSONObject.decimal(k:String,max:Double):Double?=(opt(k) as? Number)?.toDouble()?.takeIf{it.isFinite()&&it in 0.0..max}

internal data class CentrePerson(val name:String,val number:String,val captain:Boolean,val rating:Double?,val point:PitchPoint?,val minutes:Int?,val goals:Int?,val assists:Int?)
internal data class CentreLineup(val confirmed:Boolean,val formation:String,val starters:List<CentrePerson>,val bench:List<CentrePerson>)
internal data class CentreEvent(val type:String,val minute:Int,val added:Int,val side:String,val player:String,val incoming:String,val outgoing:String)
internal data class CentreStat(val key:String,val title:String,val home:String,val away:String)
internal data class CentreDetail(val status:String,val stale:Boolean,val incomplete:Boolean,val updated:String,val home:CentreLineup?,val away:CentreLineup?,val events:List<CentreEvent>,val stats:List<CentreStat>) {
    val useful get()=home!=null||away!=null||events.isNotEmpty()||stats.isNotEmpty()
    val finished get()=status=="finished"
    fun retaining(old:CentreDetail?):CentreDetail {
        if(old==null) return this
        if(old.finished && (!finished || stale || incomplete || old.home!=null&&home==null || old.away!=null&&away==null ||
                old.events.size>events.size || old.stats.size>stats.size)) return old
        if(stale&&!old.stale)return old
        fun lineup(previous:CentreLineup?,incoming:CentreLineup?):CentreLineup? =
            if(previous?.confirmed==true&&(incoming?.confirmed!=true||incoming.starters.size<previous.starters.size)) previous else incoming
        return copy(home=lineup(old.home,home),away=lineup(old.away,away),
            events=if(incomplete&&events.isEmpty())old.events else events,
            stats=if(incomplete&&stats.isEmpty())old.stats else stats)
    }
    companion object {
        fun parse(row:JSONObject):CentreDetail? {
            val status=row.text("status")
            if(status.isBlank() || row.opt("stale") !is Boolean) return null
            fun lineup(obj:JSONObject?):CentreLineup? {
                if(obj==null || obj.opt("confirmed") !is Boolean) return null
                fun people(key:String)=obj.objects(key).mapNotNull{p ->
                    val name=p.text("name").takeIf{it.isNotBlank()&&it.length<=120} ?: return@mapNotNull null
                    val x=p.decimal("pitchX",1.0);val y=p.decimal("pitchY",1.0)
                    CentrePerson(name,p.text("number").take(5),p.optBoolean("captain"),p.decimal("rating",10.0),
                        if(x!=null&&y!=null) PitchPoint(x,y) else null,p.whole("minutes",150),p.whole("goals",30),p.whole("assists",30))
                }.distinctBy{it.name to it.number}
                val starters=people("starters")
                if(starters.isEmpty()||starters.size>11) return null
                return CentreLineup(obj.optBoolean("confirmed"),obj.text("formation").take(20),starters,people("bench").take(30))
            }
            val events=row.objects("events").mapNotNull{e ->
                val type=e.text("type")
                if(type !in setOf("goal","own_goal","penalty","yellow_card","red_card","second_yellow","substitution")) return@mapNotNull null
                val minute=e.whole("minute",150) ?: return@mapNotNull null
                val added=e.whole("added",30) ?: 0
                val side=e.text("side").takeIf{it=="home"||it=="away"}.orEmpty()
                CentreEvent(type,minute,added,side,e.text("player").take(120),e.text("incoming").take(120),e.text("outgoing").take(120))
            }.distinct().sortedWith(compareBy({it.minute},{it.added})).take(160)
            val stats=row.objects("stats").mapNotNull{s ->
                val k=s.text("key");val title=s.text("title");val h=s.text("home");val a=s.text("away")
                if(k.isBlank()||title.isBlank()||k.length>100||title.length>100||h.length>80||a.length>80||h.isBlank()&&a.isBlank()) null
                else CentreStat(k,title,h.ifBlank{"—"},a.ifBlank{"—"})
            }.distinctBy{it.key}.sortedBy{MatchCentreRules.statPriority(it.key)}.take(80)
            return CentreDetail(status,row.optBoolean("stale"),row.optBoolean("incomplete",row.optBoolean("stale")),row.text("updated"),
                lineup(row.optJSONObject("homeLineup")),lineup(row.optJSONObject("awayLineup")),events,stats).takeIf{it.useful}
        }
    }
}
internal data class CentreSaved(val row:JSONObject,val checked:Instant)
internal object CentreCache {
    private const val KEY="details-v1"
    suspend fun load(context:Context,match:JSONObject):CentreSaved?=withContext(Dispatchers.IO) {
        runCatching {
            val root=JSONObject(context.getSharedPreferences(KEY,Context.MODE_PRIVATE).getString("rows","{}") ?: "{}")
            val entry=root.optJSONObject(SharedBackend.centreKey(match)) ?: return@runCatching null
            val row=entry.getJSONObject("row")
            if(!SharedBackend.validCentreIdentity(row,match)) return@runCatching null
            CentreSaved(row,Instant.parse(entry.getString("checked")))
        }.getOrNull()
    }
    suspend fun save(context:Context,match:JSONObject,row:JSONObject,checked:Instant)=withContext(Dispatchers.IO) {
        runCatching {
            if(!SharedBackend.validCentreIdentity(row,match)) return@runCatching
            val prefs=context.getSharedPreferences(KEY,Context.MODE_PRIVATE)
            val root=JSONObject(prefs.getString("rows","{}") ?: "{}")
            root.put(SharedBackend.centreKey(match),JSONObject().put("row",row).put("checked",checked.toString()))
            val bounded=JSONObject()
            root.keys().asSequence().sortedByDescending{root.optJSONObject(it)?.optString("checked")}.take(40).forEach{bounded.put(it,root.get(it))}
            val encoded=bounded.toString()
            if(encoded.toByteArray().size<1_500_000) prefs.edit().putString("rows",encoded).apply()
        }
        Unit
    }
}
internal data class CentreBroadcast(val countries:List<String>,val services:List<String>,val region:String)
internal data class CentreBroadcasts(val source:String,val listings:List<CentreBroadcast>,val saved:Boolean)
internal fun parseBroadcasts(payload:JSONObject,match:JSONObject,saved:Boolean):CentreBroadcasts? {
    if(payload.optInt("schema")!=1 || payload.optInt("revision")<1) return null
    val entry=payload.objects("matches").singleOrNull{
        listOf("date","competition","home","away").all{k->it.text(k).equals(match.text(k),true)}
    } ?: return null
    val source=entry.text("source")
    if(!NewsRules.allowed(source,"https://comofootball.com/")) return null
    val listings=entry.objects("listings").mapNotNull{l->
        val countries=l.strings("countries").map{it.uppercase(Locale.ROOT)}.filter{it.matches(Regex("[A-Z]{2}"))}.distinct()
        val services=l.strings("services").filter{it.isNotBlank()&&it.length<=100}.distinct()
        if(countries.isEmpty()||services.isEmpty()||services.size>8) null else CentreBroadcast(countries,services,l.text("region"))
    }.take(30)
    return if(listings.isEmpty()) null else CentreBroadcasts(source,listings,saved)
}
