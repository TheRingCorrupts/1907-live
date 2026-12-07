// Incremental private import; no public keys, no raw payloads, no subscription upgrades.
import { readFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { normalizeMatch } from "./api-football-history-validate.mjs";
const archive=JSON.parse(await readFile(new URL("../data/historical-como-fixtures.json",import.meta.url),"utf8"));
const scope=archive.scopes.find(s=>s.season+"|"+s.competition===process.env.HISTORY_SCOPE);
if(!scope)throw Error("unsupported reference scope");
const codes={"Serie B":136,"Serie A":135,"Coppa Italia":137};
const team=895,league=codes[scope.competition],year=Number(scope.season.slice(0,4));
const token=process.env.API_FOOTBALL_KEY,account=process.env.CF_ACCOUNT_ID,ns=process.env.CF_PLAYER_STATS_NAMESPACE_ID,cf=process.env.CF_PLAYER_STATS_TOKEN;
if(!token||!cf||!/^\w{32}$/.test(account??"")||!/^\w{32}$/.test(ns??""))throw Error("private import credentials unavailable");
const target="como-statistics:history-candidate:api-football:"+year+"-"+league+":v1";
const kvURL="https://api.cloudflare.com/client/v4/accounts/"+account+"/storage/kv/namespaces/"+ns+"/values/"+encodeURIComponent(target);
async function kv(value){
 const res=await fetch(kvURL,{method:value===undefined?"GET":"PUT",headers:{Authorization:"Bearer "+cf,...(value===undefined?{}:{"Content-Type":"application/octet-stream"})},body:value===undefined?undefined:JSON.stringify(value),signal:AbortSignal.timeout(20000),redirect:"error"});
 if(value===undefined&&res.status===404)return null;
 if(!res.ok)throw Error("private KV HTTP "+res.status);
 const result=await res.json();
 if(value!==undefined&&result.success!==true)throw Error("private KV write unconfirmed");
 return result;
}
let calls=0,last=0,remaining=null,limit=24;
async function get(path,params={}){
 if(calls>=limit||remaining!==null&&remaining<=5)throw Error("safe request budget exhausted");
 const pause=7000-(Date.now()-last);if(pause>0)await sleep(pause);
 const url=new URL("https://v3.football.api-sports.io/"+path);
 for(const [k,v] of Object.entries(params))url.searchParams.set(k,String(v));
 last=Date.now();calls++;
 if(remaining!==null)remaining--;
 const res=await fetch(url,{headers:{"x-apisports-key":token,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(25000)});
 const h=res.headers.get("x-ratelimit-requests-remaining");
 if(h!==null&&/^\d+$/.test(h))remaining=Math.min(remaining??Infinity,Number(h));
 if(!res.ok)throw Error("provider HTTP "+res.status);
 const b=await res.json();
 if(Object.keys(b.errors??{}).length)throw Error("provider rejected request: "+Object.keys(b.errors).filter(k=>/^[a-zA-Z_]{1,40}$/.test(k)).join(","));
 if(path==="status")return b.response;
 if(!Array.isArray(b.response)||b.paging?.total!==1)throw Error("unexpected provider response");
 return b.response;
}
const refs=new Map(scope.matches.map(m=>[m.date,m]));
const eq=(s,h,a)=>s?.home===h&&s?.away===a;
function checkFixture(f,ref){
 const date=f.fixture?.date?.slice(0,10),home=f.teams?.home?.id===team;
 if(!ref||date!==ref.date||home!==(ref.home==="Como 1907")||(!home&&f.teams?.away?.id!==team)||f.league?.id!==league||f.league?.season!==year||!Number.isSafeInteger(f.fixture?.id))return false;
 if(ref.penalties){
  // The provider may emit a 0-0 extra-time placeholder in a straight-to-penalties cup.
  return f.fixture.status.short==="PEN"&&eq(f.goals,ref.scoreHome,ref.scoreAway)&&eq(f.score?.penalty,ref.penalties.home,ref.penalties.away);
 }
 return ["FT","AET"].includes(f.fixture?.status?.short)&&eq(f.goals,ref.scoreHome,ref.scoreAway);
}
function validStored(m){
 const ref=refs.get(m?.date);
 return ref&&Number.isSafeInteger(m.sourceMatchId)&&m.home===(ref.home==="Como 1907")&&m.goalsFor===(m.home?ref.scoreHome:ref.scoreAway)&&m.goalsAgainst===(m.home?ref.scoreAway:ref.scoreHome)&&Array.isArray(m.players)&&m.players.length>=11&&m.players.length<=16&&m.players.filter(p=>p.started===true).length===11&&new Set(m.players.map(p=>p.sourcePlayerId)).size===m.players.length;
}
const old=await kv();
if(old!==null&&(old.schema!==1||old.status!=="private_candidate_not_public"||old.source!=="API-Football"||old.season!==scope.season||old.competition!==scope.competition||old.referenceBlobSHA!==scope.sourceBlobSHA||old.expected!==scope.expected||!Array.isArray(old.matches)||!old.matches.every(validStored)||new Set(old.matches.map(m=>m.date)).size!==old.matches.length))throw Error("existing private candidate invalid; refusing overwrite");
const matches=new Map((old?.matches??[]).map(m=>[m.date,m]));
if(matches.size===scope.expected){console.log("HISTORY_ALREADY_STAGED "+JSON.stringify({season:scope.season,competition:scope.competition,covered:matches.size,expected:scope.expected,requests:0}));process.exit(0);}
const status=await get("status");
if(!Number.isInteger(status?.requests?.limit_day)||!Number.isInteger(status.requests.current))throw Error("daily request quota unavailable");
remaining=Math.min(remaining??Infinity,status.requests.limit_day-status.requests.current);
console.log("IMPORT_QUOTA "+JSON.stringify({remaining,cap:limit}));
const fixtures=await get("fixtures",{team,league,season:year,timezone:"Europe/Rome"});
const finished=fixtures.filter(f=>["FT","AET","PEN"].includes(f.fixture?.status?.short));
const valid=finished.filter(f=>checkFixture(f,refs.get(f.fixture?.date?.slice(0,10))));
if(valid.length!==scope.expected||finished.length!==scope.expected||new Set(valid.map(f=>f.fixture.date.slice(0,10))).size!==scope.expected||new Set(valid.map(f=>f.fixture.id)).size!==scope.expected)throw Error("historical fixture list not independently complete");
for(const f of valid){
 const m=matches.get(f.fixture.date.slice(0,10));
 if(m&&m.sourceMatchId!==f.fixture.id)throw Error("historical fixture identity changed");
}
const blocked=[];
let stop=null;
for(const f of valid.sort((a,b)=>a.fixture.date.localeCompare(b.fixture.date))){
 const date=f.fixture.date.slice(0,10);
 if(matches.has(date))continue;
 if(calls>=limit||remaining<=5){stop="budget";break;}
 let detail;
 try{detail=await get("fixtures",{id:f.fixture.id,timezone:"Europe/Rome"});}
 catch(e){stop=e.message;break;}
 try{
  if(detail.length!==1||detail[0].fixture?.id!==f.fixture.id||!checkFixture(detail[0],refs.get(date)))throw Error("detail score or fixture mismatch");
  const d=detail[0],line=d.lineups?.find(x=>x.team?.id===team),ps=d.players?.find(x=>x.team?.id===team);
  const m=normalizeMatch({date,fixtureId:f.fixture.id,home:f.teams.home.id===team,lineup:line,players:ps?.players,events:d.events},team,refs.get(date));
  if(!validStored(m))throw Error("normalized row invalid");
  matches.set(date,m);
 }catch(e){blocked.push({date,reason:e.message});}
}
const record={schema:1,status:"private_candidate_not_public",source:"API-Football",season:scope.season,competition:scope.competition,team,referenceBlobSHA:scope.sourceBlobSHA,expected:scope.expected,covered:matches.size,matches:[...matches.values()].sort((a,b)=>a.date.localeCompare(b.date))};
if(matches.size>(old?.matches?.length??0)){
 // The workflow is serialized. Re-read before writing to guard against a conflicting writer.
 const latest=await kv();
 if(JSON.stringify(latest)!==JSON.stringify(old))throw Error("private candidate changed concurrently");
 await kv(record);
 let verified=false;
 for(let i=0;i<13;i++){
  const check=await kv();
  if(JSON.stringify(check)===JSON.stringify(record)){verified=true;break;}
  if(i<12)await sleep(8000);
 }
 if(!verified)throw Error("private historical readback unconfirmed");
}
const all=record.matches.flatMap(m=>m.players);
console.log("API_FOOTBALL_PRIVATE_IMPORT "+JSON.stringify({season:record.season,competition:record.competition,covered:record.covered,expected:record.expected,added:record.covered-(old?.matches?.length??0),players:new Set(all.map(p=>p.sourcePlayerId)).size,appearances:all.length,coachMatches:record.matches.filter(m=>m.coach).length,missingMinutes:all.filter(p=>p.minutes===null).length,missingGoals:all.filter(p=>p.goals===null).length,missingAssists:all.filter(p=>p.assists===null).length,calls,remaining,blocked,stop,publicWrites:0}));
if(stop&&stop!=="budget")process.exitCode=2;
if(!matches.size)process.exitCode=2;
