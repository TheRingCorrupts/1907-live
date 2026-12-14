import test from "node:test";
import assert from "node:assert/strict";
import {catalog,recentInput,runLive,EXPECTED_REVISION} from "./test-live.mjs";
import {LANGS} from "./editorial-quality.mjs";
const token="test-only-secret-0123456789-abcdefgh";
const health={service:"1907-editorial-pilot",revision:EXPECTED_REVISION,mode:"draft-only",aiConfigured:true,geminiConfigured:true,geminiMode:"private-fictional-benchmark-only"};
test("catalog is offline, lists four researched and twenty fictional cases",()=>{
 const c=catalog();assert.equal(c.recent.length,4);assert.equal(c.fictional.length,20);
 assert.throws(()=>recentInput(99));assert.deepEqual(recentInput(0).mustPreserve,["Bologna","2–1"]);
});
test("no inference without explicit rights and free-project gates",async()=>{
 let calls=0;const fetcher=async()=>{calls++;};
 for(const options of [{mode:"recent"},{mode:"benchmark",attest:true,provider:"both"},{mode:"recent",attest:true,token:"short"}])await assert.rejects(runLive({token,fetcher,...options}));
 assert.equal(calls,0);
});
test("wrong deployed revision blocks inference",async()=>{
 let calls=0;await assert.rejects(runLive({mode:"recent",token,attest:true,fetcher:async()=>{calls++;return Response.json({...health,revision:33});}}),/not ready/);assert.equal(calls,1);
});
test("recent real evidence goes only to private draft endpoint, exactly once",async()=>{
 let calls=0;
 const r=await runLive({mode:"recent",index:0,token,attest:true,fetcher:async(url,opts)=>{
  calls++;assert.equal(opts.redirect,"error");
  if(calls===1){assert.ok(url.endsWith("/health"));return Response.json(health);}
  assert.ok(url.endsWith("/draft"));assert.deepEqual(JSON.parse(opts.body),recentInput(0));
  return Response.json({mode:"draft",publishable:false,reviewRequired:true,editions:Object.fromEntries(LANGS.map(l=>[l,{headline:"Como defeated Bologna 2–1 "+l,summary:"Bologna 2–1 match report "+l}]))});
 }});
 assert.equal(calls,2);assert.equal(r.localStructuralChecks,"passed");assert.equal(r.humanReviewRequired,true);assert.equal(r.publishable,false);
});
test("Gemini only receives the fixed fictional case identifier",async()=>{
 let calls=0;
 const r=await runLive({mode:"benchmark",caseId:"denial",provider:"both",token,attest:true,freeProjectAttested:true,fetcher:async(url,opts)=>{
  calls++;if(calls===1)return Response.json(health);
  assert.ok(url.endsWith("/benchmark"));
  assert.deepEqual(JSON.parse(opts.body),{case:"denial",provider:"both",privateTestAttested:true,freeProjectAttested:true});
  return Response.json({mode:"private-benchmark",fictional:true,publishable:false,reviewRequired:true,results:{}});
 }});
 assert.equal(calls,2);assert.equal(r.humanReviewRequired,true);
});
