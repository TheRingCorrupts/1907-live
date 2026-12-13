package com.theringcorrupts.live1907

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.google.android.gms.tasks.Task
import com.google.mlkit.common.model.DownloadConditions
import com.google.mlkit.nl.translate.Translation
import com.google.mlkit.nl.translate.TranslatorOptions
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeout
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import com.google.mlkit.common.MlKitException
import org.json.JSONObject
import java.security.MessageDigest
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

internal data class NewsText(val text:String,val translated:Boolean=false,val loading:Boolean=false,val failed:Boolean=false)
private suspend fun <T> Task<T>.resultAwait():T = suspendCancellableCoroutine{continuation->
    addOnSuccessListener{if(continuation.isActive)continuation.resume(it)}
    addOnFailureListener{if(continuation.isActive)continuation.resumeWithException(it)}
    addOnCanceledListener{continuation.cancel()}
}
internal object NewsTranslationCache {
    private val lock=Mutex()
    private const val PREFS="news-local-translations-v2"
    // A failing model must not hold up every subsequent article.
    private val retryAfter=mutableMapOf<String,Long>()
    private const val WAIT_MS=25_000L
    suspend fun translate(context:Context,text:String,source:String,target:String,diagnostic:Boolean=false,onStage:(String)->Unit={}):String=withContext(Dispatchers.IO){
        require(source in NewsRules.languages&&target in NewsRules.languages&&source!=target&&text.length in 4..4000)
        val hash=MessageDigest.getInstance("SHA-256").digest((source+"|"+target+"|"+text).toByteArray(Charsets.UTF_8)).joinToString(""){"%02x".format(it.toInt() and 255)}
        val pair="$source|$target"
        lock.lock()
        try {
            val prefs=context.getSharedPreferences(PREFS,Context.MODE_PRIVATE)
            if(!diagnostic)prefs.getString(hash,null)?.takeIf{it.isNotBlank()}?.let{return@withContext it}
            if(!diagnostic&&(retryAfter[pair]?:0)>android.os.SystemClock.elapsedRealtime())error("Language model not ready")
            onStage("Preparing language model")
            val translator=Translation.getClient(TranslatorOptions.Builder().setSourceLanguage(source).setTargetLanguage(target).build())
            try {
                try{
                    withTimeout(if(diagnostic)120_000L else WAIT_MS){translator.downloadModelIfNeeded(DownloadConditions.Builder().requireWifi().build()).resultAwait()}
                }catch(e:TimeoutCancellationException){
                    retryAfter[pair]=android.os.SystemClock.elapsedRealtime()+30_000L
                    throw IllegalStateException("Language model download pending",e)
                }catch(e:CancellationException){throw e}
                catch(e:Exception){
                    retryAfter[pair]=android.os.SystemClock.elapsedRealtime()+30_000L
                    throw e
                }
                retryAfter.remove(pair)
                onStage("Translating test text")
                val value=try{withTimeout(15_000L){translator.translate(text).resultAwait()}.trim()}
                    catch(e:TimeoutCancellationException){throw IllegalStateException("Translation timed out",e)}
                require(value.isNotEmpty()&&value.length<=12000)
                val editor=prefs.edit()
                val keys=prefs.all.keys.sorted()
                if(keys.size>=400)keys.take(50).forEach{editor.remove(it)}
                editor.putString(hash,value).apply()
                value
            }finally{translator.close()}
        }finally{lock.unlock()}
    }
    suspend fun clear(context:Context)=withContext(Dispatchers.IO){
        lock.lock()
        try{
            context.getSharedPreferences(PREFS,Context.MODE_PRIVATE).edit().clear().apply()
            context.getSharedPreferences("news-local-translations-v1",Context.MODE_PRIVATE).edit().clear().apply()
            retryAfter.clear()
        }
        finally{lock.unlock()}
    }
}
private val LocalTranslationEnabled=compositionLocalOf{false}
private val LocalTranslationBadge=compositionLocalOf<Bitmap?>{null}
private val LocalTranslationGeneration=compositionLocalOf{0}
private val LocalTranslationRetry=compositionLocalOf<()->Unit>{{}}
@Composable
internal fun TranslationRetryButton(){
    val retry=LocalTranslationRetry.current
    TextButton(onClick=retry){Text(tr("Retry translation"))}
}
@Composable
internal fun TranslationHost(enabled:Boolean,generation:Int,onRetry:()->Unit,content:@Composable (Boolean)->Unit) {
    val context=LocalContext.current
    val badge by produceState<Bitmap?>(null) {
        value=withContext(Dispatchers.IO){runCatching{
            // Use Google's original individual badge, unchanged, from the official ZIP.
            val original=context.assets.open("google-translation-attribution.png").use{BitmapFactory.decodeStream(it)} ?: error("No attribution")
            require(original.width in 80..2000&&original.height in 8..350&&original.width>original.height*3)
            original
        }.getOrNull()}
    }
    CompositionLocalProvider(LocalTranslationEnabled provides (enabled&&badge!=null),LocalTranslationBadge provides badge,LocalTranslationGeneration provides generation,LocalTranslationRetry provides onRetry){content(badge!=null)}
}
@Composable
internal fun rememberNewsText(text:String,source:String,target:String,original:Boolean=false):NewsText {
    val context=LocalContext.current
    val enabled=LocalTranslationEnabled.current&&!original
    val generation=LocalTranslationGeneration.current
    val shouldTranslate=enabled&&NewsLanguageRules.needsTranslation(NewsField(text,source),target)
    var state by remember(text,source,target,shouldTranslate,generation){mutableStateOf(NewsText(text,loading=shouldTranslate))}
    LaunchedEffect(text,source,target,shouldTranslate,generation){
        if(!shouldTranslate)return@LaunchedEffect
        try{
            val translated=NewsTranslationCache.translate(context.applicationContext,text,source,target)
            state=NewsText(translated,translated=translated!=text)
        }catch(e:CancellationException){throw e}
        catch(e:Exception){
            state=NewsText(text,failed=true)
            // One bounded retry after the model cooldown, while the article is visible.
            delay(35_000)
            try{
                state=NewsText(text,loading=true)
                val translated=NewsTranslationCache.translate(context.applicationContext,text,source,target)
                state=NewsText(translated,translated=translated!=text)
            }catch(cancel:CancellationException){throw cancel}
            catch(failure:Exception){state=NewsText(text,failed=true)}
        }
    }
    return state
}
@Composable
internal fun TranslationAttribution(text:NewsText,secondary:Color=MaterialTheme.colorScheme.onSurfaceVariant) {
    val badge=LocalTranslationBadge.current
    when {
        text.translated&&badge!=null->Box(
            Modifier.width(158.dp).background(Color.White).padding(horizontal=2.dp,vertical=1.dp)
        ){
            // Preserve the complete official mark, its original proportions and contrast.
            // No oversized banner, recolouring, transparency or cropping.
            Image(badge.asImageBitmap(),contentDescription="Powered by Google Translate",
                modifier=Modifier.fillMaxWidth().aspectRatio(badge.width.toFloat()/badge.height),
                contentScale=ContentScale.Fit)
        }
        text.loading->Text(tr("Preparing translation · Wi-Fi may be required"),fontSize=11.sp,lineHeight=14.sp,color=secondary)
        text.failed->Text(tr("Translation unavailable · original text shown"),fontSize=11.sp,lineHeight=14.sp,color=secondary)
    }
}
@Composable
internal fun NewsTranslationSettings(enabled:Boolean,available:Boolean,onEnabled:(Boolean)->Unit,onClear:()->Unit,onLink:(String)->Unit) {
    var consent by remember{mutableStateOf(false)}
    val context=LocalContext.current
    val scope=rememberCoroutineScope()
    val language=LocalAppLanguage.current
    var testing by remember(language){mutableStateOf(false)}
    var diagnostic by remember(language){mutableStateOf("")}
    LaunchedEffect(language,enabled,available){testing=false;diagnostic=""}
    Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
        Row(verticalAlignment=Alignment.CenterVertically){
            Text(tr("Translate news automatically"),Modifier.weight(1f),fontSize=14.sp)
            Switch(checked=enabled&&available,enabled=available,onCheckedChange={if(it)consent=true else onEnabled(false)})
        }
        Text(if(!available)"Translation attribution asset unavailable in this build. Published text is retained." else "Optional on-device Google Translate. First use may download language models over Wi-Fi. Google ML Kit processes diagnostics and usage metrics.",fontSize=12.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
        if(enabled&&available){
            TranslationRetryButton()
            val target=if(language=="en")"it" else language
            TextButton(enabled=!testing,onClick={
                testing=true;diagnostic=AppStrings.text("Preparing language model",language)
                scope.launch{
                    try{
                        val sample="The football team is preparing for the next match."
                        val result=NewsTranslationCache.translate(context.applicationContext,sample,"en",target,diagnostic=true,onStage={stage->
                            scope.launch{diagnostic=AppStrings.text(stage,language)}
                        })
                        diagnostic=if(result==sample)AppStrings.text("Test returned unchanged text",language) else AppStrings.text("Translation test result",language)+": "+result
                    }catch(cancel:CancellationException){throw cancel}
                    catch(e:Exception){
                        val cause=e as? MlKitException ?: e.cause as? MlKitException
                        diagnostic=AppStrings.text("Translation test failed",language)+": "+(cause?.let{"ML Kit "+it.errorCode}?:e.message.orEmpty().take(120))
                    }finally{testing=false}
                }
            }){Text(tr("Test translation engine"))}
            if(testing)LinearProgressIndicator(Modifier.fillMaxWidth())
            if(diagnostic.isNotBlank())Text(diagnostic,fontSize=12.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
        }
        TextButton(onClick=onClear){Text(tr("Clear saved translations"))}
        TextButton(onClick={onLink("https://developers.google.com/ml-kit/android-data-disclosure")}){Text(tr("Translation privacy information"))}
        TextButton(onClick={onLink("https://cloud.google.com/translate")}){Text("Google Translate information")}
        Text("THIS SERVICE MAY CONTAIN TRANSLATIONS POWERED BY GOOGLE. GOOGLE DISCLAIMS ALL WARRANTIES RELATED TO THE TRANSLATIONS, EXPRESS OR IMPLIED, INCLUDING ANY WARRANTIES OF ACCURACY, RELIABILITY, AND ANY IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.",fontSize=10.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
    }
    if(consent)NewsTranslationConsentDialog(onAccept={consent=false;onEnabled(true)},onDecline={consent=false})
}
@Composable
internal fun NewsTranslationConsentDialog(onAccept:()->Unit,onDecline:()->Unit){
    AlertDialog(onDismissRequest=onDecline,title={Text(tr("Enable Google Translate?"))},text={Text("News text is translated on your device. Language models may be downloaded over Wi-Fi. The Google ML Kit SDK can collect diagnostics and usage information, including configured translation languages. Translations can be inaccurate. You can turn translation off and clear cached text in More → Local data.")},
        confirmButton={TextButton(onClick=onAccept){Text(tr("Translate with Google"))}},
        dismissButton={TextButton(onClick=onDecline){Text(tr("Not now"))}})
}
