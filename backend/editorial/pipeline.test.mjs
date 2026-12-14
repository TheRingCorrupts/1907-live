import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {runPipeline,pipelineCards,candidates,generationOrder} from "./pipeline.mjs";
import {handle,LANGS} from "./worker.mjs";
const now=Date.parse("2026-12-13T10:00:00Z"),model="test-model";
function setup(){
 const sqlite=new DatabaseSync(":memory:");
 for(const name of ["0001_library.sql","0002_feed_preview.sql","0003_pipeline.sql"])sqlite.exec(readFileSync(new URL("./migrations/"+name,import.meta.url),"utf8"));
 const statement=(sql,args=[])=>({bind(...v){return statement(sql,v);},first:async()=>sqlite.prepare(sql).get(...args)??null,all:async()=>({results:sqlite.prepare(sql).all(...args)}),run:async()=>({meta:{changes:Number(sqlite.prepare(sql).run(...args).changes)}})});
 return {sqlite,db:{prepare:statement}};
}
const draft=input=>({mode:"draft",publishable:false,category:input.category,status:input.status,editions:Object.fromEntries(["it","en","fr","es","de","id"].map(l=>[l,{headline:"Example headline "+l,summary:"Example summary "+l}]))});
test("automatic drafts are cached, bounded, and private; title-only TCC excluded",async()=>{
 const {db,sqlite}=setup();let calls=0;
 try{
  const eligible=await candidates(db,model,now);assert.ok(eligible.length>=6);assert.ok(eligible.every(c=>["Como 1907","Calcio Como"].includes(c.publisher)&&["project-summary","fresh-editorial"].includes(c.evidenceKind)));
  const generate=async input=>{calls++;assert.ok(!JSON.stringify(input).includes("Tutto Calcio Como"));return draft(input);};
  for(let i=0;i<5;i++)await runPipeline(db,model,generate,now);
  assert.equal(calls,6);
  const cards=await pipelineCards(db,model,"fr",now);assert.equal(cards.length,6);assert.ok(cards.every(c=>c.aiDraft&&!c.reviewed&&c.language==="fr"&&c.datePrecision==="day"));
  sqlite.prepare("UPDATE editorial_drafts SET review_state='rejected' WHERE id=?").run(cards[0].id);
  assert.equal((await pipelineCards(db,model,"fr",now)).length,5);
  assert.equal(calls,6);
 }finally{sqlite.close();}
});
test("failed inference counts against daily budget and is not retried on same day",async()=>{
 const {db,sqlite}=setup();let calls=0;
 try{
  const fail=async()=>{calls++;throw Error("AI unavailable");};
  const first=await runPipeline(db,model,fail,now),second=await runPipeline(db,model,fail,now);
  assert.equal(first.attempted.length,2);assert.equal(second.attempted.length,2);
  assert.ok(first.attempted.every(a=>!second.attempted.some(b=>a.id===b.id)));
  for(let i=0;i<3;i++)await runPipeline(db,model,fail,now);
  assert.equal(calls,6);assert.equal((await pipelineCards(db,model,"it",now)).length,0);
 }finally{sqlite.close();}
});

