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
 if(/bigliett|ticket|abbonament|settore ospiti|divieto di vendita|away sector/.test(t))return "Tickets";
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
   const imageURL=media.map(x=>x["@_url"]).find(x=>valid(x,source,true));
   const u=new URL(link);u.hash="";for(const k of [...u.searchParams.keys()])if(/^utm_|^(fbclid|gclid)$/i.test(k))u.searchParams.delete(k);
   const id="server-"+u.href;
   out.push({id,category:classify(title,cat,source.forcedCategory),title,titleIT:title,date:new Date(date).toISOString().slice(0,10),url:link,urlIT:link,publisher:source.name,credit:"RSS",...(imageURL?{imageURL,imageCredit:source.name}:{})});
 }
 return out;
}
async function bounded(url,max,timeout=9000){
 const response=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(timeout),headers:{Accept:"application/rss+xml, application/atom+xml, application/json, application/xml, text/xml"}});
 if(!response.ok||!response.body)throw Error("HTTP "+response.status);
 const reader=response.body.getReader(), chunks=[];let total=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>max)throw Error("Too large");chunks.push(value);}}
 finally{await reader.cancel().catch(()=>{});}
 const bytes=new Uint8Array(total);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
 return new TextDecoder().decode(bytes);
}
export default {async fetch(request,env,ctx){
 const url=new URL(request.url);
 const path=url.pathname.replace(/\/+$/,"")||"/";
 if(request.method!=="GET")return Response.json({error:"Method not allowed"},{status:405,headers:{Allow:"GET","Cache-Control":"no-store"}});
 if(path==="/"||path==="/health"){
   return Response.json({service:"1907-live-news",schema:1,status:"ok",newsPath:"/news"},{headers:{"Cache-Control":"no-store"}});
 }
 if(path!=="/news")return Response.json({error:"Not found",path,available:["/health","/news"]},{status:404,headers:{"Cache-Control":"no-store"}});
 const key=new Request(url.origin+"/news");
 const cache=caches.default;
 const cached=await cache.match(key);if(cached)return cached;
 try{
   const config=JSON.parse(await bounded(CONFIG,150000));
   if(config.schema!==1||!Array.isArray(config.sources))throw Error("Bad config");
   const sources=config.sources.filter(s=>s.serverEnabled===true&&s.feed&&valid(s.feed,s)).slice(0,12);
   const results=await Promise.all(sources.map(async s=>{try{return {source:s.name,articles:normalize(await bounded(s.feed,2000000),s)};}catch{return null;}}));
   const good=results.filter(Boolean);
   if(sources.length && !good.length)return Response.json({error:"All enabled sources unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});
   const map=new Map();
   for(const r of good)for(const a of r.articles)if(!map.has(a.id))map.set(a.id,a);
   const articles=[...map.values()].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,250);
   const response=Response.json({schema:1,activeSources:good.map(r=>r.source),enabledSources:sources.length,failedSources:sources.length-good.length,articles,checkedAt:new Date().toISOString()},{headers:{"Cache-Control":"public,max-age=600","X-Content-Type-Options":"nosniff"}});
   ctx.waitUntil(cache.put(key,response.clone()));return response;
 }catch{return Response.json({error:"News temporarily unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});}
}};
