// Private season reconciliation, bounded to eight provider requests.
import {readFile} from "node:fs/promises";
import {setTimeout as sleep} from "node:timers/promises";
import {createHash} from "node:crypto";
import {reconcile} from "./api-football-history-reconcile.mjs";
const scope=process.env.HISTORY_SCOPE;
const archive=JSON.parse(await readFile(new URL("../data/historical-como-fixtures.json",import.meta.url),"utf8"));
const reference=archive.scopes.find(s=>s.season+"|"+s.competition===scope);
const league=({"Serie B":136,"Serie A":135,"Coppa Italia":137})[reference?.competition];
if(!reference||!league||!Number.isInteger(reference.expected)||reference.expected<1)throw Error("unsupported reference scope");
const year=Number(reference.season.slice(0,4));
const account=process.env.CF_ACCOUNT_ID,ns=process.env.CF_PLAYER_STATS_NAMESPACE_ID,cf=process.env.CF_PLAYER_STATS_TOKEN,token=process.env.API_FOOTBALL_KEY;
if(!token||!cf||!/^\w{32}$/.test(account??"")||!/^\w{32}$/.test(ns??""))throw Error("private credentials unavailable");
const base="https://api.cloudflare.com/client/v4/accounts/"+account+"/storage/kv/namespaces/"+ns+"/values/";
const source="como-statistics:history-candidate:api-football:"+year+"-"+league+":v1";
const destination="como-statistics:history-reconciled:api-football:"+year+"-"+league+":v1";
async function kv(key,value){
 const res=await fetch(base+encodeURIComponent(key),{method:value===undefined?"GET":"PUT",headers:{Authorization:"Bearer "+cf,...(value===undefined?{}:{"Content-Type":"application/octet-stream"})},body:value===undefined?undefined:JSON.stringify(value),signal:AbortSignal.timeout(20000),redirect:"error"});
 if(value===undefined&&res.status===404)return null;
 if(!res.ok)throw Error("private KV HTTP "+res.status);
 const result=await res.json();
 if(value!==undefined&&result.success!==true)throw Error("private KV write unconfirmed");
 return result;
}
const candidate=await kv(source);
if(!candidate||candidate.covered!==reference.expected||candidate.expected!==reference.expected||candidate.matches?.length!==reference.expected||candidate.season!==reference.season||candidate.competition!==reference.competition||candidate.referenceBlobSHA!==reference.sourceBlobSHA){console.log("SEASON_RECONCILIATION_SKIPPED incomplete archive");process.exit(0);}
const hash=createHash("sha256").update(JSON.stringify(candidate)).digest("hex");
const old=await kv(destination);
if(old){if(old.sourceHash!==hash||old.status!=="private_reconciled_candidate")throw Error("existing reconciled candidate differs");console.log("SEASON_RECONCILIATION_ALREADY_STAGED "+JSON.stringify({season:old.season,covered:old.covered,mapped:old.players.filter(p=>p.identity).length}));process.exit(0);}
let calls=0,last=0,remaining=null;
async function get(path,params={}){
 if(calls>=8||remaining!==null&&remaining<=5)throw Error("reconciliation quota guard");
 const delay=7000-(Date.now()-last);if(delay>0)await sleep(delay);
 const url=new URL("https://v3.football.api-sports.io/"+path);
 for(const [k,v] of Object.entries(params))url.searchParams.set(k,String(v));
 last=Date.now();calls++;if(remaining!==null)remaining--;
 const res=await fetch(url,{headers:{"x-apisports-key":token,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(25000)});
 const h=res.headers.get("x-ratelimit-requests-remaining");if(h!==null&&/^\d+$/.test(h))remaining=Math.min(remaining??Infinity,Number(h));
 if(!res.ok)throw Error("provider HTTP "+res.status);
 const b=await res.json();
 if(Object.keys(b.errors??{}).length){
  // Report only a bounded, allowlisted diagnosis; never log raw provider errors or credentials.
  const allowed=new Set(["plan","season","requests","rateLimit","rate_limit","token","league","team","page","access","endpoint","parameter","parameters","bug","time","api"]);
  const keys=Object.keys(b.errors).map(k=>allowed.has(k)?k:"other");
  const descriptions=Object.values(b.errors).filter(v=>typeof v==="string").join(" ").toLowerCase();
  const reason=/subscription|free plan|your plan|upgrade|not available on|not have access/.test(descriptions)?"plan_or_access":/rate limit|too many requests|per minute/.test(descriptions)?"rate_limit":/daily|quota|request limit/.test(descriptions)?"quota":/season/.test(descriptions)?"season_restriction":/pagination|page/.test(descriptions)?"pagination":/maintenance|try again|temporar/.test(descriptions)?"temporary": "unclassified";
  console.log("SEASON_PROVIDER_REJECTION "+JSON.stringify({scope,endpoint:path,keys:[...new Set(keys)],reason,calls,remaining}));
  throw Error("provider rejected seasonal request: "+reason);
 }
 return b;
}
const status=(await get("status")).response;
if(!Number.isInteger(status?.requests?.limit_day)||!Number.isInteger(status.requests.current))throw Error("unknown quota");
remaining=Math.min(remaining??Infinity,status.requests.limit_day-status.requests.current);
if(remaining<=9){console.log("SEASON_RECONCILIATION_SKIPPED quota "+remaining);process.exit(0);}
const rows=[];
let pages=1;
for(let page=1;page<=pages;page++){
 const b=await get("players",{team:895,league,season:year,page});
 if(!Array.isArray(b.response)||!Number.isInteger(b.paging?.total)||b.paging.total<1||b.paging.total>7||b.paging.current!==page)throw Error("unexpected seasonal pagination");
 if(page===1)pages=b.paging.total;else if(b.paging.total!==pages)throw Error("season pagination changed");
 rows.push(...b.response);
}
const roster=JSON.parse(await readFile(new URL("../data/club-rosters.json",import.meta.url),"utf8")).men;
const output={...reconcile(candidate,rows,roster,league,year),sourceHash:hash};
if(await kv(destination)!==null)throw Error("concurrent candidate write");
await kv(destination,output);
let verified=false;
for(let i=0;i<13;i++){
 const check=await kv(destination);
 if(JSON.stringify(check)===JSON.stringify(output)){verified=true;break;}
 if(i<12)await sleep(8000);
}
if(!verified)throw Error("reconciled candidate readback unconfirmed");
console.log("SEASON_RECONCILIATION "+JSON.stringify({season:output.season,covered:output.covered,players:output.players.length,mapped:output.players.filter(p=>p.identity).map(p=>({name:p.identity.name,metrics:p.metrics})),reconciled:output.players.filter(p=>p.seasonReconciled).length,knownGoals:output.players.filter(p=>p.metrics.goals!==null).length,knownAssists:output.players.filter(p=>p.metrics.assists!==null).length,coaches:output.coaches.map(({name,matches,wins,draws,losses})=>({name,matches,wins,draws,losses})),blockedReasons:output.blocked.reduce((a,b)=>(a[b.reason]=(a[b.reason]??0)+1,a),{}),calls,remaining,publicWrites:0}));
