package com.theringcorrupts.live1907

internal object EditorialTranslations {
    fun lookup(english:String,credit:String,target:String,original:Boolean=false):NewsField? = when(target) {
        "fr" -> EditorialFrench.lookup(english,credit,target,original)
        "es" -> EditorialSpanish.lookup(english,credit,target,original)
        "de" -> EditorialGerman.lookup(english,credit,target,original)
        "id" -> EditorialIndonesian.lookup(english,credit,target,original)
        else -> null
    }
}
