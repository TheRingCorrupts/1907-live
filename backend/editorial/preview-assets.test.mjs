import test from "node:test";
import assert from "node:assert/strict";
import {Script} from "node:vm";
import {handle} from "./worker.mjs";
const token="test-only-secret-0123456789-abcdefgh";
test("content-free browser shell, scripts and CSS are public but protected data is not",async()=>{
 const env={EDITORIAL_TEST_TOKEN:token,GEMINI_API_KEY:"test-secret-gemini",AI:{run:async()=>{throw Error("Unexpected inference")}}};
 for(const [path,type] of [["/preview","text/html"],["/preview/style.css","text/css"],["/preview/app.js","text/javascript"]]){
  const r=await handle(new Request("https://example.test"+path),env);
  assert.equal(r.status,200);assert.ok(r.headers.get("Content-Type").startsWith(type));assert.equal(r.headers.get("Cache-Control"),"no-store");assert.match(r.headers.get("Content-Security-Policy"),/connect-src 'self'/);assert.match(r.headers.get("Content-Security-Policy"),/frame-ancestors 'none'/);const body=await r.text();assert.ok(!body.includes(token));assert.ok(!body.includes(env.GEMINI_API_KEY));
  if(path.endsWith(".js")){assert.doesNotThrow(()=>new Script(body));assert.ok(!/localStorage|sessionStorage|innerHTML|document\.cookie/.test(body));}
 }
 for(const path of ["/library/feed-preview","/publisher-feed","/library/drafts"])assert.equal((await handle(new Request("https://example.test"+path),env)).status,404);
 assert.equal((await handle(new Request("https://example.test/preview",{method:"POST"}),env)).status,404);
});
