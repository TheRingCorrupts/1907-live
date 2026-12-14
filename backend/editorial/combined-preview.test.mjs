import test from "node:test";
import assert from "node:assert/strict";
import {combinedPreview,duplicatePreview} from "./combined-preview.mjs";
import {handle} from "./worker.mjs";
const now=Date.parse("2026-12-13T10:00:00Z");
const rss=(url,title)=>"<rss><channel><item><title>"+title+"</title><link>"+url+"</link><pubDate>2026-12-13T09:00:00Z</pubDate><description>Do not copy</description></item></channel></rss>";
const fetcher=async url=>{
 const host=new URL(url).hostname;
 if(host==="www.tuttocalciocomo.it")return new Response(rss("https://www.tuttocalciocomo.it/mercato/example","Como Tutto example"));
 if(host==="www.calciocomo.it")return new Response(rss("https://www.calciocomo.it/news/example","Como Calcio example"));
 if(host==="www.comofootball.com")return new Response(rss("https://comofootball.com/news/example","Como club example"));
 return new Response("Unavailable",{status:503});
};
test("one private feed includes multiple actual fixture sources even when D1 or a publisher fails",async()=>{
 const result=await combinedPreview(undefined,"it",fetcher,now);
 assert.equal(result.publishable,false);assert.equal(result.articles.length,3);
 assert.deepEqual(new Set(result.articles.map(a=>a.publisher)),new Set(["Tutto Calcio Como","Calcio Como","Como 1907"]));
 assert.deepEqual(result.sources.map(s=>s.name),["Tutto Calcio Como","Como 1907","Calcio Como","Reviewed editorial"]);
 assert.deepEqual(result.externalSources.map(s=>s.name),["Lariosport","Espansione TV"]);
 assert.ok(!JSON.stringify(result).includes("Do not copy"));
});
test("reviewed grouping suppresses known alternate URLs in combined view",async()=>{
 const cards=[{id:"test",publisher:"Tutto Calcio Como",url:"https://www.tuttocalciocomo.it/mercato/example",integration:"direct-rss",category:"Transfers",status:"reported",team:"men",publishedAt:"2026-12-13T09:00:00Z",editions:{it:{headline:"Reviewed original"}},alternateUrls:["https://calciocomo.it/news/example"]}];
 const db={prepare:()=>({first:async()=>({id:"test",created_at:"2026-12-13T09:00:00Z",cards_json:JSON.stringify(cards)})})};
 const r=await combinedPreview(db,"it",fetcher,now);
 assert.equal(r.articles.length,2);assert.ok(r.articles.some(a=>a.reviewed&&a.headline==="Reviewed original"));assert.ok(!r.articles.some(a=>a.publisher==="Calcio Como"));
});

test("specific identical Italian RSS headline prefers Tutto; changed claims, language, category, time and reviewed cards stay separate",()=>{
 const headline="Como, il giovane attaccante resta in dubbio per la partita";
 const base={language:"it",category:"Matchday",publishedAt:"2026-12-13T09:00:00Z",reviewed:false,headline};
 const lead={...base,publisher:"Tutto Calcio Como",integration:"direct-rss",url:"https://tuttocalciocomo.it/news/one"};
 const other=(id,change={})=>({...base,publisher:"Calcio Como",integration:"discovery-only",url:"https://calciocomo.it/news/"+id,...change});
 const entries=[lead,other("exact",{headline:headline.toUpperCase()}),other("denial",{headline:"Como, il giovane attaccante non resta in dubbio per la partita"}),other("english",{language:"en"}),other("different-category",{category:"Transfers"}),other("old",{publishedAt:"2026-12-10T09:00:00Z"}),other("reviewed",{reviewed:true}),other("draft",{integration:"editorial"})];
 const r=duplicatePreview(entries);
 assert.deepEqual([...r.suppressed],["https://calciocomo.it/news/exact"]);
 assert.ok(r.candidates.some(a=>a.url.endsWith("/denial")));
 assert.ok(r.candidates.find(a=>a.url.endsWith("/denial")).comparisons[0].differenceFlags.includes("denial_differs"));
 assert.equal(r.groups.length,1);assert.equal(r.groups[0].leadUrl,lead.url);assert.deepEqual(r.groups[0].alternateSources,[{publisher:"Calcio Como",url:"https://calciocomo.it/news/exact"}]);
 assert.equal(duplicatePreview([...entries,{...lead,url:"https://tuttocalciocomo.it/news/two"}]).suppressed.size,0);
});
test("combined feed prefers Tutto for exact RSS matches and preserves official navigation",async()=>{
 const title="Como, il giovane attaccante resta in dubbio per la partita";
 const duplicateFetcher=async url=>{
  const host=new URL(url).hostname;
  if(host==="www.tuttocalciocomo.it")return new Response(rss("https://www.tuttocalciocomo.it/news/example",title));
  if(host==="www.calciocomo.it")return new Response(rss("https://www.calciocomo.it/news/example",title));
  if(host==="www.comofootball.com")return new Response(rss("https://comofootball.com/news/example",title));
  return new Response("Unavailable",{status:503});
 };
 const r=await combinedPreview(undefined,"it",duplicateFetcher,now);
 assert.deepEqual(r.articles.map(a=>a.publisher),["Tutto Calcio Como"]);
 assert.equal(r.officialArticles.length,1);
 assert.equal(r.duplicateCoverage.exactHeadlineSuppressed,2);
 assert.equal(r.articles[0].headline,title);
 assert.equal(r.articles[0].alternateSources.length,2);
 assert.deepEqual(new Set(r.articles[0].alternateSources.map(a=>a.publisher)),new Set(["Calcio Como","Como 1907"]));
 assert.equal(r.duplicateCoverage.groups[0].matchBasis,"identical_rss_headline");
});

