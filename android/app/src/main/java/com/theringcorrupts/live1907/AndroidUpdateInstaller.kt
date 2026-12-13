package com.theringcorrupts.live1907

import android.app.DownloadManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import androidx.core.content.FileProvider
import androidx.compose.runtime.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

// Explicitly requested signed release only. Android still owns installation consent.
internal class AndroidUpdateInstaller(private val context:Context,private val installed:Int) {
    private val prefs=context.getSharedPreferences("signed-update-v3",Context.MODE_PRIVATE)
    private val manager=context.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
    private var id=prefs.getLong("id",-1)
    private var code=prefs.getInt("code",0)
    private var digest=prefs.getString("digest",null)
    private var expectedSize=prefs.getLong("size",-1)
    private var offered=prefs.getBoolean("offered",false)
    private var permissionPending=prefs.getBoolean("permissionPending",false)
    var status by mutableStateOf("")
        private set
    var busy by mutableStateOf(id>=0 && code>installed && !offered)
        private set
    var ready by mutableStateOf(id>=0 && code>installed && offered)
        private set
    private fun file():File?=context.getExternalFilesDir("updates")?.let{File(it,"1907-plus-$code.apk")}
    init {
        if(id>=0 && code<=installed) discard()
    }
    fun discard() {
        if(id>=0) runCatching{manager.remove(id)}
        runCatching{file()?.delete()}
        prefs.edit().clear().apply()
        id=-1;code=0;digest=null;expectedSize=-1;offered=false;permissionPending=false;busy=false;ready=false;status=""
    }
    fun start(update:SharedBackend.Update) {
        if(busy||update.development||update.versionCode<=installed) return
        val expected=UpdateRules.url(update.versionCode)
        if(update.url!=expected) {status="Untrusted update address";return}
        val requiredDigest=update.sha256?.takeIf{UpdateRules.validDigest(it)}
        val requiredSize=update.size?.takeIf{it in 1..150_000_000L}
        if(requiredDigest==null||requiredSize==null) {status="Missing or invalid update integrity information";return}
        discard()
        code=update.versionCode
        digest=requiredDigest
        expectedSize=requiredSize
        try {
            val destination=file() ?: error("Storage unavailable")
            if(destination.exists()&&!destination.delete()) error("Old download cannot be removed")
            val request=DownloadManager.Request(Uri.parse(expected))
                .setTitle("1907 Plus · "+update.versionName)
                .setDescription("Signed application update")
                .setMimeType("application/vnd.android.package-archive")
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                .setDestinationInExternalFilesDir(context,"updates",destination.name)
            id=manager.enqueue(request)
            prefs.edit().putLong("id",id).putInt("code",code).putBoolean("offered",false).putString("digest",digest).putLong("size",expectedSize).apply()
            busy=true;status="Downloading signed update…"
        } catch(e:Exception) {discard();status="Could not start download"}
    }
    private data class DownloadState(val status:Int,val bytes:Long,val total:Long)
    private suspend fun downloadState():DownloadState?=withContext(Dispatchers.IO){
        manager.query(DownloadManager.Query().setFilterById(id))?.use{c->
            if(!c.moveToFirst()) null else DownloadState(c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS)),
                c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR)),
                c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES)))
        }
    }
    private suspend fun verified():File?=withContext(Dispatchers.IO) {
        runCatching {
            val f=file() ?: return@runCatching null
            if(!f.isFile||expectedSize !in 1..150_000_000L||f.length()!=expectedSize) return@runCatching null
            val expected=digest?.takeIf{UpdateRules.validDigest(it)} ?: return@runCatching null
            run {
                val md=java.security.MessageDigest.getInstance("SHA-256")
                f.inputStream().use{input->
                    val buffer=ByteArray(32768)
                    while(true){val n=input.read(buffer);if(n<0)break;md.update(buffer,0,n)}
                }
                val actual=md.digest().joinToString(""){byte->"%02x".format(byte.toInt() and 255)}
                if(actual!=expected)return@runCatching null
            }
            val pm=context.packageManager
            val flag=PackageManager.GET_SIGNING_CERTIFICATES
            val apk=pm.getPackageArchiveInfo(f.absolutePath,flag) ?: return@runCatching null
            val current=pm.getPackageInfo(context.packageName,flag)
            val a=apk.signingInfo?.apkContentsSigners?.toSet().orEmpty()
            val b=current.signingInfo?.apkContentsSigners?.toSet().orEmpty()
            if(apk.packageName!=context.packageName||apk.longVersionCode!=code.toLong()||code<=installed||a.isEmpty()||a!=b) null else f
        }.getOrNull()
    }
    suspend fun observe(openPermission:(Intent)->Unit) {
        if(id<0||offered||permissionPending) return
        val state=try{downloadState()}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){null}
        if(state==null||state.status==DownloadManager.STATUS_FAILED) {discard();status="Download failed. Check connection and try again.";return}
        if(state.status==DownloadManager.STATUS_SUCCESSFUL) {
            busy=true;status="Verifying APK package, version and signing certificate…"
            val f=verified()
            if(f==null){discard();status="Update verification failed. APK was rejected.";return}
            offered=true;prefs.edit().putBoolean("offered",true).apply()
            busy=false;ready=true
            install(openPermission)
        } else {
            busy=true
            status=if(state.total>0) "Downloading update · "+((state.bytes.coerceIn(0,state.total)*100)/state.total)+"%" else "Downloading signed update…"
        }
    }
    suspend fun install(openPermission:(Intent)->Unit) {
        if(!ready||busy) return
        // A restored permission request may no longer have an activity result. Explicit retry is safe.
        if(permissionPending){permissionPending=false;prefs.edit().remove("permissionPending").apply()}
        busy=true
        val f=try{verified()}finally{busy=false}
        if(f==null){discard();status="Update verification failed. Download again.";return}
        if(!context.packageManager.canRequestPackageInstalls()) {
            permissionPending=true
            prefs.edit().putBoolean("permissionPending",true).apply()
            status="Allow installs from 1907 Plus once, then return to finish."
            try {openPermission(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+context.packageName)))}
            catch(e:Exception){permissionPending=false;prefs.edit().remove("permissionPending").apply();status="Could not open installation permission settings"}
        } else launchInstaller(f)
    }
    suspend fun onPermissionReturn() {
        if(!permissionPending) return
        permissionPending=false
        prefs.edit().remove("permissionPending").apply()
        if(!context.packageManager.canRequestPackageInstalls()){status="Installation permission not granted. Tap Install update to retry.";return}
        busy=true
        val f=try{verified()}finally{busy=false}
        if(f==null){discard();status="Update verification failed. Download again.";return}
        launchInstaller(f)
    }
    private fun launchInstaller(f:File) {
        try {
            val uri=FileProvider.getUriForFile(context,context.packageName+".updates",f)
            context.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri,"application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
            status="APK verified. Confirm Android's installation prompt."
        } catch(e:Exception){status="Could not open Android installer. Tap Install update to retry."}
    }
}
