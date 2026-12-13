import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {runPipeline,pipelineCards,candidates} from "./pipeline.mjs";
const now=Date.parse("2026-12-13T10:00:00Z"),model="test-model";
function setup(){
 const sqlite=new DatabaseSync(":memory:");
 for(const name of ["0001_library.sql","0003_pipeline.sql"])sqlite.exec(readFileSync(new URL("./migrations/"+name,import.meta.url),"utf8"));
 const statement=(sql,args=[])=>({bind(...v){return statement(sql,v);},first:async()=>sqlite.prepare(sql).get(...args)??null,all:async()=>({results:sqlite.prepare(sql).all(...args)}),run:async()=>({meta:{changes:Number(sqlite.prepare(sql).run(...args).changes)}})});
 return {sqlite,db:{prepare:statement}};
}
const draft=input=>({mode:"draft",publishable:false,category:input.category,status:input.status,editions:Object.fromEntries(["it","en","fr","es","de","id"].map(l=>[l,{headline:"Example headline "+l,summary:"Example summary "+l}]))});
test("automatic drafts are cached, bounded, and private; title-only TCC excluded",async()=>{
 const {db,sqlite}=setup();let calls=0;
 try{
  const eligible=await candidates(db,model,now);assert.ok(eligible.length>=6);assert.ok(eligible.every(c=>c.publisher!=="Tutto Calcio Como"&&c.evidenceKind==="project-summary"));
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
