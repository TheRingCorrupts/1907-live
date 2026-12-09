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
import java.util.Locale
import kotlinx.coroutines.launch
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
            return ClubData(JSONObject(read("snapshot.json")), JSONObject(read("club-rosters.json")),
                JSONObject(read("women-football.json")), JSONArray(read("club-archive.json")).objects())
        }
    }
}

private fun JSONArray?.objects(): List<JSONObject> =
    if (this == null) emptyList() else (0 until length()).mapNotNull { optJSONObject(it) }
private fun JSONObject.rows(key: String) = optJSONArray(key).objects()
private fun JSONObject.str(key: String): String = if (isNull(key)) "" else optString(key)
private fun JSONObject.score(key: String): String = if (isNull(key)) "–" else optInt(key).toString()
private fun JSONObject.finished() = !isNull("homeScore") && !isNull("awayScore")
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
        runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, uri)) }
    }
}

private enum class Tab(val title: String, val icon: ImageVector) {
    HOME("Home", Icons.Filled.Home), MATCHES("Matches", Icons.Filled.List),
    NEWS("News", Icons.Filled.Info), SQUAD("Squad", Icons.Filled.Person),
    MORE("More", Icons.Filled.Menu)
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ClubApp(data: ClubData) {
    val context = LocalContext.current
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
    val listState = rememberLazyListState()
    val scope = rememberCoroutineScope()
    BackHandler(enabled = detail.isNotEmpty() || tab != Tab.HOME) { if (detail.isNotEmpty()) detail = "" else tab = Tab.HOME }
    LaunchedEffect(tab, detail, women) { listState.scrollToItem(0) }
    val matches = (if (women) data.women else data.snapshot).rows("matches")
        .sortedBy { it.str("date") + it.str("time") }
    val today = LocalDate.now(Rome).toString()
    val next = matches.firstOrNull { !it.finished() && it.str("date") >= today }
    val last = matches.lastOrNull { it.finished() }
    val table = if (women) data.women.rows("table") else data.snapshot.rows(
        if (competition == "Serie A") "leagueTable" else "championsTable")
    val rank = (if (women) data.women.rows("table") else data.snapshot.rows("leagueTable")).firstOrNull { it.str("team") == "Como" }
    CompositionLocalProvider(LocalDark provides dark) {
    MaterialTheme(colorScheme = scheme, typography = Typography()) {
        Scaffold(
            containerColor = scheme.background,
            topBar = {
                TopAppBar(
                    title = { Text(if (detail.isEmpty()) "1907+" else detail, fontWeight = FontWeight.Black,
                        color = scheme.primary, fontSize = 25.sp) },
                    navigationIcon = {
                        if (detail.isNotEmpty()) TextButton(onClick = { detail = "" }) { Text("Back") }
                    },
                    actions = {
                        if (detail.isEmpty() && tab in listOf(Tab.HOME, Tab.MATCHES, Tab.SQUAD)) {
                            TextButton(onClick = { women = !women }) { Text(if (women) "Women" else "Men") }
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
                if (detail == "Standings") {
                    item {
                        if (!women) Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            listOf("Serie A", "Champions League").forEach { label ->
                                FilterChip(selected = competition == label, onClick = { competition = label },
                                    label = { Text(label) })
                            }
                        }
                    }
                    item { Text("Rank   Club                         P     GD     Pts", color = scheme.onSurfaceVariant) }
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
                        item { Text("Next match", fontSize = 20.sp, fontWeight = FontWeight.Bold, color = scheme.onSurface) }
                        item {
                            if (next != null) FeaturedMatch(next)
                            else Panel { Text("No confirmed upcoming fixture") }
                        }
                        item {
                            BoxWithConstraints(Modifier.fillMaxWidth()) {
                                val largeText = androidx.compose.ui.platform.LocalDensity.current.fontScale > 1.3f
                                if (maxWidth < 320.dp || largeText) {
                                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                        if (rank != null) LeagueSummary(rank, women, Modifier.fillMaxWidth()) { competition = "Serie A"; detail = "Standings" }
                                        if (last != null) ResultSummary(last, Modifier.fillMaxWidth())
                                    }
                                } else {
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        if (rank != null) LeagueSummary(rank, women, Modifier.weight(1f)) { competition = "Serie A"; detail = "Standings" }
                                        if (last != null) ResultSummary(last, Modifier.weight(1f))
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
                                                .semantics { contentDescription = match.str("home") + " vs " + match.str("away") + ", " + result },
                                                contentAlignment = Alignment.Center) {
                                                Text(formLetter(result), color = palette.ink, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                        item {
                            if (matches.any { !it.finished() && it.str("date") < today })
                                Text("Saved data · newer results may be missing", color = scheme.onSurfaceVariant, fontSize = 12.sp)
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
                        items(matches.filter { !it.finished() && it.str("date") >= today }.drop(1).take(3)) { match -> MatchCard(match, "FIXTURE", false) }
                    }
                    Tab.MATCHES -> {
                        item { Button(onClick = { detail = "Standings" }) { Text("Standings") } }
                        items(matches.sortedByDescending { it.str("date") + it.str("time") }) { match ->
                            MatchCard(match, if (match.finished()) "FULL TIME" else if (match.str("date") < today) "RESULT UNAVAILABLE" else "FIXTURE", false)
                        }
                    }
                    Tab.NEWS -> {
                        item { Text("Publisher links · bundled editorial headlines", color = scheme.onSurfaceVariant) }
                        items(data.snapshot.rows("news").sortedByDescending { it.str("date") }) { NewsCard(it) }
                    }
                    Tab.SQUAD -> {
                        val key = if (women) "women" else "men"
                        item {
                            Panel {
                                Text("HEAD COACH", color = scheme.primary, fontWeight = FontWeight.Bold)
                                Text(data.rosters.optJSONObject("coaches")?.optJSONObject(key)?.str("name").orEmpty(), fontSize = 22.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                        items(data.rosters.rows(key)) { player ->
                            Panel {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(player.str("number"), Modifier.width(50.dp), color = scheme.primary, fontSize = 22.sp, fontWeight = FontWeight.Black)
                                    Column(Modifier.weight(1f)) {
                                        Text(player.str("name"), fontWeight = FontWeight.Bold)
                                        Text(player.str("position"), color = scheme.onSurfaceVariant)
                                        val nationality = player.optJSONObject("profile")?.str("nationality").orEmpty()
                                        if (nationality.isNotBlank()) Text(nationality, fontSize = 12.sp)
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
                                Text("1907 Plus · Android alpha 0.2.0", fontWeight = FontWeight.Bold)
                                Text("Independent, unofficial Como 1907 supporter app. No accounts, ads or analytics. This first build uses bundled editorial data only, not a live feed.")
                                TextButton(onClick = { openLink(context, "https://github.com/TheRingCorrupts/1907-live") }) { Text("Project and data sources") }
                            }
                        }
                    }
                }
                item {
                    Text("Offline snapshot · " + (if (women) data.women.str("tableAsOf") else data.snapshot.str("asOf")) +
                        " · Kickoffs: Europe/Rome", color = scheme.onSurfaceVariant, fontSize = 12.sp)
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
private fun MatchCard(match: JSONObject, label: String, featured: Boolean) {
    val scheme = MaterialTheme.colorScheme
    val foreground = if (featured) Color.White else scheme.onSurface
    Panel(color = if (featured) Navy else scheme.surface) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(label, color = if (featured) Color(0xFFB7D6FF) else scheme.primary, fontSize = 11.sp, fontWeight = FontWeight.Bold)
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
            if (match.finished()) Column(horizontalAlignment = Alignment.End) {
                Text(match.score("homeScore"), color = foreground, fontSize = 24.sp, fontWeight = FontWeight.Black)
                Text(match.score("awayScore"), color = foreground, fontSize = 24.sp, fontWeight = FontWeight.Black)
            } else Text(match.str("time").ifBlank { "TBD" }, color = foreground, fontWeight = FontWeight.Black, fontSize = 25.sp)
        }
        HorizontalDivider(color = foreground.copy(alpha = 0.15f))
        Text(listOf(prettyDate(match.str("date")), match.str("venue")).filter { it.isNotBlank() }.joinToString(" · "), color = foreground, fontSize = 12.sp)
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
                Text(match.str("time").ifBlank { "TBD" }, color = foreground, fontFamily = ScoreFont, fontWeight = FontWeight.Bold, fontSize = 29.sp)
                TeamName(match.str("away"), Modifier.weight(1f))
            }
            if(match.str("venue").isNotBlank()) Text(match.str("venue"), color = foreground.copy(alpha = 0.85f), fontSize = 11.sp, textAlign = TextAlign.Center)
        }
    }
}
@Composable
private fun TeamName(name: String, modifier: Modifier = Modifier) {
    Text(name, modifier, color = if(name == "Como") MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface,
        fontWeight = FontWeight.Bold, fontSize = 15.sp, textAlign = TextAlign.Center, maxLines = 2, overflow = TextOverflow.Ellipsis)
}
@Composable
private fun ResultSummary(match: JSONObject, modifier: Modifier = Modifier) {
    val palette = outcome(match.result(), LocalDark.current)
    val fg = MaterialTheme.colorScheme.onSurface
    Column(modifier.clip(RoundedCornerShape(14.dp)).background(palette.surface)) {
        Row(Modifier.fillMaxWidth().padding(start = 11.dp, end = 11.dp, top = 11.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("Last result", color = fg, fontSize = 12.sp, fontWeight = FontWeight.Medium)
            Text("FT", color = fg, fontSize = 11.sp)
        }
        Row(Modifier.fillMaxWidth().heightIn(min = 85.dp).padding(horizontal = 6.dp, vertical = 6.dp),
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
        Box(Modifier.fillMaxWidth().heightIn(min = 85.dp).padding(horizontal = 11.dp, vertical = 6.dp)) {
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
