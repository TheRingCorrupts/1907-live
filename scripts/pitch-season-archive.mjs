// Completed league archive: preserve independently verified totals and scorer disputes.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
import {aggregate,validateLedger,coachTotals} from "./pitch-season-stats.mjs";
const hash=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
const fields=["appearances","starts","minutes","goals","assists","averageRating","ratingSum","ratedMatches","xg","xa","saves","clearances","interceptions","touches","chancesCreated","cleanSheets"];
function validateCompleted(record,ledger,now){
 if(!record||record.schema!==1||record.provider!=="PitchAPI"||record.competition!=="Serie A"||!/^\d{4}\/\d{4}$/.test(record.season)||record.complete!==true||record.participationVerified!==true||record.coveredMatches!==38||record.expectedMatches!==38||record.fixtureCoverage?.referenceCount!==38||record.fixtureCoverage?.matchedCount!==38||record.scorerAudit?.status!=="checked"||record.coaching?.coverageStatus!=="complete")throw Error("season not eligible for archive");
 const year=Number(record.season.slice(0,4)),end=Date.UTC(year+1,6,1),start=Date.UTC(year,6,1);
 if(record.season.slice(5)!==String(year+1)||!Number.isFinite(now)||now<end||!Number.isFinite(Date.parse(record.checkedAt))||Date.parse(record.checkedAt)<end||Date.parse(record.checkedAt)>now)throw Error("season closure not verified");
 validateLedger(ledger,record.season,record.teamId,"Serie A");
 if(ledger.entries.length!==38||ledger.entries.some(e=>Date.parse(e.fixture.time_utc)<start||Date.parse(e.fixture.time_utc)>=end||Date.parse(e.verifiedAt)>now))throw Error("archive ledger coverage invalid");
 const ids=ledger.entries.map(e=>e.fixture.id);
 if(!Array.isArray(record.verifiedMatchIds)||record.verifiedMatchIds.length!==38||new Set(record.verifiedMatchIds).size!==38||!ids.every(id=>record.verifiedMatchIds.includes(id)))throw Error("archive fixture identity mismatch");
 const matches=ledger.entries.map(e=>({...e.match,goalsAgainst:e.fixture.home_team.id===record.teamId?e.fixture.score_away:e.fixture.score_home}));
 const calculated=aggregate(ids,matches);
 const disputes=record.scorerAudit.disputedMetrics??[];
 if(!Array.isArray(disputes)||disputes.some(d=>!["goals","assists"].includes(d?.field)||!calculated.players.some(p=>p.id===d.playerId)))throw Error("archive scorer dispute invalid");
 const disputed=new Set(disputes.map(d=>d.playerId+"|"+d.field));
 if(!Array.isArray(record.players)||record.players.length!==calculated.players.length||new Set(record.players.map(p=>p.id)).size!==record.players.length)throw Error("archive player coverage invalid");
 for(const p of calculated.players){
  const stored=record.players.find(q=>q.id===p.id);
  if(!stored||fields.some(k=>{const expected=disputed.has(p.id+"|"+k)?null:p[k];return k==="ratingSum"&&typeof expected==="number"&&typeof stored[k]==="number"?Math.abs(expected-stored[k])>1e-8:expected!==stored[k];}))throw Error("archive player totals differ from ledger");
 }
 const coaches=coachTotals(matches,"SA",true);
 const coachFields=["matches","wins","draws","losses","goalsFor","goalsAgainst","cleanSheets"];
 if(coaches.coverageStatus!=="complete"||record.coaching.attributedMatches!==38||record.coaching.coaches?.length!==coaches.coaches.length||coaches.coaches.some(c=>{const s=record.coaching.coaches.find(x=>x.name===c.name);return !s||coachFields.some(k=>s[k]!==c[k]);}))throw Error("archive coaching coverage invalid");
 return true;
}
function freezeSeason(record,ledger,now){
 validateCompleted(record,ledger,now);
 // Preserve the full verified candidate including all withheld scorer metrics.
 const payload={schema:1,record:structuredClone(record),ledger:structuredClone(ledger)};
 return {...payload,sha256:hash(payload)};
}
function readFrozen(archive,now){
 if(!archive||archive.schema!==1||archive.sha256!==hash({schema:archive.schema,record:archive.record,ledger:archive.ledger}))throw Error("archive checksum mismatch");
 validateCompleted(archive.record,archive.ledger,now);
 return {record:structuredClone(archive.record),ledger:structuredClone(archive.ledger)};
}
function eligible(record,now){
 const year=Number(record?.season?.slice(0,4));
 return record?.competition==="Serie A"&&record.coveredMatches===38&&record.expectedMatches===38&&record.scorerAudit?.status==="checked"&&Number.isInteger(year)&&now>=Date.UTC(year+1,6,1);
}
function selfTest(){
 const season="2025/2026",teamId="t_a",now=Date.parse("2026-12-07T06:00:00Z");
 const entries=Array.from({length:38},(_,i)=>{
  const fixture={id:"m_"+i,status:"finished",time_utc:new Date(Date.UTC(2025,7,23+i*7)).toISOString(),home_team:{id:teamId},away_team:{id:"t_b"},score_home:1,score_away:0};
  const players=Array.from({length:11},(_,n)=>({id:"p_"+n,name:"Player "+n,started:true,minutes:90,goals:n===0?1:0,assists:0,rating:7,xg:null,xa:null,saves:null,clearances:null,interceptions:null,touches:null,chancesCreated:null}));
  return {fixture,verifiedAt:"2026-12-06T00:00:00Z",signature:[fixture.id,fixture.time_utc,teamId,"t_b",1,0].join("|"),match:{id:fixture.id,goalsAgainst:0,unresolvedBench:0,players,coach:{name:"Coach",goalsFor:1,goalsAgainst:0}}};
 });
 const ledger={schema:3,provider:"PitchAPI",competition:"Serie A",season,teamId,entries};
 const a=aggregate(entries.map(e=>e.fixture.id),entries.map(e=>e.match));
 const record={schema:1,provider:"PitchAPI",competition:"Serie A",season,teamId,checkedAt:"2026-12-06T00:00:00Z",...a,verifiedMatchIds:entries.map(e=>e.fixture.id),fixtureCoverage:{referenceCount:38,matchedCount:38},scorerAudit:{status:"checked",disputedMetrics:[{playerId:"p_0",field:"assists"}]},coaching:coachTotals(entries.map(e=>e.match),"SA",true)};
 record.players[0].assists=null;
 const frozen=freezeSeason(record,ledger,now);
 assert.equal(readFrozen(frozen,now).record.players[0].assists,null);
 assert.equal(readFrozen(frozen,now).record.players[0].cleanSheets,38);
 assert(eligible(record,now));assert(!eligible({...record,competition:"Champions League"},now));
 assert.throws(()=>freezeSeason({...record,coveredMatches:37},ledger,now));
 assert.throws(()=>freezeSeason(record,{...ledger,entries:entries.slice(1)},now));
 assert.throws(()=>freezeSeason(record,ledger,Date.parse("2026-06-30T00:00:00Z")));
 assert.throws(()=>freezeSeason({...record,scorerAudit:{status:"request_failed"}},ledger,now));
 assert.throws(()=>readFrozen({...frozen,sha256:"wrong"},now));
 const edited=structuredClone(record);edited.players[0].assists=0;
 assert.throws(()=>freezeSeason(edited,ledger,now));
 console.log("10 completed-season archive safeguards passed");
}
export {freezeSeason,readFrozen,eligible,selfTest};
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href&&process.argv.includes("--self-test"))selfTest();
