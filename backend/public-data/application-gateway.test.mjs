import test from "node:test";
import assert from "node:assert/strict";
import {handle,project} from "./application-gateway.mjs";
const s={startDate:"2026-08-01"};
const teams=Array.from({length:20},(_,i)=>({id:i+1,name:i?"Team "+(i+1):"Como 1907",crest:"https://invalid/photo"}));
const table={season:s,standings:[{type:"TOTAL",table:teams.map((team,i)=>({team,position:i+1,playedGames:i<2?1:0,won:i===0?1:0,draw:0,lost:i===1?1:0,points:i===0?3:0,goalDifference:i===0?1:i===1?-1:0}))}]};
const matches={matches:Array.from({length:38},(_,i)=>({id:i+1,season:s,utcDate:"2026-08-20T18:00:00Z",matchday:i+1,stage:"REGULAR_SEASON",status:i?"TIMED":"FINISHED",homeTeam:i<19?teams[0]:teams[i-18],awayTeam:i<19?teams[i+1]:teams[0],score:{fullTime:{home:1,away:0}},photo:"https://invalid/photo"}))};
function fixture(){let calls=0,limits=0,stored;const env={FOOTBALL_ENABLED:"true",SEASON_START_YEAR:"2026",APP_LIMIT:{limit:async()=>{limits++;return {success:true}}},FOOTBALL:{fetch:async r=>{calls++;assert.equal(r.headers.get("Authorization"),null);assert.equal(r.headers.get("CF-Connecting-IP"),null);return Response.json(r.url.endsWith("/standings")?table:matches)}}};const cache={match:async()=>stored?.clone(),put:async(k,v)=>{stored=v.clone()}};const request=(p="/v1/serie-a/matches.json",method="GET")=>new Request("https://data.1907plus.com"+p,{method,headers:{"CF-Connecting-IP":"192.0.2.1","Authorization":"client-secret"}});return {env,cache,request,calls:()=>calls,limits:()=>limits};}
test("projection excludes media and partial scores",()=>{const p=project(table,matches,2026);assert.equal(p.matches.matches.length,38);assert.equal(p.standings.standings[0].table.length,20);assert(!JSON.stringify(p).includes("https://"));assert.equal(p.matches.matches[1].score.fullTime.home,null);});
test("wrong season, incomplete data and inconsistent results rejected",()=>{assert.throws(()=>project(table,matches,2025));assert.throws(()=>project(table,{matches:matches.matches.slice(1)},2026));const m=structuredClone(matches);m.matches[0].score.fullTime.home=0;assert.throws(()=>project(table,m,2026));});
test("disabled gateway, unknown path and query never fetch upstream",async()=>{const f=fixture();f.env.FOOTBALL_ENABLED="false";assert.equal((await handle(f.request(),f.env,null,f.cache)).status,503);for(const path of ["/manifest.json","/snapshot.json","/internal-cache/serie-a-v1","/v1/serie-a/matches.json?foo=1"])assert.equal((await handle(f.request(path),f.env,null,f.cache)).status,404);assert.equal(f.calls(),0);});
test("paired cache, attribution, no forwarded credentials",async()=>{const f=fixture();const a=await handle(f.request(),f.env,null,f.cache);assert.equal(a.status,200);assert.equal(a.headers.get("Cache-Control"),"no-store");assert.match(a.headers.get("X-Data-Attribution"),/Football-Data.org/);assert.equal((await a.json()).matches.length,38);const b=await handle(f.request("/v1/serie-a/standings.json"),f.env,null,f.cache);assert.equal(b.status,200);assert.equal(f.calls(),2);assert.equal(f.limits(),2);});
test("rate limit enforced before cache and upstream",async()=>{const f=fixture();f.env.APP_LIMIT.limit=async()=>({success:false});assert.equal((await handle(f.request(),f.env,null,f.cache)).status,429);assert.equal(f.calls(),0);});
test("upstream failure and redirects fail closed",async()=>{const f=fixture();f.env.FOOTBALL.fetch=async()=>new Response("private",{status:302,headers:{Location:"https://invalid"}});const r=await handle(f.request(),f.env,null,f.cache);assert.equal(r.status,503);assert(!await r.text().then(x=>x.includes("private")));});
test("non-GET refused, no IP refused",async()=>{const f=fixture();assert.equal((await handle(f.request(undefined,"POST"),f.env,null,f.cache)).status,405);assert.equal((await handle(new Request("https://data.1907plus.com/v1/serie-a/matches.json"),f.env,null,f.cache)).status,503);assert.equal(f.calls(),0);});
test("disable flag also prevents cached responses",async()=>{const f=fixture();assert.equal((await handle(f.request(),f.env,null,f.cache)).status,200);f.env.FOOTBALL_ENABLED="false";assert.equal((await handle(f.request(),f.env,null,f.cache)).status,503);assert.equal(f.calls(),2);});

