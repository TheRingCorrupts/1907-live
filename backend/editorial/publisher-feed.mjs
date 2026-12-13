import { XMLParser, XMLValidator } from "fast-xml-parser";

// Fixed, publisher-specific feeds from data/news-sources.json. No arbitrary URL input.
const BASE="https://www.tuttocalciocomo.it/rss/";
export const FEEDS=Object.freeze({
  all:{url:BASE},
  transfers:{url:BASE+"?section=6",path:"mercato",category:"Transfers"},
  academy:{url:BASE+"?section=11",path:"giovanili",category:"Academy"},
  women:{url:BASE+"?section=12",path:"women",category:"Women"}
});
const parser=new XMLParser({ignoreAttributes:false,parseTagValue:false,processEntities:false,trimValues:false});
const arr=x=>x==null?[]:Array.isArray(x)?x:[x];
const str=x=>typeof x==="string"?x:typeof x?.["#text"]==="string"?x["#text"]:"";
function decode(s){
  const builtins={amp:"&",lt:"<",gt:">",quot:'"',apos:"'"};
  return s.replace(/&(?:amp|lt|gt|quot|apos|#\d{1,7}|#x[\da-fA-F]{1,6});/g,m=>{
    const v=m.slice(1,-1);
    if(Object.hasOwn(builtins,v))return builtins[v];
    const n=v.startsWith("#x")?parseInt(v.slice(2),16):Number(v.slice(1));
    return Number.isInteger(n)&&n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):"\uFFFD";
  });
}
function link(value,section){
  try{
    const u=new URL(value);
    if(u.protocol!=="https:"||u.username||u.password||u.port||!["www.tuttocalciocomo.it","tuttocalciocomo.it"].includes(u.hostname))return null;
    const path=u.pathname.split("/").filter(Boolean);
    if(path.length<2||path[0]==="rss"||(section.path&&path[0]!==section.path))return null;
    u.hash="";
    for(const k of [...u.searchParams.keys()])if(/^utm_|^(fbclid|gclid)$/i.test(k))u.searchParams.delete(k);
    return u.href;
  }catch{return null;}
}
function category(title,meta,section){
  if(section.category)return section.category;
  const t=(title+" "+meta).normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
  if(/bigliett|abbonament|ticket|settore ospiti/.test(t))return "Tickets";
  if(/femminil|women|lariane/.test(t))return "Women";
  if(/primavera|giovanil|academy|under [0-9]+|\bu[0-9]+\b/.test(t))return "Academy";
  if(/calciomercato|mercato|trattativ|prestito|cessione|ceduto|rinnovo|nel mirino/.test(t))return "Transfers";
  if(/conferenza|derby|pagelle|convocat|partita|probabili formazioni/.test(t))return "Matchday";
  if(/sinigaglia|riqualific|societa|sponsor|partnership/.test(t))return "Club";
  return "Football";
}
export function normalizePublisherFeed(xml,sectionName="all",now=Date.now()){
  const section=Object.hasOwn(FEEDS,sectionName)?FEEDS[sectionName]:null;
  if(!section||typeof xml!=="string"||xml.length>1_000_000||/<!DOCTYPE|<!ENTITY/i.test(xml)||XMLValidator.validate(xml)!==true)throw Error("Invalid RSS");
  const parsed=parser.parse(xml);
  if(!parsed.rss?.channel&&!parsed.feed)throw Error("Not RSS/Atom");
  const entries=parsed.rss?.channel?.item??parsed.feed?.entry;
  const byLink=new Map();
  for(const item of arr(entries).slice(0,150)){
    if(!item||typeof item!=="object")continue;
    const title=decode(str(item.title)).trim();
    const rawLink=typeof item.link==="string"?item.link:arr(item.link).find(x=>x&&(!x["@_rel"]||x["@_rel"]==="alternate"))?.["@_href"];
    const url=link(decode(rawLink??"").trim(),section);
    const date=Date.parse(str(item.pubDate??item.published??item.updated??item["dc:date"]).trim());
    if(!url||title.length<5||title.length>350||/[<>\x00-\x1f\uFFFD]/.test(title)||!Number.isFinite(date)||date>now+3600000||date<now-30*86400000)continue;
    const meta=arr(item.category).map(x=>str(x)||x?.["@_term"]||"").join(" ");
    // Prevent conflating the separate FC Como Women club with Como 1907.
    if(sectionName==="women"&&/football club como|f\.?c\.? como|como women/i.test(title+" "+meta)&&!/como 1907/i.test(title+" "+meta))continue;
    const key=url.replace(/^https:\/\/www\./,"https://");
    if(byLink.has(key))continue;
    byLink.set(key,{integration:"direct-rss",publisher:"Tutto Calcio Como",category:category(title,meta,section),url,originalTitle:title,originalLanguage:"it",headlines:{it:title},publishedAt:new Date(date).toISOString(),translationStatus:"permission_pending",translationPubliclyEnabled:false,publishable:false});
  }
  return [...byLink.values()].sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)).slice(0,20);
}
export async function fetchPublisherFeed(section,fetcher=(url,options)=>globalThis.fetch(url,options),now=Date.now()){
  if(!Object.hasOwn(FEEDS,section))throw Error("Invalid feed section");
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),9000);
  let reader;
  try{
    const response=await fetcher(FEEDS[section].url,{redirect:"manual",signal:controller.signal,headers:{Accept:"application/rss+xml, application/atom+xml, application/xml, text/xml"}});
    if(!response.ok||!response.body)throw Error("Publisher feed unavailable");
    if(Number(response.headers.get("Content-Length"))>1_000_000)throw Error("Feed too large");
    reader=response.body.getReader();
    const decoder=new TextDecoder();let total=0,xml="";
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      total+=value.byteLength;if(total>1_000_000)throw Error("Feed too large");
      xml+=decoder.decode(value,{stream:true});
    }
    xml+=decoder.decode();
    return normalizePublisherFeed(xml.replace(/^\uFEFF/,""),section,now);
  }finally{
    clearTimeout(timer);
    if(reader){try{await reader.cancel();}catch{}reader.releaseLock();}
  }
}
