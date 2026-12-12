package com.theringcorrupts.live1907

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext

internal object SharedBackend {
    private const val football = "https://1907-live-api.ekowasamoa.workers.dev"
    private const val raw = "https://raw.githubusercontent.com/TheRingCorrupts/1907-live/main/data/"
    private val rome = ZoneId.of("Europe/Rome")
    private val clock = DateTimeFormatter.ofPattern("HH:mm", Locale.ROOT)
    private val allowedStatus = setOf("SCHEDULED","TIMED","IN_PLAY","PAUSED","FINISHED","POSTPONED","SUSPENDED","CANCELLED")
    private val leagueStages = setOf("LEAGUE_STAGE","GROUP_STAGE")
    private val knockoutStages = setOf("PLAYOFFS","PLAYOFF_ROUND_1","PLAYOFF_ROUND_2","LAST_16","QUARTER_FINALS","SEMI_FINALS","FINAL")
    private fun JSONArray.list() = (0 until length()).map { getJSONObject(it) }
    private fun JSONObject.rows(key: String) = optJSONArray(key)?.list().orEmpty()
    private fun JSONObject.valStr(key: String) = if(isNull(key)) "" else getString(key)
    private fun array(rows: List<JSONObject>) = JSONArray().apply { rows.forEach { put(it) } }
    private fun get(address: String, accept:String="application/json"): String {
        val url = URL(address)
        require(url.protocol == "https")
        val connection = url.openConnection() as HttpURLConnection
        try {
            connection.instanceFollowRedirects = false
            connection.connectTimeout = 12_000
            connection.readTimeout = 15_000
            connection.setRequestProperty("Accept", accept)
            connection.setRequestProperty("User-Agent", "1907Plus-Android")
            require(connection.responseCode in 200..299) { "HTTP " + connection.responseCode }
            return connection.inputStream.use { input ->
                val result = java.io.ByteArrayOutputStream()
                val buffer = ByteArray(8192)
                while(true) {
                    val count = input.read(buffer)
                    if(count < 0) break
                    require(result.size() + count <= 2_000_000) { "Response too large" }
                    result.write(buffer,0,count)
                }
                result.toString("UTF-8")
            }
        } finally { connection.disconnect() }
    }
    private fun json(url: String) = JSONObject(get(url))
    private fun save(context: Context, name: String, data: JSONObject) {
        val file = android.util.AtomicFile(java.io.File(context.filesDir, name))
        val out = file.startWrite()
        try { out.write(data.toString().toByteArray(Charsets.UTF_8)); file.finishWrite(out) }
        catch(e: Exception) { file.failWrite(out); throw e }
    }
    fun cached(context: Context, name: String, bundled: JSONObject): JSONObject = runCatching {
        val file = android.util.AtomicFile(java.io.File(context.filesDir, name))
        val value = JSONObject(file.readFully().toString(Charsets.UTF_8))
        require(value.optInt("schema") == 1 && value.optInt("revision") >= bundled.optInt("revision"))
        require(value.optString("season", bundled.optString("season")) == bundled.optString("season"))
        require(if(name == "rosters-cache.json") value.rows("men").isNotEmpty() && value.rows("women").isNotEmpty()
                else value.rows("matches").isNotEmpty())
        value
    }.getOrDefault(bundled)

