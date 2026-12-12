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
internal fun hasBilingualTitle(article:JSONObject)=article.newsField("titleIT").isNotBlank()&&article.newsField("titleIT")!=article.newsField("title")
internal fun newsLanguage(article:JSONObject):String {
    if(article.newsField("publisher")==NewsRules.directPublisher&&article.newsField("credit")=="RSS")return "it"
    return if(article.newsField("url").contains("/en/"))"en" else "it"
}
internal fun displayedLanguage(article:JSONObject,lang:String)=if(hasBilingualTitle(article))if(lang=="it")"it" else "en" else newsLanguage(article)
internal fun headline(article:JSONObject,lang:String)=if(displayedLanguage(article,lang)=="it")article.newsField("titleIT").ifBlank{article.newsField("title")}else article.newsField("title")
internal fun newsSummary(article:JSONObject,lang:String)=if(displayedLanguage(article,lang)=="it")article.newsField("summaryIT")else article.newsField("summary")
internal fun originalNewsLink(article:JSONObject,lang:String)=if(displayedLanguage(article,lang)=="it")article.newsField("urlIT").ifBlank{article.newsField("url")}else article.newsField("url")

internal fun deduplicateNews(articles:List<JSONObject>):List<JSONObject> {
    val urls=mutableSetOf<String>()
    val titles=mutableSetOf<String>()
    val ids=mutableSetOf<String>()
    return articles.filter{a->
        val keys=listOfNotNull(NewsRules.key(a.newsField("url")),NewsRules.key(a.newsField("urlIT"))).distinct()
        val titleKeys=listOfNotNull(NewsRules.sameTitleKey(a.newsField("publisher"),a.newsField("date"),a.newsField("title")),NewsRules.sameTitleKey(a.newsField("publisher"),a.newsField("date"),a.newsField("titleIT"))).distinct()
        val id=a.newsField("id").ifBlank{a.newsField("url")}
        if(keys.isEmpty()||keys.any{it in urls}||titleKeys.any{it in titles}||id in ids)false
        else {urls.addAll(keys);titles.addAll(titleKeys);ids.add(id);true}
    }
}
@Composable
internal fun NewsLanguagePicker(language:String,onChange:(String)->Unit) {
    var expanded by remember{mutableStateOf(false)}
    Box {
        TextButton(onClick={expanded=true}){Text((NewsRules.languages[language]?:"English")+" ▾")}
        DropdownMenu(expanded=expanded,onDismissRequest={expanded=false}){
            NewsRules.languages.forEach{(code,label)->DropdownMenuItem(text={Text(label)},onClick={onChange(code);expanded=false})}
        }
    }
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
            Text("›",fontSize=22.sp,color=if(featured)Color.White else scheme.primary)
        }
    }
    if(!featured)HorizontalDivider(color=scheme.outlineVariant)
}

@Composable
internal fun NewsPreview(article:JSONObject,lang:String,onLink:(String)->Unit) {
    val scheme=MaterialTheme.colorScheme
    val hasBilingual=hasBilingualTitle(article)
    var edition by rememberSaveable(article.newsField("id")){mutableStateOf(lang)}
    var original by rememberSaveable(article.newsField("id")){mutableStateOf(false)}
    val selected=if(original)newsLanguage(article) else edition
    val shownLanguage=displayedLanguage(article,selected)
    val translationTarget=edition
    val translationText=listOf(headline(article,selected),newsSummary(article,selected)).filter{it.isNotBlank()}.joinToString("\n\n").take(2000)
    val translationLink=NewsRules.translationUrl(translationText,shownLanguage,translationTarget)
    Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(12.dp)) {
        Text(NewsRules.displayCategory(article.newsField("category")).uppercase(Locale.ROOT),color=scheme.primary,fontWeight=FontWeight.Bold,fontSize=12.sp)
        Text(headline(article,selected),fontSize=29.sp,lineHeight=35.sp,fontWeight=FontWeight.Black)
        Text(article.newsField("publisher")+" · "+article.newsField("date"),color=scheme.onSurfaceVariant,fontSize=12.sp)
        Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically){
            Text("Reading language",Modifier.weight(1f),fontSize=12.sp,color=scheme.onSurfaceVariant)
            NewsLanguagePicker(edition){edition=it;original=false}
        }
        if(hasBilingual)TextButton(onClick={original=!original}){Text(if(original)"Use selected edition" else "Show publisher-language version")}
        Text("Displayed text: "+(NewsRules.languages[shownLanguage]?:shownLanguage),fontSize=12.sp,color=scheme.onSurfaceVariant)
        val summary=newsSummary(article,selected)
        if(summary.isNotBlank()) {
            HorizontalDivider()
            Text(summary,fontSize=16.sp,lineHeight=24.sp)
        }else Text("Read the complete story on the original publisher's website.",fontSize=14.sp,color=scheme.onSurfaceVariant)
        if(!original&&translationLink!=null) {
            HorizontalDivider()
            Text("An in-app translation is not available in this language.",fontSize=13.sp,color=scheme.onSurfaceVariant)
            OutlinedButton(onClick={onLink(translationLink)},modifier=Modifier.fillMaxWidth()){Text("Translate with Google ↗")}
            Text("Opens Google Translate in your browser and sends only the displayed headline and preview. No automatic translation request is made by 1907 Plus.",fontSize=12.sp,color=scheme.onSurfaceVariant)
        }
        Button(onClick={onLink(originalNewsLink(article,selected))},modifier=Modifier.fillMaxWidth()){Text("Read original article ↗")}
        Text("Source: "+article.newsField("publisher")+". Full article remains on the publisher’s site.",fontSize=12.sp,color=scheme.onSurfaceVariant)
    }
}
