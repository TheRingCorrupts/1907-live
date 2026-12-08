// Transform private verified candidates into the allowlisted client schema.
// Preview only: this script does not upload data or approve provider identities.
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { combine } from "./pitch-career-stats.mjs";
const playerFields=["appearances","starts","minutes","goals","assists","averageRating","saves","clearances","interceptions","touches","chancesCreated","xg","xa","cleanSheets"];
const coachFields=["matches","wins","draws","losses","winRate","pointsPerLeagueMatch","goalsFor","goalsAgainst","cleanSheets"];
function project(records,identityRecord,roster,updated){
  if(!Array.isArray(roster?.men)||!Array.isArray(identityRecord?.referenceIdentityCandidates)||identityRecord.teamId!==records[0]?.teamId||!Number.isFinite(Date.parse(updated)))throw Error("invalid identity inputs");
  const byID=new Map(),usedNames=new Set();
  for(const candidate of identityRecord.referenceIdentityCandidates){
    const matches=roster.men.filter(p=>p.name===candidate.rosterName&&(p.profile?.birthDate??null)===(candidate.birthDate??null));
    if(matches.length!==1||(candidate.birthDate!=null&&!/^\d{4}-\d{2}-\d{2}$/.test(candidate.birthDate))||!/^p_[A-Za-z0-9_-]+$/.test(candidate.playerId)||!["candidate_reference_name_and_number","candidate_reference_historical_match"].includes(candidate.identityStatus)||byID.has(candidate.playerId)||usedNames.has(candidate.rosterName))throw Error("ambiguous candidate identity");
    usedNames.add(candidate.rosterName);byID.set(candidate.playerId,{name:candidate.rosterName,birthDate:candidate.birthDate??null});
  }
  const metrics=(p,fields)=>Object.fromEntries(fields.map(k=>[k,typeof p[k]==="number"&&Number.isFinite(p[k])&&p[k]>=0?p[k]:null]));
  const players=list=>list.flatMap(p=>byID.has(p.id)?[{...byID.get(p.id),metrics:metrics(p,playerFields)}]:[]);
  const coaches=list=>list.map(c=>({name:c.name,birthDate:null,metrics:metrics({...c,pointsPerLeagueMatch:c.pointsPerLeagueMatch??c.pointsPerGame},coachFields)}));
  const history=combine(records);
  // Only independently mapped participants may receive zeroes in a different
  // complete scope with no appearances for their verified provider identity.
  const verifiedParticipants=new Set(history.players.filter(p=>Number.isInteger(p.appearances)&&p.appearances>0&&byID.has(p.id)).map(p=>p.id));
  const zeroMetrics=()=>Object.fromEntries(playerFields.map(k=>[k,["appearances","starts","minutes","goals","assists","cleanSheets"].includes(k)?0:null]));
  const scopePlayers=record=>{
    const present=new Set(record.players.map(p=>p.id));
    return [...players(record.players),...[...verifiedParticipants].filter(id=>!present.has(id)).map(id=>({...byID.get(id),metrics:zeroMetrics()}))];
  };
  const scopes=[{id:"history",season:"Available history",competition:"Available competitions",covered:history.coveredMatches,expected:history.coverage.reduce((n,c)=>n+c.expected,0),complete:history.completeForListedScopes,players:history.completeForListedScopes?players(history.players):[],coaches:history.coachesComplete?coaches(history.coaches):[]}];
  for(const record of records){
    const complete=record.complete===true&&record.participationVerified===true&&record.expectedMatches===record.coveredMatches;
    scopes.push({id:record.season.replace("/","-")+"-"+(record.competition==="Serie A"?"SA":"CL"),season:record.season,competition:record.competition,covered:record.coveredMatches,expected:record.expectedMatches,complete,players:complete&&history.completeForListedScopes?scopePlayers(record):complete?players(record.players):[],coaches:complete&&record.coaching?.coverageStatus==="complete"?coaches(record.coaching.coaches):[]});
  }
  return {schema:1,updated,scopes};
}
function selfTest(){
 const assert=v=>{if(!v)throw Error("snapshot projection test failed");};
 const player={id:"p_1",name:"Provider alias",goals:0,assists:null,appearances:1,ratingSum:7,ratedMatches:1};
 const coach={name:"Coach",matches:1,wins:1,draws:0,losses:0,goalsFor:2,goalsAgainst:0,cleanSheets:1,pointsPerGame:3};
 const record={schema:1,provider:"PitchAPI",teamId:"t_a",season:"2026/2027",competition:"Serie A",complete:true,participationVerified:true,expectedMatches:1,coveredMatches:1,verifiedMatchIds:["m_a"],players:[player,{...player,id:"p_2"}],coaching:{coverageStatus:"complete",coaches:[coach]},referenceIdentityCandidates:[{rosterName:"Roster Name",birthDate:"2000-01-01",playerId:"p_1",identityStatus:"candidate_reference_name_and_number"}]};
 const roster={men:[{name:"Roster Name",profile:{birthDate:"2000-01-01"}}]};
 const out=project([record],record,roster,"2026-12-06T00:00:00Z");
 assert(out.scopes.length===2&&out.scopes[0].players.length===1);
 assert(out.scopes[1].players[0].name==="Roster Name"&&out.scopes[1].players[0].metrics.goals===0);
 assert(out.scopes[1].players[0].metrics.assists===null);
 assert(!JSON.stringify(out).includes("p_1")&&!JSON.stringify(out).includes("m_a"));
 assert(out.scopes[1].coaches[0].metrics.pointsPerLeagueMatch===3);
 const partial=project([{...record,complete:false}],record,roster,"2026-12-06T00:00:00Z");
 assert(!partial.scopes[0].complete&&partial.scopes[0].players.length===0&&partial.scopes[1].coaches.length===0);
 let failed=false;try{project([record],{...record,referenceIdentityCandidates:[...record.referenceIdentityCandidates,...record.referenceIdentityCandidates]},roster,"2026-12-06T00:00:00Z")}catch{failed=true}assert(failed);
 const newRoster={men:[{name:"Roster Name",profile:{}}]};
 const signing=project([record],{...record,referenceIdentityCandidates:[{...record.referenceIdentityCandidates[0],birthDate:null}]},newRoster,"2026-12-06T00:00:00Z");
 assert(signing.scopes[0].players[0].birthDate===null);
 const second={...record,season:"2025/2026",verifiedMatchIds:["m_b"],players:[{...player,id:"p_2"}]};
 const combined=project([record,second],record,roster,"2026-12-06T00:00:00Z");
 const zero=combined.scopes[2].players.find(p=>p.name==="Roster Name");
 assert(zero.metrics.appearances===0&&zero.metrics.goals===0&&zero.metrics.assists===0&&zero.metrics.averageRating===null);
 assert(!project([record,{...second,complete:false}],record,roster,"2026-12-06T00:00:00Z").scopes[2].players.length);
 return 10;
}
export {project,selfTest};
async function run(){
 if(process.argv.includes("--self-test")){console.log(selfTest()+" snapshot projection checks passed");return;}
 const [identityPath,...paths]=process.argv.slice(2);
 if(!identityPath||!paths.length)throw Error("provide private identity candidate followed by season candidates");
 const read=async p=>JSON.parse(await readFile(p,"utf8"));
 const out=project(await Promise.all(paths.map(read)),await read(identityPath),await read(new URL("../data/club-rosters.json",import.meta.url)),new Date().toISOString());
 console.log("SNAPSHOT_PREVIEW "+JSON.stringify(out.scopes.map(s=>({id:s.id,covered:s.covered,expected:s.expected,complete:s.complete,players:s.players.length,coaches:s.coaches.length}))));
 if(process.env.PITCH_PRIVATE_SNAPSHOT_PATH)await writeFile(process.env.PITCH_PRIVATE_SNAPSHOT_PATH,JSON.stringify(out)+"\n",{flag:"wx",mode:0o600});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run().catch(e=>{console.error(e.message);process.exitCode=1;});
