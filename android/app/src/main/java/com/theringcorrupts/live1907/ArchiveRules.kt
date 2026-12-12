package com.theringcorrupts.live1907

import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.text.Normalizer
import java.util.Locale

internal data class ArchiveIndex(val id:String,val category:String,val year:Int,val date:LocalDate?,val opponents:List<String>)
internal object ArchiveRules {
    private fun fold(text:String)=Normalizer.normalize(text.trim(),Normalizer.Form.NFD).replace(Regex("\\p{M}+"),"").lowercase(Locale.ROOT)
    fun anniversaries(entries:List<ArchiveIndex>,today:LocalDate)=entries.filter{it.year<today.year&&it.date?.month==today.month&&it.date?.dayOfMonth==today.dayOfMonth}.sortedBy{it.year}
    fun daily(entries:List<ArchiveIndex>,today:LocalDate):ArchiveIndex? {
        val excluded=anniversaries(entries,today).map{it.id}.toSet()
        val pool=entries.filter{it.id !in excluded&&it.year<=today.year&&(it.date==null||!it.date.isAfter(today))}.sortedWith(compareBy({it.year},{it.date},{it.id}))
        if(pool.isEmpty())return null
        val days=ChronoUnit.DAYS.between(LocalDate.of(2000,1,1),today)
        return pool[Math.floorMod(days,pool.size.toLong()).toInt()]
    }
    fun related(entries:List<ArchiveIndex>,opponent:String,women:Boolean)=entries.filter{(it.category=="women")==women&&it.opponents.any{o->fold(o)==fold(opponent)}}.sortedByDescending{it.year}
    fun matches(query:String,vararg fields:String)=fold(query).split(Regex("\\s+")).filter{it.isNotBlank()}.all{word->fields.any{fold(it).contains(word)}}
}
