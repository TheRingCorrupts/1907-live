import test from "node:test";
import assert from "node:assert/strict";
import {combinedPreview} from "./combined-preview.mjs";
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
 assert.equal(result.sources.find(s=>s.name==="TUTTOmercatoWEB").status,"unavailable");
 assert.ok(!JSON.stringify(result).includes("Do not copy"));
});
test("reviewed grouping suppresses known alternate URLs in combined view",async()=>{
 const cards=[{id:"test",publisher:"Tutto Calcio Como",url:"https://www.tuttocalciocomo.it/mercato/example",integration:"direct-rss",category:"Transfers",status:"reported",team:"men",publishedAt:"2026-12-13T09:00:00Z",editions:{it:{headline:"Reviewed original"}},alternateUrls:["https://calciocomo.it/news/example"]}];
 const db={prepare:()=>({first:async()=>({id:"test",created_at:"2026-12-13T09:00:00Z",cards_json:JSON.stringify(cards)})})};
 const r=await combinedPreview(db,"it",fetcher,now);
 assert.equal(r.articles.length,2);assert.ok(r.articles.some(a=>a.reviewed&&a.headline==="Reviewed original"));assert.ok(!r.articles.some(a=>a.publisher==="Calcio Como"));
});