    data class Refreshed(val snapshot: JSONObject, val women: JSONObject, val rosters: JSONObject, val message: String)
    private data class Competition(val rows: List<JSONObject>, val matches: List<JSONObject>)
    private fun label(team: JSONObject, known: Set<String>): String {
        val aliases = mapOf("internazionale" to "Inter","inter milano" to "Inter","inter milan" to "Inter","ac milan" to "Milan",
            "as roma" to "Roma","ssc napoli" to "Napoli","paris sg" to "Paris Saint-Germain","psg" to "Paris Saint-Germain",
            "bayern munchen" to "Bayern Munich","bayern münchen" to "Bayern Munich","leipzig" to "RB Leipzig","aek" to "AEK Athens",
            "pae aek" to "AEK Athens","aek athens fc" to "AEK Athens","lens" to "Lens","rc lens" to "Lens",
            "racing club de lens" to "Lens","betis" to "Real Betis","sporting" to "Sporting CP","man city" to "Manchester City",
            "man united" to "Manchester United","man utd" to "Manchester United","barça" to "Barcelona","fc barcelona" to "Barcelona",
            "real madrid cf" to "Real Madrid","liverpool fc" to "Liverpool","arsenal fc" to "Arsenal","manchester city fc" to "Manchester City",
            "club brugge kv" to "Club Brugge")
        val names = listOf(team.valStr("shortName"),team.valStr("name")).filter { it.isNotBlank() }
        for(name in names) {
            val lower = name.lowercase(Locale.ROOT)
            if(lower.split(Regex("[^\\p{L}]+")).contains("como")) return "Como"
            aliases[lower]?.let { return it }
            known.firstOrNull { it.equals(name,true) }?.let { return it }
        }
        return names.first()
    }
    private fun result(m: JSONObject): String {
        val h = m.getInt("homeScore"); val a = m.getInt("awayScore")
        return when { h == a -> "D"; (h > a) == (m.getString("home") == "Como") -> "W"; else -> "L" }
    }
    private fun competition(old: JSONObject, route: String, name: String, size: Int, expected: Int): Competition {
        val year = old.getString("season").substringBefore("/")
        val tableData = json(football + "/" + route + "/standings")
        val fixtures = json(football + "/" + route + "/matches")
        require(tableData.getJSONObject("season").getString("startDate").startsWith(year + "-"))
        val table = tableData.rows("standings").single { it.getString("type") == "TOTAL" && it.getJSONArray("table").length() == size }.rows("table")
        val known = (old.rows("leagueTable") + old.rows("championsTable")).map { it.getString("team") }.toSet()
        val labels = mutableMapOf<Int,String>()
        val rows = table.map { r ->
            val t = r.getJSONObject("team"); val id = t.getInt("id"); val nameLabel = label(t,known)
            require(labels.put(id,nameLabel) == null)
            val played = r.getInt("playedGames"); val won = r.getInt("won"); val drawn = r.getInt("draw"); val lost = r.getInt("lost")
            require(listOf(played,won,drawn,lost).all { it in 0..expected } && played == won+drawn+lost)
            require(r.getInt("points") in -100..(expected*3) && r.getInt("goalDifference") in -expected*30..expected*30)
            JSONObject().put("position",r.getInt("position")).put("team",nameLabel).put("providerTeamID",id)
                .put("played",played).put("won",won).put("drawn",drawn).put("lost",lost)
                .put("points",r.getInt("points")).put("goalDifference",r.getInt("goalDifference"))
        }.sortedBy { it.getInt("position") }
        require(labels.values.toSet().size == size && rows.map { it.getInt("position") } == (1..size).toList())
        val como = labels.entries.single { it.value == "Como" }.key
        val oldMatches = old.rows("matches").filter { it.valStr("competition") == name }
        var phaseCount = 0
        val matches = fixtures.rows("matches").mapNotNull { m ->
            val h = m.optJSONObject("homeTeam")?.optInt("id",-1) ?: -1
            val a = m.optJSONObject("awayTeam")?.optInt("id",-1) ?: -1
            if(h != como && a != como) return@mapNotNull null
            val stage = m.valStr("stage")
            val european = route == "champions-league"
            val phase = stage in leagueStages
            if(european) {
                if(stage in knockoutStages && (h < 0 || a < 0)) return@mapNotNull null
                require(phase || stage in knockoutStages)
            }
            if(!european || phase) phaseCount++
            require(m.getJSONObject("season").getString("startDate").startsWith(year+"-"))
            val home = requireNotNull(labels[h]); val away = requireNotNull(labels[a]); require(h != a)
            val kick = Instant.parse(m.getString("utcDate")).atZone(rome)
            val day = kick.toLocalDate().toString()
            val status = m.getString("status"); require(status in allowedStatus)
            val id = m.getInt("id")
            val previous = oldMatches.firstOrNull { it.optInt("providerMatchID",-1) == id } ?:
                oldMatches.firstOrNull { it.valStr("home") == home && it.valStr("away") == away &&
                    it.optInt("matchday",-1) == m.optInt("matchday",-2) &&
                    (!european || if(phase) it.valStr("stage").ifBlank { "LEAGUE_STAGE" } in leagueStages else it.valStr("stage") == stage && it.valStr("date") == day) }
            val full = m.optJSONObject("score")?.optJSONObject("fullTime")
            val scoreHome = if(status == "FINISHED") requireNotNull(full).getInt("home") else null
            val scoreAway = if(status == "FINISHED") requireNotNull(full).getInt("away") else null
            if(scoreHome != null && scoreAway != null) require(scoreHome in 0..30 && scoreAway in 0..30)
            // Conflicting finals need a reviewed correction, never an automatic overwrite.
            if(previous!=null&&MatchdayRules.confirmedFinal(previous.valStr("status"),previous.optInt("homeScore",-1),previous.optInt("awayScore",-1))){
                require(status=="FINISHED"&&scoreHome==previous.optInt("homeScore")&&scoreAway==previous.optInt("awayScore"))
            }
            val result = JSONObject().put("id","fd-"+id).put("providerMatchID",id).put("date",day)
                .put("time",if(status == "SCHEDULED") "TBD" else kick.format(clock)).put("utcKickoff",m.getString("utcDate"))
                .put("competition",name).put("home",home).put("away",away).put("status",status).put("stage",stage)
                .put("venue",m.valStr("venue").ifBlank { previous?.valStr("venue").orEmpty() })
                .put("homeScore",scoreHome ?: JSONObject.NULL).put("awayScore",scoreAway ?: JSONObject.NULL)
            if((!european || phase) && !m.isNull("matchday")) result.put("matchday",m.getInt("matchday"))
            if(previous != null && scoreHome != null && scoreAway != null && previous.valStr("date") == day &&
                previous.optInt("homeScore",-1) == scoreHome && previous.optInt("awayScore",-1) == scoreAway)
                previous.optJSONObject("details")?.let { result.put("details",it) }
            result
        }
        require(phaseCount == expected && matches.map { it.getString("id") }.toSet().size == matches.size)
        require(oldMatches.filter{MatchdayRules.confirmedFinal(it.valStr("status"),it.optInt("homeScore",-1),it.optInt("awayScore",-1))}.all{oldFinal->
            matches.any{candidate->
                (oldFinal.optInt("providerMatchID",-1)>0&&oldFinal.optInt("providerMatchID")==candidate.optInt("providerMatchID",-2)||liveKey(oldFinal)==liveKey(candidate))&&
                candidate.optInt("homeScore",-2)==oldFinal.optInt("homeScore",-1)&&candidate.optInt("awayScore",-2)==oldFinal.optInt("awayScore",-1)
            }
        })
        if(route == "serie-a") {
            val row = rows.single { it.getString("team") == "Como" }
            val completed = matches.filter { !it.isNull("homeScore") && !it.isNull("awayScore") }
            require(completed.size == row.getInt("played") && completed.count { result(it) == "W" } == row.getInt("won") &&
                completed.count { result(it) == "D" } == row.getInt("drawn") && completed.count { result(it) == "L" } == row.getInt("lost"))
        } else {
            require(matches.size <= expected + 9)
            require(oldMatches.filter { it.valStr("stage") in knockoutStages && !it.isNull("providerMatchID") }.all { oldMatch ->
                matches.any { it.optInt("providerMatchID",-1) == oldMatch.getInt("providerMatchID") }
            })
        }
        return Competition(rows,matches)
    }
    private data class NewsRefresh(val articles: List<JSONObject>,val status:String)
    private fun readPublisherFeed(address:String,website:String):String {
        var next=address
        repeat(3) {
            require(NewsRules.allowed(next,website))
            val connection=URL(next).openConnection() as HttpURLConnection
            try {
                connection.instanceFollowRedirects=false
                connection.connectTimeout=8000
                connection.readTimeout=10000
                connection.setRequestProperty("Accept","application/rss+xml, application/atom+xml, application/xml, text/xml")
                connection.setRequestProperty("User-Agent","1907Plus-Android")
                val status=connection.responseCode
                if(status in setOf(301,302,303,307,308)) {
                    val location=connection.getHeaderField("Location") ?: error("Missing redirect")
                    next=URL(URL(next),location).toString()
                }else {
                    require(status in 200..299){"HTTP $status"}
                    return connection.inputStream.use{input->
                        val buffer=ByteArray(8192);val out=java.io.ByteArrayOutputStream()
                        while(true){val n=input.read(buffer);if(n<0)break;require(out.size()+n<=2_000_000);out.write(buffer,0,n)}
                        out.toString("UTF-8")
                    }
                }
            }finally{connection.disconnect()}
        }
        error("Too many redirects")
    }
    private suspend fun newsRefresh(old:JSONObject):NewsRefresh=coroutineScope {
        val today=java.time.LocalDate.now(rome)
        val lastGood=old.rows("androidCentralNews").filter{
            it.valStr("publisher")==NewsRules.directPublisher&&NewsRules.allowed(it.valStr("url"),"https://www.tuttocalciocomo.it/")&&NewsRules.recent(it.valStr("date"),today)
        }
        val config=runCatching { json(raw+"news-sources.json").also {
            require(it.optInt("schema")==1 && it.optInt("revision")>=9)
        } }.getOrNull() ?: return@coroutineScope NewsRefresh(lastGood,"Publisher configuration unavailable · saved headlines retained")
        val sources=config.rows("sources").filter { it.valStr("name") in NewsRules.permittedFeedNames &&
            NewsRules.allowed(it.valStr("website"),"https://www.tuttocalciocomo.it/")&&NewsRules.allowed(it.valStr("feed"),it.valStr("website")) }.distinctBy{it.valStr("name")}
        val source=sources.firstOrNull{it.valStr("name")==NewsRules.directPublisher}
            ?: return@coroutineScope NewsRefresh(emptyList(),"No approved automatic feed configured")
        val cached=lastGood.filter{NewsRules.allowed(it.valStr("url"),source.valStr("website"))}
        val requests=sources.map{entry->async(Dispatchers.IO){
            runCatching {PublisherFeed.read(readPublisherFeed(entry.valStr("feed"),entry.valStr("website")),entry.valStr("website"),today,
                entry.valStr("forcedCategory"),entry.valStr("requiredSection"))}.getOrNull()
        }}
        val results=requests.map{it.await()}
        val fresh=results.filterNotNull().flatten().sortedBy{if(it.valStr("category") in setOf("Women","Academy","Transfers","Tickets"))0 else 1}
        val merged=(fresh+cached).distinctBy{NewsRules.key(it.valStr("url"))}.sortedByDescending{it.valStr("date")}.take(200)
        val count=results.count{it!=null}
        val message=when {
            count==0 -> "Tutto Calcio Como unavailable · saved headlines"
            count<sources.size -> "Tutto Calcio Como · $count/${sources.size} feeds checked · saved headlines retained"
            fresh.isEmpty() -> "Tutto Calcio Como checked · no recent headlines"
            else -> "Tutto Calcio Como · $count feeds checked"
        }
        NewsRefresh(merged,message)
    }

