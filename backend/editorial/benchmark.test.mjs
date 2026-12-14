import test from "node:test";
import assert from "node:assert/strict";
import {handle,LANGS} from "./worker.mjs";
import {GEMINI_MODEL,generateGemini} from "./gemini.mjs";
const token="test-only-secret-0123456789-abcdefgh",key="test-only-gemini-key-not-real";
const editions=Object.fromEntries(LANGS.map(l=>[l,{headline:"Example Gazette: fictional proposal "+l,summary:"Example Gazette says a proposal is not approved. "+l}]));
const geminiResponse=()=>Response.json({candidates:[{finishReason:"STOP",content:{parts:[{text:JSON.stringify({editions})}]}}]});
const body={case:"proposal",provider:"both",privateTestAttested:true,freeProjectAttested:true};
const req=(data=body,auth=true)=>new Request("https://example.test/benchmark",{method:"POST",headers:{"Content-Type":"application/json",...(auth?{Authorization:"Bearer "+token}:{})},body:JSON.stringify(data)});
test("both providers compare the same fixed fictional evidence, with separate results",async()=>{
 let cf=0,g=0,notes;
 const env={EDITORIAL_TEST_TOKEN:token,GEMINI_API_KEY:key,AI:{run:async(_model,opts)=>{cf++;notes=JSON.parse(opts.messages[1].content);return {response:{editions}};}}};
 const fetcher=async(url,opts)=>{g++;assert.equal(url,"https://generativelanguage.googleapis.com/v1beta/models/"+GEMINI_MODEL+":generateContent");assert.equal(opts.headers["x-goog-api-key"],key);assert.equal(opts.redirect,"manual");assert.ok(!url.includes(key));const input=JSON.parse(opts.body);assert.deepEqual(JSON.parse(input.contents[0].parts[0].text),notes);assert.equal(input.generationConfig.responseMimeType,"application/json");return geminiResponse();};
 const r=await handle(req(),env,{}, {geminiFetcher:fetcher});assert.equal(r.status,200);const out=await r.json();assert.equal(out.publishable,false);assert.equal(out.fictional,true);assert.equal(out.results.cloudflare.status,"passed_structural_checks");assert.equal(out.results.gemini.status,"passed_structural_checks");assert.equal(cf,1);assert.equal(g,1);assert.ok(!JSON.stringify(out).includes(key));
});
test("reject unauthenticated, custom input, and missing free-project attestation",async()=>{
 let calls=0;const env={EDITORIAL_TEST_TOKEN:token,GEMINI_API_KEY:key,AI:{run:async()=>{calls++;}}};const deps={geminiFetcher:async()=>{calls++;}};
 assert.equal((await handle(req(body,false),env,{},deps)).status,404);
 for(const b of [{...body,article:"private data"},{...body,case:"unknown"},{...body,freeProjectAttested:false},{...body,privateTestAttested:false}])assert.equal((await handle(req(b),env,{},deps)).status,400);
 assert.equal(calls,0);
});
test("Gemini quota errors do not retry, leak provider body or invoke Cloudflare",async()=>{
 let calls=0;const env={EDITORIAL_TEST_TOKEN:token,GEMINI_API_KEY:key,AI:{run:async()=>{throw Error("not requested");}}};
 const r=await handle(req({...body,provider:"gemini"}),env,{}, {geminiFetcher:async()=>{calls++;return new Response(key,{status:429});}});
 assert.equal(r.status,502);const b=await r.json();assert.equal(b.results.gemini.code,"gemini_quota_or_rate_limit");assert.equal(calls,1);assert.ok(!JSON.stringify(b).includes(key));
});
test("health exposes only configured boolean, without making calls",async()=>{
 const r=await handle(new Request("https://example.test/health",{headers:{Authorization:"Bearer "+token}}),{EDITORIAL_TEST_TOKEN:token,GEMINI_API_KEY:key});
 const b=await r.json();assert.equal(b.geminiConfigured,true);assert.equal(b.geminiMode,"private-fictional-benchmark-only");assert.ok(!JSON.stringify(b).includes(key));
});
test("reject truncated generation",async()=>{
 await assert.rejects(generateGemini({GEMINI_API_KEY:key},{system:"test",evidence:{},schema:{}},async()=>Response.json({candidates:[{finishReason:"MAX_TOKENS"}]})),{code:"gemini_incomplete_response"});
});

