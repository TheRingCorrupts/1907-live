// External spot checks. Reference values are diagnostic only and never overwrite data.
import {readFile} from "node:fs/promises";
import {recoverHistoricalIdentity} from "./pitch-historical-identity.mjs";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
const norm=s=>String(s??"").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]/g,"");
const fields=["appearances","starts","minutes","goals","assists"];
function compare(reference,metrics,partial=false){
 return Object.entries(reference).map(([field,expected])=>{
  const actual=metrics?.[field]??null;
  const status=actual===null?"unknown":partial?"partial":actual===expected?"agrees":"differs";
  return {field,expected,actual,status};
 });
}
function totals(rows){
 const sum=k=>rows.every(p=>Number.isFinite(p[k]))?rows.reduce((n,p)=>n+p[k],0):null;
 return {appearances:rows.length,starts:rows.filter(p=>p.started===true).length,minutes:sum("minutes"),goals:sum("goals"),assists:sum("assists")};
}
function matchRows(matches,ref,profiles=[],approved=[]){
 const names=new Set([ref.name,...ref.aliases].map(norm));
 const matchedIds=new Set([...profiles.filter(p=>names.has(norm(p.name))),...approved.filter(p=>norm(p.name)===norm(ref.name))].map(p=>p.sourcePlayerId));
 for(const m of matches)for(const p of m.players??[])if(names.has(norm(p.name)))matchedIds.add(p.sourcePlayerId??p.id);
 if(matchedIds.size!==1)return {status:matchedIds.size?"ambiguous_name":"no_matching_identity",metrics:null};
 const [id]=matchedIds;
 const rows=matches.flatMap(m=>(m.players??[]).filter(p=>(p.sourcePlayerId??p.id)===id));
 return {status:rows.length?"candidate_name_match":"no_participation",metrics:rows.length?totals(rows):null};
}
function selfTest(){
 assert.equal(compare({goals:3},{goals:2})[0].status,"differs");
 assert.equal(compare({goals:3},{goals:null})[0].status,"unknown");
 assert.equal(compare({goals:3},{goals:2},true)[0].status,"partial");
 const ref={name:"Player One",aliases:["P. One"]};
 const a={sourcePlayerId:1,name:"P. One",started:true,minutes:90,goals:1,assists:null};
 assert.equal(matchRows([{players:[a]}],ref).metrics.appearances,1);
 assert.equal(matchRows([{players:[a]}],ref).metrics.assists,null);
 assert.equal(matchRows([{players:[a,{...a,sourcePlayerId:2}]}],ref).status,"ambiguous_name");
 console.log("External spot-check safeguards passed");
}
async function run(){
 if(process.argv.includes("--self-test")){selfTest();return;}
 const account=process.env.CF_ACCOUNT_ID,ns=process.env.CF_PLAYER_STATS_NAMESPACE_ID,token=process.env.CF_PLAYER_STATS_TOKEN;
 if(!/^[a-f0-9]{32}$/i.test(account??"")||!/^[a-f0-9]{32}$/i.test(ns??"")||!token)throw Error("private read credentials unavailable");
 const base="https://api.cloudflare.com/client/v4/accounts/"+account+"/storage/kv/namespaces/"+ns+"/values/";
 async function read(key){
  const res=await fetch(base+encodeURIComponent(key),{method:"GET",headers:{Authorization:"Bearer "+token},redirect:"error",signal:AbortSignal.timeout(20000)});
  if(res.status===404)return null;
  if(!res.ok)throw Error("KV read HTTP "+res.status);
  return res.json();
 }
 const [spec,coaches,state,publicData,s22,s23,s24]=await Promise.all([
  readFile(new URL("../data/statistics-spot-checks.json",import.meta.url),"utf8").then(JSON.parse),
  readFile(new URL("../data/historical-coach-candidates.json",import.meta.url),"utf8").then(JSON.parse),
  read("como-statistics:state:v1"),read("como-statistics:v1"),
  read("como-statistics:history-candidate:api-football:2022-136:v1"),
  read("como-statistics:history-candidate:api-football:2023-136:v1"),
  read("como-statistics:history-candidate:11footy:2024-2025-SA:v1")
 ]);
 if(!state||!publicData||spec.schema!==1)throw Error("audit input unavailable");
 const roster=JSON.parse(await readFile(new URL("../data/club-rosters.json",import.meta.url),"utf8"));
 // Diagnose all missing roster identities and the reported Dossena CL appearance.
 const rosterNames=roster.men.map(p=>({name:p.name,birth:p.profile?.birthDate??null}));
 const published=publicData.scopes.find(s=>s.id==="history")?.players??[];
 const missing=rosterNames.filter(p=>!published.some(q=>norm(q.name)===norm(p.name)&&q.birthDate===p.birth));
 console.log("PUBLIC_ROSTER_GAPS "+JSON.stringify(missing.map(p=>p.name)));
 const alias=new Set(["albertodossena","adossena","dossena"]);
 for(const [scope,ledger] of Object.entries(state.ledgers)){
  const rows=ledger.entries.flatMap(e=>e.match.players.filter(p=>alias.has(norm(p.name))).map(p=>({date:e.fixture.time_utc.slice(0,10),started:p.started,minutes:p.minutes,goals:p.goals,assists:p.assists,name:p.name})));
  const matches=ledger.entries.flatMap(e=>e.match.players.filter(p=>alias.has(norm(p.name))));
  const candidateIDs=new Set(matches.map(p=>p.id));
  const mapped=(state.identity?.referenceIdentityCandidates??[]).filter(p=>candidateIDs.has(p.playerId)||norm(p.rosterName)==="albertodossena");
  console.log("DOSSENA_SCOPE "+JSON.stringify({scope,covered:ledger.entries.length,rows,uniqueIDs:candidateIDs.size,mapped:mapped.map(p=>p.rosterName),publicPlayers:publicData.scopes.find(s=>s.id===scope)?.players.filter(p=>norm(p.name)==="albertodossena").map(p=>({name:p.name,birthDate:p.birthDate,metrics:p.metrics}))??[]}));
 }
 const apiArchive=await read("como-statistics:history-candidate:api-football:2024-135:v1");
 if(apiArchive){
  const found=matchRows(apiArchive.matches,{name:"Alberto Dossena",aliases:["A. Dossena","Dossena"]});
  console.log("DOSSENA_PRIVATE_2024 "+JSON.stringify({covered:apiArchive.covered,expected:apiArchive.expected,...found,publicWrites:0}));
 }
 // Audit every roster profile across every published scope, including the fields hidden by iOS.
 const recoveredAll=recoverHistoricalIdentity(state.identity,state.ledgers,roster).identity.referenceIdentityCandidates;
 const registry=[...(state.identityRegistry??[]),...recoveredAll];
 for(const p of roster.men){
  const name=p.name,birth=p.profile?.birthDate??null;
  const ids=new Set(registry.filter(q=>norm(q.rosterName)===norm(name)&&(q.birthDate??null)===birth).map(q=>q.playerId));
  const results=[];
  for(const scope of publicData.scopes){
   const rows=scope.players.filter(q=>norm(q.name)===norm(name)&&q.birthDate===birth);
   const ledgers=scope.id==="history"?Object.values(state.ledgers):[state.ledgers[scope.id]].filter(Boolean);
   const appearances=ledgers.flatMap(l=>l.entries.flatMap(e=>e.match.players.filter(q=>ids.has(q.id))));
   const m=rows.length===1?rows[0].metrics:null;
   const keys=["appearances","starts","minutes","goals","assists",...(["Goalkeepers","Defenders"].includes(p.position)?["cleanSheets"]:[])];
   results.push({scope:scope.id,status:rows.length>1?"duplicate":m?"published":ids.size===1&&appearances.length?"missing_despite_verified_identity":ids.size===1?"no_recorded_participation":"identity_unresolved",ledgerAppearances:ids.size===1?appearances.length:null,metrics:m?Object.fromEntries(keys.map(k=>[k,m[k]??null])):null,missing:m?keys.filter(k=>m[k]==null):[],hiddenZero:m?keys.filter(k=>!["appearances","cleanSheets"].includes(k)&&m[k]===0):[]});
  }
  console.log("SQUAD_PROFILE_AUDIT "+JSON.stringify({name,scopes:results}));
 }
 console.log("SQUAD_PROFILE_AUDIT_SUMMARY "+JSON.stringify({players:roster.men.length,scopes:publicData.scopes.length,publicWrites:0,apiFootballRequests:0}));
 const recovered=recoverHistoricalIdentity(state.identity,state.ledgers,roster);
 console.log("HISTORICAL_IDENTITY_PREVIEW "+JSON.stringify(recovered.recovered));
 const archive={"2022/2023|SB":s22,"2023/2024|SB":s23,"2024/2025|SA":s24};
 const reports=[];
 for(const ref of spec.players){
  const key=ref.season+"|"+ref.code,id=ref.season.replace("/","-")+"-"+ref.code;
  const candidate=archive[key],scope=publicData.scopes.find(s=>s.id===id);
  if(candidate){
   const matched=matchRows(candidate.matches,ref,candidate.players,candidate.rosterCandidates);
   reports.push({name:ref.name,scope:key,storage:"private",identity:matched.status,covered:candidate.covered,metrics:compare(ref.metrics,matched.metrics,candidate.covered!==candidate.expected)});
  }else if(scope){
   const player=scope.players.find(p=>norm(p.name)===norm(ref.name));
   const ledger=state.ledgers[id];
   const matched=ledger?matchRows(ledger.entries.map(e=>e.match),ref):{status:"missing_ledger",metrics:null};
   reports.push({name:ref.name,scope:key,storage:"published",identity:player?"published_identity":matched.status,covered:scope.covered,metrics:compare(ref.metrics,player?.metrics,ref.expectedMatches!=null&&scope.covered!==ref.expectedMatches),...(!player&&matched.metrics?{unpublishedMatchTotals:matched.metrics}:{}),...(!player&&ref.metrics.appearances>0?{missingPublishedPlayer:true}:{})});
  }else reports.push({name:ref.name,scope:key,storage:"unavailable",metrics:[]});
 }
 for(const r of reports)console.log("EXTERNAL_PLAYER_CHECK "+JSON.stringify(r));
 for(const ref of spec.teamChecks){
  const c=archive[ref.season+"|"+ref.code];
  if(!c)continue;
  const actual={matches:c.matches.length,appearances:c.matches.reduce((n,m)=>n+m.players.length,0),goalsFor:c.matches.reduce((n,m)=>n+m.goalsFor,0),goalsAgainst:c.matches.reduce((n,m)=>n+m.goalsAgainst,0)};
  console.log("EXTERNAL_TEAM_CHECK "+JSON.stringify({season:ref.season,metrics:compare(Object.fromEntries(["matches","appearances","goalsFor","goalsAgainst"].map(k=>[k,ref[k]])),actual,c.covered!==c.expected)}));
 }
 const interim=(s23?.matches??[]).filter(m=>["cescfabregas","francescfabregas","cescfabregassoler","francescfabregassoler","cfabregas"].includes(norm(m.coach?.name)));
 const expected=coaches.matches.map(m=>m.date).sort();
 const actual=interim.map(m=>m.date).sort();
 console.log("EXTERNAL_COACH_CHECK "+JSON.stringify({name:coaches.coach,expected,actual,agrees:JSON.stringify(expected)===JSON.stringify(actual)}));
 const all=reports.flatMap(r=>r.metrics);
 console.log("EXTERNAL_AUDIT_SUMMARY "+JSON.stringify({playerSeasonChecks:reports.length,agrees:all.filter(m=>m.status==="agrees").length,differs:all.filter(m=>m.status==="differs").length,unknown:all.filter(m=>m.status==="unknown").length,partial:all.filter(m=>m.status==="partial").length,missingPublishedPlayers:reports.filter(r=>r.missingPublishedPlayer).length,apiFootballRequests:0,publicWrites:0}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run().catch(e=>{console.error(e.message);process.exitCode=1;});