    suspend fun refresh(context: Context, old: JSONObject, women: JSONObject, rosters: JSONObject): Refreshed =
        withContext(Dispatchers.IO) { coroutineScope {
            val league = async { runCatching { competition(old,"serie-a","Serie A",20,38) } }
            val europe = async { runCatching { competition(old,"champions-league","UEFA Champions League",36,8) } }
            val womenRequest = async { runCatching { json(raw+"women-football.json").also {
                require(it.optInt("schema") == 1 && it.optInt("revision") >= women.optInt("revision") && it.valStr("season") == women.valStr("season") &&
                    it.rows("matches").isNotEmpty() && it.rows("table").isNotEmpty() && it.valStr("tableAsOf") >= women.valStr("tableAsOf"))
            } } }
            val rosterRequest = async { runCatching { json(raw+"club-rosters.json").also {
                require(it.optInt("schema") == 1 && it.optInt("revision") >= rosters.optInt("revision") &&
                    it.rows("men").isNotEmpty() && it.rows("women").isNotEmpty())
            } } }
            val centralRequest = async { newsRefresh(old) }
            val newsRequest = async { runCatching { json(raw+"snapshot.json").also {
                require(it.optInt("schema") == 1 && it.valStr("season") == old.valStr("season") && it.optInt("revision") >= old.optInt("revision") && it.rows("news").isNotEmpty())
            } } }
            val l = league.await().getOrNull(); val e = europe.await().getOrNull()
            val w = womenRequest.await().getOrNull(); val r = rosterRequest.await().getOrNull()
            val editorial = newsRequest.await().getOrNull()
            val central = centralRequest.await()
            val next = JSONObject(old.toString())
            var matches = old.rows("matches")
            val status = JSONObject(old.optJSONObject("androidRefresh")?.toString() ?: "{}")
            val now = Instant.now().toString()
            if(l != null) {
                matches = matches.filter { it.valStr("competition") != "Serie A" } + l.matches
                next.put("leagueTable",array(l.rows)).put("standing",l.rows.single { it.getString("team") == "Como" })
                status.put("league",now)
            }
            if(e != null) {
                matches = matches.filter { it.valStr("competition") != "UEFA Champions League" } + e.matches
                next.put("championsTable",array(e.rows)); status.put("europe",now)
            }
            if(editorial != null) {
                val news = (editorial.rows("news") + old.rows("news")).distinctBy { it.valStr("id").ifBlank { it.valStr("url") } }
                next.put("news",array(news.sortedByDescending { it.valStr("date") }.take(100)))
                // Use the main snapshot for cup fixtures only, retaining any previously confirmed final.
                val oldCup=matches.filter { it.valStr("competition")=="Coppa Italia" }
                val newCup=editorial.rows("matches").filter { it.valStr("competition")=="Coppa Italia" }
                if(newCup.isNotEmpty() && oldCup.filter { MatchdayRules.confirmedFinal(it.valStr("status"),it.optInt("homeScore",-1),it.optInt("awayScore",-1)) }.all { previous ->
                    newCup.any { candidate -> liveKey(previous)==liveKey(candidate) && previous.optInt("homeScore",-1)==candidate.optInt("homeScore",-2) && previous.optInt("awayScore",-1)==candidate.optInt("awayScore",-2) }
                }) matches=matches.filter { it.valStr("competition")!="Coppa Italia" }+newCup
                next.put("revision",editorial.optInt("revision"))
                status.put("editorial",now)
            }
            next.put("matches",array(matches.sortedBy { it.valStr("date")+it.valStr("time") }))
            next.put("androidCentralNews",array(central.articles))
            next.put("androidNewsStatus",central.status)
            next.put("androidRefresh",status)
            // Persist validated headline state as well as football updates.
            var cacheFailed=false
            if(l != null || e != null || editorial != null || central.status!=old.valStr("androidNewsStatus") ||
                central.articles.map { it.toString() }!=old.rows("androidCentralNews").map { it.toString() }) if(runCatching{save(context,"football-cache.json",next)}.isFailure)cacheFailed=true
            if(w != null&&runCatching{save(context,"women-cache.json",w)}.isFailure)cacheFailed=true
            if(r != null&&runCatching{save(context,"rosters-cache.json",r)}.isFailure)cacheFailed=true
            val message = when {
                l != null && e != null -> "Serie A and Champions League checked · delayed data"
                l != null -> "Serie A checked · Champions League saved data"
                e != null -> "Champions League checked · Serie A saved data"
                else -> "Football refresh unavailable · showing saved data"
            }
            Refreshed(next,w ?: women,r ?: rosters,message+if(cacheFailed)" · offline save unavailable" else "")
        } }

