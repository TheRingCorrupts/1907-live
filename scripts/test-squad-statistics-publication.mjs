// Read-only production regression: replay the projection over saved, verified
// ledgers without spending provider quota or writing to the production store.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { aggregate, coachTotals, validateLedger } from "./pitch-season-stats.mjs";
import { recoverHistoricalIdentity } from "./pitch-historical-identity.mjs";
import { reconcileIdentity } from "./pitch-stats-refresh.mjs";
import { project } from "./pitch-stats-snapshot.mjs";
import { audit, requireCleanAudit } from "./statistics-accuracy-audit.mjs";
const {CF_ACCOUNT_ID:a,CF_PLAYER_STATS_NAMESPACE_ID:n,CF_PLAYER_STATS_TOKEN:t}=process.env;
if(!/^[a-f0-9]{32}$/i.test(a??"")||!/^[a-f0-9]{32}$/i.test(n??"")||!t)throw Error("private read credentials unavailable");
const base="https://api.cloudflare.com/client/v4/accounts/"+a+"/storage/kv/namespaces/"+n+"/values/";
async function get(k){
 const r=await fetch(base+encodeURIComponent(k),{headers:{Authorization:"Bearer "+t},redirect:"error",signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error("KV read HTTP "+r.status);
 return r.json();
}
const [state,pub,roster]=await Promise.all([get("como-statistics:state:v1"),get("como-statistics:v1"),readFile(new URL("../data/club-rosters.json",import.meta.url),"utf8").then(JSON.parse)]);
const recovered=recoverHistoricalIdentity(state.identity,state.ledgers,roster);
const resolved=reconcileIdentity(recovered.identity,roster,state.identityRegistry??[]).identity;
const records=pub.scopes.filter(s=>s.id!=="history").map(scope=>{
 const ledger=state.ledgers[scope.id];assert(ledger&&scope.complete&&ledger.entries.length===scope.covered);
 validateLedger(ledger,ledger.season,ledger.teamId,ledger.competition);
 const ids=ledger.entries.map(e=>e.fixture.id);
 const matches=ledger.entries.map(e=>({...e.match,goalsAgainst:e.fixture.home_team.id===ledger.teamId?e.fixture.score_away:e.fixture.score_home}));
 const calculated=aggregate(ids,matches);
 for(const person of scope.players){
  const mapping=resolved.referenceIdentityCandidates.find(c=>c.rosterName===person.name&&(c.birthDate??null)===(person.birthDate??null));
  const player=calculated.players.find(p=>p.id===mapping?.playerId);
  if(!player){assert.equal(person.metrics.appearances,0);continue;}
  // Existing deliberately withheld values must remain withheld in this replay.
  for(const k of ["goals","assists"])if(person.metrics[k]==null)player[k]=null;
 }
 return {schema:1,provider:"PitchAPI",teamId:ledger.teamId,season:ledger.season,competition:ledger.competition,verifiedMatchIds:ids,...calculated,coaching:coachTotals(matches,ledger.competition==="Serie A"?"SA":"CL",true)};
});
const snapshot=project(records,resolved,roster,pub.updated);
const result=audit({schema:1,ledgers:state.ledgers,identity:resolved},snapshot,roster);
requireCleanAudit(result);
for(const old of pub.scopes){
 const next=snapshot.scopes.find(s=>s.id===old.id);
 assert(next&&next.covered===old.covered);
 for(const p of old.players){
  const candidate=next.players.find(q=>q.name===p.name&&(q.birthDate??null)===(p.birthDate??null));
  assert(candidate,"Existing player lost");
  for(const key of ["appearances","starts","minutes","goals","assists","cleanSheets"])assert.equal(candidate.metrics[key],p.metrics[key],p.name+" "+old.id+" "+key);
 }
}
for(const scope of snapshot.scopes){
 const zero=scope.players.filter(p=>p.metrics.appearances===0);
 for(const p of zero){
  for(const k of ["starts","minutes","goals","assists","cleanSheets"])assert.equal(p.metrics[k],0);
  assert.equal(p.metrics.averageRating,null);
 }
 console.log("SQUAD_PUBLICATION_REPLAY "+JSON.stringify({scope:scope.id,players:scope.players.length,zeroAppearanceProfiles:zero.length,missingRoster:result.results.find(r=>r.scope===scope.id).rosterMissing}));
}
const broken=structuredClone(snapshot);
const scope=broken.scopes.find(s=>s.id!=="history"&&s.players.some(p=>p.metrics.appearances>0));
scope.players.splice(scope.players.findIndex(p=>p.metrics.appearances>0),1);
assert.throws(()=>requireCleanAudit(audit({schema:1,ledgers:state.ledgers,identity:resolved},broken,roster)));
console.log("Squad replay passed; omitted participants correctly rejected; zero provider calls; zero public writes.");
