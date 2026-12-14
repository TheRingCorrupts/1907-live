import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {collectNews,collectionStatus,normalizeProject} from "./collection.mjs";
import {candidates,runPipeline} from "./pipeline.mjs";
const now=Date.parse("2026-12-13T10:00:00Z");
const url="https://www.calciocomo.it/news/fresh-example";
const snapshot={schema:1,revision:15,news:[{date:"2026-12-13",publisher:"Calcio Como",category:"Transfers",credit:"1907 Plus",url,title:"Publisher title must not be used",summary:"Example project editor reports that a fictional transfer proposal remains unconfirmed."},{date:"2026-12-13",publisher:"Tutto Calcio Como",category:"Transfers",credit:"1907 Plus",url:"https://www.tuttocalciocomo.it/news/example",summary:"TCC must not enter the AI pipeline."}]};
function setup(){
 const sqlite=new DatabaseSync(":memory:");
 for(const name of ["0001_library.sql","0003_pipeline.sql","0004_collection.sql"])sqlite.exec(readFileSync(new URL("./migrations/"+name,import.meta.url),"utf8"));
 const statement=(sql,args=[])=>({bind(...v){return statement(sql,v);},first:async()=>sqlite.prepare(sql).get(...args)??null,all:async()=>({results:sqlite.prepare(sql).all(...args)}),run:async()=>({meta:{changes:Number(sqlite.prepare(sql).run(...args).changes)}})});
 return {sqlite,db:{prepare:statement}};
}
const rss=(url,title)=>"<rss><channel><item><title>"+title+"</title><link>"+url+"</link><pubDate>2026-12-13T09:00:00Z</pubDate><description>Do not retain this publisher text</description></item></channel></rss>";
const fetcher=async raw=>{
 const host=new URL(raw).hostname;
 if(host==="raw.githubusercontent.com")return Response.json(snapshot);
 if(host==="www.calciocomo.it")return new Response(rss(url,"Private RSS original headline"));
 if(host==="www.tuttocalciocomo.it")return new Response(rss("https://www.tuttocalciocomo.it/news/example","Original TCC headline"));
 return new Response("Unavailable",{status:503});
};
test("project intake uses original summary only, excludes TCC and unapproved credits",()=>{
 const r=normalizeProject({...snapshot,news:[...snapshot.news,{...snapshot.news[0],url:"https://calciocomo.it/news/other",credit:"RSS"}]},now);
 assert.equal(r.items.length,1);assert.equal(r.items[0].factNotes,snapshot.news[0].summary);assert.ok(!JSON.stringify(r).includes("Publisher title"));
 assert.throws(()=>normalizeProject({...snapshot,revision:1},now));
});
test("scheduled collection persists links only, fresh evidence enters pipeline and failures retain last good data",async()=>{
 const {db,sqlite}=setup();
 try{
  const result=await collectNews(db,fetcher,now);
  assert.equal(result.projectEvidenceCount,1);assert.equal(result.discoveredLinks,1);assert.equal(result.awaitingEvidence,0);
  const rows=sqlite.prepare("SELECT items_json FROM editorial_collection").all();
  assert.ok(!JSON.stringify(rows).includes("Private RSS original headline"));assert.ok(!JSON.stringify(rows).includes("Do not retain"));
  assert.equal((await candidates(db,"test",now))[0].evidenceKind,"project-sync");
  let first;await runPipeline(db,"test",async input=>{first??=input;return {mode:"draft",editions:{}};},now);assert.equal(first.sources[0].factNotes,snapshot.news[0].summary);
  const failed=await collectNews(db,async()=>new Response("Unavailable",{status:503}),now+1000);
  assert.equal(failed.projectEvidenceCount,1);assert.equal(failed.sources.find(s=>s.id==="project").status,"unavailable");
  assert.equal((await candidates(db,"test",now+1000))[0].evidenceKind,"project-sync");
  sqlite.exec("DROP TABLE editorial_collection");
  assert.equal((await collectionStatus(db,now)).ready,false);
 }finally{sqlite.close();}
});

