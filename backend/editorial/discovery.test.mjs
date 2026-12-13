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
 assert.equal(normalizeDiscovery(rss("www.tuttomercatoweb.com","Como calcio news"),"tmw",now).length,1);
});
test("sources without configured feeds are external only, and cross-host redirects are rejected",async()=>{
 const r=await discover("lariosport",async()=>{throw Error("Must not fetch");},now);assert.equal(r.status,"external_only");
 let calls=0;const bad=await discover("calcio-como",async()=>{calls++;return new Response(null,{status:302,headers:{Location:"https://other.invalid/feed/"}});},now);assert.equal(bad.status,"unavailable");assert.equal(calls,1);
});

test("general news feeds require football context and classify relevant Como articles",()=>{
 assert.equal(normalizeDiscovery(rss("www.espansionetv.it","Como city road closure"),"espansione",now).length,0);
 const a=normalizeDiscovery(rss("www.espansionetv.it","Como calcio: ultime notizie di mercato"),"espansione",now);
 assert.equal(a.length,1);assert.equal(a[0].category,"Transfers");
 assert.equal(normalizeDiscovery(rss("www.corrieredellosport.it","Como 1907 news"),"corriere",now).length,1);
});

test("official feed diagnostics distinguish HTTP failure from HTML and do not expose bodies",async()=>{
 const {discoverOfficial}=await import("./discovery.mjs");
 const r=await discoverOfficial("it",async raw=>new URL(raw).pathname==="/feed/"?new Response("secret error",{status:404}):new Response("<html>not a feed</html>",{headers:{"Content-Type":"text/html"}}),now);
 assert.equal(r.status,"unavailable");
 assert.deepEqual(r.feedAttempts,[{language:"it",status:"unavailable",code:"http_error",httpStatus:404},{language:"en",status:"unavailable",code:"html_instead_of_feed",httpStatus:200}]);
 assert.ok(!JSON.stringify(r).includes("secret error"));
});
