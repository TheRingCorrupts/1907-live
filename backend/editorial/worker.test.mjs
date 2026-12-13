import test from "node:test";
import assert from "node:assert/strict";
import {handle,LANGS,validateInput,validateOutput,checkEvidence} from "./worker.mjs";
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

test("liveness and health diagnostics never invoke AI or expose token",async()=>{
 const AI={run:async()=>{throw Error("Unexpected inference")}};
 const env={AI,EDITORIAL_TEST_TOKEN:token};
 const request=(path,bearer)=>new Request("https://example.test"+path,{headers:bearer?{Authorization:"Bearer "+bearer}:{}});
 const ready=await handle(request("/ready"),{});
 assert.deepEqual(await ready.json(),{service:"1907-editorial-pilot",revision:3,mode:"draft-only"});
 const missing=await handle(request("/health",token),{AI});
 assert.equal(missing.status,503);assert.equal((await missing.json()).code,"secret_not_configured");
 assert.equal((await handle(request("/health",token),{AI,EDITORIAL_TEST_TOKEN:"short"})).status,503);
 const absent=await handle(request("/health"),env);assert.equal(absent.status,401);assert.equal((await absent.json()).code,"token_missing");
 const wrong=await handle(request("/health","incorrect"),env);assert.equal(wrong.status,401);assert.equal((await wrong.json()).code,"token_mismatch");
 const ok=await handle(request("/health",token),env);assert.equal(ok.status,200);assert.equal((await ok.json()).aiConfigured,true);
});

test("required evidence anchors must occur in editor notes",()=>{
 assert.throws(()=>validateInput({...fixture,mustPreserve:["Invented player"]}));
 assert.throws(()=>validateInput({...fixture,mustPreserve:"proposal"}));
 assert.deepEqual(validateInput({...fixture,mustPreserve:["proposal"]}).mustPreserve,["proposal"]);
});
test("reject omitted anchors and invented numeric tokens",()=>{
 const input=validateInput({...fixture,sources:[{...fixture.sources[0],factNotes:"Fictional test: Como drew 2–2 with Parma."}],mustPreserve:["Como","Parma","2–2"]});
 const good=Object.fromEntries(LANGS.map(l=>[l,{headline:"Como 2–2 Parma "+l,summary:"Sample wording "+l}]));
 assert.doesNotThrow(()=>checkEvidence(good,input));
 const missing={...good,fr:{headline:"Como Parma",summary:"Sample wording"}};
 assert.throws(()=>checkEvidence(missing,input));
 const added={...good,de:{headline:"Como 2–2 Parma",summary:"Invented 88th minute"}};
 assert.throws(()=>checkEvidence(added,input));
});
test("evidence failure never yields a draft",async()=>{
 const input={...fixture,sources:[{...fixture.sources[0],factNotes:"Fictional test: Como drew 2–2 with Parma."}],mustPreserve:["Como","Parma","2–2"]};
 const r=await handle(req(input),{EDITORIAL_TEST_TOKEN:token,AI:{run:async()=>({response:{editions}})}});
 assert.equal(r.status,502);assert.equal((await r.json()).publishable,false);
});
