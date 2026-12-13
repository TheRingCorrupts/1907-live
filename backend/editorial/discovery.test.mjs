import test from "node:test";
import assert from "node:assert/strict";
import {normalizeDiscovery,discover} from "./discovery.mjs";
const now=Date.parse("2026-12-13T10:00:00Z");
const rss=(host,title)=>"<rss><channel><item><title>"+title+"</title><link>https://"+host+"/news/example</link><pubDate>2026-12-13T09:00:00Z</pubDate><description>Never copy this</description></item></channel></rss>";
test("private discovery exposes only original metadata, filters broad feeds and rejects foreign links",()=>{
 const a=normalizeDiscovery(rss("www.calciocomo.it","Como example news"),"calcio-como",now);
 assert.equal(a.length,1);assert.equal(a[0].integration,"discovery-only");assert.ok(!JSON.stringify(a).includes("Never copy"));
 assert.equal(normalizeDiscovery(rss("other.invalid","Como example"),"calcio-como",now).length,0);
 assert.equal(normalizeDiscovery(rss("www.tuttomercatoweb.com","Juventus news"),"tmw",now).length,0);
 assert.equal(normalizeDiscovery(rss("www.tuttomercatoweb.com","Como news"),"tmw",now).length,1);
});
test("sources without configured feeds are external only, and cross-host redirects are rejected",async()=>{
 const r=await discover("lariosport",async()=>{throw Error("Must not fetch");},now);assert.equal(r.status,"external_only");
 let calls=0;const bad=await discover("calcio-como",async()=>{calls++;return new Response(null,{status:302,headers:{Location:"https://other.invalid/feed/"}});},now);assert.equal(bad.status,"unavailable");assert.equal(calls,1);
});
