import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {handle,LANGS} from "./worker.mjs";
const token="test-only-secret-0123456789-abcdefgh";
function setup(){
 const sqlite=new DatabaseSync(":memory:");sqlite.exec(readFileSync(new URL("./migrations/0001_library.sql",import.meta.url),"utf8"));sqlite.exec(readFileSync(new URL("./migrations/0002_feed_preview.sql",import.meta.url),"utf8"));
 const statement=(sql,args=[])=>({bind(...v){return statement(sql,v);},first:async()=>sqlite.prepare(sql).get(...args)??null,all:async()=>({results:sqlite.prepare(sql).all(...args)}),run:async()=>({meta:{changes:Number(sqlite.prepare(sql).run(...args).changes)}})});
 const db={prepare:statement,batch:async stmts=>{sqlite.exec("BEGIN");try{const results=[];for(const stmt of stmts)results.push(await stmt.run());sqlite.exec("COMMIT");return results;}catch(e){sqlite.exec("ROLLBACK");throw e;}}};
 return {db,sqlite};
}
const req=(path,body,auth=true)=>new Request("https://example.test"+path,{method:body===undefined?"GET":"POST",headers:{...(auth?{Authorization:"Bearer "+token}:{}),...(body===undefined?{}:{"Content-Type":"application/json"})},body:body===undefined?undefined:JSON.stringify(body)});
const input={rightsAttested:true,notesAreOriginal:true,category:"Club",status:"reported",sources:[{name:"Example only",url:"https://www.calciocomo.it/example-fixture",factNotes:"Fictional test notes: a proposal is being discussed; it is not approved."}]};
const editions=Object.fromEntries(LANGS.map(l=>[l,{headline:"Example only: Proposal remains under discussion "+l,summary:"Example only reports the test proposal remains under discussion "+l}]));
test("library is private and optional; no AI when unbound",async()=>{
 const env={EDITORIAL_TEST_TOKEN:token,AI:{run:async()=>{throw Error("Unexpected inference")}}};
 assert.equal((await handle(req("/library/drafts",undefined,false),env)).status,404);
 assert.equal((await handle(req("/library/drafts",input),env)).status,503);
 assert.equal((await handle(req("/health"),env).then(r=>r.json())).libraryConfigured,false);
});
test("persistent draft cache, new evidence, and explicit review gate",async()=>{
 const {db,sqlite}=setup();let calls=0;
 const env={EDITORIAL_TEST_TOKEN:token,EDITORIAL_DB:db,AI:{run:async()=>{calls++;return {response:{editions}};}}};
 try{
  const path="/library/drafts";
  const first=await handle(req(path,input),env).then(r=>r.json());
  assert.equal(first.cacheHit,false);assert.equal(first.reviewState,"pending");assert.equal(first.publishable,false);
  const second=await handle(req(path,{...input,sources:[{...input.sources[0],url:input.sources[0].url+"?utm_source=feed"}]}),env).then(r=>r.json());
  assert.equal(second.id,first.id);assert.equal(second.cacheHit,true);assert.equal(calls,1);
  const review=path+"/"+first.id+"/review";
  assert.equal((await handle(req(review,{decision:"accepted",humanReviewAttested:true}),env)).status,400);
  const accepted=await handle(req(review,{decision:"accepted",humanReviewAttested:true,allLanguagesChecked:true,rightsRechecked:true}),env).then(r=>r.json());
  assert.equal(accepted.reviewState,"accepted");assert.equal(accepted.publishable,false);
  assert.equal((await handle(req(review,{decision:"rejected",humanReviewAttested:true}),env)).status,409);
  const changed=await handle(req(path,{...input,sources:[{...input.sources[0],factNotes:input.sources[0].factNotes+" Discussion continues."}]}),env).then(r=>r.json());
  assert.notEqual(changed.id,first.id);assert.equal(changed.reviewState,"pending");assert.equal(calls,2);
  assert.equal((await handle(req(path),env).then(r=>r.json())).drafts.length,2);
 }finally{sqlite.close();}
});
test("persisted duplicates across days prefer Tutto, but denial stays separate",async()=>{
 const {db,sqlite}=setup();
 const env={EDITORIAL_TEST_TOKEN:token,EDITORIAL_DB:db,AI:{run:async()=>{throw Error("No AI needed")}}};
 const base={category:"Transfers",event:"interest",status:"reported",team:"men",subjects:["Example Player","Como"],publishedAt:"2026-12-12T10:00:00Z",factNotes:"Fictional test: Como are considering Example Player.",title:"Example editorial headline",editorialTitleAttested:true};
 const a={...base,id:"a",publisher:"Calcio Como",url:"https://www.calciocomo.it/example-fixture"};
 const b={...base,id:"b",publisher:"Tutto Calcio Como",url:"https://www.tuttocalciocomo.it/mercato/example-fixture",title:"Titolo originale di prova",rssRightsAttested:true,publishedAt:"2026-12-13T10:00:00Z"};
 const post=story=>handle(req("/library/stories",{notesAreOriginal:true,rightsAttested:true,stories:[story]}),env).then(r=>r.json());
 try{
  const first=(await post(a)).stories[0];
  const duplicate=(await post({...a,id:"other",url:a.url+"?utm_source=feed"})).stories[0];
  assert.equal(duplicate.id,first.id);
  await post(b);await post({...a,id:"denial",event:"denial",factNotes:"Fictional test: interest in Example Player denied."});
  const list=await handle(req("/library/stories"),env).then(r=>r.json());
  assert.equal(list.stories.length,3);assert.ok(list.stories.every(s=>!("factNotes" in s)));
  const review=await handle(req("/library/stories/"+first.id+"/review",{}),env).then(r=>r.json());
  assert.equal(review.historyCandidateCount,1);assert.equal(review.proposedCardCount,1);assert.equal(review.groups[0].lead.publisher,"Tutto Calcio Como");assert.equal(review.groups[0].lead.title,b.title);assert.equal(review.publishable,false);
 }finally{sqlite.close();}
});

