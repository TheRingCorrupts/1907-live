package com.theringcorrupts.live1907

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.text.style.TextOverflow
import org.json.JSONObject
import java.util.Locale

internal fun JSONObject.newsField(k:String)=if(isNull(k))"" else optString(k)
internal fun headline(article:JSONObject,lang:String)=if(lang=="it")article.newsField("titleIT").ifBlank{article.newsField("title")}else article.newsField("title")
internal fun newsSummary(article:JSONObject,lang:String)=if(lang=="it")article.newsField("summaryIT").ifBlank{article.newsField("summary")}else article.newsField("summary").ifBlank{article.newsField("summaryIT")}
internal fun originalNewsLink(article:JSONObject,lang:String)=if(lang=="it")article.newsField("urlIT").ifBlank{article.newsField("url")}else article.newsField("url")
internal fun newsLanguage(article:JSONObject):String {
    if(article.newsField("publisher")==NewsRules.directPublisher || article.newsField("credit")=="RSS")return "it"
    return if(article.newsField("url").contains("/en/"))"en" else "it"
}

@Composable
internal fun NewsEditionRow(article:JSONObject,lang:String,featured:Boolean,onClick:()->Unit) {
    val scheme=MaterialTheme.colorScheme
    val title=headline(article,lang)
    Column(Modifier.fillMaxWidth().clickable(onClick=onClick).then(if(featured)Modifier.background(HeritageTokens.signature).padding(16.dp) else Modifier.padding(vertical=12.dp)),verticalArrangement=Arrangement.spacedBy(7.dp)) {
        Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) {
            Text(NewsRules.displayCategory(article.newsField("category")).uppercase(Locale.ROOT),Modifier.weight(1f),fontSize=11.sp,fontWeight=FontWeight.Bold,color=if(featured)HeritageTokens.onBlue else scheme.primary)
            Text(article.newsField("date"),fontSize=11.sp,color=if(featured)HeritageTokens.onBlue else scheme.onSurfaceVariant)
        }
        Text(title,fontSize=if(featured)24.sp else 17.sp,fontWeight=if(featured)FontWeight.Black else FontWeight.SemiBold,color=if(featured)Color.White else scheme.onSurface,lineHeight=if(featured)30.sp else 23.sp)
        if(featured&&newsSummary(article,lang).isNotBlank())Text(newsSummary(article,lang),fontSize=13.sp,maxLines=3,overflow=TextOverflow.Ellipsis,color=HeritageTokens.onBlue)
        Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) {
            Text(article.newsField("publisher"),Modifier.weight(1f),fontSize=12.sp,color=if(featured)HeritageTokens.onBlue else scheme.onSurfaceVariant)
            Text("↗",fontSize=18.sp,color=if(featured)Color.White else scheme.primary)
        }
    }
    if(!featured)HorizontalDivider(color=scheme.outlineVariant)
}

@Composable
internal fun NewsPreview(article:JSONObject,lang:String,onLink:(String)->Unit) {
    val scheme=MaterialTheme.colorScheme
    val hasBilingual=article.newsField("titleIT").isNotBlank()&&article.newsField("titleIT")!=article.newsField("title")
    var edition by rememberSaveable(article.newsField("id")){mutableStateOf(lang)}
    Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(12.dp)) {
        Text(NewsRules.displayCategory(article.newsField("category")).uppercase(Locale.ROOT),color=scheme.primary,fontWeight=FontWeight.Bold,fontSize=12.sp)
        Text(headline(article,edition),fontSize=29.sp,lineHeight=35.sp,fontWeight=FontWeight.Black)
        Text(article.newsField("publisher")+" · "+article.newsField("date"),color=scheme.onSurfaceVariant,fontSize=12.sp)
        if(hasBilingual) HeritageSegments(listOf("English","Italian"),if(edition=="it")"Italian" else "English"){edition=if(it=="Italian")"it" else "en"}
        val summary=newsSummary(article,edition)
        if(summary.isNotBlank()) {
            HorizontalDivider()
            Text(summary,fontSize=16.sp,lineHeight=24.sp)
        }else Text("Read the complete story on the original publisher's website.",fontSize=14.sp,color=scheme.onSurfaceVariant)
        if(!hasBilingual&&newsLanguage(article)!=edition)Text("Original publisher language · translation not available",fontSize=12.sp,color=scheme.onSurfaceVariant)
        Button(onClick={onLink(originalNewsLink(article,edition))},modifier=Modifier.fillMaxWidth()){Text("Read original article ↗")}
        Text("Source: "+article.newsField("publisher")+". Full article remains on the publisher’s site.",fontSize=12.sp,color=scheme.onSurfaceVariant)
    }
}
