import test from "node:test";
import assert from "node:assert/strict";
import {classify,normalize} from "./worker.mjs";
const source={name:"Example",website:"https://example.com",dedicated:true,imageHosts:["images.example.com"]};
test("classifies stadium, transfer and ticket headlines",()=>{
 assert.equal(classify("Progetto Sinigaglia: nuova concessione"),"Club");
 assert.equal(classify("Ludi parla del futuro","Calciomercato"),"Transfers");
 assert.equal(classify("Monza: divieto di vendita nel settore ospiti","Mercato"),"Tickets");
});
test("RSS date, thumbnail and destination validation",()=>{
 const now=Date.parse("2026-12-05T10:00:00Z");
 const xml='<rss><channel><item><title>Como Primavera</title><link>https://example.com/article</link><pubDate>Sat, 05 Dec 2026 09:00:00 GMT</pubDate><media:thumbnail url="https://images.example.com/photo.jpg"/></item><item><title>Bad</title><link>https://evil.example/</link><pubDate>Sat, 05 Dec 2026 09:00:00 GMT</pubDate></item></channel></rss>';
 const a=normalize(xml,source,now);assert.equal(a.length,1);assert.equal(a[0].category,"Academy");assert.equal(a[0].imageURL,"https://images.example.com/photo.jpg");
 assert.throws(()=>normalize('<!DOCTYPE rss><rss/>',source,now));
});
