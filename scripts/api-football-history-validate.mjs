// Pure validation of API-Football historical detail rows. No network or publication.
import assert from "node:assert/strict";
import { readFile,writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
const integer=(v,max=150)=>Number.isInteger(v)&&v>=0&&v<=max;
const pid=p=>Number.isSafeInteger(p)&&p>0;
const unique=list=>new Set(list).size===list.length;
const norm=s=>String(s??"").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]/g,"");
function normalizeMatch(d,team,ref){
 if(!pid(d.fixtureId)||d.date!==ref.date||d.home!==(ref.home==="Como 1907"))throw Error("fixture identity mismatch");
 const against=d.home?ref.scoreAway:ref.scoreHome;
 const gf=d.home?ref.scoreHome:ref.scoreAway;
 const l=d.lineup;
 if(l?.team?.id!==team||!Array.isArray(l.startXI)||l.startXI.length!==11||!Array.isArray(l.substitutes)||!Array.isArray(d.players)||!Array.isArray(d.events))throw Error("missing match detail");
 const starters=l.startXI.map(x=>x.player?.id),bench=l.substitutes.map(x=>x.player?.id),squad=[...starters,...bench];
 if(!squad.every(pid)||!unique(squad))throw Error("invalid lineup identities");
 const participated=new Set(starters);
 const active=new Set(starters);
 for(const e of d.events){
  if(e?.team?.id!==team||norm(e.type)!=="subst")continue;
  const out=e.player?.id, incoming=e.assist?.id;
  if(!active.has(out)||!bench.includes(incoming)||participated.has(incoming)||out===incoming)throw Error("inconsistent substitutions");
  active.delete(out);active.add(incoming);participated.add(incoming);
 }
 if(participated.size<11||participated.size>16)throw Error("invalid participation");
 const rows=new Map();
 for(const p of d.players){
  const id=p.player?.id;
  if(!pid(id)||!squad.includes(id)||rows.has(id)||!Array.isArray(p.statistics)||p.statistics.length!==1)throw Error("invalid player statistics row");
  rows.set(id,p);
 }
 const players=[];
 for(const id of squad){
  const p=rows.get(id),stats=p?.statistics?.[0],minutes=stats?.games?.minutes;
  if(!participated.has(id)){
   if(integer(minutes)&&minutes>0)throw Error("minutes conflict with event participation");
   continue;
  }
  if(!p)throw Error("missing participant statistics");
  if(minutes!==null&&minutes!==undefined&&!integer(minutes))throw Error("invalid minutes");
  if(starters.includes(id)&&minutes===0)throw Error("zero-minute starter");
  const metric=(v,max)=>integer(v,max)?v:null;
  players.push({sourcePlayerId:id,name:p.player.name??null,started:starters.includes(id),minutes:metric(minutes,150),goals:metric(stats.goals?.total,20),assists:metric(stats.goals?.assists,20),cleanSheets:integer(minutes)?Number(minutes>=60&&against===0):null});
 }
 const coach=pid(l.coach?.id)&&typeof l.coach.name==="string"&&l.coach.name.trim()?{sourceCoachId:l.coach.id,name:l.coach.name}:null;
 // A null scoring metric remains unknown; do not silently convert it to zero.
 return {date:d.date,sourceMatchId:d.fixtureId,home:d.home,opponent:d.home?ref.away:ref.home,goalsFor:gf,goalsAgainst:against,coach,players};
}
function project(raw,archive){
 if(raw?.schema!==1||raw.source!=="API-Football"||!Array.isArray(raw.scopes))throw Error("invalid candidate envelope");
 const accepted=[],blocked=[],used=new Set();
 for(const scope of raw.scopes){
  const k=scope.season+"|"+scope.competition;
  if(used.has(k))throw Error("duplicate scope");used.add(k);
  const ref=archive.scopes.find(s=>s.season===scope.season&&s.competition===scope.competition);
  if(!ref||!pid(scope.team)||scope.expected!==ref.expected||!Array.isArray(scope.details)||scope.details.length!==ref.expected){blocked.push({scope:k,reason:"incomplete reference coverage"});continue;}
  const matches=[],dates=new Set(),ids=new Set();
  try{
   for(const d of scope.details){
    if(dates.has(d.date)||ids.has(d.fixtureId))throw Error("duplicate fixture");
    const m=ref.matches.find(m=>m.date===d.date);
    if(!m)throw Error("missing fixture reference");
    matches.push(normalizeMatch(d,scope.team,m));dates.add(d.date);ids.add(d.fixtureId);
   }
   accepted.push({season:scope.season,competition:scope.competition,team:scope.team,covered:matches.length,expected:ref.expected,referenceBlobSHA:ref.sourceBlobSHA,matches});
  }catch(e){blocked.push({scope:k,reason:e.message});}
 }
 return {schema:1,status:"private_candidate_not_public",source:"API-Football",sourceURL:"https://www.api-football.com/",scopes:accepted,blocked};
}
function selfTest(){
 const ids=Array.from({length:11},(_,i)=>i+1),ref={date:"2023-08-20",home:"Como 1907",away:"Opponent",scoreHome:1,scoreAway:0};
 const row=(id,minutes)=>({player:{id,name:"Player "+id},statistics:[{games:{minutes},goals:{total:null,assists:null}}]});
 const d={date:ref.date,fixtureId:101,home:true,lineup:{team:{id:99},coach:{id:13,name:"Coach"},startXI:ids.map(id=>({player:{id}})),substitutes:[{player:{id:12}},{player:{id:14}}]},players:[...ids.map(id=>row(id,id===1?60:90)),row(12,30),row(14,null)],events:[{team:{id:99},type:"subst",player:{id:1},assist:{id:12}}]};
 const m=normalizeMatch(d,99,ref);
 assert.equal(m.players.length,12);assert.equal(m.players[0].cleanSheets,1);assert.equal(m.players.at(-1).cleanSheets,0);assert.equal(m.players[0].goals,null);
 assert.throws(()=>normalizeMatch({...d,events:[]},99,ref));
 assert.throws(()=>normalizeMatch({...d,players:d.players.filter(p=>p.player.id!==12)},99,ref));
 assert.throws(()=>normalizeMatch({...d,home:false},99,ref));
 const archive={scopes:[{season:"2023/2024",competition:"Serie B",expected:1,matches:[ref]}]};
 const raw={schema:1,source:"API-Football",scopes:[{season:"2023/2024",competition:"Serie B",team:99,expected:1,details:[d]}]};
 assert.equal(project(raw,archive).scopes.length,1);
 assert.equal(project({...raw,scopes:[{...raw.scopes[0],details:[]}]},archive).scopes.length,0);
 console.log("9 historical validation checks passed");
}
async function run(){
 if(process.argv.includes("--self-test")){selfTest();return;}
 const archive=JSON.parse(await readFile(new URL("../data/historical-como-fixtures.json",import.meta.url),"utf8"));
 const raw=JSON.parse(await readFile(process.argv[2],"utf8"));
 const out=project(raw,archive);
 if(process.argv[3])await writeFile(process.argv[3],JSON.stringify(out),{flag:"wx",mode:0o600});
 console.log("HISTORICAL_NORMALIZATION "+JSON.stringify({scopes:out.scopes.map(s=>({season:s.season,competition:s.competition,covered:s.covered,players:new Set(s.matches.flatMap(m=>m.players.map(p=>p.sourcePlayerId))).size,appearances:s.matches.reduce((n,m)=>n+m.players.length,0),coaches:s.matches.filter(m=>m.coach).length,missingMinutes:s.matches.reduce((n,m)=>n+m.players.filter(p=>p.minutes===null).length,0),missingGoals:s.matches.reduce((n,m)=>n+m.players.filter(p=>p.goals===null).length,0),missingAssists:s.matches.reduce((n,m)=>n+m.players.filter(p=>p.assists===null).length,0)})),blocked:out.blocked}));
}
export {normalizeMatch,project,selfTest};
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run().catch(e=>{console.error(e.message);process.exitCode=1;});
