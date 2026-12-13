import test from "node:test";
import assert from "node:assert/strict";
import {prepareInputs,upload} from "./sync-private-evidence.mjs";
const now=Date.parse("2026-12-13T10:00:00Z");
const note={publisher:"Calcio Como",url:"https://calciocomo.it/news/fixture",date:"2026-12-13",category:"Football",summary:"Independent fictional notes for a test match.",credit:"1907 Plus",title:"Do not import this title",imageURL:"https://example.invalid/a.png"};
const snapshot={schema:1,revision:14,news:[note,{...note,publisher:"Tutto Calcio Como"},{...note,summary:undefined}],players:[{photoURL:"https://example.invalid"}]};
const curated={schema:1,revision:1,kind:"1907-plus-original-editorial-notes",notes:[]};
test("project projection excludes source headlines, images, other data and unapproved publishers",()=>{
 const r=prepareInputs(snapshot,curated,now);
 assert.equal(r.project.payload.news.length,1);
 assert.deepEqual(Object.keys(r.project.payload).sort(),["news","revision","schema"]);
 assert.equal(r.project.payload.news[0].summary,note.summary);
 assert.ok(!JSON.stringify(r).includes("Do not import")&&!JSON.stringify(r).includes("example.invalid")&&!JSON.stringify(r).includes("Tutto Calcio Como"));
});
test("upload fixed host and scope, redirects disabled, validates receipt",async()=>{
 const input=prepareInputs(snapshot,curated,now).project;
 const token="test-only-secret-0123456789-abcdefgh";
 const receipt=await upload("project",input,token,async(url,options)=>{
  assert.equal(url,"https://editorial-api.1907plus.com/library/collection/import/project");
  assert.equal(options.redirect,"error");assert.equal(options.headers.Authorization,"Bearer "+token);
  return Response.json({source:"project",revision:14,accepted:true,changed:true,publishable:false,sha256:"a".repeat(64)});
 });
 assert.equal(receipt.changed,true);assert.ok(!JSON.stringify(receipt).includes(token));
 await assert.rejects(upload("project",input,token,async()=>Response.json({}, {status:409})),/HTTP 409/);
 await assert.rejects(upload("project",input,token,async()=>Response.json({accepted:true,revision:13})),/receipt/);
});
