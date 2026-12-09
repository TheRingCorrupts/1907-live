package com.theringcorrupts.live1907

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.draw.clip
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
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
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
import java.time.ZoneId

private val Blue = Color(0xFF0068E8)
private val Navy = Color(0xFF073875)
private val Green = Color(0xFF087F55)
private val Red = Color(0xFFB32436)
private val Amber = Color(0xFF8A6100)
private val Rome = ZoneId.of("Europe/Rome")
private val ScoreFont = FontFamily(android.graphics.Typeface.create("sans-serif-condensed", android.graphics.Typeface.NORMAL))
private val LocalDark = compositionLocalOf { false }
private val LocalLive = compositionLocalOf<Map<String,LiveScore>> { emptyMap() }
private val LocalNow = compositionLocalOf { Instant.EPOCH }
private val LocalGoals = compositionLocalOf<Map<String,VerifiedGoals>> { emptyMap() }
private val EditionBlue = Color(0xFF0756D9)
private val EditionFooter = Color(0xFF0043B6)
private val OnEditionBlue = Color(0xFFDBEAFF)
private fun isComo(name:String) = name.trim().lowercase(Locale.ROOT) in setOf("como","como 1907","como 1907 femminile","como 1907 women","como women")
@Composable
private fun liveFor(match: JSONObject): LiveScore? {
    val now=LocalNow.current
    return if(match.finished()) null else LocalLive.current[SharedBackend.liveKey(match)]?.takeIf { !it.final && SharedBackend.kickoff(match)?.let { kick -> Duration.between(kick,now).seconds in -900 until 21600 } == true }
}
@Composable
private fun reportLabel(match: JSONObject, fallback: String): String {
    val value=liveFor(match)
    return value?.displayStatus(SharedBackend.kickoff(match),LocalNow.current) ?: fallback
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
private fun teamColor(team: String, dark: Boolean): Color {
    val key = team.lowercase(Locale.ROOT)
    val pair = when {
        key == "como" -> 0xFF8DBDFFL to 0xFF153864L
        listOf("betis", "sassuolo").any { key.contains(it) } -> 0xFF9BD6B4L to 0xFF164631L
        listOf("monza", "milan", "torino", "manchester united").any { key.contains(it) } -> 0xFFF5A7B5L to 0xFF47252DL
        listOf("napoli", "lazio", "atalanta", "inter").any { key.contains(it) } -> 0xFF9BC8F6L to 0xFF1C3555L
        key.contains("roma") -> 0xFFF3BA8FL to 0xFF47262AL
        else -> 0xFFD5D9E1L to 0xFF303034L
    }
    return Color(if(dark) pair.second else pair.first)
}
private fun prettyDate(value: String): String = runCatching {
    LocalDate.parse(value).format(DateTimeFormatter.ofPattern("EEE, d MMM", Locale.ENGLISH))
}.getOrDefault(value)
private fun rankText(n: Int): String {
    val suffix = if (n % 100 in 11..13) "th" else when(n % 10) {1 -> "st"; 2 -> "nd"; 3 -> "rd"; else -> "th"}
    return n.toString() + suffix
}
private fun formLetter(result: String) = when(result) { "Win" -> "W"; "Defeat" -> "L"; else -> "D" }


class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val data = runCatching { ClubData.load(this) }
        setContent {
            val value = data.getOrNull()
            if (value != null) ClubApp(value)
            else MaterialTheme {
                Surface(Modifier.fillMaxSize()) {
                    Box(Modifier.fillMaxSize().padding(24.dp), contentAlignment = Alignment.Center) {
                        Text("Bundled club data could not be loaded. Reinstall this development build.")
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
private fun JSONObject.finished() = !isNull("homeScore") && !isNull("awayScore") && str("status") !in listOf("IN_PLAY","PAUSED","POSTPONED","SUSPENDED","CANCELLED")
private fun JSONObject.result(): String {
    if (!finished()) return "Awaiting result"
    val home = optInt("homeScore")
    val away = optInt("awayScore")
    val ours = if (str("home") == "Como") home else away
    val theirs = if (str("home") == "Como") away else home
    return when { ours > theirs -> "Win"; ours < theirs -> "Defeat"; else -> "Draw" }
}
private fun openLink(context: Context, link: String): Boolean {
    val uri = Uri.parse(link)
    if (uri.scheme != "https" || uri.host.isNullOrBlank()) return false
    return runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, uri)); true }.getOrElse {
        android.widget.Toast.makeText(context,"Could not open link",android.widget.Toast.LENGTH_SHORT).show()
        false
    }
}

private fun downloadUpdate(context: Context, update: SharedBackend.Update): Boolean {
    if(update.development) return openLink(context,update.url)
    val expected="https://github.com/TheRingCorrupts/1907-live/releases/download/android-build-"+update.versionCode+"/1907-plus-android.apk"
    if(update.url!=expected) return false
    return runCatching {
        val manager=context.getSystemService(Context.DOWNLOAD_SERVICE) as android.app.DownloadManager
        val request=android.app.DownloadManager.Request(Uri.parse(update.url))
            .setTitle("1907 Plus · "+update.versionName)
            .setDescription("Android application update")
            .setMimeType("application/vnd.android.package-archive")
            .setNotificationVisibility(android.app.DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            .setDestinationInExternalPublicDir(android.os.Environment.DIRECTORY_DOWNLOADS,"1907-plus-"+update.versionCode+".apk")
        manager.enqueue(request)
        true
    }.getOrElse { false }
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
    var data by remember { mutableStateOf(initial) }
    var refreshing by remember { mutableStateOf(false) }
    var refreshMessage by remember { mutableStateOf("Saved data · refresh to check for updates") }
    var refreshRequest by remember { mutableIntStateOf(0) }
    var live by remember { mutableStateOf(SharedBackend.loadFinals(context)) }
    var verifiedGoals by remember { mutableStateOf<Map<String,VerifiedGoals>>(emptyMap()) }
    var now by remember { mutableStateOf(Instant.now()) }
    val latestSnapshot by rememberUpdatedState(data.snapshot)
    LaunchedEffect(Unit) {
        val owner=context as? LifecycleOwner ?: return@LaunchedEffect
        var lastFallback=Instant.EPOCH
        owner.lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
            while(true) {
                now=Instant.now()
                val candidates=SharedBackend.liveCandidates(latestSnapshot,now,live)
                if(candidates.isNotEmpty()) {
                    val fallback=Duration.between(lastFallback,now).seconds >= 60
                    if(fallback) lastFallback=now
                    try {
                        val next=SharedBackend.pollLive(latestSnapshot,live,fallback)
                        val newFinal=next.any { (key,value) -> value.final && live[key]?.final != true }
                        if(next!=live) {
                            live=next
                            SharedBackend.saveFinals(context,live)
                        }
                        if(newFinal && !refreshing) refreshRequest++
                    } catch(e:kotlinx.coroutines.CancellationException) { throw e }
                    catch(e:Exception) { /* retain last observations; age labels expose stale reports */ }
                }
                now=Instant.now()
                delay(15_000)
            }
        }
    }
    var update by remember { mutableStateOf<SharedBackend.Update?>(null) }
    var updateStatus by remember { mutableStateOf("") }
    var checkingUpdate by remember { mutableStateOf(false) }
    val installedCode = remember { context.packageManager.getPackageInfo(context.packageName,0).longVersionCode.toInt() }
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
        while(true) {
            delay(300_000)
            if(!refreshing && (context as? LifecycleOwner)?.lifecycle?.currentState?.isAtLeast(Lifecycle.State.STARTED) != false) refreshRequest++
        }
    }
    val prefs = remember { context.getSharedPreferences("appearance", Context.MODE_PRIVATE) }
    var mode by rememberSaveable { mutableStateOf(prefs.getString("mode", "System") ?: "System") }
    val dark = when (mode) { "Dark" -> true; "Light" -> false; else -> isSystemInDarkTheme() }
    val scheme = if (dark) darkColorScheme(
        primary = Color(0xFF80B7FF), background = Color(0xFF111315),
        onBackground = Color(0xFFF2F3F5), onSurface = Color(0xFFF2F3F5), onSurfaceVariant = Color(0xFFB8BDC5),
        surface = Color(0xFF191C20), surfaceVariant = Color(0xFF25292E),
        secondaryContainer = Color(0xFF12385F), onSecondaryContainer = Color(0xFFDCEBFF)
    ) else lightColorScheme(
        primary = Blue, background = Color(0xFFF3F5F8), surface = Color.White,
        onBackground = Color(0xFF15202E), onSurface = Color(0xFF15202E), onSurfaceVariant = Color(0xFF505A67),
        surfaceVariant = Color(0xFFE7EEF8), secondaryContainer = Color(0xFFD7E8FF),
        onSecondaryContainer = Navy
    )
    var tab by rememberSaveable { mutableStateOf(Tab.HOME) }
    var detail by rememberSaveable { mutableStateOf("") }
    var women by rememberSaveable { mutableStateOf(false) }
    var competition by rememberSaveable { mutableStateOf("Serie A") }
    var matchTab by rememberSaveable { mutableStateOf("Fixtures") }
    var matchFilter by rememberSaveable { mutableStateOf("All") }
    var selectedMatch by rememberSaveable { mutableStateOf("") }
    var selectedPlayer by rememberSaveable { mutableStateOf("") }
    var newsFilter by rememberSaveable { mutableStateOf("All") }
    var newsSource by rememberSaveable { mutableStateOf("All") }
    var newsSearch by rememberSaveable { mutableStateOf("") }
    fun showMatch(m: JSONObject) { selectedMatch = SharedBackend.liveKey(m); detail = "Match centre" }
    val homeState = rememberLazyListState()
    val matchesState = rememberLazyListState()
    val newsState = rememberLazyListState()
    val squadState = rememberLazyListState()
    val moreState = rememberLazyListState()
    val detailState = rememberLazyListState()
    val listState = if(detail.isNotEmpty()) detailState else when(tab) { Tab.HOME -> homeState; Tab.MATCHES -> matchesState; Tab.NEWS -> newsState; Tab.SQUAD -> squadState; Tab.MORE -> moreState }
    val scope = rememberCoroutineScope()
    BackHandler(enabled = detail.isNotEmpty() || tab != Tab.HOME) { if (detail.isNotEmpty()) { detail = ""; if(matchTab=="Standings") matchTab="Fixtures" } else tab = Tab.HOME }
    LaunchedEffect(detail, selectedMatch, selectedPlayer) { if(detail.isNotEmpty()) detailState.scrollToItem(0) }
    LaunchedEffect(women) { homeState.scrollToItem(0); matchesState.scrollToItem(0); squadState.scrollToItem(0) }
    LaunchedEffect(matchTab,matchFilter) { matchesState.scrollToItem(0) }
    val sourceData = if(women) data.women else data.snapshot
    val matches = remember(sourceData,live,women) { sourceData.rows("matches")
        .map { if(women) it else SharedBackend.resolved(it,live) }
        .sortedBy { it.str("date") + it.str("time") } }
    val today = now.atZone(Rome).toLocalDate().toString()
    fun observed(m:JSONObject) = if(women) null else live[SharedBackend.liveKey(m)]?.takeIf { it.final || SharedBackend.kickoff(m)?.let { kick -> Duration.between(kick,now).seconds in -900 until 21600 } == true }
    fun eligible(m:JSONObject) = MatchdayRules.eligible(m.finished(),m.str("status"),observed(m)?.status)
    val upcoming = matches.filter { m -> eligible(m) && (SharedBackend.kickoff(m)?.isAfter(now) ?: (m.str("date") >= today)) }
    val activeMatch = matches.filter { m -> eligible(m) &&
        (observed(m)?.playing == true || MatchdayRules.pending(SharedBackend.kickoff(m),now,m.finished(),m.str("status"),observed(m)?.status)) }
        .maxByOrNull { SharedBackend.kickoff(it) ?: Instant.EPOCH }
    val next = activeMatch ?: upcoming.firstOrNull()
    val last = matches.lastOrNull { it.finished() }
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
    val rank = (if (women) data.women.rows("table") else data.snapshot.rows("leagueTable")).firstOrNull { it.str("team") == "Como" }
    CompositionLocalProvider(LocalDark provides dark, LocalLive provides if(women) emptyMap() else live, LocalNow provides now, LocalGoals provides if(women) emptyMap() else verifiedGoals) {
    MaterialTheme(colorScheme = scheme, typography = Typography()) {
        Scaffold(
            containerColor = scheme.background,
            topBar = {
                TopAppBar(
                    title = { Text(if (detail.isEmpty()) "1907+" else detail, fontWeight = FontWeight.Black,
                        color = scheme.primary, fontSize = 25.sp) },
                    navigationIcon = {
                        if (detail.isNotEmpty()) TextButton(onClick = { detail = ""; if(matchTab=="Standings") matchTab="Fixtures" }) { Text("Back") }
                    },
                    actions = {
                        if (detail.isEmpty() && tab in listOf(Tab.HOME, Tab.MATCHES, Tab.SQUAD)) {
                            Row(Modifier.padding(end = 8.dp), horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                                listOf("Men","Women").forEach { label ->
                                    val selected = women == (label == "Women")
                                    FilterChip(selected = selected,onClick = { women = label == "Women"; matchFilter = "All"; competition = "Serie A" },label = { Text(label,fontSize=12.sp) },colors = FilterChipDefaults.filterChipColors(selectedContainerColor = scheme.secondaryContainer, selectedLabelColor = scheme.primary))
                                }
                            }
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(containerColor = scheme.surface)
                )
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
                                    if(tab == item && detail.isEmpty()) scope.launch { listState.scrollToItem(0) }
                                    tab = item; detail = ""
                                }), horizontalAlignment = Alignment.CenterHorizontally) {
                                    Box(Modifier.fillMaxWidth().height(3.dp).background(if(selected) tint else Color.Transparent))
                                    Box(Modifier.fillMaxWidth().heightIn(min=48.dp).padding(horizontal=2.dp,vertical=5.dp),contentAlignment=Alignment.Center) {
                                        Text(item.title.uppercase(Locale.ROOT), color = tint, fontSize = 12.sp, fontWeight = if(selected) FontWeight.Bold else FontWeight.Medium, maxLines = 2,textAlign=TextAlign.Center)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        ) { padding ->
            LazyColumn(Modifier.fillMaxSize().padding(padding), state = listState, contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
                verticalArrangement = Arrangement.spacedBy(9.dp)) {
                if (detail == "Matchday simulation" && isDebug(context)) {
                    item { MatchdaySimulation() }
                } else if (detail == "Match centre") {
                    val match = matches.firstOrNull { SharedBackend.liveKey(it) == selectedMatch || it.str("id") == selectedMatch }
                    if(match != null) {
                        item { EditionScoreboard(match) }
                        item {
                            Panel {
                                Text("Match information",fontWeight = FontWeight.Bold,fontSize = 19.sp)
                                Text(prettyDate(match.str("date")) + " · " + match.str("time") + " · Europe/Rome")
                                if(match.str("venue").isNotBlank()) Text(match.str("venue"))
                                val d = match.optJSONObject("details")
                                val scorers = d?.rows("scorers").orEmpty()
                                if(scorers.isNotEmpty()) {
                                    Text("Goals",fontWeight = FontWeight.Bold,color=scheme.primary)
                                    scorers.forEach { goal -> Text(goal.str("minute") + "′  " + goal.str("player") + " · " + goal.str("team")) }
                                }
                                val report = d?.str("sourceURL").orEmpty()
                                if(report.isNotBlank()) TextButton(onClick={openLink(context,report)}) { Text("Official match report") }
                                Text("Match events, full lineups, statistics and broadcast details are not integrated in this build.",color=scheme.onSurfaceVariant,fontSize=12.sp)
                            }
                        }
                    } else item { Text("Match unavailable") }
                } else if (detail == "Player profile") {
                    val player = data.rosters.rows(if(women) "women" else "men").firstOrNull { it.str("name") == selectedPlayer }
                    if(player != null) item {
                        Panel {
                            Text(player.str("number"),fontSize=44.sp,fontFamily=ScoreFont,color=scheme.primary,fontWeight=FontWeight.Bold)
                            Text(player.str("name"),fontSize=25.sp,fontWeight=FontWeight.Bold)
                            Text(player.str("position"))
                            val profile=player.optJSONObject("profile")
                            if(profile != null) {
                                Text(profile.str("nationality"))
                                val birth=runCatching { LocalDate.parse(profile.str("birthDate")) }.getOrNull()
                                if(birth != null) Text("Age " + java.time.Period.between(birth,LocalDate.now(Rome)).years + " · " + birth)
                                if(profile.str("sourceURL").isNotBlank()) TextButton(onClick={openLink(context,profile.str("sourceURL"))}) { Text("Official profile") }
                            }
                            Text("Player season statistics are not connected yet.",fontSize=12.sp,color=scheme.onSurfaceVariant)
                        }
                    } else item { Text("Player unavailable") }
                } else if (detail == "Standings") {
                    item {
                        if (!women) Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            listOf("Serie A", "Champions League").forEach { label ->
                                FilterChip(selected = competition == label, onClick = { competition = label },
                                    label = { Text(label) })
                            }
                        }
                    }
                    val currentRank=table.firstOrNull { isComo(it.str("team")) }
                    if(currentRank!=null) item { EditionQualification(currentRank,table.size,women,!women && competition!="Serie A",sourceData.str("season")) }
                    item { Text("Projected qualification zones · P / GD / Pts", color = scheme.onSurfaceVariant,fontSize=12.sp) }
                    items(table) { row ->
                        Panel(color = if (row.str("team") == "Como") scheme.secondaryContainer else scheme.surface) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(row.str("position"), Modifier.width(32.dp), color = zoneTone(zone(row.optInt("position"), women, !women && competition != "Serie A"), dark).ink, fontWeight = FontWeight.Bold)
                                Text(row.str("team"), Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                                listOf("played", "goalDifference", "points").forEach { k ->
                                    Text(row.str(k), Modifier.width(34.dp), fontWeight = if (k == "points") FontWeight.Bold else FontWeight.Normal)
                                }
                            }
                        }
                    }
                } else if (detail == "Club archive") {
                    items(data.archive.sortedByDescending { it.optInt("year") }) { story ->
                        Panel {
                            Text(story.str("year"), color = scheme.primary, fontWeight = FontWeight.Bold)
                            Text(story.optJSONObject("titles")?.str("en").orEmpty(), fontWeight = FontWeight.Bold, fontSize = 19.sp)
                            Text(story.optJSONObject("bodies")?.str("en").orEmpty())
                            story.rows("sources").forEach { source ->
                                TextButton(onClick = { openLink(context, source.str("url")) }) { Text(source.str("name")) }
                            }
                        }
                    }
                } else when (tab) {
                    Tab.HOME -> {
                        item { Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) {
                            Text(if(activeMatch != null) "Matchday" else "Next match", fontSize = 20.sp, fontWeight = FontWeight.Bold, color = scheme.onSurface,modifier=Modifier.weight(1f))
                            TextButton(enabled=!refreshing,onClick={refreshRequest++}) { Text(if(refreshing) "Refreshing…" else "Refresh") }
                        } }
                        item {
                            if(next!=null) EditionScoreboard(next,onOpen={ showMatch(next) })
                            else Panel { Text("No confirmed upcoming fixture"); TextButton(onClick={tab=Tab.MATCHES;matchTab="Fixtures"}) { Text("View fixtures") } }
                        }
                        if(rank!=null) item {
                            val leagueRows=if(women) data.women.rows("table") else data.snapshot.rows("leagueTable")
                            EditionQualification(rank,leagueRows.size,women,false,sourceData.str("season"), onOpen={ competition="Serie A";detail="Standings" })
                        }
                        if(last!=null) item { EditionLastResult(last) { showMatch(last) } }
                        item {
                            val form = matches.filter { it.finished() }.takeLast(5)
                            if(form.isNotEmpty()) Panel {
                                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                                    Text("Recent form", fontSize = 13.sp, fontWeight = FontWeight.Medium)
                                    Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                                        form.forEach { match ->
                                            val result = match.result()
                                            val palette = outcome(result, dark)
                                            Box(Modifier.size(28.dp).background(palette.surface, RoundedCornerShape(6.dp))
                                                .clickable { showMatch(match) }.semantics { contentDescription = match.str("home") + " vs " + match.str("away") + ", " + result },
                                                contentAlignment = Alignment.Center) {
                                                Text(formLetter(result), color = palette.ink, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                        item {
                            Text(if(women) "Women’s editorial data · " + data.women.str("tableAsOf") else refreshMessage, color = scheme.onSurfaceVariant, fontSize = 12.sp)
                            if(!women && live.values.any { it.final } && last?.str("finalSource")?.isNotBlank()==true) Text("Latest result may precede the league table update.",color=scheme.onSurfaceVariant,fontSize=12.sp)
                        }
                        item {
                            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                                Text("Latest news", fontSize = 20.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                                TextButton(onClick = { tab = Tab.NEWS }) { Text("See all") }
                            }
                        }
                        items(data.snapshot.rows("news").sortedByDescending { it.str("date") }.take(3)) { article -> NewsCard(article) }
                        item {
                            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                                Text("Upcoming fixtures", fontSize = 20.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                                TextButton(onClick = { tab = Tab.MATCHES }) { Text("See all") }
                            }
                        }
                        items(upcoming.filter { SharedBackend.liveKey(it)!=next?.let(SharedBackend::liveKey) }.take(3)) { match -> MatchCard(match, "FIXTURE", false) { showMatch(match) } }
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
                            Row(Modifier.fillMaxWidth(), horizontalArrangement=Arrangement.spacedBy(6.dp)) {
                                listOf("Fixtures","Results","Standings").forEach { label ->
                                    FilterChip(selected=matchTab==label, onClick={
                                        matchTab=label
                                        if(label=="Standings") detail="Standings"
                                    },label={Text(label,fontSize=12.sp)}, modifier=Modifier.weight(1f),
                                        colors=FilterChipDefaults.filterChipColors(selectedContainerColor=scheme.secondaryContainer, selectedLabelColor=scheme.primary))
                                }
                            }
                            Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(6.dp)) {
                                (listOf("All")+matches.map { it.str("competition") }.distinct()).forEach { label ->
                                    FilterChip(selected=matchFilter==label,onClick={matchFilter=label},label={Text(label,fontSize=12.sp)})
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
                        items(displayed) { match ->
                            MatchCard(match, if(match.finished()) "FULL TIME" else match.str("status").ifBlank { "FIXTURE" }, false) { showMatch(match) }
                        }
                        if(displayed.isEmpty()) item { Text("No matching fixtures or results",color=scheme.onSurfaceVariant) }
                        if(matchTab!="Results") {
                            val pending=filtered.filter { !it.finished() && it !in displayed }.reversed()
                            if(pending.isNotEmpty()) item { Text("Other fixtures · pending or rescheduled",fontWeight=FontWeight.Bold) }
                            items(pending) { match -> MatchCard(match,match.str("status").ifBlank { "RESULT UNAVAILABLE" },false) { showMatch(match) } }
                        }
                    }
                    Tab.NEWS -> {
                        val articles=data.snapshot.rows("news").sortedByDescending { it.str("date") }
                        item {
                            OutlinedTextField(value=newsSearch,onValueChange={newsSearch=it},label={Text("Search news")},singleLine=true,modifier=Modifier.fillMaxWidth())
                            Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(6.dp)) {
                                (listOf("All")+articles.map { it.str("category") }.filter { it.isNotBlank() }.distinct()).forEach { label ->
                                    FilterChip(selected=newsFilter==label,onClick={newsFilter=label},label={Text(label)})
                                }
                            }
                            Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(6.dp)) {
                                (listOf("All")+articles.map { it.str("publisher") }.filter { it.isNotBlank() }.distinct()).forEach { label ->
                                    FilterChip(selected=newsSource==label,onClick={newsSource=label},label={Text(if(label=="All") "All sources" else label)})
                                }
                            }
                            Text("Editorial headlines · original publisher links",color=scheme.onSurfaceVariant,fontSize=12.sp)
                        }
                        val filtered=articles.filter { (newsFilter=="All" || it.str("category")==newsFilter) && (newsSource=="All" || it.str("publisher")==newsSource) && it.str("title").contains(newsSearch,true) }
                        items(filtered) { NewsCard(it) }
                        if(filtered.isEmpty()) item { Text("No matching news") }
                    }
                    Tab.SQUAD -> {
                        val key = if (women) "women" else "men"
                        item {
                            Panel {
                                Text("HEAD COACH", color = scheme.primary, fontWeight = FontWeight.Bold)
                                Text(data.rosters.optJSONObject("coaches")?.optJSONObject(key)?.str("name").orEmpty(), fontSize = 22.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                        data.rosters.rows(key).groupBy { it.str("position") }.forEach { (position,players) ->
                            item { Text(position,fontWeight=FontWeight.Bold,fontSize=18.sp,color=scheme.primary) }
                        items(players) { player ->
                            Panel(onClick={ selectedPlayer=player.str("name"); detail="Player profile" }) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(player.str("number"), Modifier.width(50.dp), color = scheme.primary, fontSize = 22.sp, fontWeight = FontWeight.Black)
                                    Column(Modifier.weight(1f)) {
                                        Text(player.str("name"), fontWeight = FontWeight.Bold)
                                        Text(player.str("position"), color = scheme.onSurfaceVariant)
                                        val nationality = player.optJSONObject("profile")?.str("nationality").orEmpty()
                                        if (nationality.isNotBlank()) Text(nationality, fontSize = 12.sp)
                                    }
                                    Text("›",color=scheme.primary,fontSize=21.sp)
                                }
                            }
                        }
                        }
                    }
                    Tab.MORE -> {
                        if(isDebug(context)) item { Panel(onClick={detail="Matchday simulation"}) { Text("Matchday simulation",fontWeight=FontWeight.Bold,color=scheme.primary);Text("Debug only · synthetic offline scenarios",fontSize=12.sp) } }
                        item { Panel(onClick = { detail = "Club archive" }) { Text("Club archive", fontWeight = FontWeight.Bold); Text("History and heritage") } }
                        item {
                            Panel {
                                Text("Appearance", fontWeight = FontWeight.Bold)
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    listOf("System", "Light", "Dark").forEach { label ->
                                        FilterChip(selected = mode == label, onClick = {
                                            mode = label; prefs.edit().putString("mode", label).apply()
                                        }, label = { Text(label) })
                                    }
                                }
                            }
                        }
                        item {
                            Panel {
                                Text("App updates",fontWeight=FontWeight.Bold,fontSize=18.sp)
                                Text("Installed: " + context.packageManager.getPackageInfo(context.packageName,0).versionName)
                                Button(enabled=!checkingUpdate,onClick={
                                    checkingUpdate=true; updateStatus="Checking…"; update=null
                                    scope.launch {
                                        try {
                                            update=SharedBackend.latestUpdate(installedCode,isDebug(context))
                                            updateStatus=if(update==null) "No newer compatible build found" else "Update available"
                                        } catch(e: Exception) { updateStatus="Could not check for updates" }
                                        finally { checkingUpdate=false }
                                    }
                                }) { Text("Check for updates") }
                                if(updateStatus.isNotBlank()) Text(updateStatus,fontSize=12.sp,color=scheme.onSurfaceVariant)
                                update?.let { available ->
                                    Text(available.versionName,fontWeight=FontWeight.Bold)
                                    if(available.notes.isNotBlank()) Text(available.notes,fontSize=12.sp)
                                    Button(onClick={
                                        val accepted=downloadUpdate(context,available)
                                        updateStatus=if(!accepted) "Download could not start" else if(available.development) "Opened GitHub download" else "Download requested · check Downloads or Android notifications"
                                    }) { Text(if(available.development) "Download development ZIP" else "Download APK") }
                                    Text(if(available.development) "GitHub sign-in may be required. Extract the APK before installing." else "Open the APK from Downloads and confirm installation. Android verifies the app signature.",fontSize=12.sp)
                                }
                                if(isDebug(context)) TextButton(onClick={openLink(context,"https://github.com/TheRingCorrupts/1907-live/actions/workflows/android-debug.yml")}) { Text("All Android development builds") }
                            }
                        }
                        item {
                            Panel {
                                Text("1907 Plus · Android alpha 0.4.0", fontWeight = FontWeight.Bold)
                                Text("Independent, unofficial Como 1907 supporter app. No accounts, ads or analytics. PitchAPI match reports and delayed Football-Data.org scores and tables via the shared backend. Women’s, news and squad data are editorial. No real-time score guarantee.")
                                TextButton(onClick = { openLink(context, "https://github.com/TheRingCorrupts/1907-live") }) { Text("Project and data sources") }
                            }
                        }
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

@Composable
private fun Panel(color: Color = MaterialTheme.colorScheme.surface, onClick: (() -> Unit)? = null,
                  content: @Composable ColumnScope.() -> Unit) {
    val modifier = Modifier.fillMaxWidth().then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier)
    Card(modifier, shape = RoundedCornerShape(14.dp), colors = CardDefaults.cardColors(containerColor = color, contentColor = MaterialTheme.colorScheme.onSurface)) {
        Column(Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp), content = content)
    }
}

@Composable
private fun MatchCard(match: JSONObject, label: String, featured: Boolean, onClick: (() -> Unit)? = null) {
    val observation = liveFor(match)
    val scheme = MaterialTheme.colorScheme
    val foreground = if (featured) Color.White else scheme.onSurface
    Panel(color = if (featured) Navy else scheme.surface,onClick=onClick) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(reportLabel(match,label), color = if (featured) Color(0xFFB7D6FF) else scheme.primary, fontSize = 11.sp, fontWeight = FontWeight.Bold)
            if (match.finished()) {
                val result = match.result()
                Text(result, color = if (featured) Color.White else scheme.onSurface, fontWeight = FontWeight.Bold, fontSize = 12.sp)
            }
        }
        Text(match.str("competition"), color = foreground, fontSize = 13.sp)
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(match.str("home"), color = foreground, fontWeight = FontWeight.Bold, fontSize = 20.sp)
                Text(match.str("away"), color = foreground, fontWeight = FontWeight.Bold, fontSize = 20.sp)
            }
            if (match.finished() || observation?.hasScore==true) Column(horizontalAlignment = Alignment.End) {
                Text(if(match.finished()) match.score("homeScore") else observation?.home.toString(), color = foreground, fontSize = 24.sp, fontFamily=ScoreFont,fontWeight = FontWeight.Black)
                Text(if(match.finished()) match.score("awayScore") else observation?.away.toString(), color = foreground, fontSize = 24.sp,fontFamily=ScoreFont,fontWeight = FontWeight.Black)
            } else Text(match.str("time").ifBlank { "TBD" }, color = foreground, fontWeight = FontWeight.Black, fontSize = 25.sp)
        }
        HorizontalDivider(color = foreground.copy(alpha = 0.15f))
        Text(listOf(prettyDate(match.str("date")), match.str("venue")).filter { it.isNotBlank() }.joinToString(" · "), color = foreground, fontSize = 12.sp)
        LiveSource(match)
    }
}

@Composable
private fun NewsCard(article: JSONObject) {
    val context = LocalContext.current
    Panel(onClick = { openLink(context, article.str("url")) }) {
        Text(article.str("category").uppercase(), color = MaterialTheme.colorScheme.primary, fontSize = 11.sp, fontWeight = FontWeight.Bold)
        Text(article.str("title"), fontSize = 19.sp, fontWeight = FontWeight.Bold)
        Text(listOf(article.str("publisher"), prettyDate(article.str("date"))).filter { it.isNotBlank() }.joinToString(" · "), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp)
    }
}

@Composable
private fun FeaturedMatch(match: JSONObject) {
    val observation=liveFor(match)
    val dark = LocalDark.current
    val scheme = MaterialTheme.colorScheme
    val foreground = scheme.onSurface
    val shape = RoundedCornerShape(14.dp)
    Box(Modifier.fillMaxWidth().clip(shape).background(Brush.horizontalGradient(
        listOf(teamColor(match.str("home"), dark), Color(if(dark) 0xFF222629 else 0xFFDFE9ED), teamColor(match.str("away"), dark))
    ))) {
        Canvas(Modifier.matchParentSize()) {
            repeat(4) { i ->
                val x = size.width * 0.64f + i * 34.dp.toPx()
                drawLine(foreground.copy(alpha = 0.055f), Offset(x, 0f), Offset(x - size.height * 0.45f, size.height), strokeWidth = 12.dp.toPx())
            }
        }
        Column(Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp),
            horizontalAlignment = Alignment.CenterHorizontally) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(match.str("competition"), fontSize = 11.sp, fontWeight = FontWeight.Medium, color = foreground)
                Text(prettyDate(match.str("date")), fontSize = 11.sp, color = foreground)
            }
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                TeamName(match.str("home"), Modifier.weight(1f))
                Text(if(observation?.hasScore==true) "${observation.home} – ${observation.away}" else match.str("time").ifBlank { "TBD" }, color = foreground, fontFamily = ScoreFont, fontWeight = FontWeight.Bold, fontSize = 29.sp)
                TeamName(match.str("away"), Modifier.weight(1f))
            }
            if(observation!=null) Text(reportLabel(match,""),color=foreground,fontWeight=FontWeight.Bold,fontSize=13.sp)
            LiveSource(match)
            if(match.str("venue").isNotBlank()) Text(match.str("venue"), color = foreground.copy(alpha = 0.85f), fontSize = 11.sp, textAlign = TextAlign.Center)
        }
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
@Composable
private fun TeamName(name: String, modifier: Modifier = Modifier) {
    Text(name, modifier, color = if(name == "Como") MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface,
        fontWeight = FontWeight.Bold, fontSize = 15.sp, textAlign = TextAlign.Center, maxLines = 2, overflow = TextOverflow.Ellipsis)
}
@Composable
private fun ResultSummary(match: JSONObject, modifier: Modifier = Modifier, onClick: () -> Unit = {}) {
    val palette = outcome(match.result(), LocalDark.current)
    val fg = MaterialTheme.colorScheme.onSurface
    Column(modifier.clip(RoundedCornerShape(14.dp)).background(palette.surface).clickable(onClick=onClick)) {
        Row(Modifier.fillMaxWidth().padding(start = 11.dp, end = 11.dp, top = 11.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("Last result", color = fg, fontSize = 12.sp, fontWeight = FontWeight.Medium)
            Text("FT", color = fg, fontSize = 11.sp)
        }
        Row(Modifier.fillMaxWidth().weight(1f,fill=true).heightIn(min = 85.dp).padding(horizontal = 6.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically) {
            ScoreTeam(match.str("home"), match.score("homeScore"), Modifier.weight(1f))
            Text("–", color = palette.ink, fontSize = 19.sp, modifier = Modifier.padding(top = 25.dp))
            ScoreTeam(match.str("away"), match.score("awayScore"), Modifier.weight(1f))
        }
        Row(Modifier.fillMaxWidth().background(palette.footer).padding(horizontal = 10.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(3.dp)) {
            Text(match.result(), color = palette.ink, fontWeight = FontWeight.Bold, fontSize = 11.sp, modifier = Modifier.weight(1f))
            Text(prettyDate(match.str("date")), color = fg, fontSize = 10.sp, textAlign = TextAlign.End)
        }
    }
}
@Composable
private fun ScoreTeam(name: String, score: String, modifier: Modifier) {
    Column(modifier, horizontalAlignment = Alignment.CenterHorizontally) {
        Box(Modifier.heightIn(min = 30.dp), contentAlignment = Alignment.Center) {
            Text(name, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurface,
                maxLines = 2, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center)
        }
        Text(score, fontSize = 33.sp, fontFamily = ScoreFont, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
    }
}
@Composable
private fun LeagueSummary(row: JSONObject, women: Boolean, modifier: Modifier = Modifier, onClick: () -> Unit) {
    val position = row.optInt("position")
    val label = zone(position, women)
    val palette = zoneTone(label, LocalDark.current)
    val fg = MaterialTheme.colorScheme.onSurface
    Column(modifier.clip(RoundedCornerShape(14.dp)).background(palette.surface).clickable(onClick = onClick)) {
        Text(if(women) "League position" else "Serie A · Standings", color = fg, fontSize = 12.sp, fontWeight = FontWeight.Medium,
            modifier = Modifier.padding(start = 11.dp, end = 8.dp, top = 11.dp))
        Box(Modifier.fillMaxWidth().weight(1f,fill=true).heightIn(min = 85.dp).padding(horizontal = 11.dp, vertical = 6.dp)) {
            Text(position.toString(), color = palette.ink.copy(alpha = 0.08f), fontSize = 76.sp, fontWeight = FontWeight.Black,
                fontFamily = ScoreFont, modifier = Modifier.align(Alignment.CenterEnd))
            Column(Modifier.align(Alignment.CenterStart)) {
                Text(rankText(position) + " place", color = palette.ink, fontSize = 27.sp, fontFamily = ScoreFont, fontWeight = FontWeight.Bold)
                Text(row.str("points") + " pts  ·  " + row.str("played") + " played", color = fg, fontSize = 12.sp, fontWeight = FontWeight.Medium)
            }
        }
        Row(Modifier.fillMaxWidth().background(palette.footer).padding(horizontal = 10.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically) {
            Text(label.ifBlank { "Full table" }, color = palette.ink, fontSize = 11.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
            Text("›", color = palette.ink, fontWeight = FontWeight.Bold, fontSize = 14.sp)
        }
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
        fontSize=if(como) 39.sp else 25.sp,fontWeight=if(como) FontWeight.Black else FontWeight.Bold,
        fontFamily=ScoreFont,letterSpacing=if(como) (-1).sp else (-.3).sp,lineHeight=if(como) 43.sp else 29.sp)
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
    val now=LocalNow.current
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
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(6.dp))) {
        Box(Modifier.fillMaxWidth()) {
            EditionBackdrop(Modifier.matchParentSize())
            Text("07",Modifier.align(Alignment.BottomEnd).padding(end=7.dp),fontSize=130.sp,fontWeight=FontWeight.Black,color=Color.White.copy(alpha=.075f))
            Column(Modifier.fillMaxWidth().padding(horizontal=18.dp,vertical=18.dp),verticalArrangement=Arrangement.spacedBy(12.dp)) {
                Text(prettyDate(match.str("date")).uppercase(Locale.ROOT),color=OnEditionBlue,fontWeight=FontWeight.Bold,fontSize=11.sp,letterSpacing=1.5.sp)
                Text(match.str("competition").uppercase(Locale.ROOT)+(if(match.str("matchday").isNotBlank()) " · MD "+match.str("matchday") else if(match.str("stage") in listOf("LAST_16","QUARTER_FINALS","SEMI_FINALS","FINAL","PLAYOFFS")) " · "+match.str("stage").replace("_"," ") else ""),color=Color.White,fontWeight=FontWeight.SemiBold,fontSize=13.sp)
                HorizontalDivider(color=Color.White.copy(alpha=.28f))
                val scoreBlock:@Composable ()->Unit = {
                    Column(horizontalAlignment=Alignment.End,verticalArrangement=Arrangement.spacedBy(4.dp)) {
                        Text(score,color=Color.White,fontSize=34.sp,fontFamily=ScoreFont,fontWeight=FontWeight.Black,maxLines=1)
                        Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(5.dp)) {
                            if(obs?.playing==true && obs.status!="PAUSED") Box(Modifier.size(8.dp).background(if(obs.fresh(now)) Color(0xFFFF626E) else Color(0xFFFFB45C),RoundedCornerShape(50)))
                            Text(status.uppercase(Locale.ROOT),color=Color.White,fontSize=11.sp,fontWeight=FontWeight.Bold,textAlign=TextAlign.End)
                        }
                        if(status=="In play") obs?.displayMinute(now)?.let { Text(it,color=Color.White,fontSize=24.sp,fontFamily=ScoreFont,fontWeight=FontWeight.Black) }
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
            Text("MATCH CENTRE",color=Color.White,fontWeight=FontWeight.SemiBold,fontSize=12.sp,modifier=Modifier.weight(1f))
            Text("↗",color=Color.White,fontSize=20.sp)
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
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(6.dp)).then(if(onOpen!=null) Modifier.clickable(onClick=onOpen) else Modifier)) {
        Box(Modifier.fillMaxWidth()) {
            EditionBackdrop(Modifier.matchParentSize())
            Column(Modifier.fillMaxWidth().padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)) {
                Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) {
                    Text(if(european) "CHAMPIONS LEAGUE" else if(women) "SERIE A WOMEN" else "SERIE A / STANDINGS",color=Color.White,fontWeight=FontWeight.Bold,fontSize=12.sp,modifier=Modifier.weight(1f))
                    Text(season,color=OnEditionBlue,fontSize=11.sp)
                }
                HorizontalDivider(color=Color.White.copy(alpha=.23f))
                Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(10.dp)) {
                    Column(Modifier.weight(1.3f)) {
                        Text(rank.toString().padStart(2,'0'),color=Color.White,fontSize=48.sp,fontFamily=ScoreFont,fontWeight=FontWeight.Black)
                        Text("/ $count",color=OnEditionBlue,fontSize=12.sp)
                    }
                    listOf("points" to "POINTS","played" to "PLAYED").forEach { (key,title) ->
                        Column(Modifier.weight(1f)) {
                            Text(row.str(key),color=Color.White,fontSize=32.sp,fontFamily=ScoreFont,fontWeight=FontWeight.Black)
                            Text(title,color=OnEditionBlue,fontSize=10.sp,fontWeight=FontWeight.SemiBold)
                        }
                    }
                }
                Row(Modifier.fillMaxWidth().height(34.dp),horizontalArrangement=Arrangement.spacedBy(2.dp),verticalAlignment=Alignment.Bottom) {
                    for(pos in 1..count) Column(Modifier.weight(1f),horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.spacedBy(3.dp)) {
                        if(pos==rank) Text(pos.toString(),color=Color.White,fontSize=8.sp,maxLines=1)
                        Box(Modifier.fillMaxWidth().height(if(pos==rank) 18.dp else 7.dp).background(if(pos==rank) Color.White else editionZoneInk(zone(pos,women,european))))
                    }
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
            if(onOpen!=null) Text("↗",color=Color.White)
        }
    }
    if(!women&&!european) Text("Projected zones · cup results or extra UEFA places can change qualification.",fontSize=11.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
}
@Composable
private fun EditionLastResult(match:JSONObject,onOpen:()->Unit) {
    val dark=LocalDark.current
    val result=match.result()
    val accent=outcome(result,dark).ink
    val bg=when(result) {"Win" -> Color(if(dark) 0xFF14271E else 0xFFD5F1DE); "Defeat" -> Color(if(dark) 0xFF21171C else 0xFFF6D6DC);else -> Color(if(dark) 0xFF202126 else 0xFFE2E4E9)}
    val fg=MaterialTheme.colorScheme.onSurface
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(6.dp)).background(bg).clickable(onClick=onOpen)) {
        Box(Modifier.fillMaxWidth().height(3.dp).background(accent))
        Column(Modifier.fillMaxWidth().padding(16.dp),verticalArrangement=Arrangement.spacedBy(10.dp)) {
            Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) {
                Text("LAST RESULT",fontWeight=FontWeight.Bold,color=fg,fontSize=11.sp,letterSpacing=1.sp,modifier=Modifier.weight(1f))
                Text(prettyDate(match.str("date")),color=fg,fontSize=11.sp)
            }
            Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(7.dp)) {
                Text(match.str("home").uppercase(Locale.ROOT),Modifier.weight(1f),fontSize=15.sp,color=fg,fontWeight=FontWeight.Bold)
                Text(match.score("homeScore")+" – "+match.score("awayScore"),fontSize=32.sp,color=fg,fontFamily=ScoreFont,fontWeight=FontWeight.Black,maxLines=1)
                Text(match.str("away").uppercase(Locale.ROOT),Modifier.weight(1f),fontSize=15.sp,color=fg,fontWeight=FontWeight.Bold,textAlign=TextAlign.End)
            }
            ScorerList(match,goalsFor(match,null),fg)
            HorizontalDivider(color=fg.copy(alpha=.17f))
            Row(Modifier.fillMaxWidth()) { Text(result.uppercase(Locale.ROOT),color=accent,fontWeight=FontWeight.Bold,fontSize=12.sp,modifier=Modifier.weight(1f));Text("Match centre ↗",color=accent,fontSize=12.sp,fontWeight=FontWeight.Medium) }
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
        CompositionLocalProvider(LocalLive provides observations,LocalNow provides tick,LocalGoals provides cache) {
            if(stage==7) {
                val next=JSONObject(match.toString()).put("id","lab-next").put("date","2026-01-08").put("utcKickoff",kickoff.plusSeconds(7*86400).toString()).put("away","Example City")
                Text("Next fixture",fontWeight=FontWeight.Bold);EditionScoreboard(next)
                Text("Completed match",fontWeight=FontWeight.Bold)
            }
            EditionScoreboard(SharedBackend.resolved(match,observations))
        }
    }
}
