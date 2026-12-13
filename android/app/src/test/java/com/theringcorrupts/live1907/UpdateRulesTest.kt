package com.theringcorrupts.live1907

import org.junit.Assert.*
import org.junit.Test

class UpdateRulesTest {
    private val digest="a".repeat(64)
    @Test fun onlyCanonicalSignedAsset(){
        val url=UpdateRules.url(29)
        assertNotNull(UpdateRules.record(29.0,"0.5.4.1-alpha01",url,digest,19000000.0))
        assertNull(UpdateRules.record(29.0,"0.5.4.1-alpha01",url.replace("build-29","build-28"),digest,19000000.0))
        assertNull(UpdateRules.record(29.0,"0.5.4.1-alpha01","https://example.com/app.apk",digest,19000000.0))
        assertNull(UpdateRules.record(29.0,"0.5.4.1-alpha01",url,"invalid",19000000.0))
        assertNull(UpdateRules.record(29.1,"0.5.4.1-alpha01",url,digest,19000000.0))
    }
    @Test fun onlyBrandedManifestAndMandatoryIntegrity(){
        val url=UpdateRules.url(29)
        assertEquals("https://downloads.1907plus.com/android-update.json",UpdateRules.manifest)
        assertEquals("https://downloads.1907plus.com/android/build-29/1907-plus-android.apk",url)
        for(bad in listOf(url+"?a=1",url+"#x",url.replace("https:","http:"),url.replace("downloads.1907plus.com","downloads.1907plus.com.example.com"),"https://github.com/TheRingCorrupts/1907-live/releases/download/android-build-29/1907-plus-android.apk"))
            assertNull(UpdateRules.record(29.0,"0.6.4.4-alpha01",bad,digest,85200000.0))
        assertNull(UpdateRules.record(27.0,"0.6.4.4-alpha01",UpdateRules.url(27),digest,85200000.0))
        for(size in listOf(0.0,-1.0,Double.NaN,150000001.0,1.5))
            assertNull(UpdateRules.record(29.0,"0.6.4.4-alpha01",url,digest,size))
        assertNull(UpdateRules.record(29.0,"0.6.4.4-alpha01",url,"",85200000.0))
    }
    @Test fun meaningfulErrors(){
        assertTrue(UpdateRules.failure(IllegalArgumentException("HTTP 429")).contains("limited"))
        assertTrue(UpdateRules.failure(java.net.SocketTimeoutException()).contains("timed out"))
        assertTrue(UpdateRules.failure(java.net.UnknownHostException()).contains("unreachable"))
    }
}