test("private feed snapshot preserves publisher priority and title-only output across locales",async()=>{
 const {db,sqlite}=setup();
 const env={EDITORIAL_TEST_TOKEN:token,EDITORIAL_DB:db,AI:{run:async()=>{throw Error("No AI needed")}}};
 const path="/library/feed-preview";
 const base={category:"Transfers",event:"interest",status:"reported",team:"men",subjects:["Example Player","Como"],publishedAt:"2026-12-12T10:00:00Z",factNotes:"Fictional test: Como are considering Example Player.",title:"Example editorial headline",editorialTitleAttested:true};
 const a={...base,id:"a",publisher:"Calcio Como",url:"https://www.calciocomo.it/example-fixture"};
 const b={...base,id:"b",publisher:"Tutto Calcio Como",url:"https://www.tuttocalciocomo.it/mercato/example-fixture",title:"Titolo originale di prova",rssRightsAttested:true};
 const post=story=>handle(req("/library/stories",{notesAreOriginal:true,rightsAttested:true,stories:[story]}),env).then(r=>r.json());
 try{
  assert.equal((await handle(req(path,undefined,false),env)).status,404);
  assert.deepEqual((await handle(req(path),env).then(r=>r.json())).articles,[]);
  const first=(await post(a)).stories[0],second=(await post(b)).stories[0];
  const selection={humanReviewAttested:true,rightsRechecked:true,completeSnapshotAttested:true,groups:[{storyIds:[first.id,second.id],sameFactsAttested:true}]};
  assert.equal((await handle(req(path,{...selection,humanReviewAttested:false}),env)).status,400);
  const staged=await handle(req(path,selection),env).then(r=>r.json());assert.equal(staged.cardCount,1);assert.equal(staged.publishable,false);
  const feed=await handle(req(path+"?lang=fr&publisher=tutto-calcio-como"),env).then(r=>r.json());
  assert.equal(feed.articles[0].publisher,"Tutto Calcio Como");assert.equal(feed.articles[0].headline,b.title);assert.equal(feed.articles[0].language,"it");assert.equal("summary" in feed.articles[0],false);assert.equal("factNotes" in feed.articles[0],false);
  assert.deepEqual((await handle(req(path+"?publisher=editorial"),env).then(r=>r.json())).articles,[]);
  const denial=(await post({...a,id:"denial",event:"denial",factNotes:"Fictional test: interest in Example Player denied."})).stories[0];
  assert.equal((await handle(req(path,{...selection,groups:[{storyIds:[first.id,denial.id],sameFactsAttested:true}]}),env)).status,409);
 }finally{sqlite.close();}
});
test("editorial preview requires accepted draft with matching evidence and returns selected language",async()=>{
 const {db,sqlite}=setup();
 const env={EDITORIAL_TEST_TOKEN:token,EDITORIAL_DB:db,AI:{run:async()=>({response:{editions}})}};
 const path="/library/feed-preview";
 try{
  const story={id:"a",publisher:"Calcio Como",url:input.sources[0].url,title:"Example editorial headline",factNotes:input.sources[0].factNotes,category:"Club",event:"club",status:"reported",team:"club",subjects:["Como"],publishedAt:"2026-12-13T04:00:00Z",editorialTitleAttested:true};
  const stored=(await handle(req("/library/stories",{notesAreOriginal:true,rightsAttested:true,stories:[story]}),env).then(r=>r.json())).stories[0];
  const draft=await handle(req("/library/drafts",input),env).then(r=>r.json());
  const selection={humanReviewAttested:true,rightsRechecked:true,completeSnapshotAttested:true,groups:[{storyIds:[stored.id],draftId:draft.id}]};
  assert.equal((await handle(req(path,selection),env)).status,409);
  await handle(req("/library/drafts/"+draft.id+"/review",{decision:"accepted",humanReviewAttested:true,allLanguagesChecked:true,rightsRechecked:true}),env);
  assert.equal((await handle(req(path,selection),env)).status,200);
  const fr=await handle(req(path+"?lang=fr"),env).then(r=>r.json());
  assert.equal(fr.articles[0].headline,editions.fr.headline);assert.equal(fr.articles[0].summary,editions.fr.summary);assert.equal(fr.publishable,false);
  assert.equal((await handle(req(path+"?lang=unsupported"),env)).status,400);
 }finally{sqlite.close();}
});
