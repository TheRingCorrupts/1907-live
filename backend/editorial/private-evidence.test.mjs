import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {handle} from "./worker.mjs";
import {collectNews} from "./collection.mjs";
import {importPrivateInput,privateInputStatus,evidenceMode} from "./private-evidence.mjs";
const now=Date.parse("2026-12-13T10:00:00Z");
const admin="fixture-admin-0123456789-abcdefgh";
const writer="fixture-writer-0123456789-abcdefgh";
const note={publisher:"Calcio Como",url:"https://calciocomo.it/news/fixture",date:"2026-12-13",category:"Football",summary:"Independent fictional notes for a test match.",credit:"1907 Plus"};
const project={schema:1,notesAreOriginal:true,rightsAttested:true,payload:{schema:1,revision:14,news:[note]}};
const curated={schema:1,notesAreOriginal:true,rightsAttested:true,payload:{schema:1,revision:1,kind:"1907-plus-original-editorial-notes",notes:[]}};
function setup(){
 const sqlite=new DatabaseSync(":memory:");
 for(const name of ["0001_library.sql","0003_pipeline.sql","0004_collection.sql","0005_private_inputs.sql"])sqlite.exec(readFileSync(new URL("./migrations/"+name,import.meta.url),"utf8"));
 const statement=(sql,args=[])=>({bind(...v){return statement(sql,v);},first:async()=>sqlite.prepare(sql).get(...args)??null,all:async()=>({results:sqlite.prepare(sql).all(...args)}),run:async()=>({meta:{changes:Number(sqlite.prepare(sql).run(...args).changes)}})});
 return {sqlite,db:{prepare:statement}};
}
const request=(path,token,body)=>new Request("https://example.test"+path,{method:body?"POST":"GET",headers:{...(token?{Authorization:"Bearer "+token}:{}),...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{})});
test("private import auth is scoped; existing editor retains access; no AI",async()=>{
 const {db,sqlite}=setup();
 try{
  const env={EDITORIAL_TEST_TOKEN:admin,EDITORIAL_SYNC_TOKEN:writer,EDITORIAL_DB:db,AI:{run:async()=>{throw Error("Unexpected inference")}}};
  const run=(path,token,body)=>handle(request(path,token,body),env,{}, {now});
  const path="/library/collection/import/project";
  assert.equal((await run(path,null,project)).status,404);
  assert.equal((await run(path,"bad",project)).status,404);
  assert.equal((await run(path,writer,{...project,rightsAttested:false})).status,400);
  assert.equal((await run(path,writer,project)).status,200);
  assert.equal((await run(path,writer)).status,404);
  assert.equal((await run("/library/collection/import/status",writer)).status,404);
  assert.equal((await run("/library/collection/status",writer)).status,404);
  assert.equal((await run("/draft",writer,project)).status,404);
  assert.equal((await run("/library/collection/import/curated",admin,curated)).status,200);
  const status=await (await run("/library/collection/import/status",admin)).json();
  assert.equal(status.ready,true);assert.equal(status.mode,"legacy");
  assert.ok(!JSON.stringify(status).includes(note.summary));
  assert.equal(sqlite.prepare("SELECT count(*) n FROM editorial_collection").get().n,0);
 }finally{sqlite.close();}
});
test("revision integrity, canonical idempotency, and existing collection floor",async()=>{
 const {db,sqlite}=setup();
 try{
  sqlite.prepare("INSERT INTO editorial_collection(source_id,checked_at,status,source_revision) VALUES (?,?,?,?)").run("project",new Date(now).toISOString(),"loaded",15);
  assert.equal((await importPrivateInput(db,"project",project,now)).accepted,false);
  const next={...project,payload:{...project.payload,revision:15}};
  assert.equal((await importPrivateInput(db,"project",next,now)).changed,true);
  const same={...next,payload:{news:[{...note}],revision:15,schema:1}};
  assert.equal((await importPrivateInput(db,"project",same,now+1000)).changed,false);
  const changed={...next,payload:{...next.payload,news:[{...note,summary:"Different original notes for the fixture."}]}};
  assert.equal((await importPrivateInput(db,"project",changed,now+2000)).accepted,false);
  assert.equal((await importPrivateInput(db,"project",{...changed,payload:{...changed.payload,revision:16}},now+3000)).changed,true);
  assert.equal((await importPrivateInput(db,"project",next,now+4000)).accepted,false);
  assert.equal((await privateInputStatus(db,"legacy")).ready,false);
 }finally{sqlite.close();}
});
test("private collection never requests GitHub, retains prior data on missing input",async()=>{
 const {db,sqlite}=setup();
 try{
  const requests=[];
  const fetcher=async url=>{requests.push(url);return new Response("Unavailable",{status:503});};
  await importPrivateInput(db,"project",project,now);
  await importPrivateInput(db,"curated",curated,now);
  const result=await collectNews(db,fetcher,now,"private");
  assert.equal(result.projectEvidenceCount,1);assert.equal(result.curatedEvidenceCount,0);
  assert.ok(requests.length>0&&requests.every(url=>!url.includes("github")));
  sqlite.exec("DELETE FROM editorial_private_inputs WHERE source_id='project'");
  const failed=await collectNews(db,fetcher,now+1000,"private");
  assert.equal(failed.projectEvidenceCount,1);
  assert.equal(failed.sources.find(s=>s.id==="project").status,"unavailable");
  assert.throws(()=>evidenceMode("typo"));
 }finally{sqlite.close();}
});
test("reject unauthorized fields, publisher and duplicate evidence",async()=>{
 const {db,sqlite}=setup();
 try{
  for(const row of [{...note,title:"Copied headline"},{...note,publisher:"Tutto Calcio Como"},{...note,url:"https://evil.invalid/story"}]){
   await assert.rejects(importPrivateInput(db,"project",{...project,payload:{...project.payload,news:[row]}},now));
  }
  await assert.rejects(importPrivateInput(db,"project",{...project,payload:{...project.payload,news:[note,note]}},now));
  await assert.rejects(importPrivateInput(db,"curated",{...curated,payload:{...curated.payload,articleBody:"Not evidence"}},now));
 }finally{sqlite.close();}
});
