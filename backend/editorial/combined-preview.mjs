import {collectionStatus} from "./collection.mjs";
import {pipelineCards} from "./pipeline.mjs";
// Private reader: one chronological feed, not a publication or ingestion job.
import {discover,SOURCES} from "./discovery.mjs";
import {fetchPublisherFeed} from "./publisher-feed.mjs";
import {previewFeed} from "./feed-preview.mjs";
function key(raw){const u=new URL(raw);u.hostname=u.hostname.replace(/^www\./,"");u.hash="";for(const k of [...u.searchParams.keys()])if(/^utm_|^(fbclid|gclid)$/i.test(k))u.searchParams.delete(k);u.searchParams.sort();return u.href.replace(/\/$/,"");}
export async function combinedPreview(db,lang,fetcher,now=Date.now(),model){
 const official=lang==="en"?"como-en":"como-it";
 const keys=[official,"calcio-como","tmw","espansione","sky","corriere"];
 const jobs=[
  async()=>{try{const rows=await fetchPublisherFeed("all",fetcher,now);return {publisher:"Tutto Calcio Como",status:"loaded",articles:rows.map(a=>({publisher:a.publisher,url:a.url,headline:a.originalTitle,language:"it",publishedAt:a.publishedAt,integration:"direct-rss",category:a.category,reviewed:false}))};}catch{return {publisher:"Tutto Calcio Como",status:"unavailable",articles:[]};}},
  ...keys.map(k=>()=>discover(k,fetcher,now)),
  async()=>{try{const r=await previewFeed(db,new URLSearchParams({lang,publisher:"all"}),{internal:true});return {publisher:"Reviewed editorial",status:"loaded",articles:r.articles.map(a=>({...a,reviewed:true})),suppressed:r.suppressed??[]};}catch{return {publisher:"Reviewed editorial",status:"unavailable",articles:[]};}}
 ];
 // Limit upstream concurrency to four (Workers has a finite connection limit).
 const results=[];
 for(let i=0;i<jobs.length;i+=4)results.push(...await Promise.all(jobs.slice(i,i+4).map(run=>run())));
 const reviewed=results.at(-1),byURL=new Map(),hidden=new Set((reviewed.suppressed??[]).map(key));
 let generated=[],editionStatus=model?"loaded":"not_configured";if(model)try{generated=await pipelineCards(db,model,lang,now);}catch{editionStatus="unavailable";}
 // Official tab retains club-origin news even when a reviewed group gives
 // a different publisher priority in the main feed.
 const officialMap=new Map();
 for(const r of results.slice(0,-1))for(const a of r.articles)if(a.publisher==="Como 1907")officialMap.set(key(a.url),{...a,reviewed:false});
 for(const a of [...generated,...reviewed.articles])if(a.publisher==="Como 1907")officialMap.set(key(a.url),a);
 const officialArticles=[...officialMap.values()].sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt));
 // Reviewed cards take precedence over their own raw URL. For cross-publisher
 // duplicates, only explicit reviewed suppression is used, never a guess.
 for(const a of reviewed.articles)byURL.set(key(a.url),a);
 for(const a of generated){const k=key(a.url);if(!byURL.has(k)&&!hidden.has(k))byURL.set(k,a);}
 for(const r of results.slice(0,-1))for(const a of r.articles){const k=key(a.url);if(!byURL.has(k)&&!hidden.has(k))byURL.set(k,{...a,reviewed:false});}
 const articles=[...byURL.values()].sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)||a.url.localeCompare(b.url));
 return {schema:1,mode:"private-combined-preview",publishable:false,language:lang,articles,officialArticles,collection:await collectionStatus(db,now),translationCoverage:{status:editionStatus,requestedLanguage:lang,prepared:articles.filter(a=>a.integration==="editorial"&&a.language===lang).length,original:articles.filter(a=>a.integration!=="editorial").length,unchangedTutto:articles.filter(a=>a.publisher==="Tutto Calcio Como").length},sources:results.map(r=>({name:r.publisher,status:r.status,count:r.articles.length})),externalSources:Object.values(SOURCES).filter(s=>!s.feed).map(s=>({name:s.name,url:s.website}))};
}
