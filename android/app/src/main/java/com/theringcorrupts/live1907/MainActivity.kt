package com.theringcorrupts.live1907

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.layout
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import java.time.format.DateTimeFormatter
import java.time.Instant
import java.time.Duration
import java.util.Locale
import kotlinx.coroutines.launch
import kotlinx.coroutines.delay
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.List
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import kotlinx.coroutines.flow.first
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneId

private val Blue = Color(0xFF0068E8)
private val Navy = Color(0xFF073875)
private val Green = Color(0xFF087F55)
private val Red = Color(0xFFB32436)
private val Amber = Color(0xFF8A6100)
private val Rome = ZoneId.of("Europe/Rome")
private val ScoreFont = FontFamily.Default
private val LocalDark = compositionLocalOf { false }
private val LocalLive = compositionLocalOf<Map<String,LiveScore>> { emptyMap() }
private val LocalClock = compositionLocalOf<State<Instant>> { error("Live clock not provided") }
@Composable private fun clockNow():Instant = LocalClock.current.value
private val LocalGoals = compositionLocalOf<Map<String,VerifiedGoals>> { emptyMap() }
private val EditionBlue = HeritageTokens.signature
private val EditionFooter = HeritageTokens.footer
private val OnEditionBlue = HeritageTokens.onBlue
private fun isComo(name:String) = name.trim().lowercase(Locale.ROOT) in setOf("como","como 1907","como 1907 femminile","como 1907 women","como women")
@Composable
private fun liveFor(match: JSONObject): LiveScore? {
    val now=clockNow()
    return if(match.finished()) null else LocalLive.current[SharedBackend.liveKey(match)]?.takeIf { !it.final && SharedBackend.kickoff(match)?.let { kick -> Duration.between(kick,now).seconds in -900 until 21600 } == true }
}
@Composable
private fun reportLabel(match: JSONObject, fallback: String): String {
    val value=liveFor(match)
    return value?.displayStatus(SharedBackend.kickoff(match),clockNow()) ?: fallback
}
private data class Tone(val surface: Color, val ink: Color, val footer: Color)
private fun tone(dark: Boolean, light: Long, night: Long, ink: Long, nightInk: Long, footer: Long, nightFooter: Long) =
    Tone(Color(if (dark) night else light), Color(if (dark) nightInk else ink), Color(if (dark) nightFooter else footer))
private fun outcome(value: String, dark: Boolean) = when(value) {
    "Win" -> tone(dark, 0xFF9DE3B5, 0xFF1D3026, 0xFF075C30, 0xFF65DC99, 0xFF7BD39B, 0xFF243D30)
    "Defeat" -> tone(dark, 0xFFFFB8C4, 0xFF2D2024, 0xFF98132D, 0xFFFF8796, 0xFFFFA0B1, 0xFF39272E)
    else -> tone(dark, 0xFFD2D5DD, 0xFF29292D, 0xFF454955, 0xFFC5C5CB, 0xFFBEC3CE, 0xFF35353A)
}
private fun zone(position: Int, women: Boolean, european: Boolean = false): String = when {
    european -> when(position) { in 1..8 -> "Round of 16 zone"; in 9..24 -> "Play-off zone"; in 25..36 -> "Elimination zone"; else -> "" }
    women -> when(position) { in 1..3 -> "UWCL zone"; 12 -> "Relegation zone"; else -> "" }
    else -> when(position) { in 1..4 -> "Champions League zone"; in 5..6 -> "Europa League zone"; 7 -> "Conference League zone"; in 18..20 -> "Relegation zone"; else -> "" }
}
private fun zoneTone(label: String, dark: Boolean) = when(label) {
    "Champions League zone", "UWCL zone" -> tone(dark, 0xFF8DBDFF, 0xFF192A46, 0xFF123F91, 0xFF83AFFF, 0xFF78AFF8, 0xFF233653)
    "Europa League zone" -> tone(dark, 0xFFFFC574, 0xFF30251C, 0xFF783900, 0xFFFFB15B, 0xFFFFB44F, 0xFF3D2D1D)
    "Conference League zone", "Round of 16 zone" -> tone(dark, 0xFF85DDB9, 0xFF1C3028, 0xFF075C39, 0xFF65D9A4, 0xFF70D0A7, 0xFF254033)
    "Play-off zone" -> tone(dark, 0xFFD3BFFF, 0xFF302543, 0xFF4C278C, 0xFFC4A0FF, 0xFFC8ABFC, 0xFF3D3051)
    "Elimination zone", "Relegation zone" -> outcome("Defeat", dark)
    else -> outcome("", dark)
}
@Composable private fun prettyDate(value: String): String = appDate(value)
private fun formLetter(result: String) = when(result) { "Win" -> "W"; "Defeat" -> "L"; else -> "D" }


class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            val loaded by produceState<Result<ClubData>?>(initialValue=null) {
                value = withContext(Dispatchers.IO) { runCatching { ClubData.load(this@MainActivity) } }
            }
            val value = loaded?.getOrNull()
            if (value != null) ClubApp(value)
            else MaterialTheme(colorScheme=HeritageTokens.colors(isSystemInDarkTheme())) {
                Surface(Modifier.fillMaxSize()) {
                    Box(Modifier.fillMaxSize().padding(24.dp), contentAlignment = Alignment.Center) {
                        if(loaded == null) CircularProgressIndicator()
                        else Text("Bundled club data could not be loaded. Reinstall this development build.")
                    }
                }
            }
        }
    }
}

private data class ClubData(
    val snapshot: JSONObject, val rosters: JSONObject,
    val women: JSONObject, val archive: List<JSONObject>
) {
    companion object {
        fun load(context: Context): ClubData {
            fun read(name: String) = context.assets.open(name).bufferedReader().use { it.readText() }
            return ClubData(SharedBackend.cached(context,"football-cache.json",JSONObject(read("snapshot.json"))),
                SharedBackend.cached(context,"rosters-cache.json",JSONObject(read("club-rosters.json"))),
                SharedBackend.cached(context,"women-cache.json",JSONObject(read("women-football.json"))), JSONArray(read("club-archive.json")).objects())
        }
    }
}

private fun JSONArray?.objects(): List<JSONObject> =
    if (this == null) emptyList() else (0 until length()).mapNotNull { optJSONObject(it) }
private fun JSONObject.rows(key: String) = optJSONArray(key).objects()
private fun JSONObject.str(key: String): String = if (isNull(key)) "" else optString(key)
private fun JSONObject.score(key: String): String = if (isNull(key)) "–" else optInt(key).toString()
private fun JSONObject.finished() = MatchdayRules.confirmedFinal(str("status"),optInt("homeScore",-1),optInt("awayScore",-1))
private fun JSONObject.result(): String {
    if (!finished()) return "Awaiting result"
    val home = optInt("homeScore")
    val away = optInt("awayScore")
    val ours = if (isComo(str("home"))) home else away
    val theirs = if (isComo(str("home"))) away else home
    return when { ours > theirs -> "Win"; ours < theirs -> "Defeat"; else -> "Draw" }
}
private fun openLink(context: Context, link: String): Boolean {
    val uri = Uri.parse(link)
    if (uri.scheme != "https" || uri.host.isNullOrBlank() || uri.userInfo != null || uri.port != -1) return false
    return runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, uri)); true }.getOrElse {
        android.widget.Toast.makeText(context,"Could not open link",android.widget.Toast.LENGTH_SHORT).show()
        false
    }
}