test("real worker route generates, saves and reads different language editions without new inference on reads",async()=>{
 const {db,sqlite}=setup();let calls=0;
 const token="test-only-secret-0123456789-abcdefgh";
 const env={EDITORIAL_TEST_TOKEN:token,EDITORIAL_DB:db,AI:{run:async(_model,options)=>{calls++;const input=JSON.parse(options.messages[1].content),name=input.sources[0].name,anchors=input.headlineAnchors.join(" ");return {response:{editions:Object.fromEntries(LANGS.map(l=>[l,{headline:name+": Reported editorial update "+anchors+" "+l,summary:name+" reports independent factual notes "+l}]))}};}}};
 const req=(path,method="GET")=>new Request("https://example.test"+path,{method,headers:{Authorization:"Bearer "+token}});
 const deps={now,fetcher:async()=>new Response("unavailable",{status:503})};
 try{
  const initial=await handle(req("/library/pipeline/status"),env,{},deps).then(r=>r.json());
  assert.equal(initial.ready,true);assert.equal(initial.saved,0);
  const run=await handle(req("/library/pipeline/run","POST"),env,{},deps).then(r=>r.json());
  assert.equal(run.diagnostics.saved,2);assert.equal(run.attempted.length,2);
  for(const lang of LANGS){
   const feed=await handle(req("/preview/news?lang="+lang),env,{},deps).then(r=>r.json());
   assert.equal(feed.translationCoverage.prepared,2);assert.equal(feed.articles.length,2);
   assert.ok(feed.articles.every(a=>a.language===lang&&a.headline.endsWith(" "+lang)&&a.aiDraft&&!a.reviewed));
  }
  assert.equal(calls,2);
  sqlite.exec("DROP TABLE editorial_pipeline_attempts");
  const missing=await handle(req("/library/pipeline/status"),env,{},deps).then(r=>r.json());
  assert.equal(missing.code,"pipeline_migration_missing_or_unavailable");assert.equal(missing.saved,2);
  const denied=await handle(req("/library/pipeline/run","POST"),env,{},deps);
  assert.equal(denied.status,503);assert.equal((await denied.json()).code,"pipeline_migration_missing_or_unavailable");assert.equal(calls,2);
 }finally{sqlite.close();}
});
test("provider failures are separated from invalid model output without leaking raw provider errors",async()=>{
 const {db,sqlite}=setup(),token="test-only-secret-0123456789-abcdefgh";
 const req=()=>new Request("https://example.test/library/pipeline/run",{method:"POST",headers:{Authorization:"Bearer "+token}});
 try{
  const env={EDITORIAL_TEST_TOKEN:token,EDITORIAL_DB:db,AI:{run:async()=>{throw Error("quota exhausted secret-"+token);}}};
  const first=await handle(req(),env,{},{now}).then(r=>r.json());assert.ok(first.attempted.every(a=>a.code==="ai_quota_or_rate_limit"));assert.ok(!JSON.stringify(first).includes(token));
  env.AI.run=async()=>({response:"invalid"});
  const second=await handle(req(),env,{},{now}).then(r=>r.json());assert.ok(second.attempted.every(a=>a.code==="ai_output_invalid"));
 }finally{sqlite.close();}
});

test("status distinguishes prior-cache successes from missing draft records without inference",async()=>{
 const {db,sqlite}=setup();
 try{
  for(let i=0;i<3;i++)await runPipeline(db,"old-model",async input=>draft(input),now);
  const {pipelineStatus}=await import("./pipeline.mjs");
  const s=await pipelineStatus(db,"new-model",now,true);
  assert.equal(s.saved,0);assert.equal(s.automatedAttemptsToday,6);
  assert.equal(s.attemptsWithStoredDraft,6);assert.equal(s.attemptsWithoutStoredDraft,0);
  assert.equal(s.attemptsForPreviousOrOutOfScopeInputs,6);assert.equal(s.code,"daily_limit_previous_drafts_exist");
 }finally{sqlite.close();}
});

test("fresh independently researched evidence precedes historical backlog and match report is not duplicated",async()=>{
 const {db,sqlite}=setup();
 try{
  const c=await candidates(db,model,now);
  const recent=c.filter(a=>a.evidenceKind==="fresh-editorial");
  assert.equal(recent.length,4);
  assert.ok(c.slice(0,4).every(a=>a.evidenceKind==="fresh-editorial"));
  assert.equal(recent.filter(a=>a.publisher==="Como 1907"&&a.category==="Matchday").length,1);
  assert.ok(!c.some(a=>a.url.includes("finale-como-bologna-2-1")));
 }finally{sqlite.close();}
});

