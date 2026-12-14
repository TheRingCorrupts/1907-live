import test from "node:test";
import assert from "node:assert/strict";
import {reviewStories,validateStoryBatch,comparisonPlan,buildReview} from "./story-review.mjs";
import {handle} from "./worker.mjs";
const token="test-only-secret-0123456789-abcdefgh";
const base={category:"Transfers",event:"interest",status:"reported",team:"men",subjects:["Example Player","Como"],publishedAt:"2026-12-13T04:00:00Z",factNotes:"Fictional test: Como are reportedly considering Example Player. No offer or agreement.",title:"Example editorial headline",editorialTitleAttested:true};
const a={...base,id:"a",publisher:"Calcio Como",url:"https://www.calciocomo.it/example-fixture"};
const b={...base,id:"b",publisher:"Tutto Calcio Como",url:"https://www.tuttocalciocomo.it/mercato/example-fixture",title:"Titolo originale di prova",rssRightsAttested:true,publishedAt:"2026-12-13T03:00:00Z"};
const c={...base,id:"c",publisher:"Lariosport",url:"https://www.lariosport.it/example-fixture",publishedAt:"2026-12-13T05:00:00Z"};
const batch=(...stories)=>({notesAreOriginal:true,rightsAttested:true,stories});
test("Tutto leads identical reports even when another publisher is newer",async()=>{
 const r=await reviewStories(batch(a,c,b),{run:async()=>{throw Error("No AI needed")}},"model");
 assert.equal(r.proposedCardCount,1);const g=r.groups[0];assert.equal(g.lead.publisher,"Tutto Calcio Como");assert.equal(g.lead.title,b.title);assert.equal(g.lead.translationPubliclyEnabled,false);assert.deepEqual(new Set(g.proposedHiddenIds),new Set(["a","c"]));assert.equal(g.alternateSources.length,2);assert.equal(g.publishable,false);assert.equal("factNotes" in g.lead,false);
});
test("denial, new stage, official status, different team and changed numbers remain separate",async()=>{
 for(const delta of [{event:"denial"},{event:"offer"},{status:"official"},{team:"academy"},{factNotes:base.factNotes+" 5 million euros."},{publishedAt:"2026-12-09T03:00:00Z"}]){
  const r=await reviewStories(batch(a,{...b,...delta}),{run:async()=>{throw Error("No AI needed")}},"model");assert.equal(r.proposedCardCount,2);
 }
});
test("semantic suggestions compare original notes only, never publisher title or URL",async()=>{
 const other={...b,factNotes:"Fictional example: Example Player is reportedly being considered by Como; no offer or agreement."};
 const r=await reviewStories(batch(a,other),{run:async(_m,opts)=>{
  const input=JSON.parse(opts.messages[1].content);assert.equal(input.pairs.length,1);assert.ok(!opts.messages[1].content.includes(b.title));assert.ok(!opts.messages[1].content.includes(b.url));
  return {response:{comparisons:[{a:"a",b:"b",relation:"duplicate"}]}};
 }},"model");
 assert.equal(r.proposedCardCount,1);assert.equal(r.groups[0].lead.id,"b");assert.equal(r.groups[0].matchBasis,"ai_suggested");
});
test("related, uncertain, incomplete or failed comparisons stay separate",async()=>{
 const other={...b,factNotes:base.factNotes+" Other details."};
 for(const response of [{comparisons:[{a:"a",b:"b",relation:"related"}]},{comparisons:[{a:"a",b:"b",relation:"uncertain"}]},{comparisons:[]},{comparisons:[{a:"a",b:"unknown",relation:"duplicate"}]}]){
  const r=await reviewStories(batch(a,other),{run:async()=>({response})},"model");assert.equal(r.proposedCardCount,2);
 }
 const r=await reviewStories(batch(a,other),{run:async()=>{throw Error("Failed")}},"model");assert.equal(r.proposedCardCount,2);
});
test("no transitive grouping of distinct reports",()=>{
 const stories=validateStoryBatch(batch(a,b,c));
 const groups=buildReview(stories,[{a:"a",b:"b"},{a:"a",b:"c"}]);
 assert.equal(groups.length,2);
});
test("without Tutto prefer newest otherwise equal report",async()=>{
 const r=await reviewStories(batch(a,c),null,"model");assert.equal(r.groups[0].lead.id,"c");
});
test("rights, publisher host, duplicate IDs and protected endpoint",async()=>{
 for(const story of [{...b,rssRightsAttested:false},{...b,url:"https://tuttocalciocomo.it.evil.example/news"},{...a,editorialTitleAttested:false},{...b,id:"a"}])assert.throws(()=>validateStoryBatch(batch(a,story)));
 let calls=0;const env={EDITORIAL_TEST_TOKEN:token,AI:{run:async()=>{calls++;throw Error("No AI needed")}}};
 const req=auth=>new Request("https://example.test/story-review",{method:"POST",headers:{"Content-Type":"application/json",...(auth?{Authorization:"Bearer "+token}:{})},body:JSON.stringify(batch(a,b))});
 assert.equal((await handle(req(false),env)).status,404);
 const ok=await handle(req(true),env);assert.equal(ok.status,200);assert.equal((await ok.json()).publishable,false);assert.equal(calls,0);
});

test("reversed scores and changed numeric order are not sent to AI for duplicate review",async()=>{
 const left={...a,category:"Matchday",event:"result",factNotes:"Fictional test: Como won 2–1 against Example FC."};
 const right={...b,category:"Matchday",event:"result",factNotes:"Fictional test: Como lost 1–2 against Example FC."};
 let calls=0;
 const r=await reviewStories(batch(left,right),{run:async()=>{calls++;return {response:{comparisons:[{a:"a",b:"b",relation:"duplicate"}]}};}},"model");
 assert.equal(calls,0);assert.equal(r.proposedCardCount,2);
});
test("explicit denial mismatch stays separate without AI even when metadata agrees",async()=>{
 const left={...a,factNotes:"Fictional test: Como did not make an offer for Example Player."};
 const right={...b,factNotes:"Fictional test: Como made an offer for Example Player."};
 let calls=0;
 const r=await reviewStories(batch(left,right),{run:async()=>{calls++;}},"model");
 assert.equal(calls,0);assert.equal(r.proposedCardCount,2);
});
test("different notes for one canonical article remain separate; exact tracking duplicates still group",async()=>{
 const other={...a,id:"other",url:"https://calciocomo.it/example-fixture/?utm_medium=rss#top",factNotes:base.factNotes+" Another detail."};
 let calls=0;
 const ai={run:async()=>{calls++;}};
 const conflicting=await reviewStories(batch(a,other),ai,"model");
 assert.equal(conflicting.proposedCardCount,2);
 const exact=await reviewStories(batch(a,{...other,factNotes:a.factNotes}),ai,"model");
 assert.equal(exact.proposedCardCount,1);assert.equal(calls,0);
});
