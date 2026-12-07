import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const archive=JSON.parse(await readFile(new URL("../data/historical-como-fixtures.json",import.meta.url),"utf8"));
assert.equal(archive.schema,1);
assert.equal(archive.license,"CC0-1.0");
const keys=new Set(),dates=new Set();
let count=0;
for(const s of archive.scopes){
 const key=s.season+"|"+s.competition;
 assert(!keys.has(key));keys.add(key);
 assert(/^[a-f0-9]{40}$/.test(s.sourceBlobSHA));
 assert.equal(s.matches.length,s.expected);
 if(s.competition!=="Coppa Italia"){
  assert.equal(s.expected,38);
  assert.equal(new Set(s.matches.map(m=>m.round)).size,38);
 }
 for(const m of s.matches){
  assert(/^\d{4}-\d{2}-\d{2}$/.test(m.date));
  assert.equal(new Date(m.date+"T00:00:00Z").toISOString().slice(0,10),m.date);
  assert(!dates.has(m.date));dates.add(m.date);
  assert.equal([m.home,m.away].filter(x=>x==="Como 1907").length,1);
  assert(m.home!==m.away);
  for(const x of [m.scoreHome,m.scoreAway])assert(Number.isInteger(x)&&x>=0&&x<=30);
  if(m.penalties){assert.equal(s.competition,"Coppa Italia");assert.equal(m.scoreHome,m.scoreAway);assert.notEqual(m.penalties.home,m.penalties.away);}
  count++;
 }
}
assert.equal(count,117);
console.log("HISTORICAL_FIXTURES "+JSON.stringify({count,scopes:keys.size,playerRecordsImported:0,coachRecordsImported:0}));
if(process.argv.includes("--check-provider")){
 const url="https://api.github.com/repos/fm-devlab/11footy-dataset/releases/latest";
 const res=await fetch(url,{headers:{Accept:"application/vnd.github+json","User-Agent":"1907-plus-history-audit"},signal:AbortSignal.timeout(20000),redirect:"error"});
 if(!res.ok){console.log("HISTORICAL_PROVIDER_UNAVAILABLE "+res.status);process.exitCode=2;}
 else {
  const release=await res.json();
  const assets=Array.isArray(release.assets)?release.assets.filter(a=>typeof a.name==="string"&&/italy|players|SHA256SUMS/i.test(a.name)).map(a=>({name:a.name,size:a.size})):[];
  console.log("HISTORICAL_PROVIDER_ASSETS "+JSON.stringify({tag:release.tag_name,assets}));
  if(!assets.length)process.exitCode=2;
 }
}