    fun liveKey(match: JSONObject): String = listOf("competition","date","home","away").joinToString("|") { match.valStr(it) }
    fun kickoff(match: JSONObject): Instant? = runCatching {
        if(match.valStr("time") == "TBD" || match.valStr("status") == "SCHEDULED") return null
        val utc = match.valStr("utcKickoff")
        if(utc.isNotBlank()) Instant.parse(utc) else java.time.LocalDateTime.parse(match.valStr("date")+"T"+match.valStr("time")).atZone(rome).toInstant()
    }.getOrNull()
    fun liveCandidates(snapshot: JSONObject, now: Instant, previous: Map<String, LiveScore>): List<JSONObject> =
        snapshot.rows("matches").filter { match ->
            match.valStr("competition") in setOf("Serie A","UEFA Champions League") &&
            match.isNull("homeScore") && match.isNull("awayScore") &&
            match.valStr("status") !in setOf("POSTPONED","SUSPENDED","CANCELLED","FINISHED") &&
            previous[liveKey(match)]?.final != true &&
            kickoff(match)?.let { LiveRules.inWindow(it,now) } == true
        }
    private fun instant(value: String): Instant? = runCatching { Instant.parse(value) }.getOrNull()
    private fun number(obj: JSONObject?, key: String, max: Int): Int? {
        val n = obj?.opt(key) as? Number ?: return null
        val d = n.toDouble()
        return if(d.isFinite() && d >= 0 && d <= max && d == d.toInt().toDouble()) d.toInt() else null
    }
    private fun liveScore(row: JSONObject, source: String, now: Instant): LiveScore? {
        val status = row.valStr("status")
        if(status !in setOf("LIVE","IN_PLAY","PAUSED","FINISHED","SUSPENDED","POSTPONED","CANCELLED")) return null
        if(source == "PitchAPI" && (row.opt("stale") !is Boolean || row.optBoolean("stale"))) return null
        val h = number(row,"homeScore",30); val a = number(row,"awayScore",30)
        if(status == "FINISHED" && (h == null || a == null)) return null
        val valid = h != null && a != null
        val clock = row.valStr("clock").takeIf { it.matches(Regex("[0-9]{1,3}([+][0-9]{1,2})?['′]")) }
        val stamp = instant(row.valStr("updated"))
        val value = LiveScore(status,if(valid) h else null,if(valid) a else null,number(row,"minute",150),clock,now,stamp,source)
        if(!value.fresh(now)) return null
        return value
    }
    private fun nameMatches(raw: String, expected: String): Boolean =
        runCatching { label(JSONObject().put("name",raw),setOf(expected)) == expected }.getOrDefault(false)
    private fun pitchMatches(row: JSONObject, match: JSONObject): Boolean {
        val a = instant(row.valStr("kickoff")) ?: return false
        val b = kickoff(match) ?: return false
        return row.valStr("competition") == match.valStr("competition") && LiveRules.sameKickoff(a,b) &&
            nameMatches(row.valStr("home"),match.valStr("home")) && nameMatches(row.valStr("away"),match.valStr("away"))
    }
    suspend fun pollLive(snapshot: JSONObject, previous: Map<String, LiveScore>, delayedFallback: Boolean): Map<String, LiveScore> =
        withContext(Dispatchers.IO) {
            val now = Instant.now()
            val candidates = liveCandidates(snapshot,now,previous)
            val keys = candidates.map(::liveKey).toSet()
            val merged = previous.filter { (key,value) -> value.final || key in keys }.toMutableMap()
            if(candidates.isNotEmpty()) {
                val pitch = runCatching {
                    json(football+"/pitch/live").also { require(it.valStr("provider") == "PitchAPI") }.rows("matches")
                }.getOrDefault(emptyList())
                val missing = mutableListOf<JSONObject>()
                for(match in candidates) {
                    val key = liveKey(match)
                    val value = pitch.filter { pitchMatches(it,match) }.singleOrNull()?.let { liveScore(it,"PitchAPI",now) }
                    if(value != null) merged[key] = LiveRules.preferred(merged[key],value,now)
                    else missing.add(match)
                }
                if(delayedFallback) {
                    val year = snapshot.valStr("season").substringBefore("/")
                    for((competition,matches) in missing.groupBy { it.valStr("competition") }) {
                        val route = if(competition=="Serie A") "serie-a" else "champions-league"
                        val payload = runCatching { json(football+"/"+route+"/matches").rows("matches") }.getOrDefault(emptyList())
                        for(match in matches) {
                            val kick = kickoff(match) ?: continue
                            val row = payload.filter { r ->
                                val stamp = instant(r.valStr("utcDate"))
                                val ht = r.optJSONObject("homeTeam"); val at = r.optJSONObject("awayTeam")
                                val h = ht?.let { runCatching { label(it,setOf(match.valStr("home"))) }.getOrNull() }
                                val a = at?.let { runCatching { label(it,setOf(match.valStr("away"))) }.getOrNull() }
                                r.optJSONObject("season")?.valStr("startDate")?.startsWith(year+"-") == true &&
                                stamp != null && LiveRules.sameKickoff(stamp,kick) &&
                                h == match.valStr("home") && a == match.valStr("away") &&
                                (match.isNull("providerMatchID") || r.optInt("id",-1)==match.optInt("providerMatchID"))
                            }.singleOrNull() ?: continue
                            val score = row.optJSONObject("score")?.optJSONObject("fullTime")
                            val adapted = JSONObject().put("status",row.valStr("status")).put("homeScore",score?.opt("home"))
                                .put("awayScore",score?.opt("away")).put("minute",row.opt("minute")).put("updated",row.valStr("lastUpdated"))
                            val value = liveScore(adapted,"Football-Data.org",now) ?: continue
                            val key = liveKey(match); merged[key] = LiveRules.preferred(merged[key],value,now)
                        }
                    }
                }
            }
            val keep = merged.filterValues { it.final }.entries.sortedByDescending { it.value.checked }.take(32).map { it.key }.toSet()
            merged.filter { (key,value) -> !value.final || key in keep }
        }
    private val statsMutex=kotlinx.coroutines.sync.Mutex()
    private var statsMemory:StatSnapshot?=null
    private var statsChecked:Instant?=null
    suspend fun playerStatistics(context:Context,force:Boolean=false):LoadedStatistics?=withContext(Dispatchers.IO) {
        statsMutex.lock()
        try {
            val now=Instant.now()
            if(statsMemory==null) statsMemory=runCatching {
                val bytes=android.util.AtomicFile(java.io.File(context.filesDir,"statistics-cache.json")).readFully()
                require(bytes.size<=1_000_000)
                StatSnapshot.parse(JSONObject(bytes.toString(Charsets.UTF_8)),now)
            }.getOrNull()
            val old=statsMemory
            if(!force&&old!=null&&statsChecked?.let{java.time.Duration.between(it,now).seconds in 0..299}==true) return@withContext LoadedStatistics(old,false)
            val incoming=runCatching {
                val raw=json(football+"/pitch/como-statistics")
                require(raw.toString().toByteArray().size<=1_000_000)
                val parsed=requireNotNull(StatSnapshot.parse(raw,now))
                require(parsed.preservesCoverage(old))
                runCatching{save(context,"statistics-cache.json",raw)}
                parsed
            }.getOrNull()
            if(incoming!=null){statsMemory=incoming;statsChecked=now;LoadedStatistics(incoming,false)}
            else old?.let{LoadedStatistics(it,true)}
        } finally {statsMutex.unlock()}
    }
    private val centreMutex=kotlinx.coroutines.sync.Mutex()
    private val centrePayloads=linkedMapOf<String,Pair<Instant,JSONObject>>()
    internal fun centreKey(match:JSONObject):String=liveKey(match)+"|"+(kickoff(match)?.epochSecond ?: "")
    internal fun validCentreIdentity(row:JSONObject,match:JSONObject):Boolean=pitchMatches(row,match)
    suspend fun fetchCentre(match:JSONObject):JSONObject?=withContext(Dispatchers.IO) {
        if(match.valStr("competition") !in setOf("Serie A","UEFA Champions League")) return@withContext null
        val kick=kickoff(match) ?: return@withContext null
        if(kick.isAfter(Instant.now().plusSeconds(172800))) return@withContext null
        val date=kick.atZone(java.time.ZoneOffset.UTC).toLocalDate().toString()
        centreMutex.lock()
        try {
            val now=Instant.now()
            val old=centrePayloads[date]
            val payload=if(old!=null && java.time.Duration.between(old.first,now).seconds in 0..20) old.second else {
                val value=json(football+"/pitch/details/"+date)
                require(value.valStr("provider")=="PitchAPI")
                centrePayloads[date]=now to value
                while(centrePayloads.size>4) centrePayloads.remove(centrePayloads.keys.first())
                value
            }
            payload.rows("matches").filter{pitchMatches(it,match)}.singleOrNull()
        } finally {centreMutex.unlock()}
    }
    suspend fun matchBroadcasts(context:Context,match:JSONObject):CentreBroadcasts?=withContext(Dispatchers.IO) {
        if(match.valStr("date")!=java.time.LocalDate.now(rome).toString()) return@withContext null
        val bundle=runCatching{JSONObject(context.assets.open("broadcasts.json").bufferedReader().use{it.readText()})}.getOrNull()
        val local=runCatching{JSONObject(android.util.AtomicFile(java.io.File(context.filesDir,"broadcast-cache.json")).readFully().toString(Charsets.UTF_8))}.getOrNull()
        val cached=listOfNotNull(bundle,local).filter{it.optInt("schema")==1&&it.optInt("revision")>=1}.maxByOrNull{it.optInt("revision")}
        val fresh=runCatching{json(raw+"broadcasts.json").also{require(it.optInt("schema")==1&&it.optInt("revision")>= (cached?.optInt("revision") ?: 1)&&it.rows("matches").size<=120)}}.getOrNull()
        if(fresh!=null) runCatching{save(context,"broadcast-cache.json",fresh)}
        val value=fresh ?: cached ?: return@withContext null
        parseBroadcasts(value,match,fresh==null)
    }
    suspend fun fetchGoals(match: JSONObject, home: Int, away: Int): VerifiedGoals? = withContext(Dispatchers.IO) {
        if(home+away <= 0 || home !in 0..30 || away !in 0..30) return@withContext null
        if(match.valStr("competition") !in setOf("Serie A","UEFA Champions League")) return@withContext null
        val kick=kickoff(match) ?: return@withContext null
        if(java.time.Duration.between(kick,Instant.now()).seconds !in 0 until 21600) return@withContext null
        val detail=fetchCentre(match) ?: return@withContext null
        if(detail.opt("stale") !is Boolean || detail.optBoolean("stale") || detail.valStr("status") !in setOf("started","finished")) return@withContext null
        val events=detail.rows("events").filter { it.valStr("type") in setOf("goal","penalty","own_goal") }
        val goals=events.map { event ->
            val minute=number(event,"minute",150) ?: return@withContext null
            val added=number(event,"added",30) ?: return@withContext null
            MatchGoal(event.valStr("player"),minute,added,event.valStr("side"),event.valStr("type"))
        }
        GoalRules.validate(goals,home,away)
    }

