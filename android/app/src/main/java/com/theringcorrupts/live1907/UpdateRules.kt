package com.theringcorrupts.live1907

internal data class UpdateRecord(val code:Int,val version:String,val url:String,val digest:String,val size:Long)
internal object UpdateRules {
    const val manifest="https://downloads.1907plus.com/android-update.json"
    fun url(code:Int)="https://downloads.1907plus.com/android/build-$code/1907-plus-android.apk"
    fun validDigest(value:String)=value.matches(Regex("[a-f0-9]{64}"))
    fun record(code:Double,version:String,url:String,digest:String,size:Double):UpdateRecord? {
        if(!code.isFinite()||code%1.0!=0.0||code<28||code>Int.MAX_VALUE) return null
        if(!version.matches(Regex("[0-9]+(\\.[0-9]+){1,4}(-alpha[0-9]+)?"))||version.length>50) return null
        if(url!=url(code.toInt())||!validDigest(digest)||!size.isFinite()||size%1.0!=0.0||size<1||size>150_000_000) return null
        return UpdateRecord(code.toInt(),version,url,digest,size.toLong())
    }
    fun failure(error:Throwable):String {
        val message=error.message.orEmpty()
        return when {
            error is java.net.UnknownHostException -> "Update server unreachable · check internet or DNS"
            error is java.net.SocketTimeoutException -> "Update check timed out · try again"
            error is javax.net.ssl.SSLException -> "Secure connection failed · check network and device date"
            Regex("HTTP (403|429)\\b").containsMatchIn(message) -> "Update server temporarily limited requests · try again later"
            Regex("HTTP 5[0-9]{2}\\b").containsMatchIn(message) -> "Update server unavailable · try again"
            Regex("HTTP [0-9]{3}\\b").containsMatchIn(message) -> "Update server returned "+Regex("HTTP [0-9]{3}").find(message)!!.value
            else -> "Could not check for updates · invalid response or connection error"
        }
    }
}