test("classifies provider rejection without returning message, key or project IDs",async()=>{
 const env={EDITORIAL_TEST_TOKEN:token,GEMINI_API_KEY:key};
 const cases=[
 [400,"FAILED_PRECONDITION","User location is not supported for the API use.","gemini_region_unavailable"],
 [400,"FAILED_PRECONDITION","Billing must be enabled for this project.","gemini_billing_required_or_restricted"],
 [400,"INVALID_ARGUMENT","Invalid response schema.","gemini_generation_config_rejected"],
 [400,"INVALID_ARGUMENT","API key not valid. Please pass a valid API key.","gemini_key_rejected"],
 [403,"PERMISSION_DENIED","Permission denied.","gemini_access_denied"],
 [404,"NOT_FOUND","Model not found.","gemini_model_unavailable"],
 [503,"UNAVAILABLE","Unavailable.","gemini_provider_unavailable"]
 ];
 for(const [status,providerCode,message,code] of cases){
  let calls=0;
  const r=await handle(req({...body,provider:"gemini"}),env,{}, {geminiFetcher:async()=>{calls++;return Response.json({error:{status:providerCode,message:message+" secret "+key+" project private123"}},{status});}});
  const b=await r.json();assert.equal(r.status,502);assert.equal(b.results.gemini.code,code);assert.equal(b.results.gemini.providerHttpStatus,status);assert.equal(calls,1);assert.ok(!JSON.stringify(b).includes(key));assert.ok(!JSON.stringify(b).includes("private123"));
 }
});

test("redirects are rejected without following the location or leaking credentials",async()=>{
 let calls=0;
 const r=await handle(req({...body,provider:"gemini"}),{EDITORIAL_TEST_TOKEN:token,GEMINI_API_KEY:key},{},{geminiFetcher:async(url,opts)=>{
  calls++;assert.equal(opts.redirect,"manual");return new Response(null,{status:307,headers:{Location:"https://other.invalid/"+key}});
 }});
 const b=await r.json();assert.equal(r.status,502);assert.equal(calls,1);assert.equal(b.results.gemini.code,"gemini_redirect_rejected");assert.equal(b.results.gemini.providerHttpStatus,307);assert.ok(!JSON.stringify(b).includes(key));
});
test("default transport preserves runtime fetch receiver and uses compatible redirect mode",async()=>{
 const original=globalThis.fetch;let calls=0;
 try{
  globalThis.fetch=function(url,opts){assert.equal(this,globalThis);assert.equal(opts.redirect,"manual");calls++;return Promise.resolve(geminiResponse());};
  const r=await handle(req({...body,provider:"gemini"}),{EDITORIAL_TEST_TOKEN:token,GEMINI_API_KEY:key});
  assert.equal(r.status,200);assert.equal(calls,1);
 }finally{globalThis.fetch=original;}
});
test("runtime errors return safe fixed diagnostics",async()=>{
 for(const [error,code] of [[new TypeError("Illegal invocation "+key),"gemini_runtime_invocation_failed"],[new TypeError("Unsupported redirect mode "+key),"gemini_runtime_redirect_failed"],[new SyntaxError("Bad JSON "+key),"gemini_response_decode_failed"]]){
  const r=await handle(req({...body,provider:"gemini"}),{EDITORIAL_TEST_TOKEN:token,GEMINI_API_KEY:key},{},{geminiFetcher:async()=>{throw error;}});
  const b=await r.json();assert.equal(b.results.gemini.code,code);assert.ok(!JSON.stringify(b).includes(key));
 }
});

test("catalog is authenticated, lists 20 fictional cases, and invokes no models",async()=>{
 const env={EDITORIAL_TEST_TOKEN:token,AI:{run:async()=>{throw Error("Unexpected inference")}}};
 const request=auth=>new Request("https://example.test/benchmark/cases",{headers:auth?{Authorization:"Bearer "+token}:{}});
 assert.equal((await handle(request(false),env)).status,404);
 const r=await handle(request(true),env);assert.equal(r.status,200);const b=await r.json();assert.equal(b.cases.length,20);assert.equal(new Set(b.cases.map(c=>c.id)).size,20);assert.ok(b.cases.every(c=>c.reviewCriterion));assert.equal(b.reviewDimensions.reduce((s,d)=>s+d.weight,0),100);assert.equal(b.publishable,false);
});
test("scorecard measures structure and leaves semantic quality explicitly unreviewed",async()=>{
 const r=await handle(req({...body,provider:"cloudflare"}),{EDITORIAL_TEST_TOKEN:token,AI:{run:async()=>({response:{editions}})}});
 const q=(await r.json()).results.cloudflare.quality;assert.equal(q.languageCount,6);assert.equal(q.humanReviewRequired,true);assert.equal(q.overallQualityScore,null);assert.ok(Object.values(q.perLanguage).every(x=>x.requiredAnchorsPresent&&x.humanRatings===null&&x.weightedScore===null));
});
test("all fictional cases have anchors present in their fixed evidence",async()=>{
 const {CASES}=await import("./benchmark.mjs");
 for(const [id,c] of Object.entries(CASES)){const facts=c.sources.map(s=>s.factNotes).join(" ");assert.ok(c.mustPreserve.every(a=>facts.includes(a)),id);}
});

test("scorecard accepts established localized anchors without awarding human quality scores",async()=>{
 const {qualityScorecard}=await import("./benchmark.mjs");
 const q=qualityScorecard("proposal",{fr:{headline:"Côme reçoit Parme",summary:"Exemple de proposition."}},{mustPreserve:["Como","Parma"]});
 assert.equal(q.perLanguage.fr.requiredAnchorsPresent,true);
 assert.equal(q.overallQualityScore,null);
});
