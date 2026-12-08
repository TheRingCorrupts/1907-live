// Read-only historical candidate audit. No provider requests or public writes.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
const codes={"Serie B":136,"Serie A":135,"Coppa Italia":137};
const short={"Serie B":"SB","Serie A":"SA","Coppa Italia":"CI"};
const count=(n,max=100000)=>Number.isInteger(n)&&n>=0&&n<=max;
const norm=s=>String(s??"").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]/g,"");
const digest=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
function audit(ref,candidate,reconciled,spot={}){
 const issues=[],unknown={},checks={agrees:0,differs:0,unknown:0,ambiguous:0};
 const report={season:ref.season,competition:ref.competition,expected:ref.expected,covered:0,mapped:0,issues,unknown,checks};
 if(!candidate)return {...report,status:"not_imported"};
 if(candidate.schema!==1||candidate.status!=="private_candidate_not_public"||candidate.source!=="API-Football"||candidate.team!==895||candidate.season!==ref.season||candidate.competition!==ref.competition||candidate.referenceBlobSHA!==ref.sourceBlobSHA||candidate.expected!==ref.expected||!Array.isArray(candidate.matches)||candidate.covered!==candidate.matches.length)return {...report,status:"invalid_candidate"};
 report.covered=candidate.covered;
 const refs=new Map(ref.matches.map(m=>[m.date,m])),ids=new Set(),dates=new Set(),ledger=new Map();
 let gf=0,ga=0;
 for(const m of candidate.matches){
  const r=refs.get(m.date),home=r?.home==="Como 1907";
  if(!r||!Number.isSafeInteger(m.sourceMatchId)||m.sourceMatchId<=0||dates.has(m.date)||ids.has(m.sourceMatchId)||m.home!==home||m.goalsFor!==(home?r.scoreHome:r.scoreAway)||m.goalsAgainst!==(home?r.scoreAway:r.scoreHome)){issues.push("fixture_identity_or_score");continue;}
  dates.add(m.date);ids.add(m.sourceMatchId);gf+=m.goalsFor;ga+=m.goalsAgainst;
  const ps=m.players;
  if(!Array.isArray(ps)||ps.length<11||ps.length>16||ps.filter(p=>p.started===true).length!==11||new Set(ps.map(p=>p.sourcePlayerId)).size!==ps.length){issues.push("participation");continue;}
  for(const p of ps){
   if(!Number.isSafeInteger(p.sourcePlayerId)||p.sourcePlayerId<=0||typeof p.started!=="boolean"){issues.push("invalid_player");continue;}
   for(const k of ["minutes","goals","assists","cleanSheets"])if(p[k]!=null&&!count(p[k],k==="minutes"?150:k==="cleanSheets"?1:20))issues.push("invalid_match_metric");
   const rows=ledger.get(p.sourcePlayerId)??[];rows.push(p);ledger.set(p.sourcePlayerId,rows);
  }
  for(const k of ["goals","assists"])if(ps.reduce((n,p)=>n+(count(p[k],20)?p[k]:0),0)>m.goalsFor)issues.push("match_"+k+"_exceed_score");
 }
 if(report.covered!==ref.expected)return {...report,status:issues.length?"blocked":"partial"};
 if(!reconciled)return {...report,status:issues.length?"blocked":"needs_reconciliation"};
 if(reconciled.schema!==1||reconciled.status!=="private_reconciled_candidate"||reconciled.source!=="API-Football"||reconciled.sourceHash!==digest(candidate)||reconciled.season!==ref.season||reconciled.competition!==ref.competition||reconciled.covered!==ref.expected||reconciled.expected!==ref.expected||!Array.isArray(reconciled.players))return {...report,status:"invalid_reconciliation"};
 const seen=new Set(),identities=new Set();
 for(const p of reconciled.players){
  const rows=ledger.get(p.sourcePlayerId),m=p.metrics??{};
  if(!rows||seen.has(p.sourcePlayerId)){issues.push("reconciled_identity");continue;}
  seen.add(p.sourcePlayerId);
  if(m.appearances!==rows.length||m.starts!==rows.filter(r=>r.started).length)issues.push("appearance_or_start_mismatch");
  for(const k of ["minutes","goals","assists","cleanSheets"]){
   if(m[k]==null){unknown[k]=(unknown[k]??0)+1;continue;}
   const sum=rows.reduce((n,r)=>n+(count(r[k])?r[k]:0),0);
   if(!count(m[k])||m[k]<sum||(rows.every(r=>count(r[k]))&&m[k]!==sum))issues.push("reconciled_"+k);
  }
  if(p.seasonReconciled!==true){unknown.unreconciled=(unknown.unreconciled??0)+1;continue;}
  if(p.identity){
   const key=norm(p.identity.name)+"|"+p.identity.birthDate;
   if(!norm(p.identity.name)||!(/^\d{4}-\d{2}-\d{2}$/.test(p.identity.birthDate??""))||identities.has(key)){issues.push("roster_identity_collision");continue;}
   identities.add(key);report.mapped++;
  }
 }
 if(seen.size!==ledger.size)issues.push("missing_reconciled_participant");
 for(const k of ["goals","assists"])if(reconciled.players.reduce((n,p)=>n+(count(p.metrics?.[k])?p.metrics[k]:0),0)>gf)issues.push("season_"+k+"_exceed_score");
 for(const r of spot.players??[]){
  if(r.season!==ref.season||r.code!==short[ref.competition])continue;
  const aliases=new Set([r.name,...(r.aliases??[])].map(norm));
  const candidates=reconciled.players.filter(p=>aliases.has(norm(p.identity?.name))||(ledger.get(p.sourcePlayerId)??[]).some(row=>aliases.has(norm(row.name))));
  if(candidates.length!==1){checks[candidates.length?"ambiguous":"unknown"]++;continue;}
  for(const [k,v] of Object.entries(r.metrics??{})){
   const actual=candidates[0].metrics?.[k];checks[actual==null?"unknown":actual===v?"agrees":"differs"]++;
  }
 }
 for(const r of spot.teamChecks??[]){
  if(r.season!==ref.season||r.code!==short[ref.competition])continue;
  const actual={matches:dates.size,appearances:[...ledger.values()].reduce((n,v)=>n+v.length,0),goalsFor:gf,goalsAgainst:ga};
  for(const k of Object.keys(actual))if(r[k]!=null)checks[actual[k]===r[k]?"agrees":"differs"]++;
 }
 return {...report,status:issues.length?"blocked":checks.differs||checks.ambiguous||unknown.unreconciled?"needs_review":"candidate_checked",publicWrites:0};
}
function selfTest(){
 const r={season:"2023/2024",competition:"Serie B",sourceBlobSHA:"reference",expected:1,matches:[{date:"2023-08-20",home:"Como 1907",away:"Other",scoreHome:1,scoreAway:0}]};
 const players=Array.from({length:11},(_,i)=>({sourcePlayerId:i+1,name:"Player "+i,started:true,minutes:90,goals:i===0?1:0,assists:0,cleanSheets:1}));
 const c={schema:1,status:"private_candidate_not_public",source:"API-Football",team:895,season:r.season,competition:r.competition,referenceBlobSHA:"reference",expected:1,covered:1,matches:[{date:r.matches[0].date,sourceMatchId:10,home:true,goalsFor:1,goalsAgainst:0,players}]};
 const v={schema:1,status:"private_reconciled_candidate",source:"API-Football",sourceHash:digest(c),season:r.season,competition:r.competition,expected:1,covered:1,players:players.map(p=>({sourcePlayerId:p.sourcePlayerId,identity:null,seasonReconciled:true,metrics:{appearances:1,starts:1,minutes:90,goals:p.goals,assists:0,cleanSheets:1}}))};
 assert.equal(audit(r,c,v).status,"candidate_checked");
 assert.equal(audit(r,c,null).status,"needs_reconciliation");
 assert.equal(audit(r,c,{...v,sourceHash:"invalid"}).status,"invalid_reconciliation");
 assert.equal(audit(r,c,{...v,players:v.players.slice(1)}).status,"blocked");
 assert.equal(audit(r,c,v,{players:[{name:"Player 0",season:r.season,code:"SB",metrics:{goals:2}}]}).status,"needs_review");
 const broken=structuredClone(v);broken.players[0].metrics.goals=5;assert.equal(audit(r,c,broken).status,"blocked");
 console.log("Historical candidate audit safeguards passed");
}
async function run(){
 if(process.argv.includes("--self-test")){selfTest();return;}
 const account=process.env.CF_ACCOUNT_ID,ns=process.env.CF_PLAYER_STATS_NAMESPACE_ID,token=process.env.CF_PLAYER_STATS_TOKEN;
 if(!/^[a-f0-9]{32}$/i.test(account??"")||!/^[a-f0-9]{32}$/i.test(ns??"")||!token)throw Error("private read credentials unavailable");
 const base="https://api.cloudflare.com/client/v4/accounts/"+account+"/storage/kv/namespaces/"+ns+"/values/";
 async function read(key){const res=await fetch(base+encodeURIComponent(key),{headers:{Authorization:"Bearer "+token},redirect:"error",signal:AbortSignal.timeout(20000)});if(res.status===404)return null;if(!res.ok)throw Error("KV read HTTP "+res.status);return res.json();}
 const archive=JSON.parse(await readFile(new URL("../data/historical-como-fixtures.json",import.meta.url),"utf8"));
 const spot=JSON.parse(await readFile(new URL("../data/statistics-spot-checks.json",import.meta.url),"utf8"));
 const results=[];
 for(const ref of archive.scopes){
  const suffix=ref.season.slice(0,4)+"-"+codes[ref.competition]+":v1";
  const [c,v]=await Promise.all([read("como-statistics:history-candidate:api-football:"+suffix),read("como-statistics:history-reconciled:api-football:"+suffix)]);
  const result=audit(ref,c,v,spot);results.push(result);console.log("HISTORICAL_READINESS "+JSON.stringify(result));
 }
 console.log("HISTORICAL_READINESS_SUMMARY "+JSON.stringify({covered:results.reduce((n,r)=>n+r.covered,0),expected:results.reduce((n,r)=>n+r.expected,0),candidateChecked:results.filter(r=>r.status==="candidate_checked").length,apiFootballRequests:0,publicWrites:0}));
}
export {audit,selfTest};
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run().catch(e=>{console.error(e.message);process.exitCode=1;});
