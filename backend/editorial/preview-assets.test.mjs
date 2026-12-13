import test from "node:test";
import assert from "node:assert/strict";
import {Script,createContext} from "node:vm";
import {JS} from "./preview-assets.mjs";
import {handle} from "./worker.mjs";
const token="test-only-secret-0123456789-abcdefgh";
test("content-free browser shell, scripts and CSS are public but protected data is not",async()=>{
 const env={EDITORIAL_TEST_TOKEN:token,GEMINI_API_KEY:"test-secret-gemini",AI:{run:async()=>{throw Error("Unexpected inference")}}};
 for(const [path,type] of [["/preview","text/html"],["/preview/style.css","text/css"],["/preview/app.js","text/javascript"]]){
  const r=await handle(new Request("https://example.test"+path),env);
  assert.equal(r.status,200);assert.ok(r.headers.get("Content-Type").startsWith(type));assert.equal(r.headers.get("Cache-Control"),"no-store");assert.match(r.headers.get("Content-Security-Policy"),/connect-src 'self'/);assert.match(r.headers.get("Content-Security-Policy"),/frame-ancestors 'none'/);const body=await r.text();assert.ok(!body.includes(token));assert.ok(!body.includes(env.GEMINI_API_KEY));
  if(path.endsWith(".js")){assert.doesNotThrow(()=>new Script(body));assert.ok(!/localStorage|sessionStorage|innerHTML|document\.cookie/.test(body));}
 }
 for(const path of ["/library/feed-preview","/publisher-feed","/library/drafts","/discovery","/preview/news"])assert.equal((await handle(new Request("https://example.test"+path),env)).status,404);
 assert.equal((await handle(new Request("https://example.test/preview",{method:"POST"}),env)).status,404);
});

function browser(fetch){
 const elements=new Map();
 function el(id){
  if(!elements.has(id))elements.set(id,{value:({lang:"it",publisher:"all","rss-section":"all",category:"all"})[id]??"",hidden:id==="workspace",disabled:id==="unlock",textContent:"",listeners:{},children:[],dataset:{},checked:false,reportValidity(){return true;},addEventListener(k,f){this.listeners[k]=f;},setAttribute(){},replaceChildren(){this.children=[];},append(...nodes){this.children.push(...nodes);}});
  return elements.get(id);
 }
 const document={getElementById:el,createElement:tag=>el("generated-"+tag+"-"+elements.size),querySelectorAll:()=>[],documentElement:{dataset:{}}};
 new Script(JS).runInContext(createContext({document,fetch,URL,URLSearchParams,AbortController,Intl,Date,Set,addEventListener(){},matchMedia:()=>({matches:false})}));
 return {el,submit:async value=>{el("token").value=value;await el("login").listeners.submit({preventDefault(){}});}};
}
test("browser unlock verifies token before loading data; empty feed remains unlocked",async()=>{
 const paths=[];
 const b=browser(async(path,options)=>{
  paths.push(path);assert.equal(options.headers.Authorization,"Bearer "+token);
  return path==="/health"?Response.json({service:"1907-editorial-pilot",revision:32,mode:"draft-only"}):Response.json({mode:"private-combined-preview",publishable:false,articles:[],sources:[]});
 });
 assert.equal(b.el("unlock").disabled,false);assert.equal(b.el("startup").hidden,true);
 await b.submit(token);
 assert.deepEqual(paths,["/health","/preview/news?lang=it"]);
 assert.equal(b.el("gate").hidden,true);assert.equal(b.el("workspace").hidden,false);
 assert.match(b.el("status").textContent,/No articles returned/);
 b.el("lock").listeners.click();
 assert.equal(b.el("workspace").hidden,true);assert.equal(b.el("token").value,"");
});
test("incorrect token never loads feed; D1 failure after valid token leaves workspace open",async()=>{
 let calls=0;
 const rejected=browser(async()=>{calls++;return Response.json({code:"token_mismatch"},{status:401});});
 await rejected.submit(token);assert.equal(calls,1);assert.equal(rejected.el("gate").hidden,false);assert.match(rejected.el("status").textContent,/Incorrect editorial token/);
 const missing=browser(async(path)=>path==="/health"?Response.json({service:"1907-editorial-pilot",revision:32,mode:"draft-only"}):Response.json({error:"unavailable"},{status:503}));
 await missing.submit(token);assert.equal(missing.el("workspace").hidden,false);assert.match(missing.el("status").textContent,/News preview unavailable/);
});

