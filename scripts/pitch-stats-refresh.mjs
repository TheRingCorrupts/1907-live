// Single-writer refresh job. Public snapshot is written only after all scopes pass.
// No provider payloads, private IDs, or credentials are logged.
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { project } from "./pitch-stats-snapshot.mjs";
const scopes=[["2025/2026","SA"],["2026/2027","SA"],["2026/2027","CL"]];
const current="2026-2027-SA";
// Reviewed roster-name/shirt-number candidates from verification run 47687163907.
const reviewedNames=["Jean Butez","Robert Sánchez","Willy Kambwala","Trevoh Chalobah","Yan Couto","Kaiki Bruno","Jacobo Ramón","Álex Valle","Ivan Smolčić","Marc Oliver Kempf","Samuele Ricci","Mattia Liberali","Luis Milla","Martin Baturina","Lucas Da Cunha","Nicolás Paz","Maxence Caqueret","Máximo Perrone","Adrian Lahdo","Moise Kean","Jayden Addai","Jesús Rodríguez","Assane Diao","Anastasios Douvikas"];
const fingerprint=p=>createHash("sha256").update(JSON.stringify([p.playerId,p.rosterName,p.birthDate])).digest("hex");
function approvedCandidates(preview){
 const entries=preview?.candidates;
 if(!Array.isArray(entries)||entries.length!==reviewedNames.length||new Set(entries.map(p=>p.name)).size!==reviewedNames.length||!entries.every(p=>reviewedNames.includes(p.name)&&/^[a-f0-9]{64}$/.test(p.fingerprint)))throw Error("reviewed identity set changed; approval required");
 return entries.map(p=>p.fingerprint);
}
function constrainIdentity(identity,approved){
 if(!Array.isArray(approved)||!approved.length||!Array.isArray(identity?.referenceIdentityCandidates))throw Error("approved identities unavailable");
 const candidates=identity.referenceIdentityCandidates.filter(p=>approved.includes(fingerprint(p)));
 if(!candidates.length)throw Error("no approved player identities");
 return {...identity,referenceIdentityCandidates:candidates};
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
 const candidate={playerId:"p_1",rosterName:"Example",birthDate:"2000-01-01"};
 assert(constrainIdentity({referenceIdentityCandidates:[candidate,{...candidate,playerId:"p_2"}]},[fingerprint(candidate)]).referenceIdentityCandidates.length===1);
 let rejected=false;try{approvedCandidates({candidates:[]})}catch{rejected=true}assert(rejected);
 return 10;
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
 await new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[script,season,output],{env,stdio:["ignore","ignore","ignore"]});
  child.on("error",()=>reject(Error("collector could not start")));
  child.on("exit",code=>code===0?resolve():reject(Error("collector failed for "+season+" "+competition+" (exit "+code+")")));
 });
 return JSON.parse(await readFile(output,"utf8"));
}
async function run(){
 if(process.argv.includes("--self-test")){console.log(selfTest()+" refresh guard checks passed");return;}
 if(process.env.PLAYER_STATS_PUBLISH_ENABLED!=="true")throw Error("publication is disabled");
 const kv=kvClient(), work=await mkdtemp(join(tmpdir(),"como-stats-"));
 try {
  const prior=await kv("como-statistics:state:v1");
  if(prior!==null&&(prior.schema!==1||!prior.ledgers||typeof prior.ledgers!=="object"))throw Error("private state invalid");
  const approved=prior?.approvedIdentities??approvedCandidates(await kv("como-statistics:preview:v1"));
  if(!Array.isArray(approved)||approved.length!==reviewedNames.length||new Set(approved).size!==approved.length||!approved.every(p=>/^[a-f0-9]{64}$/.test(p)))throw Error("invalid approved identity set");
  const rosterText=await readFile(new URL("../data/club-rosters.json",import.meta.url),"utf8"), roster=JSON.parse(rosterText);
  const rosterHash=createHash("sha256").update(rosterText).digest("hex");
  let identity=prior?.identity??null, identityCheckedAt=prior?.identityCheckedAt??null;
  const records=[], ledgers={};
  for(const [season,competition] of scopes){
   const id=slug(season,competition), path=join(work,id+".ledger.json");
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
  }
  const snapshot=project(records,constrainIdentity(identity,approved),roster,new Date().toISOString());
  if(!publishable(snapshot))throw Error("snapshot incomplete; last published snapshot preserved");
  const old=await kv("como-statistics:v1");
  if(old!==null&&(!Array.isArray(old.scopes)||old.schema!==1||old.scopes.some(s=>!snapshot.scopes.some(n=>n.id===s.id&&n.covered>=s.covered))))throw Error("refusing to reduce previously published coverage");
  await kv("como-statistics:state:v1",{schema:1,ledgers,identity,identityCheckedAt,rosterHash,approvedIdentities:approved});
  await kv("como-statistics:v1",snapshot);
  console.log("STATISTICS_PUBLISHED "+JSON.stringify({scopes:snapshot.scopes.length,covered:snapshot.scopes[0].covered,players:snapshot.scopes[0].players.length,coaches:snapshot.scopes[0].coaches.length}));
 }finally{await rm(work,{recursive:true,force:true});}
}
export {publishable,refreshIdentity,selfTest};
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run().catch(e=>{console.error(e.message);process.exitCode=1;});
