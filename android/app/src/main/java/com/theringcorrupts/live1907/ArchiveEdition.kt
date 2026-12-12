package com.theringcorrupts.live1907

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.json.JSONObject
import java.time.LocalDate
import java.util.Locale

private fun JSONObject.field(k:String)=if(isNull(k))"" else optString(k)
internal fun JSONObject.archiveIndex():ArchiveIndex = ArchiveIndex(field("id"),field("category"),optInt("year"),runCatching{LocalDate.parse(field("date"))}.getOrNull(),optJSONArray("opponents")?.let{a->(0 until a.length()).map{a.optString(it)}}.orEmpty())
internal fun JSONObject.archiveText(field:String,language:String)=optJSONObject(field)?.let{it.optString(language).ifBlank{it.optString("en")}}.orEmpty()
internal val archiveCategories=linkedMapOf("All" to "All stories","origins" to "Origins","stadium" to "Sinigaglia","people" to "Notable figures","honours" to "Milestones & honours","matches" to "Memorable matches","culture" to "Supporter culture","women" to "Women's football","Saved" to "Saved")
internal val archiveLanguages=linkedMapOf("en" to "English","it" to "Italian","fr" to "French","es" to "Spanish","de" to "German","id" to "Indonesian")
@Composable
internal fun ArchiveHeader(count:Int,language:String,onLanguage:(String)->Unit) {
    var menu by remember{mutableStateOf(false)}
    Column(Modifier.fillMaxWidth().background(HeritageTokens.signature).padding(18.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
        Text("SINCE 1907",color=HeritageTokens.onBlue,fontSize=11.sp,fontWeight=FontWeight.Bold)
        Text("The Club",fontSize=32.sp,fontWeight=FontWeight.Black,color=Color.White)
        Text("A football club, a city, a history.",fontSize=15.sp,color=HeritageTokens.onBlue)
        Text("$count sourced stories · available offline",fontSize=12.sp,color=HeritageTokens.onBlue)
    }
    Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically){
        Text(tr("Story language"),Modifier.weight(1f),fontSize=12.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
        Box{
            TextButton(onClick={menu=true}){Text((archiveLanguages[language]?:"English")+" ▾")}
            DropdownMenu(expanded=menu,onDismissRequest={menu=false}){archiveLanguages.forEach{(code,label)->DropdownMenuItem(text={Text(label)},onClick={onLanguage(code);menu=false})}}
        }
    }
}
@Composable
internal fun ArchiveStoryRow(story:JSONObject,language:String,onOpen:()->Unit) {
    val scheme=MaterialTheme.colorScheme
    Row(Modifier.fillMaxWidth().clickable(onClick=onOpen).heightIn(min=56.dp).padding(vertical=9.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(12.dp)){
        Text(story.field("year"),Modifier.width(54.dp),fontSize=22.sp,fontWeight=FontWeight.Black,style=HeritageTokens.numberStyle,color=scheme.primary)
        Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(3.dp)){
            Text(archiveCategories[story.field("category")]?:story.field("category"),fontSize=11.sp,color=scheme.onSurfaceVariant)
            Text(story.archiveText("titles",language),fontSize=16.sp,fontWeight=FontWeight.SemiBold)
        }
        Text("›",fontSize=23.sp,color=scheme.primary)
    }
    HorizontalDivider(color=scheme.outlineVariant)
}
@Composable
internal fun ArchiveStoryReader(story:JSONObject,language:String,saved:Boolean,onSave:()->Unit,onLink:(String)->Unit){
    val scheme=MaterialTheme.colorScheme
    Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(14.dp)){
        Text((archiveCategories[story.field("category")]?:story.field("category")).uppercase(Locale.ROOT),fontSize=12.sp,color=scheme.primary,fontWeight=FontWeight.Bold)
        Text(story.field("year"),fontSize=44.sp,color=scheme.primary,fontWeight=FontWeight.Black,style=HeritageTokens.numberStyle)
        Text(story.archiveText("titles",language),fontSize=30.sp,lineHeight=36.sp,fontWeight=FontWeight.Black)
        Row(verticalAlignment=Alignment.CenterVertically){
            Text(tr("Available offline"),Modifier.weight(1f),fontSize=12.sp,color=scheme.onSurfaceVariant)
            OutlinedButton(onClick=onSave){Text(if(saved)"Remove saved story" else "Save story")}
        }
        HorizontalDivider()
        story.archiveText("bodies",language).split("\n\n").filter{it.isNotBlank()}.forEach{Text(it,fontSize=16.sp,lineHeight=26.sp)}
        HeritageSection("Sources")
        val sources=story.optJSONArray("sources")
        if(sources!=null)for(i in 0 until sources.length()){
            val source=sources.optJSONObject(i)?:continue
            val url=source.field("url")
            if(NewsRules.key(url)!=null)TextButton(onClick={onLink(url)}){Text(source.field("name")+" ↗")}
        }
        Text("Independent editorial content by 1907 Plus. Not affiliated with Como 1907.",fontSize=12.sp,color=scheme.onSurfaceVariant)
    }
}