test("exact evidence fallback rechecks all editions, never marks reviewed, and current generation replaces it",async()=>{
 const {db,sqlite}=setup();
 try{
  const {savedDraft}=await import("./library.mjs");
  const c=(await candidates(db,model,now)).find(x=>x.evidenceKind==="fresh-editorial"&&x.category==="Matchday"&&x.publisher==="Calcio Como");
  const oldDraft=input=>({mode:"draft",publishable:false,category:input.category,status:input.status,editions:Object.fromEntries(LANGS.map(l=>[l,{headline:"Editorial match reaction "+input.headlineAnchors.join(" ")+" "+l,summary:input.sources[0].name+" reports original notes "+l}]))});
  const old=await savedDraft(db,c.input,"old-model",async input=>oldDraft(input));
  sqlite.prepare("UPDATE editorial_drafts SET review_state='accepted' WHERE id=?").run(old.id);
  const oldCards=await pipelineCards(db,model,"fr",now);
  assert.equal(oldCards.length,1);assert.equal(oldCards[0].previousDraft,true);assert.equal(oldCards[0].reviewed,false);
  const {pipelineStatus}=await import("./pipeline.mjs");
  let s=await pipelineStatus(db,model,now,true);assert.equal(s.saved,0);assert.equal(s.previousCompatibleDrafts,1);
  sqlite.prepare("UPDATE editorial_drafts SET review_state='rejected' WHERE id=?").run(old.id);
  assert.equal((await pipelineCards(db,model,"fr",now)).length,0);
  sqlite.prepare("UPDATE editorial_drafts SET review_state='pending' WHERE id=?").run(old.id);
  const changed=structuredClone(c.input);changed.sources[0].factNotes+=" Changed evidence.";
  await savedDraft(db,changed,"other-model",async input=>oldDraft(input));
  assert.equal((await pipelineCards(db,model,"fr",now)).length,1);
  const malformed=oldDraft(c.input);malformed.editions.de.headline="generic";
  sqlite.prepare("UPDATE editorial_drafts SET draft_json=? WHERE id=?").run(JSON.stringify(malformed),old.id);
  assert.equal((await pipelineCards(db,model,"fr",now)).length,0);
  sqlite.prepare("UPDATE editorial_drafts SET draft_json=? WHERE id=?").run(JSON.stringify(oldDraft(c.input)),old.id);
  await savedDraft(db,c.input,model,async input=>oldDraft(input));
  const current=await pipelineCards(db,model,"fr",now);
  assert.equal(current.length,1);assert.ok(!current[0].previousDraft);
  s=await pipelineStatus(db,model,now,true);assert.equal(s.saved,1);assert.equal(s.previousCompatibleDrafts,0);
 }finally{sqlite.close();}
});

test("generation favors operator notes and material fresh developments over routine coverage, without dropping candidates",()=>{
 const item=(slug,evidenceKind,category="Football")=>({url:"https://calciocomo.it/"+slug,evidenceKind,category});
 const low=item("pagelle-dei-tifosi","fresh-editorial");
 const normal=item("notizie","project-sync");
 const high=item("infortunio-giocatore","project-sync");
 const historical=item("mercato","project-summary","Transfers");
 const manual=item("pagelle","editor-notes");
 const anotherHigh=item("smentita","fresh-editorial","Transfers");
 const input=[low,normal,high,historical,manual,anotherHigh];
 assert.deepEqual(generationOrder(input),[manual,high,anotherHigh,normal,historical,low]);
 assert.deepEqual(input,[low,normal,high,historical,manual,anotherHigh]);
});

test("launch generation and previews retain only club evidence without deleting existing records",async()=>{
 const {db,sqlite}=setup();
 try{
  const previous=await candidates(db,model,now);
  const launch=await candidates(db,model,now,true);
  assert.ok(previous.some(c=>c.publisher==="Calcio Como"));
  assert.ok(launch.length>0&&launch.every(c=>c.publisher==="Como 1907"));
  const r=await runPipeline(db,model,async input=>{assert.equal(input.sources[0].name,"Como 1907");return draft(input);},now,true);
  assert.ok(r.attempted.length>0);
  assert.ok((await pipelineCards(db,model,"it",now,true)).every(c=>c.publisher==="Como 1907"));
  assert.ok((await candidates(db,model,now)).some(c=>c.publisher==="Calcio Como"));
 }finally{sqlite.close();}
});
