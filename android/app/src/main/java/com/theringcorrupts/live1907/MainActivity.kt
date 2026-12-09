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
@Composable
private fun liveFor(match: JSONObject): LiveScore? = if(match.finished()) null else LocalLive.current[SharedBackend.liveKey(match)]?.takeUnless { it.final }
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
private fun openLink(context: Context, link: String) {
    val uri = Uri.parse(link)
    if (uri.scheme == "https" && !uri.host.isNullOrBlank()) {
        runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, uri)) }.onFailure {
            android.widget.Toast.makeText(context,"Could not open link",android.widget.Toast.LENGTH_SHORT).show()
        }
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
    var data by remember { mutableStateOf(initial) }
    var refreshing by remember { mutableStateOf(false) }
    var refreshMessage by remember { mutableStateOf("Saved data · refresh to check for updates") }
    var refreshRequest by remember { mutableIntStateOf(0) }
    var live by remember { mutableStateOf(SharedBackend.loadFinals(context)) }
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
                delay(if(candidates.isEmpty()) 30_000 else 15_000)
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
    val listState = rememberLazyListState()
    val scope = rememberCoroutineScope()
    BackHandler(enabled = detail.isNotEmpty() || tab != Tab.HOME) { if (detail.isNotEmpty()) { detail = ""; if(matchTab=="Standings") matchTab="Fixtures" } else tab = Tab.HOME }
    LaunchedEffect(tab, detail, women, matchTab, matchFilter) { listState.scrollToItem(0) }
    val matches = (if (women) data.women else data.snapshot).rows("matches")
        .map { if(women) it else SharedBackend.resolved(it,live) }
        .sortedBy { it.str("date") + it.str("time") }
    val today = now.atZone(Rome).toLocalDate().toString()
    val activeMatch = if(women) null else matches.firstOrNull { m -> !m.finished() && live[SharedBackend.liveKey(m)]?.playing == true && SharedBackend.kickoff(m)?.let { LiveRules.inWindow(it,now) } == true }
    val next = activeMatch ?: matches.firstOrNull { !it.finished() && it.str("date") >= today && it.str("status") !in listOf("POSTPONED","SUSPENDED","CANCELLED") }
    val last = matches.lastOrNull { it.finished() }
    val table = if (women) data.women.rows("table") else data.snapshot.rows(
        if (competition == "Serie A") "leagueTable" else "championsTable")
    val rank = (if (women) data.women.rows("table") else data.snapshot.rows("leagueTable")).firstOrNull { it.str("team") == "Como" }
    CompositionLocalProvider(LocalDark provides dark, LocalLive provides if(women) emptyMap() else live, LocalNow provides now) {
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
                        Row(Modifier.fillMaxWidth().navigationBarsPadding().heightIn(min = 60.dp).selectableGroup(),
                            verticalAlignment = Alignment.CenterVertically) {
                            Tab.entries.forEach { item ->
                                val selected = tab == item
                                val tint = if(selected) scheme.primary else scheme.onSurfaceVariant
                                Column(Modifier.weight(1f).selectable(selected = selected, role = Role.Tab, onClick = {
                                    if(tab == item && detail.isEmpty()) scope.launch { listState.scrollToItem(0) }
                                    tab = item; detail = ""
                                }).padding(vertical = 7.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                                    Icon(item.icon, contentDescription = null, tint = tint, modifier = Modifier.size(23.dp))
                                    Text(item.title, color = tint, fontSize = 11.sp, fontWeight = if(selected) FontWeight.Bold else FontWeight.Medium, maxLines = 1)
                                }
                            }
                        }
                    }
                }
            }
        ) { padding ->
            LazyColumn(Modifier.fillMaxSize().padding(padding), state = listState, contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
                verticalArrangement = Arrangement.spacedBy(9.dp)) {
                if (detail == "Match centre") {
                    val match = matches.firstOrNull { SharedBackend.liveKey(it) == selectedMatch || it.str("id") == selectedMatch }
                    if(match != null) {
                        item { MatchCard(match, if(match.finished()) "FULL TIME" else match.str("status").ifBlank { "FIXTURE" }, false) }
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
                            if (next != null) Column { FeaturedMatch(next); TextButton(onClick={showMatch(next)}, modifier=Modifier.align(Alignment.End)) { Text("Match centre ›") } }
                            else Panel { Text("No confirmed upcoming fixture") }
                        }
                        item {
                            BoxWithConstraints(Modifier.fillMaxWidth()) {
                                val largeText = androidx.compose.ui.platform.LocalDensity.current.fontScale > 1.3f
                                if (maxWidth < 320.dp || largeText) {
                                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                        if (rank != null) LeagueSummary(rank, women, Modifier.fillMaxWidth().height(IntrinsicSize.Min)) { competition = "Serie A"; detail = "Standings" }
                                        if (last != null) ResultSummary(last, Modifier.fillMaxWidth().height(IntrinsicSize.Min), { showMatch(last) })
                                    }
                                } else {
                                    Row(Modifier.height(IntrinsicSize.Min),horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        if (rank != null) LeagueSummary(rank, women, Modifier.weight(1f).fillMaxHeight()) { competition = "Serie A"; detail = "Standings" }
                                        if (last != null) ResultSummary(last, Modifier.weight(1f).fillMaxHeight(), {showMatch(last)})
                                    }
                                }
                            }
                        }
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
                        items(matches.filter { !it.finished() && it.str("date") >= today }.drop(1).take(3)) { match -> MatchCard(match, "FIXTURE", false) { showMatch(match) } }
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
                            else filtered.filter { !it.finished() && (it.str("date") >= today || SharedBackend.liveKey(it)==activeMatch?.let(SharedBackend::liveKey)) && it.str("status") !in listOf("CANCELLED","POSTPONED","SUSPENDED") }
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
                                            update=SharedBackend.latestUpdate(installedCode)
                                            updateStatus=if(update==null) "No newer signed Android release found" else "Update available"
                                        } catch(e: Exception) { updateStatus="Could not check for updates" }
                                        finally { checkingUpdate=false }
                                    }
                                }) { Text("Check for updates") }
                                if(updateStatus.isNotBlank()) Text(updateStatus,fontSize=12.sp,color=scheme.onSurfaceVariant)
                                update?.let { available ->
                                    Text(available.versionName,fontWeight=FontWeight.Bold)
                                    if(available.notes.isNotBlank()) Text(available.notes,fontSize=12.sp)
                                    Button(onClick={openLink(context,available.url)}) { Text("Download APK") }
                                    Text("Android will ask you to confirm installation. The app signature must match.",fontSize=12.sp)
                                }
                                TextButton(onClick={openLink(context,"https://github.com/TheRingCorrupts/1907-live/actions")}) { Text("Development builds") }
                            }
                        }
                        item {
                            Panel {
                                Text("1907 Plus · Android alpha 0.3.1", fontWeight = FontWeight.Bold)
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
