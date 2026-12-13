import test from "node:test";
import assert from "node:assert/strict";
import {handle,LANGS,validateInput,validateOutput} from "./worker.mjs";
const token="test-only-secret-0123456789-abcdefgh";
const fixture={rightsAttested:true,notesAreOriginal:true,category:"Club",status:"reported",sources:[{name:"Example only",url:"https://www.calciocomo.it/example-fixture",factNotes:"Fictional test notes: a proposal is being discussed; it is not approved."}]};
const editions=Object.fromEntries(LANGS.map(l=>[l,{headline:"Test headline "+l,summary:"This is a test summary "+l}]));
const req=(body,auth=true)=>new Request("https://example.test/draft",{method:"POST",headers:{"Content-Type":"application/json",...(auth?{Authorization:"Bearer "+token}:{})},body:JSON.stringify(body)});
test("authorization fails closed before AI invocation",async()=>{
 let calls=0;const AI={run:async()=>{calls++;return {response:{editions}}}};
 assert.equal((await handle(req(fixture,false),{AI,EDITORIAL_TEST_TOKEN:token})).status,404);
 assert.equal((await handle(req(fixture),{AI})).status,404);
 assert.equal(calls,0);
});
test("requires explicit rights and original factual notes",()=>{
 assert.throws(()=>validateInput({...fixture,rightsAttested:false}));
 assert.throws(()=>validateInput({...fixture,notesAreOriginal:false}));
 assert.throws(()=>validateInput({...fixture,status:"official"}));
 assert.throws(()=>validateInput({...fixture,sources:[{...fixture.sources[0],url:"https://calciocomo.it.evil.example/news"}]}));
});
test("invalid input does not invoke AI",async()=>{
 let calls=0;const r=await handle(req({...fixture,rightsAttested:false}),{EDITORIAL_TEST_TOKEN:token,AI:{run:async()=>{calls++;}}});
 assert.equal(r.status,400);assert.equal(calls,0);
});
test("six complete editions, no publish capability, source identity fixed outside model",async()=>{
 let calls=0;
 const r=await handle(req(fixture),{EDITORIAL_TEST_TOKEN:token,AI:{run:async(_model,options)=>{calls++;assert.equal(options.max_tokens,1600);return {response:{editions}};}}});
 assert.equal(r.status,200);const body=await r.json();assert.equal(body.reviewRequired,true);assert.equal(body.publishable,false);assert.equal(body.status,"reported");assert.deepEqual(Object.keys(body.editions),LANGS);assert.equal(body.sources[0].url,fixture.sources[0].url);assert.equal(calls,1);
});
test("malformed and incomplete model output rejected",async()=>{
 assert.throws(()=>validateOutput({response:{editions:{en:editions.en}}}));
 const r=await handle(req(fixture),{EDITORIAL_TEST_TOKEN:token,AI:{run:async()=>({response:"not json"})}});
 assert.equal(r.status,502);assert.equal((await r.json()).publishable,false);
});
test("no publication route",async()=>{
 const r=await handle(new Request("https://example.test/publish",{method:"POST",headers:{Authorization:"Bearer "+token}}),{EDITORIAL_TEST_TOKEN:token});
 assert.equal(r.status,404);
});
