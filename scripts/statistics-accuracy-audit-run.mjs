import {readFile} from "node:fs/promises";
import {audit} from "./statistics-accuracy-audit.mjs";
const account=process.env.CF_ACCOUNT_ID,ns=process.env.CF_PLAYER_STATS_NAMESPACE_ID,token=process.env.CF_PLAYER_STATS_TOKEN;
if(!/^[a-f0-9]{32}$/i.test(account??"")||!/^[a-f0-9]{32}$/i.test(ns??"")||!token)throw Error("private read credentials unavailable");
const base="https://api.cloudflare.com/client/v4/accounts/"+account+"/storage/kv/namespaces/"+ns+"/values/";
async function read(key){
 const res=await fetch(base+encodeURIComponent(key),{method:"GET",headers:{Authorization:"Bearer "+token},redirect:"error",signal:AbortSignal.timeout(20000)});
 if(res.status===404)return null;
 if(!res.ok)throw Error("KV read HTTP "+res.status);
 return res.json();
}
const [state,snapshot,roster]=await Promise.all([read("como-statistics:state:v1"),read("como-statistics:v1"),readFile(new URL("../data/club-rosters.json",import.meta.url),"utf8").then(JSON.parse)]);
const result=audit(state,snapshot,roster);
for(const row of result.results)console.log("PUBLIC_STATS_AUDIT "+JSON.stringify(row));
const historical=[];
for(const [year,league,expected] of [[2022,136,38],[2023,136,38]]){
 const c=await read("como-statistics:history-candidate:api-football:"+year+"-"+league+":v1");
 if(!c)continue;
 const matches=c.matches??[],issues=[];
 const dates=new Set(),ids=new Set(),players=new Map();
 for(const m of matches){
  if(dates.has(m.date)||ids.has(m.sourceMatchId))issues.push("duplicate_match");
  dates.add(m.date);ids.add(m.sourceMatchId);
  if(!Array.isArray(m.players)||m.players.length<11||m.players.length>16||m.players.filter(p=>p.started===true).length!==11||new Set(m.players.map(p=>p.sourcePlayerId)).size!==m.players.length){issues.push("invalid_lineup");continue;}
  for(const p of m.players){
   if(p.cleanSheets!==(p.minutes==null?null:Number(p.minutes>=60&&m.goalsAgainst===0)))issues.push("clean_sheet_mismatch");
   const counts=players.get(p.sourcePlayerId)??{appearances:0,starts:0,minutes:0};
   counts.appearances++;counts.starts+=Number(p.started===true);counts.minutes+=p.minutes??0;players.set(p.sourcePlayerId,counts);
  }
  if(m.players.filter(p=>p.goals!==null).reduce((n,p)=>n+p.goals,0)>m.goalsFor)issues.push("scorers_exceed_team_score");
 }
 const report={season:c.season,covered:matches.length,expected,players:players.size,appearances:[...players.values()].reduce((n,p)=>n+p.appearances,0),issues};
 historical.push(report);console.log("PRIVATE_HISTORY_AUDIT "+JSON.stringify(report));
}
const candidate=await read("como-statistics:history-candidate:11footy:2024-2025-SA:v1");
if(candidate){
 const matches=candidate.matches??[],issues=[];
 const dates=new Set(),ids=new Set();
 for(const m of matches){
  if(dates.has(m.date)||ids.has(m.sourceMatchId))issues.push("duplicate_match");dates.add(m.date);ids.add(m.sourceMatchId);
  if(!Array.isArray(m.players)||m.players.length<11||m.players.length>16||m.players.filter(p=>p.started===true).length!==11||new Set(m.players.map(p=>p.sourcePlayerId)).size!==m.players.length){issues.push("invalid_lineup");continue;}
  for(const p of m.players)if(p.cleanSheets!==Number(p.minutes>=60&&m.goalsAgainst===0))issues.push("clean_sheet_mismatch");
  if(m.players.reduce((n,p)=>n+p.goals,0)>m.goalsFor)issues.push("scorers_exceed_team_score");
 }
 const report={season:candidate.season,covered:matches.length,expected:38,players:candidate.players.length,appearances:matches.reduce((n,m)=>n+m.players.length,0),issues,providerDisagreements:candidate.diagnostics};
 historical.push(report);console.log("PRIVATE_HISTORY_AUDIT "+JSON.stringify(report));
}
console.log("ACCURACY_AUDIT_SUMMARY "+JSON.stringify({publishedScopes:result.results.length,comparedScopes:result.results.filter(r=>r.status==="compared").length,comparedMetrics:result.results.reduce((n,r)=>n+Object.values(r.compared??{}).reduce((a,b)=>a+b,0),0),discrepancies:result.results.reduce((n,r)=>n+(r.discrepancies?.length??0),0),mappingConflicts:result.mappingConflicts.length,unmapped:result.results.reduce((n,r)=>n+(r.unmapped?.length??0),0),ledgerIssues:result.results.reduce((n,r)=>n+(r.issues?.length??0),0),historicalIssues:historical.reduce((n,r)=>n+r.issues.length,0),apiFootballRequests:0,publicWrites:0}));
