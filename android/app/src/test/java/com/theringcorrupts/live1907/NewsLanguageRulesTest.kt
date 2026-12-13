package com.theringcorrupts.live1907
import org.junit.Assert.*
import org.junit.Test
class NewsLanguageRulesTest {
    @Test fun missingItalianSummaryFallsBackToEnglish(){
        val field=NewsLanguageRules.field("An English summary","","it","it",true)
        assertEquals(NewsField("An English summary","en"),field)
        assertTrue(NewsLanguageRules.needsTranslation(field,"it"))
    }
    @Test fun italianOnlyFieldUsesItalian(){
        assertEquals(NewsField("Notizia italiana","it"),NewsLanguageRules.field("","Notizia italiana","fr","en",true))
    }
    @Test fun duplicateRssUsesPublisherEdition(){
        assertEquals(NewsField("Notizia italiana","it"),NewsLanguageRules.field("Notizia italiana","Notizia italiana","en","it",false))
    }
    @Test fun bilingualFieldsAndOriginalToggle(){
        assertEquals(NewsField("English title","en"),NewsLanguageRules.field("English title","Titolo italiano","de","it",true))
        assertEquals(NewsField("Titolo italiano","it"),NewsLanguageRules.field("English title","Titolo italiano","de","it",true,true))
    }
    @Test fun sixLanguageTargetsAndLongSummaries(){
        val field=NewsField("a".repeat(3000),"en")
        for(target in listOf("it","fr","es","de","id"))assertTrue(NewsLanguageRules.needsTranslation(field,target))
        assertFalse(NewsLanguageRules.needsTranslation(field,"en"))
    }
}