test("preview requests only core publishers, falls back to original English official feed",async()=>{
 const requests=[];
 const r=await combinedPreview(undefined,"it",async raw=>{
  requests.push(raw);const u=new URL(raw);
  if(u.hostname==="www.comofootball.com"&&u.pathname==="/feed/")return new Response("Unavailable",{status:503});
  return fetcher(raw);
 },now);
 assert.equal(r.officialArticles[0].language,"en");
 assert.equal(r.sources.find(s=>s.name==="Como 1907").feedLanguage,"en");
 assert.ok(requests.every(raw=>["www.comofootball.com","www.calciocomo.it","www.tuttocalciocomo.it"].includes(new URL(raw).hostname)));
});

test("similar score and transfer claims are never collapsed; ambiguous identical TCC leads remain separate",()=>{
 const base={language:"it",category:"Transfers",publishedAt:"2026-12-13T09:00:00Z",reviewed:false};
 const a={...base,publisher:"Tutto Calcio Como",integration:"direct-rss",url:"https://tuttocalciocomo.it/news/one",headline:"Como, nuova offerta da 10 milioni per il giovane attaccante"};
 const b={...base,publisher:"Calcio Como",integration:"discovery-only",url:"https://calciocomo.it/news/two",headline:"Como, nuova offerta da 12 milioni per il giovane attaccante"};
 const c={...b,url:"https://calciocomo.it/news/three",headline:"Como, nuovo accordo da 10 milioni per il giovane attaccante"};
 const r=duplicatePreview([a,b,c]);
 assert.equal(r.suppressed.size,0);
 assert.ok(r.candidates.find(x=>x.url===b.url).comparisons[0].differenceFlags.includes("numbers_differ"));
 assert.ok(r.candidates.every(x=>x.comparisons.every(y=>y.disposition==="keep_separate")));
 const exact={...b,headline:a.headline};
 const ambiguous=duplicatePreview([a,{...a,url:"https://tuttocalciocomo.it/news/another"},exact]);
 assert.equal(ambiguous.suppressed.size,0);assert.equal(ambiguous.groups.length,0);
});

test("launch mode does not contact paused publishers and hides their old reviewed cards",async()=>{
 const requests=[];
 const cards=[{id:"old",publisher:"Calcio Como",url:"https://calciocomo.it/news/old",integration:"editorial",category:"Football",publishedAt:"2026-12-13T09:00:00Z",editions:{it:{headline:"Old paused article",summary:"Old summary"}}}];
 const db={prepare:()=>({first:async()=>({cards_json:JSON.stringify(cards)})})};
 const r=await combinedPreview(db,"it",async raw=>{requests.push(raw);return fetcher(raw);},now,undefined,true);
 assert.deepEqual(new Set(r.articles.map(a=>a.publisher)),new Set(["Como 1907","Tutto Calcio Como"]));
 assert.equal(r.externalSources.length,0);
 assert.ok(requests.every(raw=>["www.comofootball.com","www.tuttocalciocomo.it"].includes(new URL(raw).hostname)));
});
