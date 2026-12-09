package com.theringcorrupts.live1907

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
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
        primary = Color(0xFF75B4FF), background = Color(0xFF101214),
        surface = Color(0xFF191C20), surfaceVariant = Color(0xFF25292E),
        secondaryContainer = Color(0xFF12385F), onSecondaryContainer = Color(0xFFDCEBFF)
    ) else lightColorScheme(
        primary = Blue, background = Color(0xFFF2F5FA), surface = Color.White,
        surfaceVariant = Color(0xFFE7EEF8), secondaryContainer = Color(0xFFD7E8FF),
        onSecondaryContainer = Navy
    )
    var tab by rememberSaveable { mutableStateOf(Tab.HOME) }
    var detail by rememberSaveable { mutableStateOf("") }
    var women by rememberSaveable { mutableStateOf(false) }
    var competition by rememberSaveable { mutableStateOf("Serie A") }
    val matches = (if (women) data.women else data.snapshot).rows("matches")
        .sortedBy { it.str("date") + it.str("time") }
    val today = LocalDate.now(Rome).toString()
    val next = matches.firstOrNull { !it.finished() && it.str("date") >= today }
    val last = matches.lastOrNull { it.finished() }
    val table = if (women) data.women.rows("table") else data.snapshot.rows(
        if (competition == "Serie A") "leagueTable" else "championsTable")
    val rank = table.firstOrNull { it.str("team") == "Como" }
    MaterialTheme(colorScheme = scheme) {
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
                NavigationBar(containerColor = scheme.surface) {
                    Tab.entries.forEach { item ->
                        NavigationBarItem(selected = tab == item, onClick = { tab = item; detail = "" },
                            icon = { Icon(item.icon, contentDescription = null) },
                            label = { Text(item.title, maxLines = 1) })
                    }
                }
            }
        ) { padding ->
            LazyColumn(Modifier.fillMaxSize().padding(padding), contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)) {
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
                                Text(row.str("position"), Modifier.width(32.dp), fontWeight = FontWeight.Bold)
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
                        item { Text("MATCHDAY", color = scheme.primary, fontWeight = FontWeight.Bold, letterSpacing = 1.sp) }
                        item {
                            if (next != null) MatchCard(next, "NEXT MATCH", true)
                            else Panel { Text("No confirmed upcoming fixture") }
                        }
                        item {
                            if (last != null) MatchCard(last, "LAST RECORDED RESULT", false)
                            val pending = matches.any { !it.finished() && it.str("date") < today }
                            if (pending) Text("Some earlier results are not yet in this snapshot.", Modifier.padding(top = 8.dp), color = scheme.onSurfaceVariant, fontSize = 12.sp)
                        }
                        item {
                            Panel(onClick = { detail = "Standings" }) {
                                Text(if (women) "SERIE A WOMEN" else competition.uppercase(), color = scheme.primary, fontWeight = FontWeight.Bold)
                                if (rank != null) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Text(rank.str("position"), fontSize = 54.sp, fontWeight = FontWeight.Black, color = scheme.primary)
                                        Spacer(Modifier.width(20.dp))
                                        Column {
                                            Text(rank.str("points") + " points", fontSize = 20.sp, fontWeight = FontWeight.Bold)
                                            Text(rank.str("played") + " games played")
                                        }
                                    }
                                } else Text("Standings unavailable")
                                Text("Full standings", color = scheme.primary)
                            }
                        }
                        item {
                            Panel {
                                Text("RECENT RECORDED FORM", color = scheme.primary, fontWeight = FontWeight.Bold)
                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    matches.filter { it.finished() }.takeLast(5).forEach { match ->
                                        val result = match.result()
                                        val tint = when (result) { "Win" -> Green; "Defeat" -> Red; else -> Amber }
                                        Text(result.take(1), Modifier.background(tint, RoundedCornerShape(8.dp)).padding(horizontal = 12.dp, vertical = 7.dp),
                                            color = Color.White, fontWeight = FontWeight.Bold)
                                    }
                                }
                            }
                        }
                        item { Text("Latest news", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold) }
                        items(data.snapshot.rows("news").take(3)) { article -> NewsCard(article) }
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
                                Text("1907 Plus · Android alpha 0.1.0", fontWeight = FontWeight.Bold)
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

@Composable
private fun Panel(color: Color = MaterialTheme.colorScheme.surface, onClick: (() -> Unit)? = null,
                  content: @Composable ColumnScope.() -> Unit) {
    val modifier = Modifier.fillMaxWidth().then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier)
    Card(modifier, shape = RoundedCornerShape(16.dp), colors = CardDefaults.cardColors(containerColor = color)) {
        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp), content = content)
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
        Text(listOf(match.str("date"), match.str("venue")).filter { it.isNotBlank() }.joinToString(" · "), color = foreground, fontSize = 12.sp)
    }
}

@Composable
private fun NewsCard(article: JSONObject) {
    val context = LocalContext.current
    Panel(onClick = { openLink(context, article.str("url")) }) {
        Text(article.str("category").uppercase(), color = MaterialTheme.colorScheme.primary, fontSize = 11.sp, fontWeight = FontWeight.Bold)
        Text(article.str("title"), fontSize = 19.sp, fontWeight = FontWeight.Bold)
        Text(listOf(article.str("publisher"), article.str("date")).filter { it.isNotBlank() }.joinToString(" · "), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp)
    }
}
