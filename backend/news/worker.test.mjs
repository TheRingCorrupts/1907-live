import test from "node:test";
import assert from "node:assert/strict";
import {classify,normalize,handle} from "./worker.mjs";
const source={name:"Example",website:"https://example.com",dedicated:true,imageHosts:["images.example.com"]};
test("classifies stadium, transfer and ticket headlines",()=>{
 assert.equal(classify("Progetto Sinigaglia: nuova concessione"),"Club");
 assert.equal(classify("Ludi parla del futuro","Calciomercato"),"Transfers");
 assert.equal(classify("Monza: divieto di vendita nel settore ospiti","Mercato"),"Tickets");
 assert.equal(classify("SEMM CUMASCH – CHRISTMAS PACK ‘26"),"Tickets");
 assert.equal(classify("SEMM CUMASCH - AUTUMN PACK 2026"),"Tickets");
 assert.equal(classify("Priority sale","Tickets"),"Tickets");
 assert.notEqual(classify("Christmas shirt launch"),"Tickets");
});
test("RSS date, thumbnail and destination validation",()=>{
 const now=Date.parse("2026-12-05T10:00:00Z");
 const xml='<rss><channel><item><title>Como Primavera</title><link>https://example.com/article</link><pubDate>Sat, 05 Dec 2026 09:00:00 GMT</pubDate><media:thumbnail url="https://images.example.com/photo.jpg"/></item><item><title>Bad</title><link>https://evil.example/</link><pubDate>Sat, 05 Dec 2026 09:00:00 GMT</pubDate></item></channel></rss>';
 const a=normalize(xml,source,now);assert.equal(a.length,1);assert.equal(a[0].category,"Academy");assert.equal(a[0].imageURL,"https://images.example.com/photo.jpg");
 assert.throws(()=>normalize('<!DOCTYPE rss><rss/>',source,now));
});

test("health and news endpoint, including harmless query strings",async()=>{
 const root="https://news.example";
 const health=await handle(new Request(root+"/health/"));
 assert.equal((await health.json()).status,"ok");
 const manifest={schema:1,sources:[{...source,feed:"https://example.com/rss",serverEnabled:false}]};
 let calls=0;
 const deps={fetcher:async()=>{calls++;return Response.json(manifest)},cache:{match:async()=>undefined,put:async()=>{}}};
 const response=await handle(new Request(root+"/news/?tracking=1"),{},deps);
 const body=await response.json();
 assert.equal(response.status,200);assert.equal(body.configStatus,"ok");assert.equal(body.status,"not_configured");
 assert.deepEqual(body.articles,[]);assert.deepEqual(body.activeSources,[]);assert.equal(calls,1);
});
test("manifest HTTP failure is explicit and fails closed",async()=>{
 const response=await handle(new Request("https://news.example/news"),{},{
  fetcher:async()=>new Response("Forbidden",{status:403}),
  cache:{match:async()=>undefined,put:async()=>{throw Error("should not cache failure")}}
 });
 const body=await response.json();
 assert.equal(response.status,200);assert.equal(body.status,"degraded");assert.equal(body.configStatus,"github_http_403");
 assert.deepEqual(body.activeSources,[]);assert.deepEqual(body.articles,[]);assert.equal(response.headers.get("Cache-Control"),"no-store");
});
test("cache errors cannot break the news endpoint",async()=>{
 const response=await handle(new Request("https://news.example/news"),{},{
  fetcher:async()=>Response.json({schema:1,sources:[]}),
  cache:{match:async()=>{throw Error("cache down")},put:async()=>{throw Error("cache down")}}
 });
 assert.equal(response.status,200);assert.equal((await response.json()).configStatus,"ok");
});
test("approved source yields real normalized articles; disabled sources are not fetched",async()=>{
 const now=new Date().toUTCString();
 const xml='<rss><channel><item><title>Como Primavera</title><link>https://example.com/article</link><pubDate>'+now+'</pubDate></item></channel></rss>';
 let calls=[];
 const approved={...source,feed:"https://example.com/rss",serverEnabled:true};
 const response=await handle(new Request("https://news.example/news"),{},{
  fetcher:async url=>{calls.push(url);return url===approved.feed?new Response(xml):Response.json({schema:1,sources:[approved,{...source,name:"Disabled",feed:"https://example.com/other",serverEnabled:false}]})},
  cache:{match:async()=>undefined,put:async()=>{}}
 });
 const body=await response.json();
 assert.equal(body.status,"ok");assert.deepEqual(body.activeSources,["Example"]);assert.equal(body.articles.length,1);assert.equal(calls.length,2);
});

test("headline-only sources retain author credit but omit images",()=>{
 const now=Date.parse("2026-12-05T10:00:00Z");
 const xml='<rss><channel><item><title>Como Primavera</title><link>https://example.com/article</link><pubDate>Sat, 05 Dec 2026 09:00:00 GMT</pubDate><dc:creator>Example Reporter</dc:creator><media:thumbnail url="https://images.example.com/photo.jpg"/></item></channel></rss>';
 const [article]=normalize(xml,{...source,serverImages:false},now);
 assert.equal(article.author,"Example Reporter");
 assert.equal(article.credit,"RSS · Example Reporter");
 assert.equal(article.imageURL,undefined);
});

test("configuration changes invalidate stale cache; empty responses are never stored",async()=>{
 const root="https://news.example";
 const cacheKeys=[],writes=[];
 const approved={...source,feed:"https://example.com/rss",serverEnabled:true};
 const cache={match:async key=>{cacheKeys.push(key.url);return undefined;},put:async key=>{writes.push(key.url);}};
 let manifest={schema:1,revision:3,sources:[]};
 const xml='<rss><channel><item><title>Como Primavera</title><link>https://example.com/article</link><pubDate>'+new Date().toUTCString()+'</pubDate></item></channel></rss>';
 const deps={cache,fetcher:async url=>url===approved.feed?new Response(xml):Response.json(manifest)};
 const first=await handle(new Request(root+"/news"),{},deps);
 assert.equal((await first.json()).status,"not_configured");
 assert.equal(first.headers.get("Cache-Control"),"no-store");
 assert.deepEqual(cacheKeys,[]);assert.deepEqual(writes,[]);
 manifest={schema:1,revision:4,sources:[approved]};
 const second=await handle(new Request(root+"/news"),{},deps);
 const body=await second.json();
 assert.equal(body.configRevision,4);assert.equal(body.enabledSources,1);
 assert.equal(body.articles.length,1);
 assert.deepEqual(cacheKeys,[root+"/news?worker=5&config=4"]);
 assert.deepEqual(writes,cacheKeys);
 assert.equal(second.headers.get("Cache-Control"),"no-store");
});
