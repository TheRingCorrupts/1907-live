// Private, coverage-bounded career aggregation. Never publishes candidate data.
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
const fields=["appearances","starts","minutes","goals","assists","xg","xa","saves","clearances","interceptions","touches","chancesCreated","cleanSheets","ratingSum","ratedMatches"];
const coachFields=["matches","wins","draws","losses","goalsFor","goalsAgainst","cleanSheets"];
const key=s=>String(s??"").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]/g,"");
function combine(records){
  if(!Array.isArray(records)||!records.length)throw Error("no coverage records");
  const team=records[0].teamId, scopes=new Set(),matches=new Set(),players=new Map(),coaches=new Map(),coverage=[];
  const validNumber=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
  for(const record of records){
    const scope=record.season+"|"+record.competition;
    if(record.schema!==1||record.provider!=="PitchAPI"||record.teamId!==team||!/^t_[A-Za-z0-9_-]+$/.test(team)||!/^\d{4}\/\d{4}$/.test(record.season)||!["Serie A","Champions League"].includes(record.competition)||scopes.has(scope)||!Array.isArray(record.verifiedMatchIds)||!Array.isArray(record.players)||record.verifiedMatchIds.length!==record.coveredMatches)throw Error("invalid or duplicate coverage scope");
    scopes.add(scope);
    for(const mid of record.verifiedMatchIds){if(!/^m_[A-Za-z0-9_-]+$/.test(mid)||matches.has(mid))throw Error("duplicate or invalid match across scopes");matches.add(mid);}
    const complete=record.complete===true&&record.participationVerified===true&&record.expectedMatches===record.coveredMatches;
    coverage.push({season:record.season,competition:record.competition,expected:record.expectedMatches,covered:record.coveredMatches,complete,coachesComplete:record.coaching?.coverageStatus==="complete"});
    const seen=new Set();
    for(const p of record.players){
      if(!/^p_[A-Za-z0-9_-]+$/.test(p.id)||typeof p.name!=="string"||seen.has(p.id))throw Error("invalid or duplicate player");
      seen.add(p.id);
      let out=players.get(p.id);
      if(!out){out={id:p.id,name:p.name,...Object.fromEntries(fields.map(k=>[k,0])),scopes:[]};players.set(p.id,out);}
      out.scopes.push(scope);
      for(const field of fields){const v=p[field];out[field]=out[field]===null||!validNumber(v)||!complete?null:out[field]+v;}
    }
    const coachSeen=new Set();
    for(const c of record.coaching?.coaches??[]){
      const k=key(c.name);
      if(!k||coachSeen.has(k)||!coachFields.every(f=>validNumber(c[f]))||c.matches!==c.wins+c.draws+c.losses)throw Error("invalid coach record");
      coachSeen.add(k);
      let out=coaches.get(k);
      if(!out){out={name:c.name,...Object.fromEntries(coachFields.map(f=>[f,0])),formations:{},leagueMatches:0,leaguePoints:0};coaches.set(k,out);}
      for(const field of coachFields)out[field]+=c[field];
      for(const [formation,count] of Object.entries(c.formations??{}))if(/^\d(?:-\d){1,4}$/.test(formation)&&validNumber(count))out.formations[formation]=(out.formations[formation]??0)+count;
      if(record.competition==="Serie A"){out.leagueMatches+=c.matches;out.leaguePoints+=3*c.wins+c.draws;}
    }
  }
  const complete=coverage.every(c=>c.complete),coachesComplete=complete&&coverage.every(c=>c.coachesComplete);
  const playerResults=[...players.values()].map(({ratingSum,ratedMatches,...p})=>({...p,...(!complete?Object.fromEntries(fields.filter(k=>!["ratingSum","ratedMatches"].includes(k)).map(k=>[k,null])):{}),ratedMatches:complete?ratedMatches:null,averageRating:complete&&ratedMatches>0&&ratingSum!==null?Math.round(ratingSum/ratedMatches*100)/100:null}));
  return {schema:1,provider:"PitchAPI",teamId:team,historyLabel:"Available Como records only; not full career or all club history",coverage,coveredMatches:matches.size,completeForListedScopes:complete,coachesComplete,players:playerResults,coaches:coachesComplete?[...coaches.values()].map(c=>({...c,winRate:c.matches?Math.round(c.wins/c.matches*1000)/10:null,pointsPerLeagueMatch:c.leagueMatches?Math.round(c.leaguePoints/c.leagueMatches*100)/100:null})):[]};
}
function selfTest(){
 const assert=v=>{if(!v)throw Error("career aggregation test failed");};
 const fail=fn=>{let failed=false;try{fn()}catch{failed=true}assert(failed)};
 const player={id:"p_1",name:"Test",...Object.fromEntries(fields.map(k=>[k,0])),appearances:1,starts:1,minutes:90,goals:1,ratingSum:7,ratedMatches:1};
 const coach={name:"Coach",matches:1,wins:1,draws:0,losses:0,goalsFor:1,goalsAgainst:0,cleanSheets:1,formations:{"4-3-3":1}};
 const a={schema:1,provider:"PitchAPI",teamId:"t_a",season:"2025/2026",competition:"Serie A",complete:true,participationVerified:true,expectedMatches:1,coveredMatches:1,verifiedMatchIds:["m_a"],players:[player],coaching:{coverageStatus:"complete",coaches:[coach]}};
 const b={...a,season:"2026/2027",competition:"Champions League",verifiedMatchIds:["m_b"],players:[{...player,name:"Test alias",goals:2,ratingSum:9}]};
 const result=combine([a,b]);
 assert(result.players.length===1&&result.players[0].goals===3&&result.players[0].appearances===2);
 assert(result.players[0].averageRating===8);
 assert(result.coaches[0].matches===2&&result.coaches[0].pointsPerLeagueMatch===3);
 assert(combine([a,{...b,players:[{...player,goals:null}]}]).players[0].goals===null);
 assert(combine([a,{...b,complete:false}]).players[0].minutes===null);
 assert(!combine([a,{...b,coaching:{coverageStatus:"partial",coaches:[]}}]).coachesComplete);
 fail(()=>combine([a,a]));fail(()=>combine([a,{...b,verifiedMatchIds:["m_a"]}]));
 fail(()=>combine([a,{...b,teamId:"t_b"}]));return 9;
}
export { combine, selfTest };
async function run(){
 if(process.argv.includes("--self-test")){console.log(selfTest()+" career aggregation checks passed");return;}
 const files=process.argv.slice(2);if(!files.length)throw Error("provide private season candidate paths");
 const result=combine(await Promise.all(files.map(async f=>JSON.parse(await readFile(f,"utf8")))));
 console.log("COMBINED_COVERAGE "+JSON.stringify({coverage:result.coverage,coveredMatches:result.coveredMatches,completeForListedScopes:result.completeForListedScopes,players:result.players.length,coachesComplete:result.coachesComplete,coaches:result.coaches.length}));
 if(process.env.PITCH_PRIVATE_CAREER_PATH)await writeFile(process.env.PITCH_PRIVATE_CAREER_PATH,JSON.stringify(result,null,2)+"\n",{flag:"wx",mode:0o600});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run().catch(e=>{console.error(e.message);process.exitCode=1;});
