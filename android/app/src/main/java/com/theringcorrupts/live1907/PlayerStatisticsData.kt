package com.theringcorrupts.live1907

import org.json.JSONObject
import java.time.Instant

private fun JSONObject.strValue(k:String)=if(isNull(k)) "" else optString(k)
private fun JSONObject.objectRows(k:String):List<JSONObject> = optJSONArray(k)?.let{a->(0 until a.length()).mapNotNull{a.optJSONObject(it)}}.orEmpty()
internal data class StatPerson(val name:String,val birth:String,val metrics:Map<String,Double?>)
internal data class StatScope(val id:String,val season:String,val competition:String,val covered:Int,val expected:Int,val complete:Boolean,val players:List<StatPerson>,val coaches:List<StatPerson>) {
    fun person(name:String,birth:String,coach:Boolean):Map<String,Double>? {
        if(!complete||covered<=0||(!coach&&birth.isBlank())) return null
        val candidate=(if(coach)coaches else players).filter{PlayerStatisticsRules.identity(it.name)==PlayerStatisticsRules.identity(name)&&(coach||it.birth==birth)}.singleOrNull() ?: return null
        return PlayerStatisticsRules.checked(candidate.metrics,covered,coach)
    }
}
internal data class StatSnapshot(val updated:Instant,val scopes:List<StatScope>) {
    fun preservesCoverage(old:StatSnapshot?):Boolean {
        if(old==null)return true
        if(updated.isBefore(old.updated))return false
        return old.scopes.filter{it.complete&&it.covered>0}.all{previous->
            val next=scopes.singleOrNull{it.id==previous.id}
            next!=null&&next.complete&&next.covered>=previous.covered
        }
    }
    companion object {
        private fun exactCount(value:Any?):Int {
            val n=(value as? Number)?.toDouble() ?: error("Missing count")
            require(n.isFinite()&&n in 0.0..10000.0&&n==n.toInt().toDouble())
            return n.toInt()
        }
        fun parse(root:JSONObject,now:Instant=Instant.now()):StatSnapshot?=runCatching {
            require(root.optInt("schema")==1)
            val updated=Instant.parse(root.strValue("updated"));require(!updated.isAfter(now.plusSeconds(3600)))
            val rows=root.getJSONArray("scopes");require(rows.length() in 1..40)
            val scopes=(0 until rows.length()).map{i->
                val r=rows.getJSONObject(i);val id=r.strValue("id");val covered=exactCount(r.opt("covered"));val expected=exactCount(r.opt("expected"));val complete=r.opt("complete") as? Boolean ?: error("Invalid completeness")
                require(id.isNotBlank()&&id.length<=60&&covered>=0&&expected in covered..10000&&(!complete||covered==expected))
                fun people(key:String,max:Int):List<StatPerson> {
                    val arr=r.getJSONArray(key);require(arr.length()<=max)
                    return (0 until arr.length()).map{j->
                        val p=arr.getJSONObject(j);val name=p.strValue("name");val metrics=p.getJSONObject("metrics")
                        require(name.isNotBlank()&&name.length<=150&&metrics.length()<=100)
                        StatPerson(name,p.strValue("birthDate"),metrics.keys().asSequence().associateWith{k->(metrics.opt(k) as? Number)?.toDouble()})
                    }
                }
                StatScope(id,r.strValue("season"),r.strValue("competition"),covered,expected,complete,people("players",300),people("coaches",100))
            }
            require(scopes.map{it.id}.distinct().size==scopes.size)
            scopes.firstOrNull{it.id=="history"}?.let{h->
                val parts=scopes.filter{it.id!="history"}
                require(parts.isNotEmpty()&&h.covered==parts.sumOf{it.covered}&&h.expected==parts.sumOf{it.expected}&&(!h.complete||parts.all{it.complete}))
            }
            StatSnapshot(updated,scopes)
        }.getOrNull()
    }
}
internal data class LoadedStatistics(val snapshot:StatSnapshot,val cached:Boolean)
