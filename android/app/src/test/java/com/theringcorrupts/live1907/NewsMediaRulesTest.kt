package com.theringcorrupts.live1907
import org.junit.Assert.*
import org.junit.Test
class NewsMediaRulesTest {
    @Test fun exactPermissionAndCreditRequired(){
        assertFalse(NewsMediaRules.permitted("","Publisher"))
        assertFalse(NewsMediaRules.permitted("authorized",""))
        assertTrue(NewsMediaRules.permitted("authorized","Publisher"))
    }
    @Test fun exactHttpsHostOnly(){
        val hosts=setOf("www.tuttocalciocomo.it")
        assertTrue(NewsMediaRules.allowedImage("https://www.tuttocalciocomo.it/photo.jpg",hosts))
        assertFalse(NewsMediaRules.allowedImage("https://www.tuttocalciocomo.it.evil.example/photo.jpg",hosts))
        assertFalse(NewsMediaRules.allowedImage("https://user@www.tuttocalciocomo.it/photo.jpg",hosts))
        assertFalse(NewsMediaRules.allowedImage("http://www.tuttocalciocomo.it/photo.jpg",hosts))
        assertFalse(NewsMediaRules.allowedImage("https://www.tuttocalciocomo.it/photo.svg",hosts))
    }
}