    fun loadFinals(context: Context): Map<String,LiveScore> = runCatching {
        val prefs = context.getSharedPreferences("confirmed-finals",Context.MODE_PRIVATE)
        val rows = JSONArray(prefs.getString("v1","[]")).list()
        rows.mapNotNull { r ->
            val h=number(r,"homeScore",30); val a=number(r,"awayScore",30)
            val checked=instant(r.valStr("checked")) ?: return@mapNotNull null
            val key=r.valStr("key")
            val source=r.valStr("source")
            if(key.split('|').size!=4 || checked.isAfter(Instant.now().plusSeconds(3600)) || h==null || a==null || source !in setOf("PitchAPI","Football-Data.org")) null
            else key to LiveScore("FINISHED",h,a,null,null,checked,null,source)
        }.take(32).toMap()
    }.getOrDefault(emptyMap())
    fun saveFinals(context: Context, values: Map<String,LiveScore>) {
        val rows = values.filterValues { it.final }.entries.sortedByDescending { it.value.checked }.take(32).map { (key,v) ->
            JSONObject().put("key",key).put("homeScore",v.home).put("awayScore",v.away).put("checked",v.checked.toString()).put("source",v.source)
        }
        context.getSharedPreferences("confirmed-finals",Context.MODE_PRIVATE).edit().putString("v1",array(rows).toString()).apply()
    }
    // Final observations remain a separate overlay: standings are never calculated from a partial live feed.
    fun resolved(match: JSONObject, live: Map<String,LiveScore>): JSONObject {
        if(!match.isNull("homeScore") && !match.isNull("awayScore")) return match
        val final = live[liveKey(match)]?.takeIf { it.final } ?: return match
        return JSONObject(match.toString()).put("homeScore",final.home).put("awayScore",final.away)
            .put("status","FINISHED").put("finalSource",final.source)
    }

