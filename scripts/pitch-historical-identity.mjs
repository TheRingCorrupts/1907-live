// Recover historical identities only from independently corroborated match evidence.
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {validateLedger} from "./pitch-season-stats.mjs";
const norm=s=>String(s??"").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]/g,"");
const references=[{
 name:"Edoardo Goldaniga",birthDate:"1993-11-02",aliases:["E. Goldaniga"],scope:"2025-2026-SA",
 profileURL:"https://comofootball.com/en/player/edoardo-goldaniga/",
 birthReference:"https://theanalyst.com/players/4592/edoardo-goldaniga",
 matches:[
  {date:"2025-09-21",home:false,goalsFor:2,goalsAgainst:1,started:false,source:"https://comofootball.com/en/tre-punti-a-firenze/"},
  {date:"2026-03-22",home:true,goalsFor:5,goalsAgainst:0,started:false,source:"https://comofootball.com/en/diao-torna-al-gol-nel-match-contro-il-pisa/"}
 ]
}];
function recoverHistoricalIdentity(identity,ledgers,roster){
 if(!Array.isArray(identity?.referenceIdentityCandidates)||!Array.isArray(roster?.men))throw Error("historical identity inputs invalid");
 const candidates=[...identity.referenceIdentityCandidates],recovered=[];
 for(const ref of references){
  if(candidates.some(p=>norm(p.rosterName)===norm(ref.name)))continue;
  const rosterMatches=roster.men.filter(p=>norm(p.name)===norm(ref.name)&&p.profile?.birthDate===ref.birthDate&&p.profile?.sourceURL===ref.profileURL);
  if(rosterMatches.length!==1)continue;
  const ledger=ledgers[ref.scope];
  if(!ledger||ledger.entries?.length!==38||ledger.teamId!==identity.teamId)continue;
  validateLedger(ledger,ledger.season,ledger.teamId,ledger.competition);
  const names=new Set([ref.name,...ref.aliases].map(norm)),ids=new Set(),matchedDates=[];
  let valid=true;
  for(const proof of ref.matches){
   const entries=ledger.entries.filter(e=>e.fixture.time_utc.slice(0,10)===proof.date);
   if(entries.length!==1){valid=false;break;}
   const {fixture:f,match:m}=entries[0],home=f.home_team.id===ledger.teamId;
   if(home!==proof.home||(home?f.score_home:f.score_away)!==proof.goalsFor||(home?f.score_away:f.score_home)!==proof.goalsAgainst){valid=false;break;}
   const rows=m.players.filter(p=>names.has(norm(p.name))&&p.started===proof.started);
   if(rows.length!==1||!/^p_[A-Za-z0-9_-]+$/.test(rows[0].id)){valid=false;break;}
   ids.add(rows[0].id);matchedDates.push(proof.date);
  }
  if(!valid||ids.size!==1)continue;
  const [playerId]=ids;
  const all=ledger.entries.flatMap(e=>e.match.players.filter(p=>p.id===playerId||names.has(norm(p.name))).map(p=>({p,date:e.fixture.time_utc.slice(0,10)})));
  if(all.length!==ref.matches.length||all.some(x=>x.p.id!==playerId||!names.has(norm(x.p.name))||!matchedDates.includes(x.date))||candidates.some(p=>p.playerId===playerId))continue;
  candidates.push({playerId,rosterName:rosterMatches[0].name,birthDate:ref.birthDate,identityStatus:"candidate_reference_historical_match"});
  recovered.push({name:ref.name,scope:ref.scope,matches:matchedDates.length});
 }
 return {identity:{...identity,referenceIdentityCandidates:candidates},recovered};
}
function selfTest(){
 const r=references[0],roster={men:[{name:r.name,profile:{birthDate:r.birthDate,sourceURL:r.profileURL}}]},identity={teamId:"t_a",referenceIdentityCandidates:[]};
 assert.equal(recoverHistoricalIdentity(identity,{},roster).recovered.length,0);
 assert.equal(recoverHistoricalIdentity(identity,{[r.scope]:{teamId:"t_b",entries:Array(38).fill({})}},roster).recovered.length,0);
 assert.equal(recoverHistoricalIdentity({...identity,referenceIdentityCandidates:[{rosterName:r.name,playerId:"p_a"}]}, {}, roster).identity.referenceIdentityCandidates.length,1);
 console.log("Historical identity fallback guards passed");
}
export {recoverHistoricalIdentity,selfTest};
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href&&process.argv.includes("--self-test"))selfTest();
