package com.theringcorrupts.live1907

import android.content.Context
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

private fun JSONObject.value(k:String)=if(isNull(k)) "" else optString(k)
private fun JSONObject.list(k:String)=optJSONArray(k)?.let{a->(0 until a.length()).mapNotNull{a.optJSONObject(it)}}.orEmpty()
private val RomeCentre=ZoneId.of("Europe/Rome")

@Composable
internal fun MatchCentreScreen(match:JSONObject,seasonMatches:List<JSONObject>,leagueTable:List<JSONObject>,europeTable:List<JSONObject>,roster:List<JSONObject>,onPlayer:(String)->Unit,onLink:(String)->Unit) {
    val context=LocalContext.current
    val identity=SharedBackend.centreKey(match)
    val selectedMatch by rememberUpdatedState(match)
    var detail by remember(identity){mutableStateOf<CentreDetail?>(null)}
    var saved by remember(identity){mutableStateOf(false)}
    var checked by remember(identity){mutableStateOf<Instant?>(null)}
    var loading by remember(identity){mutableStateOf(false)}
    var refresh by remember(identity){mutableIntStateOf(0)}
    var activeTab by rememberSaveable(identity){mutableStateOf("Overview")}
    val sectionState=rememberSaveableStateHolder()
    var broadcasts by remember(identity){mutableStateOf<CentreBroadcasts?>(null)}
    val supported=match.value("competition") in setOf("Serie A","UEFA Champions League")
    val kick=SharedBackend.kickoff(match)
    LaunchedEffect(identity,refresh) {
        val owner=context as? LifecycleOwner ?: return@LaunchedEffect
        owner.lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
            launch {
                broadcasts=SharedBackend.matchBroadcasts(context,selectedMatch)
            }
            if(!supported || kick==null) return@repeatOnLifecycle
            val cached=CentreCache.load(context,selectedMatch)
            if(detail==null && cached!=null) {
                detail=CentreDetail.parse(cached.row)
                checked=cached.checked
                saved=detail!=null
            }
            var attempts=0
            while(true) {
                loading=true
                try {
                    val raw=SharedBackend.fetchCentre(selectedMatch)
                    val incoming=raw?.let{CentreDetail.parse(it)}
                    if(incoming!=null) {
                        val before=detail
                        val merged=incoming.retaining(before)
                        detail=merged
                        saved=merged===before || incoming.stale
                        if(merged!==before) checked=Instant.now()
                        // Persist only complete, validated provider snapshots; retain richer prior cache on partial data.
                        if(raw!=null && merged==incoming && incoming.finished && !incoming.stale && !incoming.incomplete) CentreCache.save(context,selectedMatch,raw,Instant.now())
                    } else saved=detail!=null
                } catch(e:CancellationException) {throw e}
                catch(e:Exception) {saved=detail!=null}
                finally {loading=false}
                attempts++
                val current=detail
                val wait=MatchCentreRules.nextPoll(kick,Instant.now(),current?.finished==true,current?.incomplete==true||current?.stale==true,attempts) ?: break
                delay(wait)
            }
        }
    }
    val current=detail
    val tabs=listOf("Overview","Lineups","Statistics")
    val preMatch=kick?.isAfter(Instant.now())==true
    val isMatchday=match.value("date")==LocalDate.now(RomeCentre).toString()
    val final=MatchdayRules.confirmedFinal(match.value("status"),match.optInt("homeScore",-1),match.optInt("awayScore",-1))
    val showBroadcast=isMatchday && !final && match.value("status") !in setOf("CANCELLED","POSTPONED","SUSPENDED")
    val shown=if(activeTab in tabs) activeTab else "Overview"
    Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(12.dp)) {
        Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) {
            Text(if(preMatch) "MATCH PREVIEW" else "MATCH CENTRE",Modifier.weight(1f),style=MaterialTheme.typography.titleMedium)
            if(loading) CircularProgressIndicator(Modifier.size(18.dp),strokeWidth=2.dp)
            TextButton(onClick={refresh++},enabled=!loading){Text("Refresh")}
        }
        HeritageSegments(tabs,shown){activeTab=it}
        if(saved && !preMatch) Text("Showing saved match data",fontSize=12.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
        else if(current?.incomplete==true) Text("Some match data is unavailable",fontSize=12.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
        sectionState.SaveableStateProvider(shown) {
        when(shown) {
            "Lineups" -> if(current?.home!=null||current?.away!=null) CentreLineups(current!!,match,roster,onPlayer)
                         else EditorialLineup(match)
            "Statistics" -> if(current!=null&&current.stats.isNotEmpty()) CentreStats(current.stats,match)
                            else Text(if(loading) "Updating match statistics…" else "Match statistics unavailable",color=MaterialTheme.colorScheme.onSurfaceVariant)
            else -> {
                if(preMatch) {
                    PreMatchOverview(match,seasonMatches,if(match.value("competition")=="UEFA Champions League") europeTable else leagueTable,current)
                } else {
                    if(current!=null&&current.events.isNotEmpty()) CentreTimeline(current.events,match)
                    else EditorialEvents(match,loading)
                }
                HeritageSection("Match information")
                CentreInformation(match,onLink)
                if(showBroadcast) CentreBroadcastView(broadcasts,onLink)
            }
        }
        }
        if(current!=null) {
            val time=checked?.atZone(RomeCentre)?.format(DateTimeFormatter.ofPattern("d MMM · HH:mm",Locale.ENGLISH))
            Text("PitchAPI"+(time?.let{" · checked "+it}.orEmpty()),fontSize=11.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
        } else if(!supported) Text("Detailed provider coverage is not available for this competition.",fontSize=12.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
    }
}
@Composable
private fun CentreTimeline(events:List<CentreEvent>,match:JSONObject) {
    HeritageSection("Match timeline")
    Column(verticalArrangement=Arrangement.spacedBy(6.dp)) {
        events.forEach {e ->
            val label=when(e.type){"goal"->"Goal";"own_goal"->"Own goal";"penalty"->"Penalty";"yellow_card"->"Yellow card";"red_card"->"Red card";"second_yellow"->"Second yellow";else->"Substitution"}
            val scheme=MaterialTheme.colorScheme
            val team=if(e.side in setOf("home","away"))match.value(e.side) else ""
            val como=team.trim().equals("Como",true)||team.trim().equals("Como 1907",true)||team.trim().equals("Como 1907 Femminile",true)
            val teamInk=if(como)scheme.primary else scheme.onSurfaceVariant
            val eventInk=when(e.type){"yellow_card"->Color(0xFFD8A126);"red_card","second_yellow"->Color(0xFFD65262);else->teamInk}
            Row(Modifier.fillMaxWidth().padding(vertical=5.dp).height(IntrinsicSize.Min),verticalAlignment=Alignment.Top,horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                Text(e.minute.toString()+(if(e.added>0) "+${e.added}" else "")+"′",Modifier.width(44.dp),style=HeritageTokens.numberStyle,fontWeight=FontWeight.Bold,fontSize=13.sp)
                Box(Modifier.width(3.dp).fillMaxHeight().background(teamInk,RoundedCornerShape(2.dp)))
                Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(5.dp)) {
                    Text(team.ifBlank{"Team unavailable"}.uppercase(Locale.ROOT),fontSize=11.sp,color=teamInk,fontWeight=FontWeight.Bold)
                    Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(5.dp)) {
                        if(e.type in setOf("yellow_card","red_card","second_yellow")) Box(Modifier.size(8.dp).background(eventInk,RoundedCornerShape(2.dp)))
                        Text(label,fontSize=12.sp,color=scheme.onSurfaceVariant)
                    }
                    if(e.type=="substitution") {
                        if(e.incoming.isNotBlank()) SubstitutionLabel(e.incoming,true)
                        if(e.outgoing.isNotBlank()||e.player.isNotBlank()) SubstitutionLabel(e.outgoing.ifBlank{e.player},false)
                    } else if(e.player.isNotBlank()) Text(e.player,fontWeight=FontWeight.SemiBold)
                }
            }
            HorizontalDivider(color=MaterialTheme.colorScheme.outlineVariant)
        }
    }
}
@Composable
private fun CentreLineups(detail:CentreDetail,match:JSONObject,roster:List<JSONObject>,onPlayer:(String)->Unit) {
    var side by rememberSaveable {mutableStateOf(if(match.value("away")=="Como") "away" else "home")}
    var pitch by rememberSaveable {mutableStateOf(true)}
    var bench by rememberSaveable {mutableStateOf(false)}
    if(detail.home!=null&&detail.away!=null) HeritageSegments(listOf(match.value("home"),match.value("away")),match.value(side)){
        side=if(it==match.value("home")) "home" else "away";bench=false
    }
    val actual=if(side=="home"&&detail.home!=null||detail.away==null) "home" else "away"
    val lineup=(if(actual=="home") detail.home else detail.away) ?: return
    Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) {
        Text(match.value(actual),Modifier.weight(1f),style=MaterialTheme.typography.titleLarge)
        if(lineup.formation.isNotBlank()) Text(lineup.formation,fontWeight=FontWeight.Bold)
    }
    Text(if(lineup.confirmed&&lineup.starters.size==11) "Confirmed lineup" else if(lineup.confirmed) "Official lineup · incomplete" else "Predicted lineup · not confirmed",fontSize=12.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
    val points=if(lineup.starters.all{it.point!=null}) MatchCentreRules.formation(lineup.starters.mapNotNull{it.point}) else null
    if(points!=null) HeritageSegments(listOf("Pitch","List"),if(pitch) "Pitch" else "List"){pitch=it=="Pitch"}
    val ratings=lineup.confirmed&&detail.status!="not_started"
    val team=match.value(actual).trim().lowercase(Locale.ROOT)
    val local=if(team in setOf("como","como 1907","como 1907 femminile","como 1907 women","como women"))roster.map{it.value("name") to it.value("number")} else emptyList()
    fun destination(person:CentrePerson):String?=PerformanceRules.matchingPlayer(person.name,person.number,local)
    if(pitch&&points!=null) FormationPitch(lineup,points,ratings,::destination,onPlayer) else {
        if(points==null) Text("Verified player positions unavailable",fontSize=12.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
        lineup.starters.forEach{PersonRow(it,ratings,destination(it)?.let{name->{onPlayer(name)}})}
    }
    if(lineup.bench.isNotEmpty()) {
        TextButton(onClick={bench=!bench}){Text("Substitutes ("+lineup.bench.size+") "+if(bench) "−" else "+")}
        if(bench) lineup.bench.forEach{PersonRow(it,ratings,destination(it)?.let{name->{onPlayer(name)}})}
    }
}
@Composable
private fun PersonRow(person:CentrePerson,ratings:Boolean,onOpen:(()->Unit)?=null) {
    Row(Modifier.fillMaxWidth().heightIn(min=48.dp).then(if(onOpen!=null)Modifier.clickable(onClick=onOpen) else Modifier),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(8.dp)) {
        Text(person.number.ifBlank{"—"},Modifier.width(28.dp),fontWeight=FontWeight.Bold,color=MaterialTheme.colorScheme.primary)
        Column(Modifier.weight(1f)) {
            Text(person.name+(if(person.captain) " (C)" else ""),fontWeight=FontWeight.Medium)
            if(ratings) {
                val notes=listOfNotNull(person.minutes?.let{"$it min"},person.goals?.takeIf{it>0}?.let{"$it goals"},person.assists?.takeIf{it>0}?.let{"$it assists"})
                if(notes.isNotEmpty()) Text(notes.joinToString(" · "),fontSize=11.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        if(ratings&&person.rating!=null) RatingLabel(person.rating)
        if(onOpen!=null)Text("›",color=MaterialTheme.colorScheme.primary,fontSize=20.sp)
    }
    HorizontalDivider(color=MaterialTheme.colorScheme.outlineVariant)
}
@Composable
private fun FormationPitch(lineup:CentreLineup,points:List<PitchPoint>,ratings:Boolean,destination:(CentrePerson)->String?,onPlayer:(String)->Unit) {
    BoxWithConstraints(Modifier.fillMaxWidth().height(420.dp).clip(RoundedCornerShape(8.dp)).background(Color(0xFF214D3D))) {
        Canvas(Modifier.matchParentSize()) {
            val line=Color.White.copy(alpha=.35f);val margin=10.dp.toPx();val w=size.width-2*margin;val h=size.height-2*margin
            drawRect(line,Offset(margin,margin),Size(w,h),style=Stroke(1.dp.toPx()))
            drawLine(line,Offset(margin,size.height/2),Offset(size.width-margin,size.height/2),1.dp.toPx())
            drawCircle(line,32.dp.toPx(),Offset(size.width/2,size.height/2),style=Stroke(1.dp.toPx()))
            for(top in listOf(true,false)) for((fraction,depth) in listOf(.52f to 46.dp.toPx(),.24f to 18.dp.toPx())) {
                val rw=w*fraction
                drawRect(line,Offset((size.width-rw)/2,if(top) margin else size.height-margin-depth),Size(rw,depth),style=Stroke(1.dp.toPx()))
            }
        }
        val markerWidth=if(maxWidth<320.dp) 50.dp else 62.dp
        val safeX=(maxWidth-markerWidth).coerceAtLeast(0.dp)
        lineup.starters.forEachIndexed{i,p->
            val point=points[i]
            val name=destination(p)
            Column(Modifier.offset(x=safeX*point.x.toFloat(),y=12.dp+350.dp*point.y.toFloat()).width(markerWidth).then(if(name!=null)Modifier.clickable{onPlayer(name)} else Modifier).semantics{contentDescription=p.name},horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.spacedBy(2.dp)) {
                Box(Modifier.size(26.dp).background(Color.Black.copy(alpha=.48f),RoundedCornerShape(4.dp)),contentAlignment=Alignment.Center){
                    Text(p.number.ifBlank{"—"},color=Color.White,fontWeight=FontWeight.Bold,fontSize=12.sp)
                }
                Text(p.name.substringAfterLast(' '),color=Color.White,fontSize=10.sp,fontWeight=FontWeight.SemiBold,maxLines=1,overflow=TextOverflow.Ellipsis)
                if(ratings&&p.rating!=null) Text(String.format(Locale.ENGLISH,"%.1f",p.rating),color=Color.White,fontSize=10.sp)
            }
        }
    }
}
@Composable
private fun CentreStats(stats:List<CentreStat>,match:JSONObject) {
    var all by rememberSaveable {mutableStateOf(false)}
    HeritageSection("Match statistics")
    Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween){
        Text(match.value("home"),fontWeight=FontWeight.SemiBold);Text(match.value("away"),fontWeight=FontWeight.SemiBold)
    }
    (if(all) stats else stats.take(10)).forEach{s ->
        Column(verticalArrangement=Arrangement.spacedBy(5.dp)) {
            Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) {
                Text(s.home,Modifier.weight(1f),fontWeight=FontWeight.Bold,style=HeritageTokens.numberStyle)
                Text(s.title,Modifier.weight(2f),fontSize=12.sp,textAlign=TextAlign.Center,color=MaterialTheme.colorScheme.onSurfaceVariant)
                Text(s.away,Modifier.weight(1f),textAlign=TextAlign.End,fontWeight=FontWeight.Bold,style=HeritageTokens.numberStyle)
            }
            val ratio=MatchCentreRules.ratio(s.home,s.away)
            if(ratio!=null) {
                val blue=MaterialTheme.colorScheme.primary;val neutral=MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha=.45f)
                Canvas(Modifier.fillMaxWidth().height(4.dp)) {
                    drawRect(if(match.value("home")=="Como") blue else neutral,size=Size(size.width*ratio,size.height))
                    drawRect(if(match.value("away")=="Como") blue else neutral,topLeft=Offset(size.width*ratio,0f),size=Size(size.width*(1-ratio),size.height))
                }
            }
        }
    }
    if(stats.size>10) TextButton(onClick={all=!all}){Text(if(all) "Show less" else "All statistics")}
}
@Composable
private fun EditorialEvents(match:JSONObject,loading:Boolean) {
    val report=match.optJSONObject("details")
    val goals=report?.list("scorers").orEmpty()
    if(goals.isNotEmpty()) {
        HeritageSection("Goals · official report")
        goals.forEach{g->Text(g.value("minute")+(if(g.optInt("addedTime")>0) "+${g.optInt("addedTime")}" else "")+"′ · "+g.value("player")+" · "+g.value("team"),fontSize=14.sp)}
    } else Text(if(loading) "Updating match information…" else "Detailed match events unavailable",fontSize=13.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
}
@Composable
private fun EditorialLineup(match:JSONObject) {
    val report=match.optJSONObject("details")
    val xi=report?.optJSONArray("comoXI")
    if(xi!=null&&xi.length()>0) {
        HeritageSection("Como starting XI · official report")
        Text((0 until xi.length()).joinToString(" · "){xi.optString(it)},fontWeight=FontWeight.Bold)
        val subs=report.list("substitutions")
        if(subs.isNotEmpty()) {
            HeritageSection("Substitutions")
            subs.forEach{ sub ->
                Row(horizontalArrangement=Arrangement.spacedBy(10.dp)) {
                    Text(sub.value("minute")+"′",Modifier.width(42.dp),fontWeight=FontWeight.Bold,fontSize=13.sp)
                    Column(Modifier.weight(1f)) {SubstitutionLabel("#"+sub.value("in"),true);SubstitutionLabel("#"+sub.value("out"),false)}
                }
                HorizontalDivider()
            }
        }
        Text("Shirt numbers from the match report; player positions unavailable.",fontSize=12.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
    } else Text("Lineups unavailable",color=MaterialTheme.colorScheme.onSurfaceVariant)
}
@Composable
private fun CentreInformation(match:JSONObject,onLink:(String)->Unit) {
    Text(listOf(match.value("date"),match.value("time"),"Europe/Rome").filter{it.isNotBlank()}.joinToString(" · "),fontSize=13.sp)
    if(match.value("venue").isNotBlank()) Text(match.value("venue"),fontWeight=FontWeight.Medium)
    val report=match.optJSONObject("details")
    val attendance=report?.optInt("attendance",-1) ?: -1
    if(attendance>=0) Text("Attendance · "+String.format(Locale.ENGLISH,"%,d",attendance))
    report?.value("sourceURL")?.takeIf{it.isNotBlank()}?.let{url->TextButton(onClick={onLink(url)}){Text("Official match report")}}
}
@Composable
private fun CentreBroadcastView(data:CentreBroadcasts?,onLink:(String)->Unit) {
    val context=LocalContext.current
    val prefs=remember{context.getSharedPreferences("broadcast",Context.MODE_PRIVATE)}
    var country by rememberSaveable{mutableStateOf(prefs.getString("country",Locale.getDefault().country.ifBlank{"IT"}) ?: "IT")}
    var expanded by remember{mutableStateOf(false)}
    val countries=remember(data){data?.listings?.flatMap{it.countries}?.distinct()?.sortedBy{Locale("",it).displayCountry}.orEmpty()}
    HeritageSection("Where to watch")
    Box {
        OutlinedButton(onClick={expanded=true}) {Text(Locale("",country).displayCountry.ifBlank{country}+"  ▾")}
        DropdownMenu(expanded=expanded,onDismissRequest={expanded=false}){
            (countries+country).distinct().forEach{code->
                DropdownMenuItem(text={Text(Locale("",code).displayCountry.ifBlank{code})},onClick={country=code;prefs.edit().putString("country",code).apply();expanded=false})
            }
        }
    }
    val options=data?.listings?.filter{country in it.countries}.orEmpty()
    val listing=options.firstOrNull{it.region.isBlank()} ?: options.firstOrNull()
    if(listing==null) Text(if(data==null) "Official match-specific TV listing not yet available." else "No verified listing for this country.",fontSize=13.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
    else listing.services.forEach{Text(it,fontWeight=FontWeight.Bold,modifier=Modifier.padding(vertical=4.dp))}
    if(data!=null) {
        if(data.saved) Text("Saved official listing",fontSize=12.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
        TextButton(onClick={onLink(data.source)}){Text("Official broadcast information")}
    }
}

@Composable
private fun SubstitutionLabel(name:String,incoming:Boolean) {
    val dark=MaterialTheme.colorScheme.background==HeritageTokens.night
    val tone=if(incoming) Color(if(dark) 0xFF65DC99 else 0xFF087F55) else Color(if(dark) 0xFFFF8796 else 0xFFB32436)
    Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(6.dp)) {
        Text(if(incoming) "↑ IN" else "↓ OUT",color=tone,fontWeight=FontWeight.Bold,fontSize=11.sp,modifier=Modifier.width(42.dp))
        Text(name,fontSize=14.sp,fontWeight=FontWeight.Medium)
    }
}
@Composable
private fun PreMatchOverview(match:JSONObject,seasonMatches:List<JSONObject>,table:List<JSONObject>,detail:CentreDetail?) {
    val scheme=MaterialTheme.colorScheme
    val dark=scheme.background==HeritageTokens.night
    HeritageSection("Before kickoff")
    Text("Match has not started",fontWeight=FontWeight.Bold,style=MaterialTheme.typography.titleMedium)
    Text("Match events and live statistics appear after kickoff.",fontSize=12.sp,color=scheme.onSurfaceVariant)
    val home=match.value("home");val away=match.value("away")
    val isLeague=match.value("competition") in setOf("Serie A","Serie A Women","UEFA Champions League")
    val h=table.firstOrNull{it.value("team").equals(home,true)}
    val a=table.firstOrNull{it.value("team").equals(away,true)}
    if(isLeague && h!=null && a!=null) {
        HeritageSection("League position")
        listOf(h,a).forEach{row->
            Row(Modifier.fillMaxWidth().padding(vertical=5.dp),verticalAlignment=Alignment.CenterVertically) {
                Text(row.value("position"),Modifier.width(32.dp),fontWeight=FontWeight.Black,color=scheme.primary,fontSize=20.sp)
                Text(row.value("team"),Modifier.weight(1f),fontWeight=FontWeight.SemiBold)
                Text(row.value("played")+" P  ·  "+row.value("points")+" pts",fontSize=13.sp)
            }
            HorizontalDivider(color=scheme.outlineVariant)
        }
    }
    val recent=seasonMatches.filter{m->m.value("date")<match.value("date") && MatchdayRules.confirmedFinal(m.value("status"),m.optInt("homeScore",-1),m.optInt("awayScore",-1)) && (m.value("home")=="Como"||m.value("away")=="Como")}.sortedByDescending{it.value("date")}.take(5).reversed()
    if(recent.isNotEmpty()) {
        HeritageSection("Como · recent form")
        Row(horizontalArrangement=Arrangement.spacedBy(6.dp)) {
            recent.forEach{m->
                val hScore=m.optInt("homeScore");val aScore=m.optInt("awayScore");val diff=if(m.value("home")=="Como") hScore-aScore else aScore-hScore
                val ink=when{diff>0->Color(if(dark)0xFF65DC99 else 0xFF087F55);diff<0->Color(if(dark)0xFFFF8796 else 0xFFB32436);else->scheme.onSurfaceVariant}
                Box(Modifier.size(33.dp).background(ink.copy(alpha=.14f),RoundedCornerShape(4.dp)),contentAlignment=Alignment.Center){Text(if(diff>0)"W" else if(diff<0)"L" else "D",color=ink,fontWeight=FontWeight.Bold)}
            }
        }
        Text("Last "+recent.size+" completed matches · oldest to newest",fontSize=11.sp,color=scheme.onSurfaceVariant)
    }
    HeritageSection("Lineup status")
    listOf(home to detail?.home,away to detail?.away).forEach{(team,lineup)->
        val confirmed=lineup?.confirmed==true && lineup.starters.size==11
        Row(Modifier.fillMaxWidth().padding(vertical=4.dp),verticalAlignment=Alignment.CenterVertically) {
            Text(team,Modifier.weight(1f),fontWeight=FontWeight.SemiBold)
            Text(when{confirmed->"Confirmed";lineup?.confirmed==true->"Incomplete official XI";lineup!=null->"Predicted";else->"Not available"},fontSize=12.sp,color=if(confirmed)Color(if(dark)0xFF65DC99 else 0xFF087F55) else scheme.onSurfaceVariant)
        }
    }
}

@Composable
private fun RatingLabel(rating:Double) {
    val dark=MaterialTheme.colorScheme.background==HeritageTokens.night
    val ink=when {
        rating>=7.5->Color(if(dark)0xFF65DC99 else 0xFF087F55)
        rating>=6.5->Color(if(dark)0xFFFFC574 else 0xFF956100)
        else->Color(if(dark)0xFFFF8796 else 0xFFB32436)
    }
    Text(String.format(Locale.ENGLISH,"%.1f",rating),Modifier.background(ink.copy(alpha=.14f),RoundedCornerShape(4.dp)).padding(horizontal=6.dp,vertical=3.dp),color=ink,fontWeight=FontWeight.Bold,fontSize=12.sp)
}
