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
internal fun newsSummary(article:JSONObject,lang:String)=if(!NewsRules.editorialSummary(article.newsField("credit"),article.newsField("summaryRights")))"" else if(displayedLanguage(article,lang)=="it")article.newsField("summaryIT")else article.newsField("summary")
internal fun newsTranslationAllowed(article:JSONObject)=NewsRules.canTranslate(article.newsField("credit"),article.newsField("translationRights"))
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
    val source=displayedLanguage(article,lang)
    val allowed=newsTranslationAllowed(article)
    val title=rememberNewsText(headline(article,lang),source,lang,original=!allowed)
    val summary=if(featured)rememberNewsText(newsSummary(article,lang),source,lang,original=!allowed) else NewsText("")
    val attribution=if(title.translated)title else if(summary.translated)summary else if(title.failed||title.loading)title else summary
    Column(Modifier.fillMaxWidth().clickable(onClick=onClick).then(if(featured)Modifier.background(HeritageTokens.signature).padding(18.dp) else Modifier.padding(vertical=12.dp)),verticalArrangement=Arrangement.spacedBy(if(featured)10.dp else 6.dp)) {
        Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) {
            Text(tr(if(featured)"The lead story" else NewsRules.displayCategory(article.newsField("category"))).uppercase(Locale.ROOT),Modifier.weight(1f),fontSize=11.sp,fontWeight=FontWeight.Bold,letterSpacing=.7.sp,color=if(featured)HeritageTokens.onBlue else scheme.primary)
            Text(appDate(article.newsField("date")),fontSize=11.sp,color=if(featured)HeritageTokens.onBlue else scheme.onSurfaceVariant)
        }
        if(NewsMediaRules.permitted(article.newsField("imageRights"),article.newsField("imageCredit")))NewsMedia(article,featured)
        Text(title.text,fontSize=if(featured)28.sp else 18.sp,fontWeight=if(featured)FontWeight.Black else FontWeight.SemiBold,color=if(featured)Color.White else scheme.onSurface,lineHeight=if(featured)34.sp else 24.sp)
        if(featured&&summary.text.isNotBlank())Text(summary.text,fontSize=14.sp,maxLines=3,overflow=TextOverflow.Ellipsis,color=HeritageTokens.onBlue)
        if(featured)HorizontalDivider(color=Color.White.copy(alpha=.28f))
        val metaColor=if(featured)HeritageTokens.onBlue else scheme.onSurfaceVariant
        BoxWithConstraints(Modifier.fillMaxWidth()) {
            val inline=attribution.translated&&maxWidth>=310.dp&&androidx.compose.ui.platform.LocalDensity.current.fontScale<=1.15f
            Column(verticalArrangement=Arrangement.spacedBy(3.dp)) {
                Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                    Text(article.newsField("publisher")+(if(featured)" · "+tr(NewsRules.displayCategory(article.newsField("category"))) else ""),Modifier.weight(1f),fontSize=12.sp,lineHeight=16.sp,color=metaColor)
                    if(inline)TranslationAttribution(attribution,metaColor)
                    Text("›",fontSize=20.sp,lineHeight=22.sp,color=if(featured)Color.White else scheme.primary)
                }
                if(!inline)TranslationAttribution(attribution,metaColor)
                // Report a partial failure even when another field has translated successfully.
                if(attribution.translated&&(title.failed||summary.failed))
                    Text(tr("Translation unavailable · original text shown"),fontSize=11.sp,lineHeight=14.sp,color=metaColor)
            }
        }
    }
    if(!featured)HorizontalDivider(color=scheme.outlineVariant)
}

@Composable
internal fun NewsPreview(article:JSONObject,lang:String,onLink:(String)->Unit) {
    val scheme=MaterialTheme.colorScheme
    val hasBilingual=hasBilingualTitle(article)
    val edition=lang
    var original by rememberSaveable(article.newsField("id")){mutableStateOf(false)}
    val selected=if(original)newsLanguage(article) else edition
    val shownLanguage=displayedLanguage(article,selected)
    val allowed=newsTranslationAllowed(article)
    val title=rememberNewsText(headline(article,selected),shownLanguage,edition,original||!allowed)
    val summary=rememberNewsText(newsSummary(article,selected),shownLanguage,edition,original||!allowed)
    Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(12.dp)) {
        Text(NewsRules.displayCategory(article.newsField("category")).uppercase(Locale.ROOT),color=scheme.primary,fontWeight=FontWeight.Bold,fontSize=12.sp)
        Text(title.text,fontSize=29.sp,lineHeight=35.sp,fontWeight=FontWeight.Black)
        Column(verticalArrangement=Arrangement.spacedBy(3.dp)) {
            Text(article.newsField("publisher")+" · "+appDate(article.newsField("date")),color=scheme.onSurfaceVariant,fontSize=12.sp)
            TranslationAttribution(title)
        }
        if(NewsMediaRules.permitted(article.newsField("imageRights"),article.newsField("imageCredit")))NewsMedia(article,false)
        if(hasBilingual||title.translated||summary.translated||original&&allowed)TextButton(onClick={original=!original}){Text(tr(if(original)"Use selected edition" else "Show original text"))}
        Text("Headline language: "+(NewsRules.languages[if(title.translated)edition else shownLanguage]?:shownLanguage),fontSize=12.sp,color=scheme.onSurfaceVariant)
        if(summary.text.isNotBlank()) {
            HorizontalDivider()
            Column(verticalArrangement=Arrangement.spacedBy(3.dp)) {
                Text(summary.text,fontSize=16.sp,lineHeight=24.sp)
                TranslationAttribution(summary)
            }
        }else Text("Read the complete story on the original publisher's website.",fontSize=14.sp,color=scheme.onSurfaceVariant)
        if(!original&&edition!=shownLanguage&&!title.translated&&!title.loading&&!title.failed)Text(if(allowed)"Translation is optional. Manage it in More → Local data." else "Publisher headline retained in its original language.",fontSize=12.sp,color=scheme.onSurfaceVariant)
        Button(onClick={onLink(originalNewsLink(article,selected))},modifier=Modifier.fillMaxWidth()){Text(tr("Read original article ↗"))}
        Text("Source: "+article.newsField("publisher")+". Full article remains on the publisher’s site.",fontSize=12.sp,color=scheme.onSurfaceVariant)
    }
}
