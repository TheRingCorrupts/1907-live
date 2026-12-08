import { XMLParser } from "fast-xml-parser";
const CONFIG="https://raw.githubusercontent.com/TheRingCorrupts/1907-live/main/data/news-sources.json";
const parser=new XMLParser({ignoreAttributes:false,parseTagValue:false,processEntities:false,trimValues:true});
const arr=x=>x==null?[]:Array.isArray(x)?x:[x];
const str=x=>typeof x==="string"?x:typeof x?.["#text"]==="string"?x["#text"]:"";
const fold=x=>x.normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase();
const valid=(u,source,image=false)=>{
  try {const x=new URL(u), base=new URL(source.website).hostname.replace(/^www\./,"");
    return x.protocol==="https:"&&!x.username&&!x.password&&!x.port&&(image?(source.imageHosts||[]).includes(x.hostname):x.hostname===base||x.hostname.endsWith("."+base));
  }catch{return false;}
};
export function classify(title,meta="",forced=""){
 const t=fold(title),m=fold(meta);
 if(/bigliett|ticket|abbonament|settore ospiti|divieto di vendita|away sector|away stand|away trip ban|christmas pack|autumn pack|mini season pass|mini season ticket/.test(t)||/bigliett|ticket/.test(m))return "Tickets";
 if(forced&&["Transfers","Academy","Women","Club","Matchday","Football"].includes(forced))return forced;
 if(/calciomercato|\bmercato\b|transfer/.test(m)||/mercato|transfer|trattativ|prestito|cessione di|cessione del|ceduto|signing|rumou?r|nel mirino|occhi su|sondat|rinnovo|obiettivo per gennaio|interessato a|visite mediche|linked with|release clause/.test(t))return "Transfers";
 if(/primavera|academy|giovanil|under [0-9]+|\bu[0-9]+\b|youth/.test(t))return "Academy";
 if(/women|femminil|lariane/.test(t))return "Women";
 if(/redevelopment|riqualific|concession|progetto (stadio|sinigaglia)|hall of fame|sponsor|partnership|comunita/.test(t))return "Club";
 if(/conferenza|press conference|match report|preview|pagelle|derby|convocat|matchday/.test(t))return "Matchday";
 return "Football";
}
export function normalize(xml,source,now=Date.now()){
 if(xml.length>2_000_000||/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error("Unsafe XML");
 const parsed=parser.parse(xml), entries=parsed.rss?.channel?.item??parsed.feed?.entry;
 if(!parsed.rss?.channel&&!parsed.feed)throw Error("Not RSS/Atom");
 const out=[];
 for(const item of arr(entries).slice(0,150)){
   const title=str(item.title).replace(/<[^>]+>/g,"").trim();
   const link=typeof item.link==="string"?item.link:arr(item.link).find(x=>!x["@_rel"]||x["@_rel"]==="alternate")?.["@_href"];
   const date=Date.parse(str(item.pubDate??item.published??item.updated??item["dc:date"]));
   const cat=arr(item.category).map(x=>str(x)||x["@_term"]||"").join(" ");
   const text=fold(title+" "+cat);
   if(!title||title.length>350||!valid(link,source)||!Number.isFinite(date)||date>now+3600000||date<now-30*86400000)continue;
   if(source.requiredSection && new URL(link).pathname.split("/").filter(Boolean)[0]!==source.requiredSection)continue;
   if(/como women|f\.?c\.? como|football club como/.test(text)&&!/como 1907|1907 women/.test(text))continue;
   if(source.requiredSection==="women"&&!/como 1907|1907 women|como femminil|lariane/.test(text))continue;
   if(!source.dedicated&&!/\bcomo 1907\b|\bcalcio como\b|sinigaglia|fabregas|nico paz|larian/.test(text)&&!(/\bcomo\b/.test(text)&&/calcio|serie a|champions|mercato|partita|football|gol|derby|squadra|monza/.test(text)))continue;
   const media=[...arr(item["media:thumbnail"]),...arr(item["media:content"]).filter(x=>x["@_medium"]==="image"||String(x["@_type"]).startsWith("image/")),...arr(item.enclosure).filter(x=>String(x["@_type"]).startsWith("image/"))];
   const imageURL=source.serverImages===false?undefined:media.map(x=>x["@_url"]).find(x=>valid(x,source,true));
   const author=str(item["dc:creator"]??item.author?.name??item.author).trim().slice(0,200);
   const u=new URL(link);u.hash="";for(const k of [...u.searchParams.keys()])if(/^utm_|^(fbclid|gclid)$/i.test(k))u.searchParams.delete(k);
   const id="server-"+u.href;
   out.push({id,category:classify(title,cat,source.forcedCategory),title,titleIT:title,date:new Date(date).toISOString().slice(0,10),url:link,urlIT:link,publisher:source.name,credit:author?"RSS · "+author:"RSS",...(author?{author}:{}),...(imageURL?{imageURL,imageCredit:source.name}:{})});
 }
 return out;
}
// Use a single timeout for the response and its body; no unbounded downloads.
async function bounded(url,max,timeout=9000,fetcher=fetch){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),timeout);
 let reader;
 try{
   const response=await fetcher(url,{redirect:"manual",signal:controller.signal,headers:{Accept:url===CONFIG?"application/json, text/plain;q=0.9":"application/rss+xml, application/atom+xml, application/xml, text/xml"}});
   if(!response.ok)throw Object.assign(new Error("Upstream HTTP"),{code:"upstream_http",status:response.status});
   if(!response.body)throw Object.assign(new Error("Missing body"),{code:"empty_response"});
   reader=response.body.getReader();
   const chunks=[];let total=0;
   for(;;){
     const {done,value}=await reader.read();
     if(done){reader.releaseLock();reader=undefined;break;}
     total+=value.length;
     if(total>max)throw Object.assign(new Error("Too large"),{code:"response_too_large"});
     chunks.push(value);
   }
   const bytes=new Uint8Array(total);let offset=0;
   for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
   return new TextDecoder().decode(bytes).replace(/^\uFEFF/,"");
 }finally{
   clearTimeout(timer);
   if(reader){try{await reader.cancel();}catch{}}
 }
}
function configError(error){
 if(error?.code==="upstream_http")return "github_http_"+error.status;
 if(error?.code==="response_too_large")return "github_response_too_large";
 if(error?.code==="empty_response")return "github_empty_response";
 if(error?.name==="AbortError"||error?.name==="TimeoutError")return "github_timeout";
 if(error instanceof SyntaxError)return "github_invalid_json";
 if(error?.code==="invalid_manifest")return "github_invalid_manifest";
 return "github_fetch_failed";
}
export async function handle(request,ctx={},deps={}){
 const url=new URL(request.url);
 const path=url.pathname.replace(/\/+$/,"")||"/";
 const json=(body,status=200,cacheControl="no-store")=>Response.json(body,{status,headers:{"Cache-Control":cacheControl,"X-Content-Type-Options":"nosniff"}});
 if(request.method!=="GET")return Response.json({error:"Method not allowed"},{status:405,headers:{Allow:"GET","Cache-Control":"no-store"}});
 if(path==="/"||path==="/health")return json({service:"1907-live-news",schema:1,status:"ok",newsPath:"/news",workerRevision:5});
 if(path!=="/news")return json({error:"Not found",path,available:["/health","/news"]},404);
 const fetcher=deps.fetcher??((input,init)=>globalThis.fetch(input,init));
 let cache;
 try{cache=deps.cache??globalThis.caches?.default;}catch{}
 let config;
 try{
   config=JSON.parse(await bounded(CONFIG,150000,9000,fetcher));
   if(config.schema!==1||!Array.isArray(config.sources))throw Object.assign(new Error("Bad manifest"),{code:"invalid_manifest"});
 }catch(error){
   // Fail closed on publisher permissions; do not activate any source using stale config.
   // Return a decodable, empty envelope so the iOS app can continue its direct RSS fallback.
   const reason=configError(error);
   console.warn("1907-live-news config:",reason, error?.name??"Error");
   return json({schema:1,activeSources:[],enabledSources:0,failedSources:0,articles:[],checkedAt:new Date().toISOString(),status:"degraded",configStatus:reason});
 }
 const sources=config.sources.filter(s=>s&&s.serverEnabled===true&&s.feed&&valid(s.feed,s)).slice(0,12);
 const configRevision=Number.isSafeInteger(config.revision)?config.revision:0;
 const key=new Request(url.origin+"/news?worker=5&config="+configRevision);
 if(cache&&sources.length>0){try{const cached=await cache.match(key);if(cached){const headers=new Headers(cached.headers);headers.set("Cache-Control","no-store");return new Response(cached.body,{status:cached.status,headers});}}catch{ /* Cache is optional. */ }}
 const results=await Promise.all(sources.map(async s=>{
   try{return {source:s.name,articles:normalize(await bounded(s.feed,2000000,9000,fetcher),s)};}
   catch{return null;}
 }));
 const good=results.filter(Boolean);
 const map=new Map();
 for(const r of good)for(const a of r.articles)if(!map.has(a.id))map.set(a.id,a);
 const articles=[...map.values()].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,250);
 const status=sources.length===0?"not_configured":good.length===0?"degraded":good.length<sources.length?"partial":"ok";
 const response=json({schema:1,activeSources:good.map(r=>r.source),enabledSources:sources.length,failedSources:sources.length-good.length,articles,checkedAt:new Date().toISOString(),status,configStatus:"ok",configRevision},200,"no-store");
 if(cache&&status==="ok"&&articles.length>0){
   try{
     const stored=response.clone();const headers=new Headers(stored.headers);headers.set("Cache-Control","public,max-age=300");
     const write=Promise.resolve(cache.put(key,new Response(stored.body,{status:stored.status,headers}))).catch(()=>{});
     if(typeof ctx.waitUntil==="function")ctx.waitUntil(write);
     else await write;
   }catch{ /* Cache write failure must not break the response. */ }
 }
 return response;
}
export default {fetch(request,env,ctx){return handle(request,ctx);}};