test("operator probe verifies live binding while public data stays disabled",async()=>{
 const f=fixture();f.env.FOOTBALL_ENABLED="false";f.env.GATEWAY_PROBE_TOKEN="a".repeat(64);
 const req=token=>new Request("https://data.1907plus.com/internal/connection-check",{headers:{"CF-Connecting-IP":"192.0.2.1",Authorization:"Bearer "+token}});
 assert.equal((await handle(req("b".repeat(64)),f.env,null,f.cache)).status,404);assert.equal(f.calls(),0);
 const res=await handle(req(f.env.GATEWAY_PROBE_TOKEN),f.env,null,f.cache);assert.equal(res.status,200);
 const data=await res.json();assert.equal(data.ready,true);assert.equal(data.standingsRows,20);assert.equal(data.comoFixtures,38);assert.equal(data.publicDataEnabled,false);
 assert(!JSON.stringify(data).includes("Team"));assert.equal(f.calls(),2);assert.equal(await f.cache.match(),undefined);
 assert.equal((await handle(f.request(),f.env,null,f.cache)).status,503);
 delete f.env.GATEWAY_PROBE_TOKEN;assert.equal((await handle(req("a".repeat(64)),f.env,null,f.cache)).status,404);assert.equal(f.calls(),2);
});
test("probe upstream failure returns only generic diagnostic",async()=>{
 const f=fixture();f.env.GATEWAY_PROBE_TOKEN="a".repeat(64);f.env.FOOTBALL.fetch=async()=>new Response("private upstream error",{status:500});
 const req=new Request("https://data.1907plus.com/internal/connection-check",{headers:{"CF-Connecting-IP":"192.0.2.1",Authorization:"Bearer "+f.env.GATEWAY_PROBE_TOKEN}});
 const res=await handle(req,f.env,null,f.cache);assert.equal(res.status,503);assert(!await res.text().then(x=>x.includes("private upstream error")));
});


test("source directory is independently gated, link metadata only and never contacts upstream",async()=>{
 const f=fixture();f.env.FOOTBALL_ENABLED="false";const req=f.request("/v1/news-sources.json");
 assert.equal((await handle(req,f.env,null,f.cache)).status,503);
 f.env.NEWS_CONFIG_ENABLED="true";const r=await handle(req,f.env,null,f.cache);assert.equal(r.status,200);assert.equal(r.headers.get("Cache-Control"),"no-store");assert.equal(r.headers.get("X-Data-Attribution"),null);
 const d=await r.json();assert.equal(d.schema,1);assert.equal(d.revision,11);assert.equal(d.newsEndpoint,null);assert.equal(d.sources.length,7);
 const direct=d.sources.filter(x=>x.feed!==null);assert.deepEqual(direct.map(x=>x.name),["Tutto Calcio Como","Tutto Calcio Como · Transfers","Tutto Calcio Como · Academy","Tutto Calcio Como · Women"]);
 assert.deepEqual(direct.map(x=>x.feed),["https://www.tuttocalciocomo.it/rss/","https://www.tuttocalciocomo.it/rss/?section=6","https://www.tuttocalciocomo.it/rss/?section=11","https://www.tuttocalciocomo.it/rss/?section=12"]);
 for(const source of d.sources){assert.equal(source.serverEnabled,false);assert.equal(source.previewMetadata,false);assert.deepEqual(source.imageHosts,[]);assert.equal(new URL(source.website).protocol,"https:");}
 assert.equal((await handle(f.request(),f.env,null,f.cache)).status,503);assert.equal(f.calls(),0);assert.equal(f.limits(),0);
 f.env.NEWS_CONFIG_ENABLED="false";assert.equal((await handle(req,f.env,null,f.cache)).status,503);
});


test("reserved content paths fail closed and never call providers",async()=>{
 const f=fixture();
 for(const name of ["editorial","cup","club-rosters","women-football","broadcasts"]){
  const r=await handle(f.request("/v1/"+name+".json"),f.env,null,f.cache);
  assert.equal(r.status,503);assert.equal(r.headers.get("Cache-Control"),"no-store");
 }
 assert.equal(f.calls(),0);
});


test("reviewed release requires independent enable flag and exact known paths",async()=>{
 const f=fixture();f.env.FOOTBALL_ENABLED="false";const path="/v1/editorial.json";const body=JSON.stringify({schema:1,revision:14,news:[]});const map={[path]:{body,sha256:"a".repeat(64)}};
 assert.equal((await handle(f.request(path),f.env,null,f.cache,map)).status,503);
 f.env.CONTENT_ENABLED="true";const r=await handle(f.request(path),f.env,null,f.cache,map);
 assert.equal(r.status,200);assert.equal(await r.text(),body);assert.equal(r.headers.get("X-Content-SHA256"),"a".repeat(64));
 assert.equal((await handle(f.request("/v1/club-rosters.json"),f.env,null,f.cache,map)).status,503);
 assert.equal((await handle(f.request("/snapshot.json"),f.env,null,f.cache,map)).status,404);assert.equal(f.calls(),0);
});

test("gateway rejects old editorial releases containing paused publishers",async()=>{
 const f=fixture();f.env.CONTENT_ENABLED="true";const path="/v1/editorial.json";
 const row={publisher:"Calcio Como",url:"https://calciocomo.it/news/test",urlIT:"https://calciocomo.it/news/test"};
 const map={[path]:{body:JSON.stringify({schema:1,revision:14,news:[row]}),sha256:"a".repeat(64)}};
 assert.equal((await handle(f.request(path),f.env,null,f.cache,map)).status,503);
 assert.equal(f.calls(),0);
});
