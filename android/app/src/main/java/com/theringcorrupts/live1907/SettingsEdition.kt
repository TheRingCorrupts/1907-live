package com.theringcorrupts.live1907

import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.util.Locale

internal fun settingsLegalURL(language:String,page:String):String {
    require(page in setOf("privacy","terms","credits","support"))
    return "https://theringcorrupts.github.io/1907-live/"+(if(language=="it")"" else "en/")+page+".html"
}
@Composable
internal fun SettingsArchiveBanner(onOpen:()->Unit){
    Column(Modifier.fillMaxWidth().background(HeritageTokens.signature).clickable(onClick=onOpen).padding(18.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
        Text(tr("SINCE 1907"),color=HeritageTokens.onBlue,fontSize=11.sp,letterSpacing=1.5.sp,fontWeight=FontWeight.Bold)
        Text(tr("The Club"),color=Color.White,fontSize=32.sp,fontWeight=FontWeight.Black)
        Text(tr("History and heritage"),color=HeritageTokens.onBlue,fontSize=14.sp)
        HorizontalDivider(color=Color.White.copy(alpha=.28f))
        Row(Modifier.fillMaxWidth().heightIn(min=44.dp),verticalAlignment=Alignment.CenterVertically){
            Text(tr("Explore the archive"),Modifier.weight(1f),color=Color.White,fontWeight=FontWeight.SemiBold)
            Text("→",color=Color.White,fontSize=23.sp)
        }
    }
}
@Composable
internal fun SettingsRow(label:String,value:String="",external:Boolean=false,onClick:()->Unit){
    val scheme=MaterialTheme.colorScheme
    Row(Modifier.fillMaxWidth().clickable(onClick=onClick).heightIn(min=52.dp).padding(vertical=10.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(8.dp)){
        Text(tr(label),Modifier.weight(1f),fontWeight=FontWeight.Medium)
        if(value.isNotBlank())Text(value,Modifier.widthIn(max=140.dp),fontSize=12.sp,color=scheme.onSurfaceVariant,maxLines=2,overflow=TextOverflow.Ellipsis)
        Text(if(external)"↗" else "›",fontSize=22.sp,color=scheme.primary)
    }
    HorizontalDivider(color=scheme.outlineVariant)
}
@Composable
internal fun SettingsChoice(label:String,value:String,options:List<Pair<String,String>>,onChange:(String)->Unit){
    var open by remember{mutableStateOf(false)}
    Box{
        SettingsRow(label,value){open=true}
        DropdownMenu(expanded=open,onDismissRequest={open=false}){
            options.forEach{(key,title)->DropdownMenuItem(text={Text(title+(if(title==value)" ✓" else ""))},onClick={onChange(key);open=false})}
        }
    }
}
@Composable
internal fun BroadcastCountrySettings(){
    val context=LocalContext.current
    val prefs=remember{context.getSharedPreferences("broadcast",Context.MODE_PRIVATE)}
    var country by remember{mutableStateOf(prefs.getString("country",Locale.getDefault().country.ifBlank{"IT"})?:"IT")}
    val locale=Locale.forLanguageTag(LocalAppLanguage.current)
    val countries=remember(locale){Locale.getISOCountries().map{it to Locale("",it).getDisplayCountry(locale)}.sortedBy{it.second}}
    SettingsChoice("Broadcast country",Locale("",country).getDisplayCountry(locale),countries){code->country=code;prefs.edit().putString("country",code).apply()}
    Text("Used for matchday television listings. Only verified services are shown.",fontSize=12.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
}
@Composable
internal fun SettingsFooter(version:String,build:Int){
    val scheme=MaterialTheme.colorScheme
    Column(Modifier.fillMaxWidth().padding(vertical=18.dp),horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.spacedBy(5.dp)){
        Row(verticalAlignment=Alignment.CenterVertically){
            Text("1907",fontSize=27.sp,fontWeight=FontWeight.Black)
            Text("+",fontSize=27.sp,fontWeight=FontWeight.Black,color=scheme.primary)
        }
        Text(tr("Version")+" "+version+" · Android · "+build,fontSize=12.sp,color=scheme.onSurfaceVariant)
        Text(tr("Independent supporter application"),fontSize=12.sp,color=scheme.onSurfaceVariant)
        Text("No accounts or ads. Optional Google ML Kit translation may process diagnostic and usage information. Data can be delayed or incomplete.",fontSize=11.sp,color=scheme.onSurfaceVariant)
    }
}
