// Single-writer refresh job. Public snapshot is written only after all scopes pass.
// No provider payloads, private IDs, or credentials are logged.
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { project } from "./pitch-stats-snapshot.mjs";
import { recoverHistoricalIdentity } from "./pitch-historical-identity.mjs";
import { audit,requireCleanAudit } from "./statistics-accuracy-audit.mjs";
import { freezeSeason,readFrozen,eligible as archiveEligible } from "./pitch-season-archive.mjs";
const scopes=[["2025/2026","SA"],["2026/2027","SA"],["2026/2027","CL"]];
const current="2026-2027-SA";
// The official roster is refreshed independently. Accept only unique, corroborated
// name/shirt candidates; retain ID history and quarantine conflicting identities.
const normalized=s=>String(s??"").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
function reconcileIdentity(identity,roster,priorRegistry=[]){
 const candidates=identity?.referenceIdentityCandidates;
 if(!Array.isArray(candidates)||!Array.isArray(priorRegistry)||!Array.isArray(roster?.men))throw Error("invalid identity inputs");
 const registry=new Map();
 for(const p of priorRegistry){
  if(!/^p_[A-Za-z0-9_-]+$/.test(p?.playerId??"")||!normalized(p.rosterName)||registry.has(p.playerId))throw Error("invalid identity registry");
  registry.set(p.playerId,p);
 }
 const accepted=[], quarantined=[];
 for(const p of candidates){
  const entries=roster.men.filter(x=>normalized(x.name)===normalized(p.rosterName));
  const entry=entries.length===1?entries[0]:null;
  const previous=registry.get(p.playerId);
  const conflict=[...registry.values()].some(x=>x.playerId!==p.playerId&&normalized(x.rosterName)===normalized(p.rosterName)&&(!x.birthDate||!p.birthDate||x.birthDate===p.birthDate));
  let official=false;
  try{const u=new URL(entry?.profile?.sourceURL);official=u.protocol==="https:"&&["comofootball.com","www.comofootball.com"].includes(u.hostname)&&!u.username&&!u.password&&!u.port&&/^\/(?:en\/)?player\/[^/]+\/?$/.test(u.pathname);}catch{}
  const valid=entry&&official&&["candidate_reference_name_and_number","candidate_reference_historical_match"].includes(p.identityStatus)&&/^p_[A-Za-z0-9_-]+$/.test(p.playerId)&&
   (p.birthDate??null)===(entry.profile?.birthDate??null)&&Number.isInteger(entry.number)&&entry.number>=1&&entry.number<=99&&
   candidates.filter(x=>x.playerId===p.playerId||normalized(x.rosterName)===normalized(p.rosterName)).length===1;
  if(!valid||conflict||(previous&&(normalized(previous.rosterName)!==normalized(p.rosterName)||(previous.birthDate&&p.birthDate&&previous.birthDate!==p.birthDate)))){quarantined.push(p.rosterName);continue;}
  registry.set(p.playerId,{playerId:p.playerId,rosterName:p.rosterName,birthDate:p.birthDate??previous?.birthDate??null});
  accepted.push(p);
 }
 if(!accepted.length)throw Error("no unambiguous player identities");
 return {identity:{...identity,referenceIdentityCandidates:accepted},registry:[...registry.values()],quarantined};
}
const slug=(season,competition)=>season.replace("/","-")+"-"+competition;
function publishable(snapshot){
 return snapshot?.schema===1&&snapshot.scopes?.length===4&&snapshot.scopes.every(s=>s.complete===true&&s.covered===s.expected&&s.covered>0&&Array.isArray(s.players)&&s.players.length>0&&Array.isArray(s.coaches)&&s.coaches.length>0);
}
function refreshIdentity(state,rosterHash,now,playerIDs){
 return !state?.identity||state.rosterHash!==rosterHash||!Number.isFinite(Date.parse(state.identityCheckedAt))||now-Date.parse(state.identityCheckedAt)>7*86400000||now<Date.parse(state.identityCheckedAt)||(playerIDs??[]).some(id=>!state.identity.players?.some(p=>p.id===id));
}
function selfTest(){
 const assert=x=>{if(!x)throw Error("refresh test failed");};
 const snapshot={schema:1,scopes:Array.from({length:4},()=>({complete:true,covered:1,expected:1,players:[{}],coaches:[{}]}))};
 assert(publishable(snapshot));assert(!publishable({...snapshot,scopes:snapshot.scopes.slice(1)}));
 assert(!publishable({...snapshot,scopes:[...snapshot.scopes.slice(1),{...snapshot.scopes[0],complete:false}]}));
 assert(!publishable({...snapshot,scopes:[...snapshot.scopes.slice(1),{...snapshot.scopes[0],coaches:[]}]}));
 const state={identity:{players:[{id:"p_1"}]},rosterHash:"a",identityCheckedAt:"2026-12-01T00:00:00Z"};
 const now=Date.parse("2026-12-06T00:00:00Z");
 assert(!refreshIdentity(state,"a",now,["p_1"]));assert(refreshIdentity(state,"a",now,["p_2"]));assert(refreshIdentity(state,"b",now));assert(refreshIdentity(state,"a",now+8*86400000));
 const candidate={playerId:"p_1",rosterName:"Example Player",birthDate:"2000-01-01",identityStatus:"candidate_reference_name_and_number"};
 const player={name:"Example Player",number:10,profile:{birthDate:"2000-01-01",sourceURL:"https://comofootball.com/en/player/example-player/"}};
 const identity={referenceIdentityCandidates:[candidate]};
 const first=reconcileIdentity(identity,{men:[player]});
 assert(first.registry.length===1&&first.identity.referenceIdentityCandidates.length===1);
 const signing={...candidate,playerId:"p_2",rosterName:"New Signing",birthDate:null};
 const newPlayer={...player,name:"New Signing",number:11,profile:{sourceURL:"https://comofootball.com/en/player/new-signing/"}};
 const second=reconcileIdentity({referenceIdentityCandidates:[signing]},{men:[newPlayer]},first.registry);
 assert(second.registry.length===2&&second.identity.referenceIdentityCandidates.length===1);
 const returned=reconcileIdentity(identity,{men:[{...player,number:12}]},second.registry);
 assert(returned.registry.length===2&&returned.identity.referenceIdentityCandidates[0].playerId==="p_1");
 const clash={...candidate,playerId:"p_3"};
 const third=reconcileIdentity({referenceIdentityCandidates:[clash,signing]},{men:[player,newPlayer]},second.registry);
 assert(third.quarantined.length===1&&third.identity.referenceIdentityCandidates[0].playerId==="p_2");
 let rejected=false;try{reconcileIdentity(identity,{men:[{...player,profile:{...player.profile,sourceURL:"https://example.com/player/"}}]})}catch{rejected=true}assert(rejected);
 return 13;
}
function kvClient(){
 const account=process.env.CF_ACCOUNT_ID, namespace=process.env.CF_PLAYER_STATS_NAMESPACE_ID, token=process.env.CF_PLAYER_STATS_TOKEN;
 if(!/^[a-f0-9]{32}$/i.test(account??"")||!/^[a-f0-9]{32}$/i.test(namespace??"")||!token)throw Error("Cloudflare KV credentials not configured");
 const base="https://api.cloudflare.com/client/v4/accounts/"+account+"/storage/kv/namespaces/"+namespace+"/values/";
 return async (key,value)=>{
  const response=await fetch(base+encodeURIComponent(key),{method:value===undefined?"GET":"PUT",headers:{Authorization:"Bearer "+token,...(value===undefined?{}:{"Content-Type":"application/octet-stream"})},body:value===undefined?undefined:JSON.stringify(value),redirect:"error",signal:AbortSignal.timeout(20000)});
  if(response.status===404&&value===undefined)return null;
  if(!response.ok)throw Error("Cloudflare KV HTTP "+response.status);
  const result=await response.json();
  if(value!==undefined&&result.success!==true)throw Error("Cloudflare KV write not confirmed");
  return result;
 };
}
async function collect(season,competition,path,output,identity){
 const script=fileURLToPath(new URL("./pitch-season-stats.mjs",import.meta.url));
 const env={...process.env,PITCH_COMPETITION:competition,PITCH_PRIVATE_LEDGER_PATH:path,PITCH_FORCE_IDENTITY:identity?"true":"false",PITCH_SKIP_IDENTITY:identity?"false":"true"};
 // Do not pass the Cloudflare token to the collector subprocess.
 delete env.CF_PLAYER_STATS_TOKEN;
 // Capture only fixed diagnostic messages; never print raw provider output.
 let code,reason;
 for(let attempt=0;attempt<2;attempt++){
  ({code,reason}=await new Promise((resolve,reject)=>{
   const child=spawn(process.execPath,[script,season,output],{env,stdio:["ignore","pipe","pipe"]});
   let out="",err="";
   child.stdout.on("data",chunk=>{out=(out+chunk.toString()).slice(-100000);});
   child.stderr.on("data",chunk=>{err=(err+chunk.toString()).slice(-4000);});
   child.on("error",()=>reject(Error("collector could not start")));
   child.on("close",code=>{
    const allowed=err.split("\n").map(s=>s.trim()).find(s=>/^(provider HTTP [0-9]{3}|independent football data HTTP [0-9]{3}|invalid provider envelope|fetch failed|private ledger invalid or unreadable; refusing to overwrite|independent fixtures unavailable|independent season mismatch|fixture score disagreement|no independently matching completed fixtures)$/.test(s));
    const plan=out.split("\n").find(s=>s.startsWith("INCREMENTAL_PLAN "));
    if(plan)try{const p=JSON.parse(plan.slice(17));if(Number.isInteger(p.cachedMatches)&&Number.isInteger(p.matchesToFetch))console.log("REFRESH_PLAN "+JSON.stringify({season,competition,cachedMatches:p.cachedMatches,matchesToFetch:p.matchesToFetch}));}catch{}
    resolve({code,reason:allowed??"unclassified collector failure"});
   });
  }));
  if(code===0)break;
  console.log("COLLECTOR_FAILURE "+JSON.stringify({season,competition,code,reason,attempt:attempt+1}));
  if(attempt===0&&/HTTP (429|500|502|503|504)$|^fetch failed$/.test(reason)){
   // Respect provider limits and allow a fresh rate-limit window.
   await sleep(reason.endsWith("429")?65000:5000);
   continue;
  }
  throw Error("collector failed for "+season+" "+competition+": "+reason+" (exit "+code+")");
 }
 if(code!==0)throw Error("collector retry exhausted");
 return JSON.parse(await readFile(output,"utf8"));
}
async function run(){
 if(process.argv.includes("--self-test")){console.log(selfTest()+" refresh guard checks passed");return;}
 const stage=process.argv.includes("--stage");
 if(!stage&&process.env.PLAYER_STATS_PUBLISH_ENABLED!=="true")throw Error("publication is disabled");
 const kv=kvClient(), work=await mkdtemp(join(tmpdir(),"como-stats-"));
 try {
  const prior=await kv("como-statistics:state:v1");
  if(prior!==null&&(prior.schema!==1||!prior.ledgers||typeof prior.ledgers!=="object"))throw Error("private state invalid");
  const rosterText=await readFile(new URL("../data/club-rosters.json",import.meta.url),"utf8"), roster=JSON.parse(rosterText);
  const rosterHash=createHash("sha256").update(rosterText).digest("hex");
  let identity=prior?.identity??null, identityCheckedAt=prior?.identityCheckedAt??null;
  const records=[], ledgers={...(prior?.ledgers??{})}, archives={...(prior?.archives??{})};
  if(prior?.archives!=null&&(!prior.archives||typeof prior.archives!=="object"||Array.isArray(prior.archives)))throw Error("invalid archive registry");
  // Current league first: verify identities before the larger historical collection.
  for(const [season,competition] of [scopes[1],scopes[2],scopes[0]]){
   const id=slug(season,competition), path=join(work,id+".ledger.json");
   if(archives[id]){
    const frozen=readFrozen(archives[id],Date.now());
    if(frozen.record.season!==season||competition!=="SA"||id===current)throw Error("archived scope identity mismatch");
    records.push(frozen.record);ledgers[id]=frozen.ledger;
    console.log("REFRESH_FROZEN_SCOPE "+JSON.stringify({id,covered:frozen.record.coveredMatches,requests:0}));
    continue;
   }
   if(prior?.ledgers[id])await writeFile(path,JSON.stringify(prior.ledgers[id]),{flag:"wx",mode:0o600});
   let force=id===current&&refreshIdentity(prior,rosterHash,Date.now());
   let record=await collect(season,competition,path,join(work,id+".json"),force);
   if(id===current&&!force&&refreshIdentity(prior,rosterHash,Date.now(),record.players.map(p=>p.id))){
    force=true; record=await collect(season,competition,path,join(work,id+"-identity.json"),true);
   }
   if(id===current&&force){
    if(!record.referenceIdentityCandidates?.length)throw Error("identity refresh returned no matches");
    identity={teamId:record.teamId,players:record.players.map(p=>({id:p.id})),referenceIdentityCandidates:record.referenceIdentityCandidates};
    identityCheckedAt=new Date().toISOString();
   }
   if(!record.complete||!record.participationVerified||record.coaching?.coverageStatus!=="complete")throw Error("incomplete scope "+id+"; last published snapshot preserved");
   console.log("REFRESH_SCOPE "+JSON.stringify({id,covered:record.coveredMatches,expected:record.expectedMatches,players:record.players.length}));
   records.push(record);ledgers[id]=JSON.parse(await readFile(path,"utf8"));
   if(id!==current&&archiveEligible(record,Date.now())){
    archives[id]=freezeSeason(record,ledgers[id],Date.now());
    console.log("REFRESH_ARCHIVE_READY "+JSON.stringify({id,covered:record.coveredMatches}));
   }
  }
  const historical=recoverHistoricalIdentity(identity,ledgers,roster);
  console.log("HISTORICAL_IDENTITY_RECOVERY "+JSON.stringify(historical.recovered));
  const resolved=reconcileIdentity(historical.identity,roster,prior?.identityRegistry??[]);
  console.log("IDENTITY_REFRESH "+JSON.stringify({accepted:resolved.identity.referenceIdentityCandidates.length,retainedHistorical:resolved.registry.length,quarantined:resolved.quarantined.length}));
  const ordered=scopes.map(([season,competition])=>records.find(r=>r.season===season&&r.competition===(competition==="SA"?"Serie A":"Champions League")));
  const snapshot=project(ordered,resolved.identity,roster,new Date().toISOString());
  if(!publishable(snapshot))throw Error("snapshot incomplete; last published snapshot preserved");
  const coverageAudit=audit({schema:1,ledgers,identity:resolved.identity},snapshot,roster);
  for(const scope of coverageAudit.results)console.log("SQUAD_STATISTICS_COVERAGE "+JSON.stringify({scope:scope.scope,players:scope.publishedPlayers,rosterMissing:scope.rosterMissing,squadGaps:scope.squadGaps,withheld:scope.withheld}));
  requireCleanAudit(coverageAudit);
  console.log("PUBLICATION_ACCURACY_GUARD passed");
  const old=await kv("como-statistics:v1");
  if(old!==null&&(!Array.isArray(old.scopes)||old.schema!==1||old.scopes.some(s=>!snapshot.scopes.some(n=>n.id===s.id&&n.covered>=s.covered))))throw Error("refusing to reduce previously published coverage");
  if(old){
   const currentRoster=new Set(roster.men.map(p=>normalized(p.name)+"|"+(p.profile?.birthDate??"")));
   for(const priorScope of old.scopes){
    const next=snapshot.scopes.find(s=>s.id===priorScope.id);
    for(const p of priorScope.players??[]){
     const key=normalized(p.name)+"|"+(p.birthDate??"");
     if(currentRoster.has(key)&&!next?.players.some(q=>normalized(q.name)+"|"+(q.birthDate??"")===key))throw Error("refusing to lose previously published roster player");
    }
   }
  }
  await kv("como-statistics:state:v1",{schema:1,ledgers,archives,identity:resolved.identity,identityCheckedAt,rosterHash,identityRegistry:resolved.registry});
  const target=stage?"como-statistics:staged:v1":"como-statistics:v1";
  await kv(target,snapshot);
  if(stage){
   let verified=false;
   for(let i=0;i<5;i++){
    const check=await kv(target);
    if(JSON.stringify(check)===JSON.stringify(snapshot)){verified=true;break;}
    if(i<4)await sleep(3000);
   }
   if(!verified)throw Error("staged snapshot readback not verified");
  }
  console.log((stage?"STATISTICS_STAGED ":"STATISTICS_PUBLISHED ")+JSON.stringify({scopes:snapshot.scopes.length,covered:snapshot.scopes[0].covered,players:snapshot.scopes[0].players.length,coaches:snapshot.scopes[0].coaches.length}));
 }finally{await rm(work,{recursive:true,force:true});}
}
export {publishable,refreshIdentity,reconcileIdentity,selfTest};
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run().catch(e=>{console.error(e.message);process.exitCode=1;});
