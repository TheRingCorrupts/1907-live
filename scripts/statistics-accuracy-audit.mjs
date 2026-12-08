// Read-only independent arithmetic audit of private match ledgers and public snapshot.
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {validateLedger} from "./pitch-season-stats.mjs";
const core=["appearances","starts","minutes","goals","assists","cleanSheets","averageRating"];
const advanced=["saves","clearances","interceptions","touches","chancesCreated","xg","xa"];
const coachFields=["matches","wins","draws","losses","goalsFor","goalsAgainst","cleanSheets","winRate","pointsPerLeagueMatch"];
const norm=s=>String(s??"").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]/g,"");
const coachKey=s=>["cescfabregas","francescfabregas","francescfabregassoler","cescfabregassoler"].includes(norm(s))?"cescfabregas":norm(s);
const valid=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0;
const round=n=>Math.round(n*100)/100;
function playerTotals(rows){
 const sum=k=>rows.every(r=>valid(r[k]))?round(rows.reduce((n,r)=>n+r[k],0)):null;
 const rated=rows.filter(r=>valid(r.rating));
 return {appearances:rows.length,starts:rows.filter(r=>r.started===true).length,minutes:sum("minutes"),goals:sum("goals"),assists:sum("assists"),cleanSheets:rows.every(r=>valid(r.minutes)&&valid(r.against))?rows.filter(r=>r.minutes>=60&&r.against===0).length:null,averageRating:rated.length?round(rated.reduce((n,r)=>n+r.rating,0)/rated.length):null,...Object.fromEntries(advanced.map(k=>[k,sum(k)]))};
}
function summarize(ledgers){
 const players=new Map(),coaches=new Map(),issues=[];
 let count=0;
 const dates=new Set(),ids=new Set();
 for(const ledger of ledgers){
  validateLedger(ledger,ledger.season,ledger.teamId,ledger.competition);
  for(const entry of ledger.entries){
   const f=entry.fixture,m=entry.match;
   if(dates.has(f.time_utc.slice(0,10))||ids.has(f.id))throw Error("duplicate match across competition scopes");
   dates.add(f.time_utc.slice(0,10));ids.add(f.id);count++;
   const home=f.home_team.id===ledger.teamId,against=home?f.score_away:f.score_home,gf=home?f.score_home:f.score_away;
   for(const p of m.players){
    if(!players.has(p.id))players.set(p.id,[]);
    players.get(p.id).push({...p,against});
   }
   if(m.players.every(p=>valid(p.goals))&&m.players.reduce((n,p)=>n+p.goals,0)>gf)issues.push({kind:"player_goals_exceed_team_score",date:f.time_utc.slice(0,10)});
   if(!m.coach?.name||m.coach.goalsFor!==gf||m.coach.goalsAgainst!==against){issues.push({kind:"coach_score_or_identity_missing",date:f.time_utc.slice(0,10)});continue;}
   const name=coachKey(m.coach.name),c=coaches.get(name)??{matches:0,wins:0,draws:0,losses:0,goalsFor:0,goalsAgainst:0,cleanSheets:0,leagueMatches:0,leaguePoints:0};
   c.matches++;c.wins+=Number(gf>against);c.draws+=Number(gf===against);c.losses+=Number(gf<against);c.goalsFor+=gf;c.goalsAgainst+=against;c.cleanSheets+=Number(against===0);
   if(ledger.competition==="Serie A"){c.leagueMatches++;c.leaguePoints+=gf>against?3:gf===against?1:0;}
   coaches.set(name,c);
  }
 }
 return {count,players:new Map([...players].map(([id,rows])=>[id,playerTotals(rows)])),coaches:new Map([...coaches].map(([id,c])=>[id,{...c,winRate:Math.round(1000*c.wins/c.matches)/10,pointsPerLeagueMatch:c.leagueMatches?round(c.leaguePoints/c.leagueMatches):null}])),issues};
}
function audit(state,snapshot,roster){
 if(state?.schema!==1||!state.ledgers||snapshot?.schema!==1||!Array.isArray(snapshot.scopes)||!Array.isArray(roster?.men))throw Error("invalid audit input");
 const ledgerByScope=new Map(Object.entries(state.ledgers)), mapping=new Map(),mappingConflicts=[];
 for(const p of state.identity?.referenceIdentityCandidates??[]){
  const k=norm(p.rosterName)+"|"+(p.birthDate??"");
  if(mapping.has(k)&&mapping.get(k)!==p.playerId){mappingConflicts.push(p.rosterName);continue;}
  mapping.set(k,p.playerId);
 }
 const results=[];
 const scopes=snapshot.scopes.filter(s=>s.id!=="history");
 const allLedgers=scopes.map(s=>ledgerByScope.get(s.id));
 const allParticipatingIDs=new Set(allLedgers.filter(Boolean).flatMap(l=>l.entries.flatMap(e=>e.match.players.map(p=>p.id))));
 const zeroFields=new Set(["appearances","starts","minutes","goals","assists","cleanSheets"]);
 for(const scope of snapshot.scopes){
  const ledgers=scope.id==="history"?scopes.map(s=>ledgerByScope.get(s.id)):[ledgerByScope.get(scope.id)];
  const base={scope:scope.id,publishedMatches:scope.covered,publishedPlayers:scope.players?.length??0};
  if(ledgers.some(l=>!l)){results.push({...base,status:"missing_ledger"});continue;}
  const actual=summarize(ledgers);
  if(actual.count!==scope.covered){results.push({...base,status:"coverage_mismatch",ledgerMatches:actual.count});continue;}
  const discrepancies=[],withheld={},unmapped=[],compared={};
  const seen=new Set(),mappedIds=new Set(),coachSeen=new Set();
  for(const p of scope.players??[]){
   const k=norm(p.name)+"|"+(p.birthDate??"");
   if(seen.has(k))throw Error("duplicate published player");
   seen.add(k);
   const id=mapping.get(k);
   let a=actual.players.get(id);
   if(!a&&scope.id!=="history"&&scope.complete&&scope.covered===scope.expected&&allLedgers.every(Boolean)&&allParticipatingIDs.has(id)){
    a=Object.fromEntries([...core,...advanced].map(field=>[field,zeroFields.has(field)?0:null]));
   }
   if(!a||mappedIds.has(id)){unmapped.push(p.name);continue;}
   mappedIds.add(id);
   for(const field of [...core,...advanced]){
    const published=p.metrics?.[field]??null,calculated=a[field]??null;
    if(published===null){if(calculated!==null)withheld[field]=(withheld[field]??0)+1;continue;}
    compared[field]=(compared[field]??0)+1;
    // Historical career aggregate rounds each season; small decimal deviations are rounding only.
    const tolerance=["xg","xa"].includes(field)?0.01*Math.max(1,ledgers.length):0.000001;
    if(calculated===null||!valid(published)||Math.abs(published-calculated)>tolerance)discrepancies.push({name:p.name,field,published,calculated});
   }
  }
  for(const c of scope.coaches??[]){
   const k=coachKey(c.name);if(coachSeen.has(k))throw Error("duplicate published coach");coachSeen.add(k);
   const a=actual.coaches.get(k);
   if(!a){unmapped.push(c.name);continue;}
   for(const field of coachFields){
    const published=c.metrics?.[field]??null,calculated=a[field]??null;
    if(published===null){if(calculated!==null)withheld["coach."+field]=(withheld["coach."+field]??0)+1;continue;}
    compared["coach."+field]=(compared["coach."+field]??0)+1;
    if(calculated===null||!valid(published)||Math.abs(published-calculated)>0.000001)discrepancies.push({name:c.name,field:"coach."+field,published,calculated});
   }
  }
  const rosterMissing=roster.men.filter(p=>!seen.has(norm(p.name)+"|"+(p.profile?.birthDate??""))).map(p=>p.name);
  const squadGaps=roster.men.flatMap(p=>{
   const k=norm(p.name)+"|"+(p.profile?.birthDate??"");
   const id=mapping.get(k),row=actual.players.get(id);
   if(!id)return [{name:p.name,reason:"identity_unresolved"}];
   if(row&&!seen.has(k))return [{name:p.name,reason:"verified_participant_omitted"}];
   if(scope.id!=="history"&&scope.complete&&allParticipatingIDs.has(id)&&!row&&!seen.has(k))return [{name:p.name,reason:"verified_zero_omitted"}];
   return [];
  });
  const requiredGaps=squadGaps.filter(p=>p.reason==="verified_participant_omitted"||p.reason==="verified_zero_omitted");
  const publishedParticipating=[...mappedIds].filter(id=>actual.players.has(id)).length;
  results.push({...base,status:"compared",compared,withheld,discrepancies,unmapped,rosterMissing,squadGaps,unpublishedLedgerPlayers:actual.players.size-publishedParticipating,issues:[...actual.issues,...requiredGaps.map(g=>({kind:g.reason,name:g.name}))]});
 }
 return {results,mappingConflicts};
}
function requireCleanAudit(result){
 if(!Array.isArray(result?.results)||result.results.length===0||result.mappingConflicts?.length)throw Error("statistics accuracy audit failed identity validation");
 for(const scope of result.results){
  if(scope.status!=="compared"||scope.discrepancies?.length||scope.unmapped?.length||scope.issues?.length)throw Error("statistics accuracy audit blocked scope "+scope.scope);
 }
 return true;
}
function selfTest(){
 const rows=[{started:true,minutes:60,against:0,goals:0,assists:null,rating:7},{started:false,minutes:30,against:0,goals:1,assists:1,rating:9},{started:true,minutes:90,against:1,goals:0,assists:0,rating:null}];
 const p=playerTotals(rows);
 assert.equal(p.appearances,3);assert.equal(p.starts,2);assert.equal(p.minutes,180);assert.equal(p.goals,1);assert.equal(p.assists,null);assert.equal(p.cleanSheets,1);assert.equal(p.averageRating,8);
 assert.equal(playerTotals([{...rows[0],minutes:null}]).cleanSheets,null);
 const clean={results:[{scope:"history",status:"compared",discrepancies:[],unmapped:[],issues:[]}],mappingConflicts:[]};
 assert(requireCleanAudit(clean));
 assert.throws(()=>requireCleanAudit({...clean,mappingConflicts:["Duplicate"]}));
 assert.throws(()=>requireCleanAudit({results:[{...clean.results[0],status:"coverage_mismatch"}],mappingConflicts:[]}));
 assert.throws(()=>requireCleanAudit({results:[{...clean.results[0],discrepancies:[{field:"appearances"}]}],mappingConflicts:[]}));
 assert.throws(()=>requireCleanAudit({results:[{...clean.results[0],issues:[{kind:"player_goals_exceed_team_score"}]}],mappingConflicts:[]}));
 console.log("Independent accuracy arithmetic and publication guard checks passed");
}
export {audit,requireCleanAudit,playerTotals,selfTest};
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href&&process.argv.includes("--self-test"))selfTest();