test("retired publishers are not collected, legacy rows are ignored, and manual data is not deleted",async()=>{
 const {db,sqlite}=setup();
 try{
  sqlite.prepare("INSERT INTO editorial_collection(source_id,checked_at,last_success_at,status,items_json) VALUES (?,?,?,'loaded',?)").run("tmw",new Date(now).toISOString(),new Date(now).toISOString(),JSON.stringify([{publisher:"TUTTOmercatoWEB",url:"https://www.tuttomercatoweb.com/news/example",publishedAt:new Date(now).toISOString(),category:"Transfers"}]));
  const requests=[];
  const r=await collectNews(db,async raw=>{requests.push(raw);return fetcher(raw);},now);
  assert.deepEqual(r.sources.map(s=>s.id).sort(),["calcio-como","como-it","curated","project","tcc"]);
  assert.equal(r.discoveredLinks,1);
  assert.ok(sqlite.prepare("SELECT source_id FROM editorial_collection WHERE source_id='tmw'").get());
  assert.ok(requests.every(raw=>["raw.githubusercontent.com","www.comofootball.com","www.calciocomo.it","www.tuttocalciocomo.it"].includes(new URL(raw).hostname)));
  const other={...snapshot.news[0],publisher:"Espansione TV",url:"https://www.espansionetv.it/news/example"};
  assert.equal(normalizeProject({...snapshot,news:[other]},now).items.length,0);
 }finally{sqlite.close();}
});

test("collection exposes a bounded metadata-only evidence queue and live feed diagnostics",async()=>{
 const {db,sqlite}=setup();
 try{
  const r=await collectNews(db,async raw=>{
   const host=new URL(raw).hostname;
   if(host==="raw.githubusercontent.com")return Response.json({...snapshot,news:[]});
   if(host==="www.comofootball.com")return new Response("Not found",{status:404});
   return fetcher(raw);
  },now);
  assert.equal(r.awaitingEvidence,1);assert.equal(r.evidenceQueue.length,1);
  assert.equal(r.evidenceQueue[0].url,"https://calciocomo.it/news/fresh-example");
  assert.ok(!JSON.stringify(r.evidenceQueue).includes("Private RSS original headline"));
  assert.equal(r.sources.find(s=>s.id==="como-it").feedAttempts.length,2);
  assert.equal((await collectionStatus(db,now)).evidenceQueue.length,1);
 }finally{sqlite.close();}
});

test("researched match evidence covers the verified matching result URL without deleting it",async()=>{
 const {db,sqlite}=setup();
 try{
  const match="https://www.calciocomo.it/finale-como-bologna-2-1-rimonta-ispanica-per-i-lariani/";
  const r=await collectNews(db,async raw=>{
   const host=new URL(raw).hostname;
   if(host==="www.calciocomo.it")return new Response(rss(match,"Como Bologna match result"));
   return fetcher(raw);
  },now);
  assert.equal(r.curatedEvidenceCount,4);
  assert.equal(r.discoveredLinks,1);assert.equal(r.awaitingEvidence,0);
  assert.ok(sqlite.prepare("SELECT items_json FROM editorial_collection WHERE source_id='calcio-como'").get().items_json.includes("finale-como-bologna"));
 }finally{sqlite.close();}
});

test("advisory editorial priorities keep every link, distinguish formats and protect material developments",async()=>{
 const {editorialPriority}=await import("./editorial-priority.mjs");
 const item=(slug,category="Football")=>({url:"https://calciocomo.it/"+slug,category});
 assert.equal(editorialPriority(item("pagelle-dei-tifosi")).priority,"low");
 assert.equal(editorialPriority(item("addai-titolare-le-formazioni-di-como-bologna")).priority,"low");
 assert.equal(editorialPriority(item("pagelle-infortunio-di-un-giocatore")).priority,"high");
 assert.equal(editorialPriority(item("intervista-fabregas")).priority,"high");
 assert.equal(editorialPriority(item("news-generiche")).priority,"normal");
 assert.equal(editorialPriority(item("notizie","Transfers")).priority,"high");
 assert.equal(editorialPriority(item("pagelle-primavera","Academy")).priority,"low");
 assert.equal(editorialPriority(item("sondaggio-squalifica","Club")).priority,"high");
 assert.equal(editorialPriority(item("pagelle-partita-rinviata")).priority,"high");
 assert.equal(editorialPriority(item("sondaggio","Tickets")).priority,"high");
 const {db,sqlite}=setup();
 try{
  const rssBody="<rss><channel>"+["pagelle-dei-tifosi","intervista-fabregas","news-generiche"].map(slug=>"<item><title>Fixture article "+slug+"</title><link>https://calciocomo.it/"+slug+"</link><pubDate>2026-12-13T09:00:00Z</pubDate></item>").join("")+"</channel></rss>";
  const r=await collectNews(db,async raw=>new URL(raw).hostname==="www.calciocomo.it"?new Response(rssBody):fetcher(raw),now);
  assert.equal(r.awaitingEvidence,3);
  assert.deepEqual(r.priorityCounts,{high:1,normal:1,low:1});
  assert.deepEqual(r.evidenceQueue.map(a=>a.priority),["high","normal","low"]);
 }finally{sqlite.close();}
});

