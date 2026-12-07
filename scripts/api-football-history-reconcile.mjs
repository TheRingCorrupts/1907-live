// Pure season reconciliation: only use totals after complete match participation coverage.
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
const int=(n,max=100000)=>Number.isInteger(n)&&n>=0&&n<=max;
const validId=n=>Number.isSafeInteger(n)&&n>0;
const norm=s=>String(s??"").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]/g,"");
function reconcile(candidate,rows,roster,league,year){
 if(candidate?.schema!==1||candidate.source!=="API-Football"||candidate.status!=="private_candidate_not_public"||candidate.team!==895||candidate.covered!==candidate.expected||candidate.matches?.length!==candidate.expected)throw Error("complete private season required");
 const matchIds=candidate.matches.map(m=>m.sourceMatchId);
 if(new Set(matchIds).size!==candidate.expected||new Set(candidate.matches.map(m=>m.date)).size!==candidate.expected)throw Error("duplicate match");
 const season=new Map();
 for(const r of rows){
  const id=r.player?.id;
  if(!validId(id)||season.has(id))throw Error("ambiguous seasonal player ID");
  const matches=(r.statistics??[]).filter(s=>s.team?.id===895&&s.league?.id===league&&s.league?.season===year);
  if(matches.length!==1)throw Error("unverified seasonal team or competition");
  season.set(id,{profile:r.player,stat:matches[0]});
 }
 const actual=new Map(),coaches=new Map();
 for(const m of candidate.matches){
  if(!Array.isArray(m.players)||m.players.length<11||m.players.length>16||m.players.filter(p=>p.started).length!==11||new Set(m.players.map(p=>p.sourcePlayerId)).size!==m.players.length)throw Error("invalid match participation");
  for(const p of m.players){
   if(!validId(p.sourcePlayerId))throw Error("invalid participant ID");
   if(!actual.has(p.sourcePlayerId))actual.set(p.sourcePlayerId,[]);
   actual.get(p.sourcePlayerId).push(p);
  }
  if(m.coach?.sourceCoachId&&m.coach?.name){
   const c=coaches.get(m.coach.sourceCoachId)??{sourceCoachId:m.coach.sourceCoachId,name:m.coach.name,matches:0,wins:0,draws:0,losses:0};
   c.matches++;
   if(m.goalsFor>m.goalsAgainst)c.wins++;else if(m.goalsFor===m.goalsAgainst)c.draws++;else c.losses++;
   coaches.set(c.sourceCoachId,c);
  }
 }
 const out=[],blocked=[];
 const sum=(ps,k)=>ps.every(p=>int(p[k]))?ps.reduce((a,p)=>a+p[k],0):null;
 const known=(ps,k)=>ps.filter(p=>int(p[k])).reduce((a,p)=>a+p[k],0);
 for(const [id,ps] of actual){
  const r=season.get(id),s=r?.stat;
  const observed={appearances:ps.length,starts:ps.filter(p=>p.started).length,minutes:sum(ps,"minutes"),cleanSheets:sum(ps,"cleanSheets")};
  const reported=s?.games?.appearences??s?.games?.appearances;
  if(reported!==observed.appearances||s?.games?.lineups!==observed.starts){
   blocked.push({sourcePlayerId:id,reason:"season appearance or start count differs",observed:observed.appearances,reported:reported??null});
   out.push({sourcePlayerId:id,identity:null,metrics:{...observed,goals:sum(ps,"goals"),assists:sum(ps,"assists")},seasonReconciled:false});
   continue;
  }
  const metrics={...observed};
  for(const k of ["goals","assists"]){
   const total=k==="goals"?s.goals?.total:s.goals?.assists;
   const complete=sum(ps,k);
   // Do not fill missing match goals/assists with zeros. Use the independent
   // season endpoint total only if it cannot contradict observed match rows.
   if(int(total,200)&&total>=known(ps,k)&&(complete===null||complete===total))metrics[k]=total;
   else {metrics[k]=null;blocked.push({sourcePlayerId:id,reason:k+" total unavailable or disputed"});}
  }
  if(observed.minutes!==s.games?.minutes){
   metrics.minutes=null;metrics.cleanSheets=null;
   blocked.push({sourcePlayerId:id,reason:"minutes total differs"});
  }
  const profile=r.profile,birth=profile.birth?.date??null;
  const aliases=new Set([profile.name,[profile.firstname,profile.lastname].filter(Boolean).join(" ")].map(norm).filter(Boolean));
  const mapped=roster.filter(p=>birth&&p.profile?.birthDate===birth&&aliases.has(norm(p.name)));
  const identity=mapped.length===1?{name:mapped[0].name,birthDate:birth,profileURL:mapped[0].profile.sourceURL??null}:null;
  out.push({sourcePlayerId:id,identity,metrics,seasonReconciled:true});
 }
 // A player with nonzero seasonal appearances but absent in match rows indicates a coverage discrepancy.
 for(const [id,r] of season)if(!actual.has(id)&&(r.stat.games?.appearences??r.stat.games?.appearances??0)>0)blocked.push({sourcePlayerId:id,reason:"season participant missing in match ledger"});
 const mapped=out.filter(p=>p.identity);
 if(new Set(mapped.map(p=>norm(p.identity.name)+"|"+p.identity.birthDate)).size!==mapped.length)throw Error("cross-provider identity collision");
 return {schema:1,status:"private_reconciled_candidate",source:"API-Football",season:candidate.season,competition:candidate.competition,covered:candidate.covered,expected:candidate.expected,players:out,coaches:[...coaches.values()],coachCoverage:[...coaches.values()].reduce((n,c)=>n+c.matches,0),blocked};
}
function selfTest(){
 const matches=[{sourceMatchId:101,date:"2023-08-20",goalsFor:2,goalsAgainst:0,coach:{sourceCoachId:10,name:"Coach"},players:Array.from({length:11},(_,i)=>({sourcePlayerId:200001+i,started:true,minutes:90,cleanSheets:1,goals:i===0?1:null,assists:null}))}];
 const c={schema:1,status:"private_candidate_not_public",source:"API-Football",team:895,season:"2023/2024",competition:"Serie B",covered:1,expected:1,matches};
 const rows=Array.from({length:11},(_,i)=>({player:{id:200001+i,name:"Player "+(i+1),birth:{date:"2000-01-01"}},statistics:[{team:{id:895},league:{id:136,season:2023},games:{appearences:1,lineups:1,minutes:90},goals:{total:i===0?1:0,assists:i===1?1:null}}]}));
 const roster=[{name:"Player 1",profile:{birthDate:"2000-01-01"}}];
 const out=reconcile(c,rows,roster,136,2023);
 assert.equal(out.players[0].metrics.goals,1);assert.equal(out.players[1].metrics.goals,0);assert.equal(out.players[1].metrics.assists,1);assert.equal(out.players[0].metrics.assists,null);assert.equal(out.players[0].identity.name,"Player 1");assert.equal(out.coaches[0].wins,1);
 rows[0].statistics[0].goals.total=0;assert.equal(reconcile(c,rows,roster,136,2023).players[0].metrics.goals,null);
 rows[0].statistics[0].games.minutes=89;assert.equal(reconcile(c,rows,roster,136,2023).players[0].metrics.cleanSheets,null);
 assert.throws(()=>reconcile({...c,covered:0},rows,roster,136,2023));
 console.log("Historical season reconciliation checks passed");
}
export {reconcile,selfTest};
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href&&process.argv.includes("--self-test"))selfTest();
