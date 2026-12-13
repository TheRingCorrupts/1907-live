import test from "node:test";
import assert from "node:assert/strict";
import {normalizePublisherFeed,fetchPublisherFeed,FEEDS} from "./publisher-feed.mjs";
import {handle} from "./worker.mjs";
const now=Date.parse("2026-12-13T12:00:00Z");
const token="test-only-secret-0123456789-abcdefgh";
const item=(title,url,date="Sun, 13 Dec 2026 10:00:00 GMT")=>"<item><title>"+title+"</title><link>"+url+"</link><pubDate>"+date+"</pubDate><description>Do not copy this article text.</description><enclosure url=\"https://example.test/photo.jpg\" /></item>";
const rss=(...items)=>"<?xml version=\"1.0\"?><rss version=\"2.0\"><channel>"+items.join("")+"</channel></rss>";
const good="https://www.tuttocalciocomo.it/mercato/example-123";
test("original titles only; source, dates, dedup and link controls",()=>{
 const xml=rss(item("Como &amp; Monza: notizia",good+"?utm_source=feed"),item("Duplicate",good),item("Other publisher","https://calciocomo.it/news/abc"),item("Stale headline",good+"4","Mon, 02 Nov 2026 10:00:00 GMT"),item("Future headline",good+"5","Mon, 14 Dec 2026 10:00:00 GMT"),item("Unsafe &lt;script&gt;",good+"6"));
 const articles=normalizePublisherFeed(xml,"all",now);
 assert.equal(articles.length,1);const a=articles[0];
 assert.equal(a.originalTitle,"Como & Monza: notizia");assert.deepEqual(a.headlines,{it:a.originalTitle});assert.equal(a.url,good);assert.equal(a.publisher,"Tutto Calcio Como");assert.equal(a.translationStatus,"permission_pending");assert.equal(a.publishable,false);assert.equal("summary" in a,false);assert.equal("description" in a,false);assert.equal("imageURL" in a,false);
});
test("section mismatch and entity declarations rejected",()=>{
 assert.equal(normalizePublisherFeed(rss(item("Titolo valido",good)),"women",now).length,0);
 assert.equal(normalizePublisherFeed(rss(item("Titolo valido",good)),"transfers",now)[0].category,"Transfers");
 assert.throws(()=>normalizePublisherFeed("<!DOCTYPE rss [<!ENTITY x 'unsafe'>]><rss/>","all",now));
 assert.throws(()=>normalizePublisherFeed("<rss><channel>","all",now));
});
test("private feed endpoint uses fixed allowlist, no AI calls",async()=>{
 let fetches=0;let aiCalls=0;
 const env={EDITORIAL_TEST_TOKEN:token,AI:{run:async()=>{aiCalls++;throw Error("Unexpected inference")}}};
 const fetcher=async(url,options)=>{fetches++;assert.equal(url,FEEDS.transfers.url);assert.equal(options.redirect,"manual");return new Response(rss(item("Titolo di mercato",good)));};
 const req=(path,auth=true)=>new Request("https://example.test"+path,{headers:auth?{Authorization:"Bearer "+token}:{}});
 const deps={fetcher,now};
 assert.equal((await handle(req("/publisher-feed?section=transfers",false),env,{},deps)).status,404);
 assert.equal((await handle(req("/publisher-feed?section=__proto__"),env,{},deps)).status,400);
 assert.equal((await handle(req("/publisher-feed?url=https://example.test"),env,{},deps)).status,400);
 assert.equal(fetches,0);
 const result=await handle(req("/publisher-feed?section=transfers"),env,{},deps);assert.equal(result.status,200);assert.equal(result.headers.get("Cache-Control"),"no-store");
 const body=await result.json();assert.equal(body.articles.length,1);assert.equal(body.publishable,false);assert.equal(body.translationPubliclyEnabled,false);assert.equal(fetches,1);assert.equal(aiCalls,0);
});
test("redirects and oversized responses fail closed",async()=>{
 await assert.rejects(fetchPublisherFeed("all",async()=>new Response(null,{status:302,headers:{Location:"https://example.test"}}),now));
 await assert.rejects(fetchPublisherFeed("all",async()=>new Response("x",{headers:{"Content-Length":"1000001"}}),now));
});