test("curated batch sync changes evidence without deploy, retains last good revision and preserves source input keys",async()=>{
 const {db,sqlite}=setup();
 try{
  const {FRESH_EVIDENCE}=await import("./fresh-evidence.mjs");
  const {normalizeCurated}=await import("./collection.mjs");
  const initial={schema:1,revision:1,kind:"1907-plus-original-editorial-notes",notes:FRESH_EVIDENCE};
  const get=async raw=>raw.endsWith("/data/curated-evidence.json")?Response.json(initial):fetcher(raw);
  const prior=(await candidates(db,"test",now)).filter(x=>x.evidenceKind==="fresh-editorial").map(x=>x.id).sort();
  const r=await collectNews(db,get,now);
  assert.equal(r.curatedEvidenceOrigin,"synced_batch");assert.equal(r.curatedEvidenceCount,4);
  assert.deepEqual((await candidates(db,"test",now)).filter(x=>x.evidenceKind==="fresh-editorial").map(x=>x.id).sort(),prior);
  const fresh={publisher:"Calcio Como",url:"https://calciocomo.it/news/new-test",date:"2026-12-13",category:"Football",status:"reported",credit:"1907 Plus",factNotes:"Fictional independently composed editorial evidence for a new story.",headlineAnchors:[]};
  const next={...initial,revision:2,notes:[...initial.notes,fresh]};
  const updated=await collectNews(db,async raw=>raw.endsWith("/data/curated-evidence.json")?Response.json(next):fetcher(raw),now+1000);
  assert.equal(updated.curatedEvidenceCount,5);
  assert.ok((await candidates(db,"test",now+1000)).some(c=>c.url===fresh.url));
  const rollback=await collectNews(db,get,now+2000);
  assert.equal(rollback.curatedEvidenceCount,5);
  assert.equal(rollback.sources.find(s=>s.id==="curated").revision,2);
  assert.throws(()=>normalizeCurated({...next,notes:[{...fresh,publisher:"Tutto Calcio Como"}]},now));
  assert.throws(()=>normalizeCurated({...next,notes:[{...fresh,headlineAnchors:["Absent"]}]},now));
  assert.throws(()=>normalizeCurated({...next,notes:[fresh,fresh]},now));
  const failed=await collectNews(db,async raw=>raw.endsWith("/data/curated-evidence.json")?Response.json({...next,notes:[{...fresh,url:"https://other.invalid/example"}]}):fetcher(raw),now+3000);
  assert.equal(failed.curatedEvidenceCount,5);assert.equal(failed.sources.find(s=>s.id==="curated").status,"unavailable");
  const empty=await collectNews(db,async raw=>raw.endsWith("/data/curated-evidence.json")?Response.json({...next,revision:3,notes:[]}):fetcher(raw),now+4000);
  assert.equal(empty.curatedEvidenceCount,0);assert.equal(empty.curatedEvidenceOrigin,"synced_batch");
 }finally{sqlite.close();}
});

