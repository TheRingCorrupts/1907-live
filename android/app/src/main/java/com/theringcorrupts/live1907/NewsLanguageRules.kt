package com.theringcorrupts.live1907

internal data class NewsField(val text:String,val language:String)
internal object NewsLanguageRules {
    // Editorial fields have known EN/IT provenance, independently for headline and summary.
    // RSS duplicates retain the declared publisher edition instead of guessing from player names.
    fun field(en:String,it:String,target:String,originalLanguage:String,editorial:Boolean,original:Boolean=false):NewsField {
        val english=en.trim()
        val italian=it.trim()
        if(english.isBlank()&&italian.isBlank())return NewsField("",originalLanguage)
        if(english.isNotBlank()&&italian.isNotBlank()&&english!=italian){
            val chosen=if(original)originalLanguage else if(target=="it")"it" else "en"
            return if(chosen=="it")NewsField(italian,"it")else NewsField(english,"en")
        }
        if(english.isNotBlank()&&italian.isNotBlank())return NewsField(english,originalLanguage)
        if(italian.isNotBlank())return NewsField(italian,"it")
        return NewsField(english,if(editorial)"en" else originalLanguage)
    }
    fun needsTranslation(field:NewsField,target:String)=field.language!=target&&field.language in NewsRules.languages&&target in NewsRules.languages&&field.text.length in 4..4000
}
