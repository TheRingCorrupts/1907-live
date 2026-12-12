package com.theringcorrupts.live1907

import org.junit.Assert.*
import org.junit.Test

class UpdateRulesTest {
    private val digest="a".repeat(64)
    @Test fun onlyCanonicalSignedAsset(){
        val url=UpdateRules.url(16)
        assertNotNull(UpdateRules.record(16.0,"0.5.4.1-alpha01",url,digest,19000000.0))
        assertNull(UpdateRules.record(16.0,"0.5.4.1-alpha01",url.replace("build-16","build-15"),digest,19000000.0))
        assertNull(UpdateRules.record(16.0,"0.5.4.1-alpha01","https://example.com/app.apk",digest,19000000.0))
        assertNull(UpdateRules.record(16.0,"0.5.4.1-alpha01",url,"invalid",19000000.0))
        assertNull(UpdateRules.record(16.1,"0.5.4.1-alpha01",url,digest,19000000.0))
    }
    @Test fun meaningfulErrors(){
        assertTrue(UpdateRules.failure(IllegalArgumentException("HTTP 429")).contains("limited"))
        assertTrue(UpdateRules.failure(java.net.SocketTimeoutException()).contains("timed out"))
        assertTrue(UpdateRules.failure(java.net.UnknownHostException()).contains("unreachable"))
    }
}