test("desk saves original facts and generates only on explicit request; Tutto stays title-only",async()=>{
 const paths=[];
 const b=browser(async(path,options)=>{
   paths.push({path,body:options.body?JSON.parse(options.body):null});
   if(path==="/health")return Response.json({service:"1907-editorial-pilot",revision:32,mode:"draft-only"});
   if(path.startsWith("/preview/news?"))return Response.json({mode:"private-combined-preview",publishable:false,articles:[],sources:[]});
   if(path==="/library/stories")return Response.json({publishable:false,stories:[]});
   if(path==="/library/drafts")return Response.json({publishable:false,drafts:[],cacheHit:false});
   throw Error("Unexpected request");
 });
 await b.submit(token);
 for(const [id,value] of Object.entries({"story-publisher":"Tutto Calcio Como","story-url":"https://www.tuttocalciocomo.it/mercato/example","story-title":"Titolo di esempio","story-category":"Transfers","story-event":"interest","story-status":"reported","story-team":"men","story-subjects":"Example Player","story-date":"2026-12-13T10:00","story-notes":"Fictional original factual notes."}))b.el(id).value=value;
 b.el("story-rights").checked=true;
 await b.el("story-form").listeners.submit({preventDefault(){}});
 const saved=paths.find(p=>p.path==="/library/stories"&&p.body);
 assert.equal(saved.body.stories[0].rssRightsAttested,true);
 assert.equal(saved.body.stories[0].title,"Titolo di esempio");
 await b.el("generate-draft").listeners.click();
 assert.ok(!paths.some(p=>p.path==="/library/drafts"&&p.body));
 b.el("story-publisher").value="Calcio Como";b.el("story-url").value="https://www.calciocomo.it/example";
 await b.el("generate-draft").listeners.click();
 assert.equal(paths.filter(p=>p.path==="/library/drafts"&&p.body).length,1);
 b.el("lock").listeners.click();
 assert.equal(b.el("story-notes").value,"");assert.equal(b.el("story-rights").checked,false);
});

test("queue preparation pre-fills source metadata only; no auto attestation or AI request",async()=>{
 const calls=[];
 const entry={publisher:"Calcio Como",category:"Matchday",url:"https://calciocomo.it/example",publishedAt:"2026-12-12T20:00:00Z",priority:"high"};
 const b=browser(async(path,options)=>{
  calls.push({path,method:options.method});
  if(path==="/health")return Response.json({service:"1907-editorial-pilot",revision:32,mode:"draft-only"});
  if(path.startsWith("/preview/news?"))return Response.json({mode:"private-combined-preview",publishable:false,articles:[],sources:[],collection:{ready:true,evidenceQueue:[entry],priorityCounts:{high:1,normal:0,low:0}}});
  if(path==="/library/stories")return Response.json({publishable:false,stories:[]});
  if(path==="/library/drafts")return Response.json({publishable:false,drafts:[]});
  throw Error("Unexpected request");
 });
 await b.submit(token);
 const row=b.el("source-status").children.find(n=>n.children?.some(c=>c.textContent==="Prepare notes"));
 assert.ok(row);
 row.children.find(c=>c.textContent==="Prepare notes").listeners.click();
 assert.equal(b.el("story-url").value,entry.url);
 assert.equal(b.el("story-publisher").value,entry.publisher);
 assert.equal(b.el("story-notes").value,"");
 assert.equal(b.el("story-rights").checked,false);
 assert.equal(b.el("desk").hidden,false);
 assert.ok(!calls.some(c=>c.method==="POST"));
});

test("grouped RSS card retains separate alternate source links",async()=>{
 const alternate={publisher:"Calcio Como",url:"https://calciocomo.it/example"};
 const lead={publisher:"Tutto Calcio Como",url:"https://www.tuttocalciocomo.it/news/example",language:"it",category:"Football",publishedAt:"2026-12-13T09:00:00Z",headline:"Original title for preview",integration:"direct-rss",alternateSources:[alternate]};
 const b=browser(async path=>path==="/health"?Response.json({service:"1907-editorial-pilot",revision:32,mode:"draft-only"}):Response.json({mode:"private-combined-preview",publishable:false,articles:[lead],sources:[]}));
 await b.submit(token);
 const children=b.el("articles").children;
 assert.equal(children.length,2);
 assert.equal(children[0].href,lead.url);
 assert.match(children[1].children[0].textContent,/Other sources/);
 assert.equal(children[1].children[1].children[0].href,alternate.url);
});
