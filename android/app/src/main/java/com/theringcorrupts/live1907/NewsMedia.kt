package com.theringcorrupts.live1907

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.LruCache
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.URI
import java.net.URL
import java.net.HttpURLConnection

internal object NewsMediaRules {
    fun allowedImage(url:String,hosts:Set<String>):Boolean=runCatching{
        val uri=URI(url)
        uri.scheme=="https"&&uri.userInfo==null&&uri.port==-1&&uri.host?.lowercase(java.util.Locale.ROOT) in hosts&&!uri.path.orEmpty().endsWith(".svg",true)
    }.getOrDefault(false)
    fun permitted(rights:String,credit:String)=rights=="authorized"&&credit.isNotBlank()
}
private data class ApprovedImage(val url:String,val credit:String,val hosts:Set<String>)
private object NewsMediaCache {
    private val cache=object:LruCache<String,Bitmap>(16*1024*1024){override fun sizeOf(key:String,value:Bitmap)=value.byteCount}
    private val failures=LruCache<String,Long>(200)
    suspend fun load(context:Context,article:JSONObject):Pair<Bitmap,String>?=withContext(Dispatchers.IO){
        val url=article.newsField("imageURL")
        val credit=article.newsField("imageCredit")
        if(!NewsMediaRules.permitted(article.newsField("imageRights"),credit)||url.isBlank())return@withContext null
        val source=runCatching{
            val root=context.assets.open("news-sources.json").bufferedReader().use{JSONObject(it.readText())}
            val sources=root.getJSONArray("sources")
            (0 until sources.length()).mapNotNull{sources.optJSONObject(it)}.firstOrNull{it.optString("name")==article.newsField("publisher")}
        }.getOrNull() ?: return@withContext null
        val allowed=source.optJSONArray("imageHosts")?.let{a->(0 until a.length()).map{a.optString(it).lowercase(java.util.Locale.ROOT)}.toSet()}.orEmpty()
        if(!NewsMediaRules.allowedImage(url,allowed))return@withContext null
        cache.get(url)?.let{return@withContext it to credit}
        if((failures.get(url)?:0L)>System.currentTimeMillis())return@withContext null
        val image=runCatching{
            val conn=URL(url).openConnection() as HttpURLConnection
            try {
                conn.instanceFollowRedirects=false;conn.connectTimeout=8000;conn.readTimeout=10000
                conn.setRequestProperty("Accept","image/jpeg,image/png,image/webp")
                require(conn.responseCode in 200..299&&conn.contentType.orEmpty().startsWith("image/")&&conn.contentLengthLong<=6_000_000)
                val bytes=conn.inputStream.use{input->
                    val out=java.io.ByteArrayOutputStream();val buffer=ByteArray(8192)
                    while(true){val n=input.read(buffer);if(n<0)break;require(out.size()+n<=6_000_000);out.write(buffer,0,n)}
                    out.toByteArray()
                }
                val options=BitmapFactory.Options().apply{inJustDecodeBounds=true}
                BitmapFactory.decodeByteArray(bytes,0,bytes.size,options)
                require(options.outWidth in 1..16000&&options.outHeight in 1..16000)
                var sample=1
                while(maxOf(options.outWidth,options.outHeight)/sample>960)sample*=2
                val decoded=BitmapFactory.decodeByteArray(bytes,0,bytes.size,BitmapFactory.Options().apply{inSampleSize=sample}) ?: error("Invalid image")
                cache.put(url,decoded);decoded
            }finally{conn.disconnect()}
        }.getOrNull()
        if(image==null){failures.put(url,System.currentTimeMillis()+120000);null}else image to credit
    }
}
@Composable
internal fun NewsMedia(article:JSONObject,featured:Boolean,modifier:Modifier=Modifier) {
    val context=LocalContext.current
    val key=article.newsField("imageURL")+"|"+article.newsField("imageRights")+"|"+article.newsField("imageCredit")
    var image by remember(key){mutableStateOf<Pair<Bitmap,String>?>(null)}
    LaunchedEffect(key){
        val loaded=NewsMediaCache.load(context.applicationContext,article)
        image=loaded
    }
    val current=image
    if(current!=null)Column(modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(4.dp)){
        Image(current.first.asImageBitmap(),contentDescription="Article photograph",modifier=Modifier.fillMaxWidth().aspectRatio(if(featured)16f/9 else 4f/3),contentScale=ContentScale.Crop)
        Text("Photo: "+current.second,fontSize=10.sp,color=if(featured)HeritageTokens.onBlue else MaterialTheme.colorScheme.onSurfaceVariant)
    }else if(featured)Box(modifier.fillMaxWidth().height(104.dp).background(HeritageTokens.footer),contentAlignment=Alignment.CenterStart){
        Canvas(Modifier.matchParentSize()){
            for(i in -4..14){val x=i*size.width/10;drawLine(Color.White.copy(alpha=.07f),Offset(x,size.height),Offset(x+size.height*.7f,0f),strokeWidth=2.dp.toPx())}
        }
        Column(Modifier.padding(14.dp)){
            Text("1907+",fontSize=36.sp,fontWeight=FontWeight.Black,color=Color.White)
            Text("NEWS EDITION",fontSize=10.sp,fontWeight=FontWeight.Bold,color=HeritageTokens.onBlue)
        }
    }
}
