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
}, {
 name:"Alberto Dossena",birthDate:"1998-10-13",aliases:["A. Dossena"],scope:"2026-2027-CL",
 profileURL:"https://comofootball.com/en/player/alberto-dossena/",
 birthReference:"https://www.uefa.com/uefachampionsleague/clubs/players/250223139--alberto-dossena/",
 // The first five league-phase fixtures, independently confirmed at the end of matchday five.
 // Later fixtures may extend the ledger, but cannot contradict the proven identity.
 minimumFixtures:5, verifiedThrough:"2026-11-24",
 matches:[{date:"2026-10-21",home:true,goalsFor:4,goalsAgainst:1,started:false,minutes:10,source:"https://comofootball.com/en/como-1907-manchester-united-4-1-match-report-uefa-champions-league/"}]
}];
function recoverHistoricalIdentity(identity,ledgers,roster){
 if(!Array.isArray(identity?.referenceIdentityCandidates)||!Array.isArray(roster?.men))throw Error("historical identity inputs invalid");
 const candidates=[...identity.referenceIdentityCandidates],recovered=[];
 for(const ref of references){
  if(candidates.some(p=>norm(p.rosterName)===norm(ref.name)))continue;
  const rosterMatches=roster.men.filter(p=>norm(p.name)===norm(ref.name)&&p.profile?.birthDate===ref.birthDate&&p.profile?.sourceURL===ref.profileURL);
  if(rosterMatches.length!==1)continue;
  const ledger=ledgers[ref.scope];
  if(!ledger||!Array.isArray(ledger.entries)||ledger.teamId!==identity.teamId)continue;
  const proofEntries=ref.verifiedThrough?ledger.entries.filter(e=>e.fixture?.time_utc?.slice(0,10)<=ref.verifiedThrough):ledger.entries;
  if(proofEntries.length!==(ref.minimumFixtures??38))continue;
  validateLedger(ledger,ledger.season,ledger.teamId,ledger.competition);
  const names=new Set([ref.name,...ref.aliases].map(norm)),ids=new Set(),matchedDates=[];
  let valid=true;
  for(const proof of ref.matches){
   const entries=ledger.entries.filter(e=>e.fixture.time_utc.slice(0,10)===proof.date);
   if(entries.length!==1){valid=false;break;}
   const {fixture:f,match:m}=entries[0],home=f.home_team.id===ledger.teamId;
   if(home!==proof.home||(home?f.score_home:f.score_away)!==proof.goalsFor||(home?f.score_away:f.score_home)!==proof.goalsAgainst){valid=false;break;}
   const rows=m.players.filter(p=>names.has(norm(p.name))&&p.started===proof.started);
   if(rows.length!==1||!/^p_[A-Za-z0-9_-]+$/.test(rows[0].id)||(proof.minutes!==undefined&&rows[0].minutes!==proof.minutes)){valid=false;break;}
   ids.add(rows[0].id);matchedDates.push(proof.date);
  }
  if(!valid||ids.size!==1)continue;
  const [playerId]=ids;
  const all=ledger.entries.flatMap(e=>e.match.players.filter(p=>p.id===playerId||names.has(norm(p.name))).map(p=>({p,date:e.fixture.time_utc.slice(0,10)})));
  const proven=all.filter(x=>!ref.verifiedThrough||x.date<=ref.verifiedThrough);
  if(proven.length!==ref.matches.length||proven.some(x=>!matchedDates.includes(x.date))||all.some(x=>x.p.id!==playerId||!names.has(norm(x.p.name)))||candidates.some(p=>p.playerId===playerId))continue;
  // Do not recover a player when any other stored competition has a conflicting
  // ID for that name or a conflicting name for the recovered provider ID.
  const conflict=Object.values(ledgers).some(l=>l.entries?.some(e=>e.match?.players?.some(p=>(names.has(norm(p.name))&&p.id!==playerId)||(p.id===playerId&&!names.has(norm(p.name))))));
  if(conflict)continue;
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
 const d=references[1],dRoster={men:[{name:d.name,profile:{birthDate:d.birthDate,sourceURL:d.profileURL}}]};
 assert.equal(recoverHistoricalIdentity(identity,{},dRoster).recovered.length,0);
 assert.equal(recoverHistoricalIdentity(identity,{[d.scope]:{teamId:"t_a",entries:[]}},dRoster).recovered.length,0);
 assert.equal(recoverHistoricalIdentity(identity,{[d.scope]:{teamId:"t_b",entries:Array(5).fill({})}},dRoster).recovered.length,0);
 console.log("Historical identity fallback guards passed");
}
export {recoverHistoricalIdentity,selfTest};
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href&&process.argv.includes("--self-test"))selfTest();