    data class Update(val versionCode: Int, val versionName: String, val url: String, val notes: String, val development: Boolean = false, val sha256:String?=null, val size:Long?=null)
    suspend fun latestUpdate(installed: Int, allowDevelopment: Boolean): Update? = withContext(Dispatchers.IO) {
        val root = "https://api.github.com/repos/TheRingCorrupts/1907-live"
        // Small static manifest, published only after the signed APK is available.
        val manifest=runCatching {
            val raw=get("https://raw.githubusercontent.com/TheRingCorrupts/1907-live/android-update-channel/android-update.json?minute="+(System.currentTimeMillis()/60000),"application/json, text/plain")
            require(raw.length<=12_000)
            val doc=JSONObject(raw)
            require(doc.optInt("schema")==1)
            val code=doc.opt("versionCode") as? Number ?: error("Invalid release code")
            val size=doc.opt("size") as? Number ?: error("Invalid release size")
            val record=UpdateRules.record(code.toDouble(),doc.valStr("versionName"),doc.valStr("url"),doc.valStr("sha256"),size.toDouble()) ?: error("Invalid update manifest")
            Update(record.code,"1907 Plus Android "+record.version,record.url,doc.valStr("notes").take(1500),sha256=record.digest,size=record.size)
        }.getOrNull()
        if(manifest!=null && manifest.versionCode>installed) return@withContext manifest
        // A manifest matching this installation can be stale if a newer APK was published before its manifest.
        // On fallback failure, a valid current manifest is still sufficient to report no known update.
        val signed = runCatching {
            JSONArray(get(root+"/releases?per_page=30")).list().mapNotNull { release ->
                if(release.optBoolean("draft")) return@mapNotNull null
                val tag = release.optString("tag_name")
                val code = tag.removePrefix("android-build-").toIntOrNull() ?: return@mapNotNull null
                if(!tag.startsWith("android-build-") || code <= installed) return@mapNotNull null
                val asset = release.rows("assets").singleOrNull { it.optString("name") == "1907-plus-android.apk" } ?: return@mapNotNull null
                val link = asset.optString("browser_download_url")
                if(link != UpdateRules.url(code)) return@mapNotNull null
                val size=asset.optLong("size",-1).takeIf{it in 1..150_000_000L}
                val digest=asset.optString("digest").removePrefix("sha256:").takeIf{UpdateRules.validDigest(it)}
                Update(code,release.optString("name",tag),link,release.optString("body").take(1500),sha256=digest,size=size)
            }.maxByOrNull { it.versionCode }
        }
        if(!allowDevelopment || signed.getOrNull()!=null) {
            if(signed.isFailure&&manifest?.versionCode==installed)return@withContext null
            return@withContext signed.getOrThrow()
        }
        // Public CI artifacts are a testing fallback, never an update channel for a signed release.
        val artifacts=json(root+"/actions/artifacts?per_page=100").rows("artifacts")
        val development = artifacts.mapNotNull { artifact ->
            if(artifact.optBoolean("expired",true)) return@mapNotNull null
            val match=Regex("1907-plus-android-debug-v([0-9]+)-([0-9.]+(?:-alpha[0-9]+)?)").matchEntire(artifact.valStr("name")) ?: return@mapNotNull null
            val code=match.groupValues[1].toIntOrNull() ?: return@mapNotNull null
            if(code<=installed) return@mapNotNull null
            val run=artifact.optJSONObject("workflow_run") ?: return@mapNotNull null
            if(run.valStr("head_branch")!="android-development") return@mapNotNull null
            val runId=run.optLong("id",-1);val id=artifact.optLong("id",-1)
            if(runId<=0 || id<=0) return@mapNotNull null
            Triple(code,match.groupValues[2],runId to id)
        }.sortedByDescending { it.first }
        for(candidate in development.take(5)) {
            val (code,version,ids)=candidate
            val (runId,id)=ids
            val run=json(root+"/actions/runs/"+runId)
            if(run.valStr("status")!="completed" || run.valStr("conclusion")!="success" || run.valStr("head_branch")!="android-development" ||
                run.valStr("path").substringBefore("@")!=".github/workflows/android-debug.yml") continue
            return@withContext Update(code,"1907 Plus Android "+version,
                "https://github.com/TheRingCorrupts/1907-live/actions/runs/"+runId+"/artifacts/"+id,
                "Development APK in a ZIP. Sign in to GitHub, extract app-debug.apk and install. A different signing key may require uninstalling the previous version.",true)
        }
        signed.getOrThrow()
    }
}
