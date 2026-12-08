// Read-only production identity regression, no provider calls or public writes.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { recoverHistoricalIdentity } from "./pitch-historical-identity.mjs";
import { reconcileIdentity } from "./pitch-stats-refresh.mjs";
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
const resolved=reconcileIdentity(recovered.identity,roster,state.identityRegistry??[]);
const candidates=resolved.identity.referenceIdentityCandidates;
const d=candidates.filter(p=>p.rosterName==="Alberto Dossena"&&p.birthDate==="1998-10-13");
assert.equal(d.length,1,"Dossena identity still missing");
const played=state.ledgers["2026-2027-CL"].entries.flatMap(e=>e.match.players.filter(p=>p.id===d[0].playerId).map(p=>({date:e.fixture.time_utc.slice(0,10),started:p.started,minutes:p.minutes})));
assert.deepEqual(played.filter(p=>p.date<="2026-11-24"),[{date:"2026-10-21",started:false,minutes:10}]);
const previouslyPublished=pub.scopes.find(s=>s.id==="history").players;
for(const p of previouslyPublished)assert(candidates.some(c=>c.rosterName===p.name&&(c.birthDate??null)===(p.birthDate??null)),"Existing published player lost: "+p.name);
const conflict=structuredClone(state.ledgers);
const appearance=conflict["2026-2027-CL"].entries.find(e=>e.fixture.time_utc.slice(0,10)==="2026-10-21");
appearance.match.players.find(p=>p.id===d[0].playerId).minutes=11;
const unlinked={...state.identity,referenceIdentityCandidates:state.identity.referenceIdentityCandidates.filter(p=>p.rosterName!=="Alberto Dossena")};
assert(!recoverHistoricalIdentity(unlinked,conflict,roster).identity.referenceIdentityCandidates.some(p=>p.rosterName==="Alberto Dossena"),"Conflicting minute evidence must block recovery");
console.log("DOSSENA_IDENTITY_VERIFIED "+JSON.stringify({name:d[0].rosterName,appearances:played.length,minutes:played.reduce((n,p)=>n+p.minutes,0),previouslyPublishedPlayers:previouslyPublished.length,verifiedRosterMappings:candidates.length,providerRequests:0,publicWrites:0}));
