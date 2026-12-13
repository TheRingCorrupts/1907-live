// Private discovery only. No copying to library, AI calls or publication.
// Feeds are explicitly configured in the project's source manifest; sites
// without verified feeds remain external links rather than scraped pages.
import {XMLParser,XMLValidator} from "fast-xml-parser";
export const SOURCES=Object.freeze({
 "como-en":{name:"Como 1907",website:"https://comofootball.com/en/latest-news/",feed:"https://www.comofootball.com/en/feed/",host:"comofootball.com",language:"en"},
 "como-it":{name:"Como 1907",website:"https://comofootball.com/ultime-notizie/",feed:"https://www.comofootball.com/feed/",host:"comofootball.com",language:"it"},
 "calcio-como":{name:"Calcio Como",website:"https://www.calciocomo.it/",feed:"https://www.calciocomo.it/feed/",host:"calciocomo.it",language:"it"},
 "tmw":{name:"TUTTOmercatoWEB",website:"https://www.tuttomercatoweb.com/como/",feed:"https://www.tuttomercatoweb.com/rss/?s=1",host:"tuttomercatoweb.com",language:"it",filterComo:true},
 "lariosport":{name:"Lariosport",website:"https://www.lariosport.it/"},
 "espansione":{name:"Espansione TV",website:"https://www.espansionetv.it/",feed:"https://www.espansionetv.it/feed/",host:"espansionetv.it",language:"it",filterComo:true},
 "provincia":{name:"La Provincia di Como",website:"https://www.laprovinciadicomo.it/publisher/sport/calcio/como-calcio/section/"},
 "sky":{name:"Sky Sport",website:"https://sport.sky.it/calcio/serie-a",feed:"https://sport.sky.it/rss/sport_calcio.xml",host:"sport.sky.it",language:"it",filterComo:true},
 "corriere":{name:"Corriere dello Sport",website:"https://www.corrieredellosport.it/",feed:"https://www.corrieredellosport.it/rss/calcio/serie-a",host:"corrieredellosport.it",language:"it",filterComo:true},
 "dimarzio":{name:"Gianluca Di Marzio",website:"https://gianlucadimarzio.com/"},
 "romano":{name:"Fabrizio Romano",website:"https://x.com/FabrizioRomano"},
 "uefa":{name:"UEFA",website:"https://www.uefa.com/uefayouthleague/"}
});
const parser=new XMLParser({ignoreAttributes:false,parseTagValue:false,processEntities:false,trimValues:true});
const arr=x=>x==null?[]:Array.isArray(x)?x:[x];
const str=x=>typeof x==="string"?x:typeof x?.["#text"]==="string"?x["#text"]:"";
function safeURL(raw,source){
 try{const u=new URL(raw);if(u.protocol!=="https:"||u.username||u.password||u.port||u.hostname.replace(/^www\./,"")!==source.host||u.pathname==="/"||/\/(?:feed|rss)\/?$/.test(u.pathname))return null;u.hash="";for(const k of [...u.searchParams.keys()])if(/^utm_|^(fbclid|gclid)$/i.test(k))u.searchParams.delete(k);return u.href;}catch{return null;}
}
function decode(s){
 const map={amp:"&",lt:"<",gt:">",quot:'"',apos:"'"};
 return s.replace(/&(?:amp|lt|gt|quot|apos|#\d{1,7}|#x[\da-f]{1,6});/gi,m=>{
  const x=m.slice(1,-1);if(Object.hasOwn(map,x))return map[x];
  const n=x.startsWith("#x")?parseInt(x.slice(2),16):Number(x.slice(1));return Number.isInteger(n)&&n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):"\uFFFD";
 });
}
function category(title,meta){
 const t=(title+" "+meta).normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
 if(/bigliett|abbonament|ticket/.test(t))return "Tickets";
 if(/femminil|women|lariane/.test(t))return "Women";
 if(/primavera|giovanil|academy|under [0-9]+|\bu[0-9]+\b/.test(t))return "Academy";
 if(/calciomercato|mercato|transfer|trattativ|prestito|cessione|ceduto|rinnovo|nel mirino|signing/.test(t))return "Transfers";
 if(/conferenza|derby|pagelle|convocat|partita|matchday|probabili formazioni|lineup/.test(t))return "Matchday";
 if(/sinigaglia|riqualific|societa|sponsor|partnership/.test(t))return "Club";
 return "Football";
}
export function normalizeDiscovery(xml,key,now=Date.now()){
 const source=SOURCES[key];if(!source?.feed||typeof xml!=="string"||xml.length>1_000_000||/<!DOCTYPE|<!ENTITY/i.test(xml)||XMLValidator.validate(xml)!==true)throw Error("Invalid feed");
 const parsed=parser.parse(xml);if(!parsed.rss?.channel&&!parsed.feed)throw Error("Invalid format");
 const seen=new Set(),articles=[];
 for(const item of arr(parsed.rss?.channel?.item??parsed.feed?.entry).slice(0,150)){
  const title=decode(str(item.title)).trim();
  const raw=typeof item.link==="string"?item.link:arr(item.link).find(x=>x&&(!x["@_rel"]||x["@_rel"]==="alternate"))?.["@_href"];
  const url=safeURL(decode(raw??""),source),date=Date.parse(str(item.pubDate??item.published??item.updated??item["dc:date"]));
  if(!url||seen.has(url)||title.length<5||title.length>350||/[<>\x00-\x1f\uFFFD]/.test(title)||!Number.isFinite(date)||date>now+3600000||date<now-30*86400000)continue;
  const meta=arr(item.category).map(x=>str(x)||x?.["@_term"]||"").join(" ");
  const context=(title+" "+meta+" "+new URL(url).pathname).toLowerCase();
  // Broad feeds may mention the city or basketball; require football context
  // for general Como mentions, or a club-specific identifier.
  if(source.filterComo&&!/\bcomo 1907\b|\bcalcio como\b|sinigaglia|fabregas|nico paz|\blarian[oi]\b/.test(context)&&!(/\bcomo\b/.test(context)&&/calcio|serie.a|mercato|partita|football|gol|derby|squadra|campionato|trasfer|allenator/.test(context)))continue;
  if(source.filterComo&&/basket|pallacanestro|cantù basket/.test(context)&&!/como 1907|calcio como/.test(context))continue;
  seen.add(url);
  // Private RSS reader metadata only: no description, article body, images,
  // translation or automated submission to the editorial library.
  articles.push({publisher:source.name,url,headline:title,language:source.language,publishedAt:new Date(date).toISOString(),integration:"discovery-only",category:category(title,meta)});
 }
 return articles.sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)).slice(0,20);
}
export async function discover(key,fetcher=(url,options)=>globalThis.fetch(url,options),now=Date.now()){
 if(!Object.hasOwn(SOURCES,key))throw Error("Unknown source");
 const source=SOURCES[key],base={schema:1,mode:"private-discovery",publishable:false,publisher:source.name,website:source.website};
 if(!source.feed)return {...base,status:"external_only",articles:[]};
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);let reader,phase="network",httpStatus=null;
 try{
  // Only a fixed configured feed. A single same-host HTTPS redirect is
  // permitted for WordPress canonical URLs; never forward credentials.
  const opts={redirect:"manual",signal:controller.signal,headers:{Accept:"application/rss+xml, application/atom+xml, application/xml, text/xml"}};
  let r=await fetcher(source.feed,opts);httpStatus=r.status;
  if(r.status>=300&&r.status<400){phase="redirect_rejected";const location=r.headers.get("Location");if(!location)throw Error("Redirect");const u=new URL(location,source.feed);if(u.protocol!=="https:"||u.username||u.password||u.port||u.hostname.replace(/^www\./,"")!==source.host)throw Error("Redirect rejected");await r.body?.cancel();phase="network";r=await fetcher(u.href,opts);httpStatus=r.status;}
  if(!r.ok){phase="http_error";throw Error("Unavailable");}
  if(!r.body){phase="empty_body";throw Error("Unavailable");}
  if(Number(r.headers.get("Content-Length"))>1000000){phase="feed_too_large";throw Error("Oversized");}
  if(/text\/html/i.test(r.headers.get("Content-Type")??"")){phase="html_instead_of_feed";throw Error("Not a feed");}
  phase="read_failed";
  reader=r.body.getReader();const decoder=new TextDecoder();let size=0,xml="";
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1000000){phase="feed_too_large";throw Error("Oversized");}xml+=decoder.decode(value,{stream:true});}
  xml+=decoder.decode();phase="invalid_feed";return {...base,status:"loaded",articles:normalizeDiscovery(xml.replace(/^\uFEFF/,""),key,now)};
 }catch{return {...base,status:"unavailable",articles:[],diagnostic:{code:controller.signal.aborted?"timeout":phase,httpStatus}};}
 finally{clearTimeout(timer);if(reader){try{await reader.cancel();}catch{}reader.releaseLock();}}
}

// One official publisher, two configured language feeds. Fall back only if
// the preferred feed fails; retain original language and source attribution.
export async function discoverOfficial(lang,fetcher,now=Date.now()){
 const primary=lang==="en"?"como-en":"como-it",secondary=primary==="como-en"?"como-it":"como-en";
 const first=await discover(primary,fetcher,now);
 const describe=(key,r)=>({language:SOURCES[key].language,status:r.status,...(r.diagnostic??{})});
 if(first.status==="loaded")return {...first,feedLanguage:SOURCES[primary].language,feedAttempts:[describe(primary,first)]};
 const second=await discover(secondary,fetcher,now);
 return {...second,feedLanguage:second.status==="loaded"?SOURCES[secondary].language:null,feedAttempts:[describe(primary,first),describe(secondary,second)]};
}