private enum class Tab(val title: String, val icon: ImageVector) {
    HOME("Home", Icons.Filled.Home), MATCHES("Matches", Icons.Filled.List),
    NEWS("News", Icons.Filled.Info), SQUAD("Squad", Icons.Filled.Person),
    MORE("More", Icons.Filled.Menu)
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ClubApp(initial: ClubData) {
    val context = LocalContext.current
    val languagePrefs=remember{context.getSharedPreferences("interface-language",Context.MODE_PRIVATE)}
    var appLanguage by rememberSaveable{mutableStateOf(AppStrings.resolve(languagePrefs.getString("code",Locale.getDefault().language) ?: "en"))}
    var data by remember { mutableStateOf(initial) }
    var refreshing by remember { mutableStateOf(false) }
    var refreshMessage by remember { mutableStateOf("Saved data · refresh to check for updates") }
    var refreshRequest by remember { mutableIntStateOf(0) }
    var live by remember { mutableStateOf<Map<String,LiveScore>>(emptyMap()) }
    LaunchedEffect(Unit) {
        val saved=withContext(Dispatchers.IO) { SharedBackend.loadFinals(context) }
        live=saved+live
    }
    var verifiedGoals by remember { mutableStateOf<Map<String,VerifiedGoals>>(emptyMap()) }
    val clock=remember{mutableStateOf(Instant.now())}
    var scheduleTick by remember{mutableStateOf(Instant.now())}
    val now=scheduleTick
    val latestSnapshot by rememberUpdatedState(data.snapshot)
    LaunchedEffect(Unit) {
        val owner=context as? LifecycleOwner ?: return@LaunchedEffect
        var lastFallback=Instant.EPOCH
        owner.lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
            while(true) {
                val tick=Instant.now()
                clock.value=tick
                if(tick.epochSecond/60!=scheduleTick.epochSecond/60) scheduleTick=tick
                val candidates=SharedBackend.liveCandidates(latestSnapshot,tick,live)
                if(candidates.isNotEmpty()) {
                    val fallback=Duration.between(lastFallback,tick).seconds >= 60
                    if(fallback) lastFallback=tick
                    try {
                        val next=SharedBackend.pollLive(latestSnapshot,live,fallback)
                        val newFinal=next.any { (key,value) -> value.final && live[key]?.final != true }
                        if(next!=live) {
                            val finalsChanged=next.filterValues{it.final}!=live.filterValues{it.final}
                            live=next
                            if(finalsChanged) withContext(Dispatchers.IO) { SharedBackend.saveFinals(context,next) }
                        }
                        if(newFinal && !refreshing) refreshRequest++
                    } catch(e:kotlinx.coroutines.CancellationException) { throw e }
                    catch(e:Exception) { /* retain last observations; age labels expose stale reports */ }
                }
                clock.value=Instant.now()
                delay(PerformanceRules.pollDelay(candidates.isNotEmpty()))
            }
        }
    }
    val updatePrefs=remember{context.getSharedPreferences("updates",Context.MODE_PRIVATE)}
    var update by remember { mutableStateOf<SharedBackend.Update?>(null) }
    var updateStatus by remember { mutableStateOf("") }
    var checkingUpdate by remember { mutableStateOf(false) }
    val packageInfo = remember { context.packageManager.getPackageInfo(context.packageName,0) }
    val installedCode = packageInfo.longVersionCode.toInt()
    val installer=remember(installedCode) { AndroidUpdateInstaller(context,installedCode) }
    val installerScope=rememberCoroutineScope()
    val permissionLauncher=rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) {
        installerScope.launch { installer.onPermissionReturn() }
    }
    LaunchedEffect(installer) {
        val owner=context as? LifecycleOwner ?: return@LaunchedEffect
        owner.lifecycle.repeatOnLifecycle(Lifecycle.State.RESUMED) {
            while(true) {
                snapshotFlow { installer.busy }.first { it }
                installer.observe { intent -> permissionLauncher.launch(intent) }
                delay(750)
            }
        }
    }
    LaunchedEffect(installedCode) {
        if(!isDebug(context)) {
            val checkedAt=updatePrefs.getLong("checkedAt",0)
            val nowMs=System.currentTimeMillis()
            val pending=updatePrefs.getInt("pendingCode",0)
            if(pending>installedCode) {
                val url="https://github.com/TheRingCorrupts/1907-live/releases/download/android-build-"+pending+"/1907-plus-android.apk"
                update=SharedBackend.Update(pending,updatePrefs.getString("pendingName","Android build $pending") ?: "Android build $pending",url,updatePrefs.getString("pendingNotes","").orEmpty(),
                    sha256=updatePrefs.getString("pendingDigest",null)?.takeIf{UpdateRules.validDigest(it)},size=updatePrefs.getLong("pendingSize",-1).takeIf{it in 1..150_000_000L})
                updateStatus="Update available"
            }
            if(nowMs-checkedAt>=86_400_000L || nowMs<checkedAt || updatePrefs.getInt("checkedBuild",0)!=installedCode) {
                checkingUpdate=true
                try {
                    update=SharedBackend.latestUpdate(installedCode,false)
                    updateStatus=if(update==null) "No newer compatible build found" else "Update available"
                    rememberUpdate(updatePrefs,installedCode,update,nowMs)
                } catch(e:kotlinx.coroutines.CancellationException) { throw e }
                catch(e:Exception) { updateStatus=UpdateRules.failure(e)+(if(update!=null)" · saved update available" else "") }
                finally { checkingUpdate=false }
            }
        }
    }
    LaunchedEffect(refreshRequest) {
        refreshing = true
        try {
            val result = SharedBackend.refresh(context,data.snapshot,data.women,data.rosters)
            data = ClubData(result.snapshot,result.rosters,result.women,data.archive)
            refreshMessage = result.message
        } catch(e: kotlinx.coroutines.CancellationException) { throw e }
        catch(e: Exception) { refreshMessage = "Refresh unavailable · showing saved data" }
        finally { refreshing = false }
    }
    LaunchedEffect(Unit) {
        val owner=context as? LifecycleOwner ?: return@LaunchedEffect
        owner.lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
            while(true) {
                delay(300_000)
                if(!refreshing) refreshRequest++
            }
        }
    }
    val prefs = remember { context.getSharedPreferences("appearance", Context.MODE_PRIVATE) }
    var mode by rememberSaveable { mutableStateOf(prefs.getString("mode", "System") ?: "System") }
    val dark = when (mode) { "Dark" -> true; "Light" -> false; else -> isSystemInDarkTheme() }
    val scheme = HeritageTokens.colors(dark)
    val haptic = LocalHapticFeedback.current
    DisposableEffect(dark) {
        val bars=if(dark) SystemBarStyle.dark(android.graphics.Color.TRANSPARENT)
            else SystemBarStyle.light(android.graphics.Color.TRANSPARENT,android.graphics.Color.TRANSPARENT)
        (context as? ComponentActivity)?.enableEdgeToEdge(statusBarStyle=bars,navigationBarStyle=bars)
        onDispose { }
    }
    var tab by rememberSaveable { mutableStateOf(Tab.HOME) }
    var detail by rememberSaveable { mutableStateOf("") }
    var women by rememberSaveable { mutableStateOf(prefs.getBoolean("preferredWomenTeam",false)) }
    var competition by rememberSaveable { mutableStateOf("Serie A") }
    var matchTab by rememberSaveable { mutableStateOf("Fixtures") }
    var matchFilter by rememberSaveable { mutableStateOf("All") }
    var selectedMatch by rememberSaveable { mutableStateOf("") }
    var selectedPlayer by rememberSaveable { mutableStateOf("") }
    var playerParent by rememberSaveable{mutableStateOf("")}
    var squadSearch by rememberSaveable { mutableStateOf("") }
    var squadSort by rememberSaveable { mutableStateOf("Position") }
    var newsFilter by rememberSaveable { mutableStateOf("All") }
    var newsSource by rememberSaveable { mutableStateOf("All") }
    var newsSearch by rememberSaveable { mutableStateOf("") }
    val newsPrefs=remember{context.getSharedPreferences("news-edition",Context.MODE_PRIVATE)}
    val newsLanguage=appLanguage
    var translationDecision by rememberSaveable{mutableStateOf(newsPrefs.getBoolean("translation-decision-v2",newsPrefs.contains("translate-consent-v1")))}
    var showTranslationConsent by rememberSaveable{mutableStateOf(false)}
    var translateNews by rememberSaveable{mutableStateOf(newsPrefs.getBoolean("translate-consent-v1",false))}
    var translationGeneration by remember{mutableIntStateOf(0)}
    val translationScope=rememberCoroutineScope()
    fun setTranslation(enabled:Boolean){
        translateNews=enabled;translationDecision=true
        newsPrefs.edit().putBoolean("translate-consent-v1",enabled).putBoolean("translation-decision-v2",true).apply()
    }
    fun clearTranslations(){setTranslation(false);translationScope.launch{NewsTranslationCache.clear(context.applicationContext);translationGeneration++}}
    var selectedNews by rememberSaveable{mutableStateOf("")}
    val archivePrefs=remember{context.getSharedPreferences("club-archive",Context.MODE_PRIVATE)}
    val archiveLanguage=appLanguage
    var archiveSearch by rememberSaveable{mutableStateOf("")}
    var archiveCategory by rememberSaveable{mutableStateOf("All")}
    var savedStories by remember{mutableStateOf(archivePrefs.getStringSet("saved",emptySet())?.toSet().orEmpty())}
    var selectedStory by rememberSaveable{mutableStateOf("")}
    var archiveParent by rememberSaveable{mutableStateOf("")}
    val archiveIndex=remember(data.archive){data.archive.map{it.archiveIndex()}.filter{it.id.isNotBlank()}.distinctBy{it.id}}
    fun showStory(story:JSONObject){archiveParent=detail;selectedStory=story.str("id");detail="Archive story"}
    fun closeDetail(){
        detail=when(detail){"Archive story"->archiveParent;"Player profile"->playerParent;else->""}
        archiveParent="";playerParent=""
    }
    fun showNews(article:JSONObject){selectedNews=article.str("id").ifBlank{article.str("url")};detail="News preview"}
    val matchDetailState=rememberLazyListState()
    val archiveDetailState=rememberLazyListState()
    val screenStateHolder=rememberSaveableStateHolder()
    fun showMatch(m: JSONObject) { selectedMatch = SharedBackend.liveKey(m); detail = "Match centre" }
    val homeState = rememberLazyListState()
    val matchesState = rememberLazyListState()
    val newsState = rememberLazyListState()
    val squadState = rememberLazyListState()
    val moreState = rememberLazyListState()
    val detailState = rememberLazyListState()
    val listState = if(detail=="Match centre")matchDetailState else if(detail=="Club archive")archiveDetailState else if(detail.isNotEmpty()) detailState else when(tab) { Tab.HOME -> homeState; Tab.MATCHES -> matchesState; Tab.NEWS -> newsState; Tab.SQUAD -> squadState; Tab.MORE -> moreState }
    val scope = rememberCoroutineScope()
    BackHandler(enabled = detail.isNotEmpty() || tab != Tab.HOME) { if (detail.isNotEmpty()) closeDetail() else if(tab==Tab.MATCHES && matchTab=="Standings") matchTab="Fixtures" else tab = Tab.HOME }
    var previousMatch by rememberSaveable{mutableStateOf(selectedMatch)}
    LaunchedEffect(selectedMatch) {if(previousMatch!=selectedMatch){matchDetailState.scrollToItem(0);screenStateHolder.removeState("match:"+previousMatch);previousMatch=selectedMatch}}
    LaunchedEffect(detail, selectedPlayer, selectedNews,selectedStory) { if(detail.isNotEmpty()&&detail!="Match centre"&&detail!="Club archive") detailState.scrollToItem(0) }
    var previousTeam by rememberSaveable{mutableStateOf(women)}
    LaunchedEffect(women) { if(previousTeam!=women){homeState.scrollToItem(0);matchesState.scrollToItem(0);squadState.scrollToItem(0);newsState.scrollToItem(0);previousTeam=women} }
    var previousMatchFilter by rememberSaveable{mutableStateOf(matchTab+"|"+matchFilter)}
    LaunchedEffect(matchTab,matchFilter) {val key=matchTab+"|"+matchFilter;if(previousMatchFilter!=key){matchesState.scrollToItem(0);previousMatchFilter=key}}
    val sourceData = if(women) data.women else data.snapshot
    val teamArticles=remember(data.snapshot,women) {
        val editorial=data.snapshot.rows("news")
        deduplicateNews((editorial+data.snapshot.rows("androidCentralNews").filter { it.str("publisher") in NewsRules.permittedAutomatic })
            .filter { NewsRules.launchAllowed(it.str("publisher"),it.str("url")) && NewsRules.launchAllowed(it.str("publisher"),it.str("urlIT").ifBlank { it.str("url") }) && articleWomen(it)==women })
            .sortedByDescending { it.str("date") }
    }
    LaunchedEffect(teamArticles) {
        if(newsFilter!="All" && teamArticles.none { NewsRules.normalizedCategory(it.str("category"))==newsFilter }) newsFilter="All"
        if(newsSource!="All" && teamArticles.none { it.str("publisher")==newsSource }) newsSource="All"
    }
    var previousNewsFilter by rememberSaveable{mutableStateOf(newsFilter+"|"+newsSource+"|"+newsSearch)}
    LaunchedEffect(newsFilter,newsSource,newsSearch) {val key=newsFilter+"|"+newsSource+"|"+newsSearch;if(previousNewsFilter!=key){newsState.scrollToItem(0);previousNewsFilter=key}}
    val finals=remember(live){live.filterValues{it.final}}
    val matches = remember(sourceData,finals,women) { sourceData.rows("matches")
        .map { if(women) it else SharedBackend.resolved(it,finals) }
        .distinctBy { SharedBackend.liveKey(it) }.sortedBy { it.str("date") + it.str("time") } }
    val today = now.atZone(Rome).toLocalDate().toString()
    fun observed(m:JSONObject) = if(women) null else live[SharedBackend.liveKey(m)]?.takeIf { it.final || SharedBackend.kickoff(m)?.let { kick -> Duration.between(kick,now).seconds in -900 until 21600 } == true }
    fun eligible(m:JSONObject) = MatchdayRules.eligible(m.finished(),m.str("status"),observed(m)?.status)
    val upcoming = matches.filter { m -> eligible(m) && (SharedBackend.kickoff(m)?.isAfter(now) ?: (m.str("date") >= today)) }
    val activeMatch = matches.filter { m -> eligible(m) &&
        (observed(m)?.playing == true || MatchdayRules.pending(SharedBackend.kickoff(m),now,m.finished(),m.str("status"),observed(m)?.status)) }
        .maxByOrNull { SharedBackend.kickoff(it) ?: Instant.EPOCH }
    val next = activeMatch ?: upcoming.firstOrNull()
    val last = remember(matches){matches.lastOrNull { it.finished() }}
    val filteredNews=remember(teamArticles,newsFilter,newsSource,newsSearch){teamArticles.filter { (newsFilter=="All" || NewsRules.normalizedCategory(it.str("category"))==newsFilter) && (newsSource=="All" || it.str("publisher")==newsSource) && listOf(it.str("title"),it.str("titleIT"),it.str("publisher")).any{v->v.contains(newsSearch.trim(),true)} }.distinctBy { it.str("id").ifBlank { it.str("url") } }}
    val rosterPlayers=remember(data.rosters,women){data.rosters.rows(if(women)"women" else "men").distinctBy{it.str("name")}}
    val latestMatches by rememberUpdatedState(matches)
    val latestWomen by rememberUpdatedState(women)
    LaunchedEffect(Unit) {
        val owner=context as? LifecycleOwner ?: return@LaunchedEffect
        val attempted=mutableMapOf<String,Instant>()
        owner.lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
            while(true) {
                val tick=Instant.now()
                if(!latestWomen) {
                    val recent=latestMatches.filter { m -> SharedBackend.kickoff(m)?.let { Duration.between(it,tick).seconds in 0 until 21600 } == true }
                    for(match in recent) {
                        val key=SharedBackend.liveKey(match)
                        val observation=live[key]
                        val h=if(match.finished()) match.optInt("homeScore",-1) else observation?.home ?: -1
                        val a=if(match.finished()) match.optInt("awayScore",-1) else observation?.away ?: -1
                        if(h !in 0..30 || a !in 0..30 || h+a==0) continue
                        val cached=verifiedGoals[key]
                        if(cached!=null && cached.home==h && cached.away==a) continue
                        if(attempted[key]?.let { Duration.between(it,tick).seconds < 30 }==true) continue
                        attempted[key]=tick
                        try {
                            val result=SharedBackend.fetchGoals(match,h,a)
                            if(result!=null) verifiedGoals=(verifiedGoals+ (key to result)).entries.toList().takeLast(24).associate { it.key to it.value }
                        } catch(e:kotlinx.coroutines.CancellationException) { throw e }
                        catch(e:Exception) { /* hide unverified events */ }
                    }
                    attempted.entries.removeAll { Duration.between(it.value,tick).seconds > 21600 }
                }
                delay(30_000)
            }
        }
    }
    val table = if (women) data.women.rows("table") else data.snapshot.rows(
        if (competition == "Serie A") "leagueTable" else "championsTable")
    val rank = (if (women) data.women.rows("table") else data.snapshot.rows("leagueTable")).firstOrNull { isComo(it.str("team")) }
    val centreMatch=if(detail=="Match centre")matches.firstOrNull{SharedBackend.liveKey(it)==selectedMatch||it.str("id")==selectedMatch} else null
    val centreSession=if(centreMatch!=null)rememberCentreSession(centreMatch) else null
    CompositionLocalProvider(LocalAppLanguage provides appLanguage) {
    TranslationHost(translateNews,translationGeneration,{translationGeneration++}){translationAvailable->
    LaunchedEffect(tab,detail,appLanguage,translationAvailable,translationDecision,teamArticles){
        if(tab==Tab.NEWS&&detail.isEmpty()&&translationAvailable&&!translationDecision&&teamArticles.any{articleNeedsTranslation(it,appLanguage)})showTranslationConsent=true
    }
    CompositionLocalProvider(LocalDark provides dark, LocalLive provides if(women) emptyMap() else live, LocalClock provides clock, LocalGoals provides if(women) emptyMap() else verifiedGoals) {
    MaterialTheme(colorScheme = scheme, typography = HeritageTokens.typography) {
        if(showTranslationConsent&&translationAvailable)NewsTranslationConsentDialog(
            onAccept={showTranslationConsent=false;setTranslation(true)},
            onDecline={showTranslationConsent=false;setTranslation(false)})
        Scaffold(
            containerColor = scheme.background,
            topBar = {
                HeritageMasthead(dark,detail.isEmpty() && tab != Tab.MORE,women,onTeam={selected ->
                    women=selected; prefs.edit().putBoolean("preferredWomenTeam",selected).apply()
                    matchFilter="All";competition="Serie A";newsFilter="All";newsSource="All";newsSearch="";squadSearch=""
                },onBack=if(detail.isEmpty()) null else { { closeDetail() } })
            },
            bottomBar = {
                Surface(color = scheme.surface) {
                    Column {
                        HorizontalDivider(color = scheme.onSurface.copy(alpha = 0.09f))
                        Row(Modifier.fillMaxWidth().navigationBarsPadding().selectableGroup(),
                            verticalAlignment = Alignment.CenterVertically) {
                            Tab.entries.forEach { item ->
                                val selected = tab == item
                                val tint = if(selected) scheme.primary else scheme.onSurfaceVariant
                                Column(Modifier.weight(1f).selectable(selected = selected, role = Role.Tab, onClick = {
                                    if(tab == item && detail.isEmpty()) scope.launch { listState.animateScrollToItem(0) }
                                    if(tab != item) haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    tab = item; detail = "";playerParent="";archiveParent=""
                                }), horizontalAlignment = Alignment.CenterHorizontally) {
                                    Box(Modifier.fillMaxWidth().height(3.dp).background(if(selected) tint else Color.Transparent))
                                    Box(Modifier.fillMaxWidth().heightIn(min=48.dp).padding(horizontal=2.dp,vertical=5.dp),contentAlignment=Alignment.Center) {
                                        Text(tr(item.title).uppercase(Locale.ROOT)+(if(item==Tab.MORE && update!=null) " •" else ""), color = tint, style=MaterialTheme.typography.labelMedium, fontWeight = if(selected) FontWeight.Bold else FontWeight.Medium, maxLines = 2,textAlign=TextAlign.Center)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        ) { padding ->
            Box(Modifier.fillMaxSize().padding(padding),contentAlignment=Alignment.TopCenter) {
            PullToRefreshBox(isRefreshing=refreshing,onRefresh={if(!refreshing) refreshRequest++;if(tab==Tab.NEWS)translationGeneration++},modifier=Modifier.widthIn(max=HeritageTokens.maxWidth).fillMaxSize()) {
            LazyColumn(Modifier.widthIn(max=HeritageTokens.maxWidth).fillMaxWidth().fillMaxHeight(), state = listState, contentPadding = PaddingValues(horizontal = HeritageTokens.inset, vertical = HeritageTokens.gap),
                verticalArrangement = Arrangement.spacedBy(HeritageTokens.gap)) {
                if(detail.isNotEmpty()) item { HeritageSection(detail) }
                else if(tab!=Tab.HOME && tab!=Tab.SQUAD && tab!=Tab.MORE && tab!=Tab.NEWS && !(tab==Tab.MATCHES && matchTab=="Standings")) item { Box(Modifier.editionBleed()) { HeritageBanner(tab.title,if(tab==Tab.MATCHES) "26" else "07") } }
                if (detail == "Matchday simulation" && isDebug(context)) {
                    item { MatchdaySimulation() }
                } else if(detail=="App updates"){
                        item {
                            Panel {
                                Text("Installed: "+packageInfo.versionName+" ("+installedCode+")")
                                Button(enabled=!checkingUpdate && !installer.busy,onClick={
                                    checkingUpdate=true; updateStatus="Checking…";
                                    scope.launch {
                                        try {
                                            update=SharedBackend.latestUpdate(installedCode,isDebug(context))
                                            updateStatus=if(update==null) "No newer compatible build found" else "Update available"
                                            if(!isDebug(context)) rememberUpdate(updatePrefs,installedCode,update,System.currentTimeMillis())
                                        } catch(e: kotlinx.coroutines.CancellationException) {throw e}
                                        catch(e: Exception) { updateStatus=UpdateRules.failure(e)+(if(update!=null)" · saved update available" else "") }
                                        finally { checkingUpdate=false }
                                    }
                                }) { Text(tr("Check for updates")) }
                                if(updateStatus.isNotBlank()) Text(updateStatus,fontSize=12.sp,color=scheme.onSurfaceVariant)
                                update?.let { available ->
                                    Text(available.versionName,fontWeight=FontWeight.Bold)
                                    if(available.notes.isNotBlank()) Text(available.notes,fontSize=12.sp)
                                    if(!installer.ready) Button(enabled=!installer.busy,onClick={
                                        if(available.development) {
                                            updateStatus=if(openLink(context,available.url)) "Opened GitHub download" else "Download could not start"
                                        } else installer.start(available)
                                    }) { Text(if(available.development) "Download development ZIP" else "Download and install") }
                                    Text(if(available.development) "Development ZIP requires manual installation." else "The Android installer opens after the APK is verified. Confirm the system installation prompt.",fontSize=12.sp)
                                }
                                if(installer.status.isNotBlank()) Text(installer.status,fontSize=12.sp,color=scheme.onSurfaceVariant)
                                if(installer.busy) LinearProgressIndicator(Modifier.fillMaxWidth())
                                if(installer.ready) Button(onClick={installerScope.launch { installer.install { intent -> permissionLauncher.launch(intent) } }}) {Text(tr("Install update"))}
                                if(installer.ready && !installer.busy) TextButton(onClick={installer.discard()}){Text("Discard downloaded update")}
                                if(isDebug(context)) TextButton(onClick={openLink(context,"https://github.com/TheRingCorrupts/1907-live/actions/workflows/android-debug.yml")}) { Text("All Android development builds") }
                            }
                        }
                } else if(detail=="Local data"){
                    item {
                        HeritageSection("News translation")
                        NewsTranslationSettings(translateNews,translationAvailable,::setTranslation,::clearTranslations){openLink(context,it)}
                    }
                    item {
                        HeritageSection("Club archive")
                        SettingsRow("Saved stories",value=savedStories.size.toString(),onClick={archiveCategory="Saved";detail="Club archive"})
                        var clearSaved by rememberSaveable{mutableStateOf(false)}
                        TextButton(onClick={clearSaved=true},enabled=savedStories.isNotEmpty()){Text(tr("Clear saved stories"))}
                        if(clearSaved)AlertDialog(onDismissRequest={clearSaved=false},title={Text(tr("Clear saved stories"))},text={Text("Remove all bookmarks? The archive remains available.")},
                            confirmButton={TextButton(onClick={savedStories=emptySet();archivePrefs.edit().remove("saved").apply();clearSaved=false}){Text(tr("Clear"))}},
                            dismissButton={TextButton(onClick={clearSaved=false}){Text(tr("Cancel"))}})
                    }
                } else if(detail=="Broadcast country"){
                    item{BroadcastCountrySettings()}
                } else if(detail=="Data sources"){
                    item{
                        Text("PitchAPI · match reports, verified player and coach statistics")
                        Text("Football-Data.org · scores and standings")
                        Text("Club and publisher sources · editorial links and authorised RSS headlines")
                        Text("Data may be delayed or incomplete.",fontSize=12.sp,color=scheme.onSurfaceVariant)
                        SettingsRow("Credits",external=true,onClick={openLink(context,settingsLegalURL(appLanguage,"credits"))})
                        SettingsRow("GitHub",external=true,onClick={openLink(context,"https://github.com/TheRingCorrupts/1907-live")})
                    }
                } else if (detail == "Match centre") {
                    val match = matches.firstOrNull { SharedBackend.liveKey(it) == selectedMatch || it.str("id") == selectedMatch }
                    if(match != null) {
                        item { EditionScoreboard(match) }
                        item(key="match-centre:"+SharedBackend.centreKey(match)) {
                            screenStateHolder.SaveableStateProvider("match:"+selectedMatch){
                                MatchCentreScreen(match,session=requireNotNull(centreSession),seasonMatches=matches,leagueTable=if(women) data.women.rows("table") else data.snapshot.rows("leagueTable"),europeTable=if(women) emptyList() else data.snapshot.rows("championsTable"),
                                    roster=rosterPlayers,onPlayer={name->playerParent="Match centre";selectedPlayer=name;detail="Player profile"},onLink={openLink(context,it)})
                            }
                        }
                        val opponent=if(isComo(match.str("home")))match.str("away") else match.str("home")
                        val related=ArchiveRules.related(archiveIndex,opponent,women).take(3)
                        if(related.isNotEmpty()){
                            item{HeritageSection("From the archive")}
                            items(related,key={"related:"+it.id}){entry->data.archive.firstOrNull{it.str("id")==entry.id}?.let{story->ArchiveStoryRow(story,archiveLanguage){showStory(story)}}}
                        }
                    } else item { Text(tr("Match unavailable")) }
                } else if(detail=="News preview") {
                    val article=teamArticles.firstOrNull{it.str("id").ifBlank{it.str("url")}==selectedNews}
                    if(article!=null)item(key="preview:"+selectedNews){NewsPreview(article,newsLanguage,onLink={openLink(context,it)})}
                    else item{Text("This headline is no longer available. Return to News to refresh.")}
                } else if (detail == "Player profile") {
                    val player = data.rosters.rows(if(women) "women" else "men").firstOrNull { it.str("name") == selectedPlayer }
                    if(player != null) item(key="profile:"+player.str("name")) { ProfileOverview(player,women,onLink={openLink(context,it)}) }
                    else item { Text(tr("Player unavailable")) }
                } else if(detail=="Coach profile") {
                    val coach=data.rosters.optJSONObject("coaches")?.optJSONObject(if(women)"women" else "men")
                    if(coach!=null) item(key="coach-profile") { ProfileOverview(coach,women,coach=true,onLink={openLink(context,it)}) }
                    else item {Text(tr("Coach unavailable"))}
                } else if (detail == "Standings" || (detail.isEmpty() && tab==Tab.MATCHES && matchTab=="Standings")) {
                    if(detail.isEmpty()) item {
                        HeritageSegments(listOf("Fixtures","Results","Standings"),matchTab) { matchTab=it }
                    }
                    item {
                        if(!women) HeritageSegments(listOf("Serie A","Champions League"),competition) { competition=it }
                    }
                    val currentRank=table.firstOrNull { isComo(it.str("team")) }
                    if(currentRank!=null) item { EditionQualification(currentRank,table.size,women,!women && competition!="Serie A",sourceData.str("season")) }
                    item {
                        Row(Modifier.fillMaxWidth().padding(horizontal=4.dp),verticalAlignment=Alignment.CenterVertically) {
                            Text("#",Modifier.width(32.dp),fontSize=12.sp,color=scheme.onSurfaceVariant)
                            Text(tr("Club"),Modifier.weight(1f),fontSize=12.sp,color=scheme.onSurfaceVariant)
                            listOf("P","GD","Pts").forEach { label -> Text(label,Modifier.width(34.dp),fontSize=12.sp,textAlign=TextAlign.End,color=scheme.onSurfaceVariant) }
                        }
                    }
                    items(table,key={ "table:"+it.str("team") }) { row ->
                        Panel(color = if (isComo(row.str("team"))) scheme.secondaryContainer else scheme.surface) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(row.str("position"), Modifier.width(32.dp), color = zoneTone(zone(row.optInt("position"), women, !women && competition != "Serie A"), dark).ink, fontWeight = FontWeight.Bold)
                                Text(row.str("team"), Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                                listOf("played", "goalDifference", "points").forEach { k ->
                                    Text(if(k=="goalDifference" && row.optInt(k)>0) "+"+row.str(k) else row.str(k), Modifier.width(34.dp), textAlign=TextAlign.End,style=HeritageTokens.numberStyle,fontWeight = if (k == "points") FontWeight.Bold else FontWeight.Normal)
                                }
                            }
                        }
                    }
                } else if(detail=="Archive story"){
                    val story=data.archive.firstOrNull{it.str("id")==selectedStory}
                    if(story!=null)item(key="story:"+selectedStory){
                        ArchiveStoryReader(story,archiveLanguage,selectedStory in savedStories,onSave={
                            savedStories=if(selectedStory in savedStories)savedStories-selectedStory else savedStories+selectedStory
                            archivePrefs.edit().putStringSet("saved",savedStories).apply()
                        },onLink={openLink(context,it)})
                    }else item{Text("Story unavailable")}
                } else if (detail == "Club archive") {
                    item{ArchiveHeader(archiveIndex.size)}
                    item{
                        OutlinedTextField(value=archiveSearch,onValueChange={archiveSearch=it},label={Text(tr("Search history"))},singleLine=true,modifier=Modifier.fillMaxWidth())
                        Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(6.dp)){
                            archiveCategories.forEach{(key,label)->HeritageSegment(label,archiveCategory==key,{archiveCategory=key})}
                        }
                    }
                    val filtered=data.archive.filter{story->
                        (archiveCategory=="All"||archiveCategory=="Saved"&&story.str("id") in savedStories||story.str("category")==archiveCategory)&&
                        ArchiveRules.matches(archiveSearch,story.archiveText("titles",archiveLanguage),story.archiveText("bodies",archiveLanguage),story.str("year"))
                    }.distinctBy{it.str("id")}.sortedByDescending{it.optInt("year")}
                    items(filtered,key={"archive:"+it.str("id")}){story->ArchiveStoryRow(story,archiveLanguage){showStory(story)}}
                    if(filtered.isEmpty())item{Text(tr("No stories found."))}
                } else when (tab) {
                    Tab.HOME -> {
                        item { HeritageSection(if(activeMatch!=null) "Matchday" else "Next match",if(refreshing) "Refreshing…" else "Refresh") { if(!refreshing) refreshRequest++ } }
                        item {
                            if(next!=null) EditionScoreboard(next,onOpen={ showMatch(next) })
                            else Panel { Text("No confirmed upcoming fixture"); TextButton(onClick={tab=Tab.MATCHES;matchTab="Fixtures"}) { Text(tr("View fixtures")) } }
                        }
                        if(rank!=null) item {
                            val leagueRows=if(women) data.women.rows("table") else data.snapshot.rows("leagueTable")
                            EditionQualification(rank,leagueRows.size,women,false,sourceData.str("season"), onOpen={ competition="Serie A";detail="Standings" })
                        }
                        if(last!=null) item { EditionLastResult(last,{showMatch(last)}) }
                        item {
                            val form = matches.filter { it.finished() }.takeLast(5)
                            if(form.isNotEmpty()) Panel {
                                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                                    Text(tr("Recent form"), fontSize = 13.sp, fontWeight = FontWeight.Medium)
                                    Row(Modifier.weight(1f).horizontalScroll(rememberScrollState()),horizontalArrangement = Arrangement.spacedBy(0.dp)) {
                                        form.forEach { match ->
                                            val result = match.result()
                                            val palette = outcome(result, dark)
                                            Box(Modifier.size(48.dp).clickable { showMatch(match) }.semantics { contentDescription = match.str("home") + " vs " + match.str("away") + ", " + result },contentAlignment=Alignment.Center) {
                                                Box(Modifier.size(28.dp).background(palette.surface,RoundedCornerShape(4.dp)),contentAlignment=Alignment.Center) {
                                                    Text(formLetter(result),color=palette.ink,fontWeight=FontWeight.Bold,fontSize=13.sp)
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                        item {
                            if(!women && live.values.any { it.final } && last?.str("finalSource")?.isNotBlank()==true) Text("Latest result may precede the league table update.",color=scheme.onSurfaceVariant,fontSize=12.sp)
                        }
                        item {
                            HeritageSection("Latest news","See all") { tab=Tab.NEWS }
                        }
                        items(teamArticles.take(3),key={"home-news:"+it.str("id").ifBlank{it.str("url")}}) { article -> NewsEditionRow(article,newsLanguage,false){showNews(article)} }
                        val archiveToday=LocalDate.parse(today)
                        val teamArchive=archiveIndex.filter{(it.category=="women")==women}
                        val anniversaries=ArchiveRules.anniversaries(teamArchive,archiveToday)
                        if(anniversaries.isNotEmpty()){
                            item{HeritageSection("On this day","Explore"){detail="Club archive"}}
                            items(anniversaries,key={"anniversary:"+it.id}){entry->data.archive.firstOrNull{it.str("id")==entry.id}?.let{story->ArchiveStoryRow(story,archiveLanguage){showStory(story)}}}
                        }
                        ArchiveRules.daily(teamArchive,archiveToday)?.let{entry->
                            data.archive.firstOrNull{it.str("id")==entry.id}?.let{story->
                                item(key="daily-archive"){HeritageSection("Did you know?","Explore"){detail="Club archive"};ArchiveStoryRow(story,archiveLanguage){showStory(story)}}
                            }
                        }
                        item {
                            HeritageSection("Upcoming fixtures","See all") { tab=Tab.MATCHES;matchTab="Fixtures" }
                        }
                        items(upcoming.filter { SharedBackend.liveKey(it)!=next?.let(SharedBackend::liveKey) }.take(3),key={"home-fixture:"+SharedBackend.liveKey(it)}) { match -> MatchCard(match, "FIXTURE", false) { showMatch(match) } }
                        if(rank!=null) item {
                            val rows=if(women) data.women.rows("table") else data.snapshot.rows("leagueTable")
                            Panel(onClick={competition="Serie A";detail="Standings"}) {
                                Text("Standings · nearby clubs",fontWeight=FontWeight.Bold)
                                rows.filter { kotlin.math.abs(it.optInt("position")-rank.optInt("position"))<=1 }.forEach { row ->
                                    Row(Modifier.fillMaxWidth().background(if(isComo(row.str("team"))) scheme.secondaryContainer else Color.Transparent).padding(6.dp),verticalAlignment=Alignment.CenterVertically) {
                                        Text(row.str("position"),Modifier.width(28.dp),color=zoneTone(zone(row.optInt("position"),women),dark).ink,fontWeight=FontWeight.Bold)
                                        Text(row.str("team"),Modifier.weight(1f),fontWeight=if(isComo(row.str("team"))) FontWeight.Bold else FontWeight.Normal)
                                        Text(row.str("points")+" pts")
                                    }
                                }
                            }
                        }
                    }
                    Tab.MATCHES -> {
                        item {
                            HeritageSegments(listOf("Fixtures","Results","Standings"),matchTab) { label ->
                                matchTab=label
                                if(label=="Standings") competition="Serie A"
                            }
                            Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(6.dp)) {
                                (listOf("All")+matches.map { it.str("competition") }.distinct()).forEach { label ->
                                    HeritageSegment(label,matchFilter==label,{matchFilter=label})
                                }
                            }
                            Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) {
                                Text(if(matchTab=="Results") "Latest results" else "Upcoming fixtures",fontSize=18.sp,fontWeight=FontWeight.Bold,modifier=Modifier.weight(1f))
                                TextButton(enabled=!refreshing,onClick={refreshRequest++}) {Text(if(refreshing) "Refreshing…" else "Refresh")}
                            }
                        }
                        val filtered=matches.filter { matchFilter=="All" || it.str("competition")==matchFilter }
                        val displayed=if(matchTab=="Results") filtered.filter { it.finished() }.reversed()
                            else filtered.filter { m -> upcoming.contains(m) || m==activeMatch }
                        if(matchTab=="Results" && displayed.isNotEmpty()) item {
                            Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(14.dp)) {
                                listOf("Win","Draw","Defeat").forEach { label ->
                                    Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(5.dp)) {
                                        Box(Modifier.size(8.dp).background(outcome(label,dark).ink))
                                        Text(label,color=scheme.onSurfaceVariant,fontSize=12.sp)
                                    }
                                }
                            }
                        }
                        val active=if(matchTab=="Fixtures") displayed.filter { it==activeMatch } else emptyList()
                        if(active.isNotEmpty()) {
                            item(key="matchday-heading") { HeritageSection("Matchday") }
                            items(active,key={ "active:"+SharedBackend.liveKey(it) }) { match -> MatchCard(match,"Waiting for live data",false) { showMatch(match) } }
                        }
                        displayed.filter { it !in active }.groupBy { it.str("date").take(7) }.forEach { (month,rows) ->
                            item(key="month:"+month) { HeritageSection(monthTitle(month)) }
                            items(rows,key={ "fixture:"+SharedBackend.liveKey(it) }) { match ->
                                if(matchTab=="Results") EditionLastResult(match,{showMatch(match)},title="FULL TIME")
                                else MatchCard(match,fixtureStatus(match),false) { showMatch(match) }
                            }
                        }
                        if(displayed.isEmpty()) item { Text("No matching fixtures or results",color=scheme.onSurfaceVariant) }
                        if(matchTab!="Results") {
                            val pending=filtered.filter { !it.finished() && it !in displayed }.reversed()
                            if(pending.isNotEmpty()) item { HeritageSection("Pending or rescheduled") }
                            items(pending,key={ "pending:"+SharedBackend.liveKey(it) }) { match -> MatchCard(match,fixtureStatus(match),false) { showMatch(match) } }
                            item { Text("Future dates and times may change. TBD means kickoff is not confirmed.",fontSize=12.sp,color=scheme.onSurfaceVariant) }
                        }
                    }
                    Tab.NEWS -> {
                        val articles=teamArticles
                        item(key="news-title"){Text(tr("News"),style=MaterialTheme.typography.headlineLarge)}
                        item {
                            OutlinedTextField(value=newsSearch,onValueChange={newsSearch=it},label={Text(tr("Search news"))},singleLine=true,modifier=Modifier.fillMaxWidth())
                            Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(6.dp)) {
                                (listOf("All")+listOf("Football","Matchday","Transfers","Academy","Women","Tickets","Club").filter{k->articles.any{NewsRules.normalizedCategory(it.str("category"))==k}}).forEach { label ->
                                    HeritageSegment(NewsRules.displayCategory(label),newsFilter==label,{newsFilter=label})
                                }
                            }
                            Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(6.dp)) {
                                (listOf("All")+articles.map { it.str("publisher") }.filter { it.isNotBlank() }.distinct()).forEach { label ->
                                    HeritageSegment(if(label=="All") "All sources" else label,newsSource==label,{newsSource=label})
                                }
                            }
                            Text(data.snapshot.str("androidNewsStatus").ifBlank { "Saved headlines · original publisher links" },color=scheme.onSurfaceVariant,fontSize=12.sp)
                        }
                        val filtered=filteredNews
                        if(filtered.isNotEmpty()){
                            item(key="featured:"+filtered.first().str("id").ifBlank{filtered.first().str("url")}){NewsEditionRow(filtered.first(),newsLanguage,true){showNews(filtered.first())}}
                            if(filtered.size>1)item(key="latest-news-heading"){HeritageSection("Latest news")}
                            items(filtered.drop(1),key={ "article:"+it.str("id").ifBlank { it.str("url") } }) {article->NewsEditionRow(article,newsLanguage,false){showNews(article)}}
                        }
                        if(filtered.isEmpty()) item {
                            Text(if(articles.isEmpty()) "No recent headlines for this team" else "No matching news")
                            TextButton(onClick={newsFilter="All";newsSource="All";newsSearch=""}) { Text(tr("Clear filters")) }
                        }
                    }
                    Tab.SQUAD -> {
                        val key=if(women) "women" else "men"
                        val players=rosterPlayers
                        val day=now.atZone(Rome).toLocalDate()
                        val ages=players.mapNotNull { SquadRules.age(it.optJSONObject("profile")?.str("birthDate").orEmpty(),day) }
                        val visible=players.filter { it.str("name").contains(squadSearch.trim(),true) || it.str("number")==squadSearch.trim() }
                        val ordered=when(squadSort) {
                            "Age" -> visible.sortedWith(compareBy({SquadRules.age(it.optJSONObject("profile")?.str("birthDate").orEmpty(),day) ?: Int.MAX_VALUE},{it.optInt("number",999)}))
                            "Name" -> visible.sortedBy { it.str("name").lowercase(Locale.ROOT) }
                            else -> visible.sortedBy { it.optInt("number",999) }
                        }
                        item(key="squad-overview") {
                            Box(Modifier.editionBleed().fillMaxWidth()) {
                                EditionBackdrop(Modifier.matchParentSize())
                                Column(Modifier.fillMaxWidth().padding(18.dp),verticalArrangement=Arrangement.spacedBy(8.dp)) {
                                    Text(if(women) "COMO 1907 FEMMINILE" else "COMO 1907",color=OnEditionBlue,fontWeight=FontWeight.Bold,fontSize=12.sp)
                                    Text(tr("Squad"),color=Color.White,style=MaterialTheme.typography.headlineLarge)
                                    Row(horizontalArrangement=Arrangement.spacedBy(28.dp)) {
                                        Column { Text(players.size.toString(),color=Color.White,fontSize=34.sp,fontWeight=FontWeight.Black,style=HeritageTokens.numberStyle);Text(tr("PLAYERS"),color=OnEditionBlue,fontSize=11.sp) }
                                        Column { Text(if(ages.isNotEmpty() && ages.size==players.size) String.format(Locale.ENGLISH,"%.1f",ages.average()) else "—",color=Color.White,fontSize=34.sp,fontWeight=FontWeight.Black,style=HeritageTokens.numberStyle);Text(tr("AVERAGE AGE"),color=OnEditionBlue,fontSize=11.sp) }
                                    }
                                }
                            }
                        }
                        item(key="squad-controls") {
                            OutlinedTextField(value=squadSearch,onValueChange={squadSearch=it},label={Text(tr("Find player"))},singleLine=true,modifier=Modifier.fillMaxWidth(),trailingIcon={if(squadSearch.isNotEmpty()) TextButton(onClick={squadSearch=""}) {Text(tr("Clear"))}})
                            HeritageSegments(listOf("Position","Age","Name"),squadSort){squadSort=it}
                        }
                        if(squadSearch.isBlank()) {
                            val upcomingBirthdays=players.mapNotNull { player ->
                                SquadRules.daysUntilBirthday(player.optJSONObject("profile")?.str("birthDate").orEmpty(),day)?.takeIf { it<=30 }?.let { player to it }
                            }.sortedBy { it.second }
                            if(upcomingBirthdays.isNotEmpty()) item(key="birthdays") {
                                var expanded by rememberSaveable { mutableStateOf(false) }
                                Panel {
                                    TextButton(onClick={expanded=!expanded}) { Text("Upcoming birthdays ("+upcomingBirthdays.size+") "+if(expanded) "−" else "+") }
                                    if(expanded) upcomingBirthdays.forEach { (player,days) ->
                                        Row(Modifier.fillMaxWidth().heightIn(min=48.dp).clickable { playerParent="";selectedPlayer=player.str("name");detail="Player profile" },verticalAlignment=Alignment.CenterVertically) {
                                            Text(player.str("name"),Modifier.weight(1f),fontWeight=FontWeight.Medium)
                                            Text(if(days==0) "Today" else "In $days days",fontSize=12.sp,color=scheme.onSurfaceVariant)
                                        }
                                    }
                                }
                            }
                            item(key="coach") {
                                Panel {
                                    Text(tr("HEAD COACH"),color=scheme.primary,fontWeight=FontWeight.Bold,fontSize=12.sp)
                                    val coach=data.rosters.optJSONObject("coaches")?.optJSONObject(key)
                                    Text(coach?.str("name")?.ifBlank { "Not verified" } ?: "Not verified",fontSize=22.sp,fontWeight=FontWeight.Bold)
                                    if(coach?.str("role")=="interim") Text(tr("Interim coach"),color=scheme.onSurfaceVariant,fontSize=12.sp)
                                    if(coach!=null) TextButton(onClick={detail="Coach profile"}) {Text(tr("Coach profile and statistics"))}
                                }
                            }
                        }
                        val groups=if(squadSort=="Position") ordered.groupBy { it.str("position") }.entries.map { it.key to it.value } else listOf("Players" to ordered)
                        groups.forEach { (position,rows) ->
                            if(rows.isNotEmpty()) item(key="squad-group:"+position) { HeritageSection(position) }
                            items(rows,key={ "player:"+key+":"+it.str("name") }) { player ->
                                Panel(onClick={selectedPlayer=player.str("name");detail="Player profile"}) {
                                    Row(Modifier.fillMaxWidth().heightIn(min=48.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                                        Text(player.str("number"),Modifier.width(42.dp),color=scheme.primary,fontSize=24.sp,fontWeight=FontWeight.Black,style=HeritageTokens.numberStyle)
                                        Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(2.dp)) {
                                            Text(player.str("name"),fontWeight=FontWeight.Bold)
                                            val profile=player.optJSONObject("profile")
                                            val age=SquadRules.age(profile?.str("birthDate").orEmpty(),day)
                                            Text(listOf(player.str("position"),profile?.str("nationality").orEmpty(),age?.let { "$it yrs" }.orEmpty()).filter{it.isNotBlank()}.joinToString(" · "),color=scheme.onSurfaceVariant,fontSize=12.sp)
                                        }
                                        Icon(Icons.AutoMirrored.Filled.ArrowForward,contentDescription=null,tint=scheme.primary,modifier=Modifier.size(18.dp))
                                    }
                                }
                            }
                        }
                        if(ordered.isEmpty()) item { Text(tr("No matching players"),color=scheme.onSurfaceVariant) }
                    }
                    Tab.MORE -> {
                        item(key="more-title"){Text(tr("More"),style=MaterialTheme.typography.headlineLarge)}
                        item(key="more-archive"){Box(Modifier.editionBleed()){SettingsArchiveBanner{detail="Club archive"}}}
                        item(key="more-preferences"){
                            HeritageSection("Preferences")
                            SettingsChoice("Language",AppStrings.languages[appLanguage]?:"English",AppStrings.languages.toList()){code->
                                appLanguage=code;languagePrefs.edit().putString("code",code).apply()
                            }
                            SettingsChoice("Appearance",tr(mode),listOf("System","Light","Dark").map{it to tr(it)}){label->
                                mode=label;prefs.edit().putString("mode",label).apply()
                            }
                            SettingsRow("Broadcast country",onClick={detail="Broadcast country"})
                            SettingsRow("Refresh data",value=if(refreshing)tr("Checking…") else "",onClick={if(!refreshing)refreshRequest++})
                        }
                        item(key="more-application"){
                            HeritageSection("Application")
                            SettingsRow("App updates",value=if(update!=null)tr("Update available") else packageInfo.versionName.orEmpty(),onClick={detail="App updates"})
                            SettingsRow("Data sources",onClick={detail="Data sources"})
                            SettingsRow("Local data",onClick={detail="Local data"})
                            SettingsRow("Feedback & support",external=true,onClick={openLink(context,settingsLegalURL(appLanguage,"support"))})
                        }
                        item(key="more-club"){
                            HeritageSection("Club")
                            SettingsRow("Tickets",external=true,onClick={openLink(context,"https://tickets.comofootball.com/")})
                            SettingsRow("Como TV",external=true,onClick={openLink(context,"https://tv.comofootball.com/")})
                            SettingsRow("Official website",external=true,onClick={openLink(context,if(appLanguage=="it")"https://comofootball.com/" else "https://comofootball.com/en/")})
                            SettingsRow("UEFA competitions",external=true,onClick={openLink(context,"https://www.uefa.com/")})
                            SettingsRow("FIGC",external=true,onClick={openLink(context,"https://www.figc.it/")})
                        }
                        item(key="more-about"){
                            HeritageSection("About")
                            SettingsRow("Privacy policy",external=true,onClick={openLink(context,settingsLegalURL(appLanguage,"privacy"))})
                            SettingsRow("Legal information",external=true,onClick={openLink(context,settingsLegalURL(appLanguage,"terms"))})
                            SettingsRow("Credits",external=true,onClick={openLink(context,settingsLegalURL(appLanguage,"credits"))})
                            SettingsRow("GitHub",external=true,onClick={openLink(context,"https://github.com/TheRingCorrupts/1907-live")})
                            if(isDebug(context))SettingsRow("Matchday simulation",onClick={detail="Matchday simulation"})
                        }
                        item(key="more-footer"){SettingsFooter(packageInfo.versionName.orEmpty(),installedCode)}
                    }
                }
                item {
                    Text(if(women) "Women’s data · " + data.women.str("tableAsOf") else refreshMessage, color = scheme.onSurfaceVariant, fontSize = 12.sp)
                    Text("Kickoffs: Europe/Rome",color=scheme.onSurfaceVariant,fontSize=12.sp)
                }
            }
            }
            }
        }
    }
    }
    }
    }
}

@Composable
private fun Panel(color: Color = MaterialTheme.colorScheme.surface, onClick: (() -> Unit)? = null,
                  content: @Composable ColumnScope.() -> Unit) {
    val modifier=Modifier.fillMaxWidth().then(if(onClick!=null) Modifier.clickable(onClick=onClick) else Modifier)
    Column(modifier.background(if(color==MaterialTheme.colorScheme.surface) Color.Transparent else color)) {
        Column(Modifier.fillMaxWidth().padding(vertical=10.dp,horizontal=4.dp),verticalArrangement=Arrangement.spacedBy(5.dp),content=content)
        HorizontalDivider(color=MaterialTheme.colorScheme.outlineVariant)
    }
}

private fun monthTitle(value:String):String=runCatching { YearMonth.parse(value).format(DateTimeFormatter.ofPattern("MMMM yyyy",Locale.ENGLISH)) }.getOrDefault(value)
private fun fixtureStatus(match:JSONObject):String = when(match.str("status")) {
    "POSTPONED" -> "Postponed"
    "SUSPENDED" -> "Suspended"
    "CANCELLED" -> "Cancelled"
    "FINISHED","AWARDED" -> if(match.finished()) "Full time" else "Result unavailable"
    "IN_PLAY","LIVE","PAUSED" -> "Waiting for live data"
    else -> if(match.str("time")=="TBD") "Time TBC" else "Fixture"
}
@Composable
private fun MatchCard(match: JSONObject, label: String, featured: Boolean, onClick: (() -> Unit)? = null) {
    val observation = liveFor(match)
    val scheme = MaterialTheme.colorScheme
    val dark=LocalDark.current
    val foreground = scheme.onSurface
    val pending=MatchdayRules.pending(SharedBackend.kickoff(match),clockNow(),match.finished(),match.str("status"),observation?.status)
    Panel(onClick=onClick) {
        Row(Modifier.fillMaxWidth().heightIn(min=76.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(10.dp)) {
            Column(Modifier.width(54.dp),horizontalAlignment=Alignment.Start) {
                Text(match.str("date").takeLast(2),fontSize=28.sp,style=HeritageTokens.numberStyle,fontWeight=FontWeight.Black,color=foreground)
                Text(runCatching { LocalDate.parse(match.str("date")).format(DateTimeFormatter.ofPattern("EEE, MMM",Locale.ENGLISH)) }.getOrDefault(""),fontSize=11.sp,color=scheme.onSurfaceVariant,maxLines=2)
            }
            Box(Modifier.width(1.dp).height(62.dp).background(scheme.outlineVariant))
            Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(4.dp)) {
                Text(match.str("competition"),fontSize=11.sp,color=scheme.onSurfaceVariant,maxLines=2)
                listOf("home","away").forEach { side ->
                    val name=match.str(side)
                    Text(name,fontSize=15.sp,color=if(isComo(name)) scheme.primary else foreground,fontWeight=if(isComo(name)) FontWeight.Bold else FontWeight.Medium,maxLines=2,overflow=TextOverflow.Ellipsis)
                }
            }
            Column(Modifier.widthIn(max=96.dp),horizontalAlignment=Alignment.End,verticalArrangement=Arrangement.spacedBy(3.dp)) {
                if(match.finished() || observation?.hasScore==true) {
                    val score=if(match.finished()) match.score("homeScore")+" – "+match.score("awayScore") else "${observation?.home} – ${observation?.away}"
                    Text(score,fontSize=23.sp,style=HeritageTokens.numberStyle,fontWeight=FontWeight.Black,color=foreground,maxLines=1)
                    if(match.finished()) Text(match.result(),fontSize=11.sp,fontWeight=FontWeight.Bold,color=outcome(match.result(),dark).ink)
                    else Text(reportLabel(match,label),fontSize=11.sp,color=scheme.primary,textAlign=TextAlign.End)
                } else {
                    val status=when {
                        observation!=null -> reportLabel(match,label)
                        pending -> "Waiting for live data"
                        label=="Fixture" || label=="FIXTURE" -> match.str("time").ifBlank { "TBD" }
                        else -> label
                    }
                    Text(tr(status),fontSize=13.sp,fontWeight=FontWeight.SemiBold,color=scheme.onSurfaceVariant,textAlign=TextAlign.End)
                }
            }
        }
        LiveSource(match)
    }
}

@Composable
private fun NewsCard(article: JSONObject) {
    val context = LocalContext.current
    Panel(onClick = { openLink(context, article.str("url")) }) {
        Text(article.str("category").uppercase(), color = MaterialTheme.colorScheme.primary, fontSize = 11.sp, fontWeight = FontWeight.Bold)
        Text(article.str("title"),style=MaterialTheme.typography.titleMedium)
        Text(listOf(article.str("publisher"), prettyDate(article.str("date"))).filter { it.isNotBlank() }.joinToString(" · "), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp)
    }
}

@Composable
private fun LiveSource(match: JSONObject) {
    val observation=liveFor(match)
    val source=observation?.source ?: match.str("finalSource")
    if(source.isNotBlank()) {
        val time=observation?.checked?.atZone(Rome)?.format(DateTimeFormatter.ofPattern("HH:mm"))
        Text((if(source=="Football-Data.org") "Delayed · " else "")+source+(time?.let { " · checked "+it }.orEmpty()),fontSize=11.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
    }
}
private fun isDebug(context: Context): Boolean = (context.applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0

@Composable
private fun EditionBackdrop(modifier: Modifier = Modifier) {
    Canvas(modifier.background(EditionBlue)) {
        for(i in -16..40) {
            val x=i*14.dp.toPx()
            drawLine(Color.White.copy(alpha=0.055f),Offset(x,0f),Offset(x-size.height,size.height),strokeWidth=1.dp.toPx())
        }
        val wedge=Path().apply { moveTo(size.width*.76f,0f);lineTo(size.width,0f);lineTo(size.width,size.height);lineTo(size.width*.47f,size.height);close() }
        drawPath(wedge,Color.White.copy(alpha=.065f))
    }
}
@Composable
private fun EditionTeam(name:String, modifier:Modifier=Modifier) {
    val como=isComo(name)
    Text(name.uppercase(Locale.ROOT),modifier,color=if(como) Color.White else OnEditionBlue,
        fontSize=if(como) HeritageTokens.como else HeritageTokens.opponent,fontWeight=if(como) FontWeight.Black else FontWeight.Bold,
        fontFamily=FontFamily.Default,letterSpacing=if(como) (-1.6).sp else (-.5).sp,lineHeight=if(como) 50.sp else 31.sp)
}
@Composable
private fun ScorerList(match:JSONObject, goals:List<MatchGoal>, ink:Color) {
    if(goals.isEmpty()) return
    if(goals.any { it.type=="own_goal" }) {
        Column(verticalArrangement=Arrangement.spacedBy(3.dp)) { goals.forEach { Text(it.label,color=ink,fontSize=12.sp,fontWeight=FontWeight.Medium) } }
    } else {
        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(12.dp)) {
            listOf("home","away").forEach { side ->
                val rows=goals.filter { it.side==side }
                if(rows.isNotEmpty()) Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(3.dp)) {
                    Text(match.str(side).uppercase(Locale.ROOT),color=ink.copy(alpha=.85f),fontSize=10.sp,fontWeight=FontWeight.Bold)
                    rows.forEach { Text(it.label,color=ink,fontSize=12.sp,fontWeight=FontWeight.Medium) }
                }
            }
        }
    }
}
@Composable
private fun goalsFor(match:JSONObject,observation:LiveScore?):List<MatchGoal> {
    val entry=LocalGoals.current[SharedBackend.liveKey(match)] ?: return emptyList()
    val h=if(match.finished()) match.optInt("homeScore",-1) else observation?.home
    val a=if(match.finished()) match.optInt("awayScore",-1) else observation?.away
    return if(entry.home==h && entry.away==a) entry.goals else emptyList()
}
@Composable
private fun EditionScoreboard(match:JSONObject,onOpen:(()->Unit)?=null) {
    val obs=liveFor(match)
    val now=clockNow()
    val kickoff=SharedBackend.kickoff(match)
    val pending=MatchdayRules.pending(kickoff,now,match.finished(),match.str("status"),obs?.status)
    val score=when {
        match.finished() -> match.score("homeScore")+" – "+match.score("awayScore")
        obs?.hasScore==true -> "${obs.home} – ${obs.away}"
        obs!=null || pending -> "—"
        else -> match.str("time").ifBlank { "TBD" }
    }
    val status=when {
        match.finished() -> "Full time"
        obs!=null -> obs.displayStatus(kickoff,now).substringBefore(" · ")
        pending -> "Waiting for live data"
        match.str("status") in setOf("POSTPONED","SUSPENDED","CANCELLED") -> match.str("status").lowercase().replaceFirstChar { it.uppercase() }
        match.str("time")=="TBD" -> "Time TBC"
        else -> "Europe/Rome"
    }
    val goals=goalsFor(match,obs)
    Column(Modifier.editionBleed()) {
        Box(Modifier.fillMaxWidth()) {
            EditionBackdrop(Modifier.matchParentSize())
            Box(Modifier.matchParentSize().clip(androidx.compose.ui.graphics.RectangleShape),contentAlignment=Alignment.BottomEnd) {
                Text("07",Modifier.padding(end=7.dp),fontSize=HeritageTokens.watermark,letterSpacing=(-8).sp,fontWeight=FontWeight.Black,color=Color.White.copy(alpha=.075f),lineHeight=HeritageTokens.watermark)
            }
            Column(Modifier.fillMaxWidth().padding(horizontal=18.dp,vertical=18.dp),verticalArrangement=Arrangement.spacedBy(12.dp)) {
                Text(prettyDate(match.str("date")).uppercase(Locale.ROOT),color=OnEditionBlue,fontWeight=FontWeight.Bold,fontSize=11.sp,letterSpacing=1.5.sp)
                Text(match.str("competition").uppercase(Locale.ROOT)+(if(match.str("matchday").isNotBlank()) " · MD "+match.str("matchday") else if(match.str("stage") in listOf("LAST_16","QUARTER_FINALS","SEMI_FINALS","FINAL","PLAYOFFS")) " · "+match.str("stage").replace("_"," ") else ""),color=Color.White,fontWeight=FontWeight.SemiBold,fontSize=13.sp)
                HorizontalDivider(color=Color.White.copy(alpha=.28f))
                val scoreBlock:@Composable ()->Unit = {
                    Column(horizontalAlignment=Alignment.End,verticalArrangement=Arrangement.spacedBy(4.dp)) {
                        Text(score,color=Color.White,fontSize=HeritageTokens.score,style=HeritageTokens.numberStyle,fontWeight=FontWeight.Black,maxLines=1)
                        Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(5.dp)) {
                            if(obs?.playing==true && obs.status!="PAUSED") Box(Modifier.size(8.dp).background(if(obs.fresh(now)) Color(0xFFFF626E) else Color(0xFFFFB45C),RoundedCornerShape(50)))
                            Text(tr(status).uppercase(Locale.ROOT),color=Color.White,fontSize=11.sp,fontWeight=FontWeight.Bold,textAlign=TextAlign.End)
                        }
                        if(status=="In play") obs?.displayMinute(now)?.let { Text(it,color=Color.White,fontSize=24.sp,style=HeritageTokens.numberStyle,fontWeight=FontWeight.Black) }
                        if(obs!=null && !obs.fresh(now)) Text("Last check may be stale",color=OnEditionBlue,fontSize=11.sp,textAlign=TextAlign.End)
                    }
                }
                BoxWithConstraints(Modifier.fillMaxWidth()) {
                    if(maxWidth<270.dp || LocalDensity.current.fontScale>1.3f) Column(verticalArrangement=Arrangement.spacedBy(7.dp)) {
                        EditionTeam(match.str("home"));EditionTeam(match.str("away")); Box(Modifier.fillMaxWidth(),contentAlignment=Alignment.CenterEnd) {scoreBlock()}
                    } else Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(10.dp)) {
                        Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(3.dp)) { EditionTeam(match.str("home"));EditionTeam(match.str("away")) }
                        Box(Modifier.widthIn(max=140.dp)) { scoreBlock() }
                    }
                }
                if(goals.isNotEmpty()) { HorizontalDivider(color=Color.White.copy(alpha=.28f));ScorerList(match,goals,Color.White) }
                if(match.str("venue").isNotBlank()) { HorizontalDivider(color=Color.White.copy(alpha=.28f));Text(match.str("venue"),color=OnEditionBlue,fontSize=12.sp) }
                if(obs!=null) Text((if(obs.source=="Football-Data.org") "Delayed · " else "")+obs.source+" · checked "+obs.checked.atZone(Rome).format(DateTimeFormatter.ofPattern("HH:mm")),color=OnEditionBlue,fontSize=11.sp)
                else if(match.str("finalSource").isNotBlank()) Text(match.str("finalSource"),color=OnEditionBlue,fontSize=11.sp)
            }
        }
        if(onOpen!=null) Row(Modifier.fillMaxWidth().background(EditionFooter).clickable(onClick=onOpen).heightIn(min=48.dp).padding(horizontal=18.dp,vertical=10.dp),verticalAlignment=Alignment.CenterVertically) {
            Text(tr("MATCH CENTRE"),color=Color.White,fontWeight=FontWeight.SemiBold,fontSize=12.sp,modifier=Modifier.weight(1f))
            Icon(Icons.AutoMirrored.Filled.ArrowForward,contentDescription=null,tint=Color.White,modifier=Modifier.size(20.dp))
        }
    }
}
private fun editionZoneInk(label:String):Color = when(label) {
    "Champions League zone","UWCL zone" -> Color(0xFF9CCBFF)
    "Europa League zone" -> Color(0xFFFFC574)
    "Conference League zone","Round of 16 zone" -> Color(0xFF5AE0A0)
    "Play-off zone" -> Color(0xFFBAA8FF)
    "Relegation zone","Elimination zone" -> Color(0xFFF395A9)
    else -> Color.White.copy(alpha=.35f)
}
@Composable
private fun EditionQualification(row:JSONObject,count:Int,women:Boolean,european:Boolean,season:String,onOpen:(()->Unit)?=null) {
    val rank=row.optInt("position")
    if(rank !in 1..count || count !in 2..40) return
    val label=zone(rank,women,european)
    val legends=if(european) listOf("Round of 16 zone" to "Round of 16","Play-off zone" to "Play-offs","Elimination zone" to "Elimination")
        else if(women) listOf("UWCL zone" to "UWCL","Relegation zone" to "Relegation")
        else listOf("Champions League zone" to "UCL","Europa League zone" to "UEL","Conference League zone" to "UECL","Relegation zone" to "Relegation")
    Column(Modifier.editionBleed().then(if(onOpen!=null) Modifier.clickable(onClick=onOpen) else Modifier)) {
        Box(Modifier.fillMaxWidth()) {
            EditionBackdrop(Modifier.matchParentSize())
            Column(Modifier.fillMaxWidth().padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)) {
                Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) {
                    Text(if(european) "CHAMPIONS LEAGUE" else if(women) "SERIE A WOMEN" else "SERIE A / STANDINGS",color=Color.White,fontWeight=FontWeight.Bold,fontSize=12.sp,modifier=Modifier.weight(1f))
                    Text(season,color=OnEditionBlue,fontSize=11.sp)
                }
                HorizontalDivider(color=Color.White.copy(alpha=.23f))
                val rankContent:@Composable ()->Unit = {
                    Row(verticalAlignment=Alignment.Bottom,horizontalArrangement=Arrangement.spacedBy(5.dp)) {
                        Text(rank.toString().padStart(2,'0'),color=Color.White,fontSize=HeritageTokens.rank,style=HeritageTokens.numberStyle,fontWeight=FontWeight.Black,lineHeight=HeritageTokens.rank,letterSpacing=(-3).sp)
                        Text("/ $count",color=OnEditionBlue,fontSize=12.sp,modifier=Modifier.padding(bottom=8.dp))
                    }
                }
                val metrics:@Composable ()->Unit = {
                    Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(10.dp)) {
                        listOf("points" to "POINTS","played" to "PLAYED").forEach { (key,title) ->
                            Column(Modifier.weight(1f)) {
                                Text(row.str(key),color=Color.White,fontSize=HeritageTokens.metric,style=HeritageTokens.numberStyle,fontWeight=FontWeight.Black)
                                Text(title,color=OnEditionBlue,fontSize=10.sp,fontWeight=FontWeight.SemiBold)
                            }
                        }
                    }
                }
                BoxWithConstraints(Modifier.fillMaxWidth()) {
                    if(maxWidth<300.dp || LocalDensity.current.fontScale>1.2f) Column(verticalArrangement=Arrangement.spacedBy(5.dp)) {rankContent();metrics()}
                    else Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(16.dp)) {
                        rankContent();Box(Modifier.weight(1f)) { metrics() }
                    }
                }
                Row(Modifier.fillMaxWidth().height(20.dp),horizontalArrangement=Arrangement.spacedBy(2.dp),verticalAlignment=Alignment.Bottom) {
                    for(pos in 1..count) Box(Modifier.weight(1f).height(if(pos==rank) 18.dp else 7.dp).background(if(pos==rank) Color.White else editionZoneInk(zone(pos,women,european))))
                }
                Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(10.dp)) {
                    legends.forEach { (key,text) -> Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(4.dp)) {Box(Modifier.width(3.dp).height(10.dp).background(editionZoneInk(key)));Text(text,color=OnEditionBlue,fontSize=10.sp)} }
                }
            }
        }
        Row(Modifier.fillMaxWidth().background(EditionFooter).padding(12.dp),verticalAlignment=Alignment.CenterVertically) {
            Box(Modifier.width(3.dp).height(14.dp).background(editionZoneInk(label)))
            Spacer(Modifier.width(7.dp))
            Text(label.ifBlank { "Outside qualification zones" },color=Color.White,fontWeight=FontWeight.SemiBold,fontSize=12.sp,modifier=Modifier.weight(1f))
            if(onOpen!=null) Icon(Icons.AutoMirrored.Filled.ArrowForward,contentDescription=null,tint=Color.White,modifier=Modifier.size(18.dp))
        }
    }
    if(!women&&!european) Text("Projected zones · cup results or extra UEFA places can change qualification.",fontSize=11.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
}
@Composable
private fun EditionLastResult(match:JSONObject,onOpen:()->Unit,title:String="LAST RESULT") {
    val dark=LocalDark.current
    val result=match.result()
    val accent=outcome(result,dark).ink
    val bg=when(result) {"Win" -> Color(if(dark) 0xFF14271E else 0xFFD5F1DE); "Defeat" -> Color(if(dark) 0xFF21171C else 0xFFF6D6DC);else -> Color(if(dark) 0xFF202126 else 0xFFE2E4E9)}
    val fg=MaterialTheme.colorScheme.onSurface
    Column(Modifier.editionBleed().background(bg).clickable(onClick=onOpen)) {
        Box(Modifier.fillMaxWidth().height(3.dp).background(accent))
        Column(Modifier.fillMaxWidth().padding(16.dp),verticalArrangement=Arrangement.spacedBy(10.dp)) {
            Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) {
                Text(tr(title),fontWeight=FontWeight.Bold,color=fg,fontSize=11.sp,letterSpacing=1.sp,modifier=Modifier.weight(1f))
                Text(prettyDate(match.str("date")),color=fg,fontSize=11.sp)
            }
            Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(7.dp)) {
                Text(match.str("home").uppercase(Locale.ROOT),Modifier.weight(1f),fontSize=15.sp,color=fg,fontWeight=FontWeight.Bold)
                Text(match.score("homeScore")+" – "+match.score("awayScore"),fontSize=HeritageTokens.score,color=fg,style=HeritageTokens.numberStyle,fontWeight=FontWeight.Black,maxLines=1)
                Text(match.str("away").uppercase(Locale.ROOT),Modifier.weight(1f),fontSize=15.sp,color=fg,fontWeight=FontWeight.Bold,textAlign=TextAlign.End)
            }
            ScorerList(match,goalsFor(match,null),fg)
            HorizontalDivider(color=fg.copy(alpha=.17f))
            Row(Modifier.fillMaxWidth()) { Text(result.uppercase(Locale.ROOT),color=accent,fontWeight=FontWeight.Bold,fontSize=12.sp,modifier=Modifier.weight(1f));Text(tr("Match centre"),color=accent,fontSize=12.sp,fontWeight=FontWeight.Medium);Spacer(Modifier.width(4.dp));Icon(Icons.AutoMirrored.Filled.ArrowForward,contentDescription=null,tint=accent,modifier=Modifier.size(16.dp)) }
        }
    }
}
@Composable
private fun MatchdaySimulation() {
    val scenarios=listOf("Before kickoff","Kickoff waiting","First half","Goal","Half time","Second half","Stale report","Full time")
    val elapsed=listOf(-1800L,15L,1200L,1800L,2880L,4500L,4650L,6600L)
    val mins=listOf(0,0,20,30,45,60,60,90)
    var stage by rememberSaveable { mutableIntStateOf(0) }
    val kickoff=Instant.parse("2026-01-01T19:45:00Z")
    val tick=kickoff.plusSeconds(elapsed[stage])
    val h=if(stage==7) 2 else if(stage>=3) 1 else 0
    val a=if(stage>=5) 1 else 0
    val match=remember(stage) { JSONObject().put("id","lab").put("competition","Serie A").put("home","Como").put("away","Example FC").put("date","2026-01-01").put("time","20:45").put("utcKickoff",kickoff.toString()).put("status","TIMED").put("venue","Simulation ground").put("homeScore",JSONObject.NULL).put("awayScore",JSONObject.NULL) }
    val stamp=tick.minusSeconds(if(stage==6) 180 else if(stage==5) 65 else 0)
    val obs=if(stage<2) null else LiveScore(if(stage==7) "FINISHED" else if(stage==4) "PAUSED" else "IN_PLAY",h,a,mins[stage],null,stamp,stamp,"PitchAPI")
    val goals=buildList {
        if(h>=1) add(MatchGoal("Example 9",30,0,"home","goal"))
        if(a>=1) add(MatchGoal("Example 12",58,0,"away","goal"))
        if(h>=2) add(MatchGoal("Example 10",90,2,"home","penalty"))
    }
    val key=SharedBackend.liveKey(match)
    val observations=if(obs!=null) mapOf(key to obs) else emptyMap()
    val cache=GoalRules.validate(goals,h,a)?.let { mapOf(key to it) } ?: emptyMap()
    Column(verticalArrangement=Arrangement.spacedBy(12.dp)) {
        Text("SIMULATED · OFFLINE",fontWeight=FontWeight.Black,color=Color(0xFFDB8B27))
        Text("Synthetic scoreboard only. No provider requests or production state changes.",fontSize=12.sp)
        Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(6.dp)) {
            scenarios.forEachIndexed { index,name -> FilterChip(selected=stage==index,onClick={stage=index},label={Text(name)}) }
        }
        val simulationClock=remember(tick){mutableStateOf(tick)}
        CompositionLocalProvider(LocalLive provides observations,LocalClock provides simulationClock,LocalGoals provides cache) {
            if(stage==7) {
                val next=JSONObject(match.toString()).put("id","lab-next").put("date","2026-01-08").put("utcKickoff",kickoff.plusSeconds(7*86400).toString()).put("away","Example City")
                Text(tr("Next fixture"),fontWeight=FontWeight.Bold);EditionScoreboard(next)
                Text(tr("Completed match"),fontWeight=FontWeight.Bold)
            }
            EditionScoreboard(SharedBackend.resolved(match,observations))
        }
    }
}

