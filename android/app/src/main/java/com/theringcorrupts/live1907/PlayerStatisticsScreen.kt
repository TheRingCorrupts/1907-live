package com.theringcorrupts.live1907

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.json.JSONObject
import java.util.Locale
import java.time.LocalDate

private fun JSONObject.field(k:String)=if(isNull(k)) "" else optString(k)
private val statLabels=linkedMapOf("appearances" to "Appearances","starts" to "Starts","minutes" to "Minutes","goals" to "Goals","assists" to "Assists","cleanSheets" to "Clean sheets","saves" to "Saves","clearances" to "Clearances","interceptions" to "Interceptions","chancesCreated" to "Chances created","touches" to "Touches","yellowCards" to "Yellow cards","redCards" to "Red cards","averageRating" to "Average rating","matches" to "Matches managed","wins" to "Wins","draws" to "Draws","losses" to "Defeats","winRate" to "Win percentage","pointsPerLeagueMatch" to "League points per match","goalsFor" to "Goals for","goalsAgainst" to "Goals against")

@Composable
internal fun ProfileOverview(person:JSONObject,women:Boolean,coach:Boolean=false,onLink:(String)->Unit) {
    val profile=if(coach) person else person.optJSONObject("profile")
    val name=person.field("name")
    Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(12.dp)) {
        Column(Modifier.fillMaxWidth().background(HeritageTokens.signature).padding(18.dp),verticalArrangement=Arrangement.spacedBy(7.dp)) {
            Text(if(women)"COMO 1907 FEMMINILE" else "COMO 1907",color=HeritageTokens.onBlue,fontSize=11.sp,fontWeight=FontWeight.Bold)
            Row(verticalAlignment=Alignment.CenterVertically) {
                Text(name,Modifier.weight(1f),fontSize=28.sp,fontWeight=FontWeight.Black,color=Color.White)
                if(!coach)Text(person.field("number"),fontSize=40.sp,style=HeritageTokens.numberStyle,fontWeight=FontWeight.Black,color=Color.White)
            }
            Text(if(coach)if(person.field("role")=="interim")"Interim coach" else "Head coach" else person.field("position"),color=HeritageTokens.onBlue,fontSize=14.sp)
        }
        if(!coach&&profile!=null) {
            val birth=profile.field("birthDate")
            val age=SquadRules.age(birth,LocalDate.now(java.time.ZoneId.of("Europe/Rome")))
            if(profile.field("nationality").isNotBlank()||age!=null) Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(12.dp)){
                if(profile.field("nationality").isNotBlank()) ProfileMetric("Nationality",profile.field("nationality"),Modifier.weight(1f))
                if(age!=null) ProfileMetric("Age",age.toString(),Modifier.weight(1f))
            }
            if(age!=null) Text("Date of birth · "+birth,fontSize=13.sp)
        }
        if(!women) StatisticsPanel(name,profile?.field("birthDate").orEmpty(),person.field("position"),coach)
        else if(!coach&&profile!=null) {
            val keys=listOf("appearances","starts","minutes","goals")
            val verified=keys.mapNotNull{k->(profile.opt(k) as? Number)?.toDouble()?.takeIf{it%1.0==0.0&&PlayerStatisticsRules.visible(k,it)}?.let{k to it}}
            if(verified.isNotEmpty()){
                HeritageSection("Season statistics · club snapshot")
                MetricGrid(verified)
                profile.field("statsChecked").takeIf{it.isNotBlank()}?.let{Text("Checked "+it,fontSize=11.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)}
            }else Text("Women's season statistics pending verification.",color=MaterialTheme.colorScheme.onSurfaceVariant,fontSize=13.sp)
        } else Text("Women's coach statistics pending verified coverage.",fontSize=13.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
        profile?.field("sourceURL")?.takeIf{it.isNotBlank()}?.let{url->TextButton(onClick={onLink(url)}){Text(if(coach)"Official coach information" else "Player data source")}}
    }
}
@Composable
private fun StatisticsPanel(name:String,birth:String,position:String,coach:Boolean) {
    val context=LocalContext.current
    var loaded by remember{mutableStateOf<LoadedStatistics?>(null)}
    var loading by remember{mutableStateOf(true)}
    var refresh by remember{mutableIntStateOf(0)}
    var season by rememberSaveable{mutableStateOf("")}
    var scopeId by rememberSaveable{mutableStateOf("")}
    var menu by remember{mutableStateOf(false)}
    LaunchedEffect(name,birth,coach,refresh) {
        loading=true
        try{loaded=SharedBackend.playerStatistics(context,force=refresh>0)}
        finally{loading=false}
    }
    HeritageSection(if(coach)"Coaching record" else "Player statistics")
    Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) {
        Text(if(loading)"Checking statistics…" else if(loaded?.cached==true)"Saved verified data" else "Verified competition coverage",Modifier.weight(1f),fontSize=12.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
        if(loading) CircularProgressIndicator(Modifier.size(18.dp),strokeWidth=2.dp)
        TextButton(onClick={refresh++},enabled=!loading){Text(tr("Refresh"))}
    }
    val snapshot=loaded?.snapshot
    if(snapshot==null) {
        if(!loading) Text("Statistics unavailable · no verified data received.",fontSize=13.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
        return
    }
    val scopes=snapshot.scopes.filter{it.id!="history"}.sortedWith(compareByDescending<StatScope>{it.season}.thenBy{it.competition})
    val history=snapshot.scopes.firstOrNull{it.id=="history"}
    val seasons=listOfNotNull(history?.let{"Covered history"})+scopes.map{it.season}.filter{it.isNotBlank()}.distinct()
    val preferred=if(history?.person(name,birth,coach)!=null)"Covered history" else scopes.firstOrNull{it.person(name,birth,coach)!=null}?.season
    val actualSeason=season.takeIf{it in seasons} ?: preferred ?: seasons.firstOrNull().orEmpty()
    val historical=actualSeason=="Covered history"
    val available=if(historical)listOfNotNull(history) else scopes.filter{it.season==actualSeason}
    if(seasons.isNotEmpty()) Box{
        OutlinedButton(onClick={menu=true}){Text(actualSeason+"  ▾")}
        DropdownMenu(expanded=menu,onDismissRequest={menu=false}){seasons.forEach{s->DropdownMenuItem(text={Text(s)},onClick={season=s;scopeId="";menu=false})}}
    }
    if(historical) {
        val coveredSeasons=scopes.filter{it.complete&&it.covered>0}.map{it.season}.filter{it.isNotBlank()}.distinct().sorted()
        Text("Como matches in the provider's covered seasons only. Not a full career or all-time club record.",fontSize=12.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
        if(coveredSeasons.isNotEmpty())Text("Covered seasons: "+coveredSeasons.joinToString(", "),fontSize=12.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
    }
    val chosen=available.firstOrNull{it.id==scopeId} ?: available.firstOrNull{it.person(name,birth,coach)!=null} ?: available.firstOrNull()
    var compMenu by remember{mutableStateOf(false)}
    if(chosen!=null) {
        if(!historical) Box{
            OutlinedButton(onClick={compMenu=true}){Text(chosen.competition+"  ▾")}
            DropdownMenu(expanded=compMenu,onDismissRequest={compMenu=false}){available.forEach{s->DropdownMenuItem(text={Text(s.competition)},onClick={scopeId=s.id;compMenu=false})}}
        }
        Text("Coverage: "+chosen.covered+" / "+chosen.expected+" matches",fontSize=12.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
        val metrics=chosen.person(name,birth,coach)
        if(metrics==null) Text(if(!chosen.complete)"Incomplete competition coverage · statistics withheld." else "No verified statistics for this person in this competition.",fontSize=13.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
        else {
            val keys=if(coach) listOf("matches","wins","draws","losses","winRate","pointsPerLeagueMatch","goalsFor","goalsAgainst") else buildList {
                addAll(listOf("appearances","starts","minutes"))
                if(position in listOf("Goalkeepers","Defenders"))add("cleanSheets")
                if(position=="Goalkeepers")add("saves")
                if(position=="Defenders")addAll(listOf("clearances","interceptions"))
                addAll(listOf("goals","assists","chancesCreated","touches","yellowCards","redCards","averageRating"))
            }
            MetricGrid(keys.mapNotNull{k->metrics[k]?.takeIf{PlayerStatisticsRules.visible(k,it,coach)}?.let{k to it}})
        }
    } else Text("No competition data available.",fontSize=13.sp)
    Text("Provider statistics · updated "+snapshot.updated.toString().take(10),fontSize=11.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
}
@Composable
private fun MetricGrid(metrics:List<Pair<String,Double>>) {
    Column(verticalArrangement=Arrangement.spacedBy(8.dp)){
        metrics.chunked(2).forEach{row->
            Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)){
                row.forEach{(key,value)->
                    val shown=if(value%1.0==0.0)value.toLong().toString() else String.format(Locale.ENGLISH,"%.2f",value).trimEnd('0').trimEnd('.')
                    ProfileMetric(statLabels[key]?:key,shown+if(key=="winRate")"%" else "",Modifier.weight(1f))
                }
                if(row.size==1)Spacer(Modifier.weight(1f))
            }
        }
    }
}
@Composable
private fun ProfileMetric(label:String,value:String,modifier:Modifier=Modifier) {
    Column(modifier.background(MaterialTheme.colorScheme.surface).padding(12.dp),verticalArrangement=Arrangement.spacedBy(5.dp)){
        Text(value,fontSize=23.sp,fontWeight=FontWeight.Black,color=MaterialTheme.colorScheme.primary,style=HeritageTokens.numberStyle)
        Text(tr(label),fontSize=12.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
    }
}