test("discovery history survives feed rotation, prioritizes fresh research and never stores source copy",async()=>{
 const {db,sqlite}=setup();
 try{
  const rssAt=(slug,iso)=>"<rss><channel><item><title>Fixture "+slug+"</title><link>https://calciocomo.it/"+slug+"</link><pubDate>"+iso+"</pubDate><description>Never store this body</description></item></channel></rss>";
  const run=(slug,iso,at)=>collectNews(db,async raw=>new URL(raw).hostname==="www.calciocomo.it"?new Response(rssAt(slug,iso)):fetcher(raw),at);
  const initial=await run("intervista-fabregas-new","2026-12-13T09:00:00Z",now);
  assert.equal(initial.researchReadyCount,1);
  const rotated=await run("pagelle-dei-tifosi-new","2026-12-13T09:30:00Z",now+1000);
  assert.equal(rotated.discoveredLinks,2);
  assert.equal(rotated.awaitingEvidence,2);
  assert.equal(rotated.researchReadyCount,1);
  assert.equal(rotated.deferredCounts.lowPriority,1);
  assert.ok(rotated.researchQueue[0].url.endsWith("intervista-fabregas-new"));
  const stale=await run("late-collector","2026-12-13T09:00:00Z",now);
  assert.equal(stale.discoveredLinks,2);
  const later=await collectionStatus(db,now+4*86400000);
  assert.equal(later.researchReadyCount,0);
  assert.equal(later.deferredCounts.olderThan72Hours,1);
  assert.equal(later.awaitingEvidence,2);
  const raw=sqlite.prepare("SELECT items_json FROM editorial_collection WHERE source_id='calcio-como'").get().items_json;
  assert.ok(!raw.includes("Never store")&&!raw.includes("Fixture"));
 }finally{sqlite.close();}
});
test("discovery merge is bounded, validates hosts and expires old metadata",async()=>{
 const {mergeDiscovery}=await import("./collection.mjs");
 const item=(i,at=now)=>({publisher:"Calcio Como",url:"https://calciocomo.it/story-"+i,publishedAt:new Date(at).toISOString(),category:"Football",headline:"Not persisted"});
 const rows=Array.from({length:100},(_,i)=>item(i,now-i*60000));
 rows.push(item("expired",now-31*86400000),{...item("wrong"),url:"https://evil.invalid/story"});
 const merged=mergeDiscovery("calcio-como",rows,[{...item(0),url:"https://www.calciocomo.it/story-0/?utm_source=test"}],now);
 assert.equal(merged.length,80);
 assert.equal(new Set(merged.map(x=>x.url)).size,80);
 assert.ok(merged.every(x=>!Object.hasOwn(x,"headline")&&!x.url.includes("expired")&&!x.url.includes("evil")));
 assert.equal(mergeDiscovery("tcc",rows,[],now).length,0);
});

test("versioned research decisions defer exact metadata only, never become factual evidence, and can be reversed",async()=>{
 const {db,sqlite}=setup();
 try{
  const {normalizeCurated}=await import("./collection.mjs");
  const {FRESH_EVIDENCE}=await import("./fresh-evidence.mjs");
  const link="https://calciocomo.it/news/old-preview-example",publishedAt="2026-12-13T09:00:00.000Z";
  const d={publisher:"Calcio Como",url:link,category:"Football",publishedAt,reason:"outdated_preview"};
  const batch={schema:1,revision:1,kind:"1907-plus-original-editorial-notes",notes:FRESH_EVIDENCE,researchDecisions:[d]};
  const run=(b,date,at)=>collectNews(db,async raw=>{
   if(raw.endsWith("/data/curated-evidence.json"))return Response.json(b);
   if(new URL(raw).hostname==="www.calciocomo.it")return new Response("<rss><channel><item><title>Fixture general report</title><link>"+link+"</link><pubDate>"+date+"</pubDate></item></channel></rss>");
   return fetcher(raw);
  },at);
  const initial=await run(batch,publishedAt,now);
  assert.equal(initial.curatedEvidenceCount,4);
  assert.equal(initial.sources.find(s=>s.id==="curated").count,4);
  assert.equal(initial.awaitingEvidence,1);assert.equal(initial.researchReadyCount,0);
  assert.equal(initial.editoriallyDeferredCount,1);
  assert.equal(initial.evidenceQueue[0].researchReason,"outdated_preview");
  assert.ok(!(await candidates(db,"test",now)).some(c=>c.url===link));
  const next=await run(batch,"2026-12-13T09:30:00Z",now+1000);
  assert.equal(next.researchReadyCount,1);assert.equal(next.editoriallyDeferredCount,0);
  const updated={...batch,revision:2,researchDecisions:[{...d,publishedAt:"2026-12-13T09:30:00Z"}]};
  const again=await run(updated,"2026-12-13T09:30:00Z",now+2000);
  assert.equal(again.researchReadyCount,0);
  const reopened=await run({...updated,revision:3,researchDecisions:[]},"2026-12-13T09:30:00Z",now+3000);
  assert.equal(reopened.researchReadyCount,1);
  assert.throws(()=>normalizeCurated({...batch,researchDecisions:[{...d,reason:"unknown"}]},now));
  assert.throws(()=>normalizeCurated({...batch,researchDecisions:[d,d]},now));
  assert.throws(()=>normalizeCurated({...batch,researchDecisions:[{...d,url:"https://other.invalid/example"}]},now));
 }finally{sqlite.close();}
});