private fun Modifier.editionBleed():Modifier = layout { measurable,constraints ->
    if(!constraints.hasBoundedWidth) {
        val placeable=measurable.measure(constraints)
        layout(placeable.width,placeable.height) { placeable.placeRelative(0,0) }
    } else {
        val inset=HeritageTokens.inset.roundToPx()
        val width=constraints.maxWidth+2*inset
        val placeable=measurable.measure(constraints.copy(minWidth=width,maxWidth=width))
        layout(constraints.maxWidth,placeable.height) { placeable.placeRelative(-inset,0) }
    }
}

private fun articleWomen(article:JSONObject):Boolean {
    if(article.str("category").equals("Women",true)) return true
    if(article.optJSONArray("feedCategories")?.let { a -> (0 until a.length()).any { a.optString(it).equals("Women",true) } }==true) return true
    if(article.optJSONArray("feedPublishers")?.let { a -> (0 until a.length()).any { a.optString(it).endsWith(" · Women",true) } }==true) return true
    val text=listOf("title","titleIT","publisher","url","urlIT").joinToString(" ") { article.str(it) }
    return Regex("\\b(women(?:['’]s)?|femminil\\w*|lariane)\\b",RegexOption.IGNORE_CASE).containsMatchIn(text)
}

private fun rememberUpdate(prefs:android.content.SharedPreferences,installed:Int,update:SharedBackend.Update?,now:Long){
    val editor=prefs.edit().putLong("checkedAt",now).putInt("checkedBuild",installed)
    if(update!=null&&!update.development&&update.versionCode>installed)editor.putInt("pendingCode",update.versionCode).putString("pendingName",update.versionName).putString("pendingNotes",update.notes)
    else editor.remove("pendingCode").remove("pendingName").remove("pendingNotes")
    if(update?.sha256!=null)editor.putString("pendingDigest",update.sha256) else editor.remove("pendingDigest")
    if(update?.size!=null)editor.putLong("pendingSize",update.size) else editor.remove("pendingSize")
    editor.apply()
}
