import {collectionStatus} from "./collection.mjs";
import {pipelineCards} from "./pipeline.mjs";
// Private reader: one chronological feed, not a publication or ingestion job.
import {discover,discoverOfficial,SOURCES} from "./discovery.mjs";
import {OPTIONAL_SOURCE_KEYS,launchUrlAllowed} from "./source-policy.mjs";
import {fetchPublisherFeed} from "./publisher-feed.mjs";
import {previewFeed} from "./feed-preview.mjs";
function key(raw){const u=new URL(raw);u.hostname=u.hostname.replace(/^www\./,"");u.hash="";for(const k of [...u.searchParams.keys()])if(/^utm_|^(fbclid|gclid)$/i.test(k))u.searchParams.delete(k);u.searchParams.sort();return u.href.replace(/\/$/,"");}
// Compare only original Italian RSS metadata already in memory. Never send
// publisher headlines to AI, persist them, or infer semantic equivalence.
const titleKey=s=>s.normalize("NFC").toLocaleLowerCase("it").replace(/\s+/gu," ").trim();
const tokens=s=>new Set(s.match(/[\p{L}\p{N}]+/gu)??[]);
const windowMs=24*3600000;
function near(a,b){
 const x=tokens(a),y=tokens(b);
 if(x.size<6||y.size<6)return false;
 const shared=[...x].filter(t=>y.has(t)).length;
 return shared/ new Set([...x,...y]).size>=0.75;
}
// These checks describe possible differences, never semantic equivalence.
// A score, denial, correction or change in transfer stage may be new news.
const claimMarkers={
 denial:/\b(non|nessun\w*|smentit\w*|nega|negato|esclus\w*)\b/i,
 correction:/\b(rettific\w*|correzion\w*|aggiornament\w*)\b/i,
 interest:/\b(interesse|sondaggio|nel mirino|piace)\b/i,
 offer:/\b(offert\w*|propost\w*)\b/i,
 negotiations:/\b(trattativ\w*|negoziazion\w*)\b/i,
 agreement:/\b(accordo|intesa)\b/i,
 signing:/\b(firma|firmato|ufficiale|annunciat\w*)\b/i,
 injury:/\b(infortun\w*|lesion\w*|stop)\b/i,
 recovery:/\b(rientr\w*|recuper\w*|guarit\w*)\b/i
};
function claimDifferences(a,b){
 const flags=[];
 const numbers=s=>(s.normalize("NFKC").match(/\d+/g)??[]).sort().join("|");
 if(numbers(a)!==numbers(b))flags.push("numbers_differ");
 for(const [name,re] of Object.entries(claimMarkers))if(re.test(a)!==re.test(b))flags.push(name+"_differs");
 return flags;
}
export function duplicatePreview(articles){
 const leads=articles.filter(a=>a.publisher==="Tutto Calcio Como"&&a.integration==="direct-rss"&&a.language==="it");
 const suppressed=new Set(),candidates=[],groups=new Map();
 for(const a of articles){
  // Do not discard a reviewed or generated editorial card containing independently
  // written evidence. Official items are separately preserved in the Official tab.
  if(a.publisher==="Tutto Calcio Como"||a.reviewed||a.integration!=="discovery-only"||a.language!=="it")continue;
  const title=titleKey(a.headline);
  if(title.length<35||tokens(title).size<6)continue;
  const sameContext=leads.filter(b=>a.category===b.category&&Math.abs(Date.parse(a.publishedAt)-Date.parse(b.publishedAt))<=windowMs);
  const exact=sameContext.filter(b=>titleKey(b.headline)===title);
  if(exact.length===1){
   const lead=exact[0],leadKey=key(lead.url),group=groups.get(leadKey)??{leadUrl:lead.url,leadPublisher:lead.publisher,matchBasis:"identical_rss_headline",alternateSources:[]};
   group.alternateSources.push({publisher:a.publisher,url:a.url});groups.set(leadKey,group);
   suppressed.add(key(a.url));continue;
  }
  // Similarity is a private diagnostic, never a reason to hide an article.
  const possible=sameContext.filter(b=>near(title,titleKey(b.headline)));
  if(possible.length&&candidates.length<40)candidates.push({url:a.url,publisher:a.publisher,possibleTuttoUrls:possible.map(b=>b.url),comparisons:possible.map(b=>({url:b.url,differenceFlags:claimDifferences(title,titleKey(b.headline)),disposition:"keep_separate"}))});
 }
 return {suppressed,candidates,groups:[...groups.values()]};
}
export async function combinedPreview(db,lang,fetcher,now=Date.now(),model,launchOnly=false){

 const jobs=[
  async()=>{try{const rows=await fetchPublisherFeed("all",fetcher,now);return {publisher:"Tutto Calcio Como",status:"loaded",articles:rows.map(a=>({publisher:a.publisher,url:a.url,headline:a.originalTitle,language:"it",publishedAt:a.publishedAt,integration:"direct-rss",category:a.category,reviewed:false}))};}catch{return {publisher:"Tutto Calcio Como",status:"unavailable",articles:[]};}},
  ()=>discoverOfficial(lang,fetcher,now),
  ...(launchOnly?[]:[()=>discover("calcio-como",fetcher,now)]),
  async()=>{try{const r=await previewFeed(db,new URLSearchParams({lang,publisher:"all"}),{internal:true,launchOnly});return {publisher:"Reviewed editorial",status:"loaded",articles:r.articles.map(a=>({...a,reviewed:true})),suppressed:r.suppressed??[]};}catch{return {publisher:"Reviewed editorial",status:"unavailable",articles:[]};}}
 ];
 // Limit upstream concurrency to four (Workers has a finite connection limit).
 const results=[];
 for(let i=0;i<jobs.length;i+=4)results.push(...await Promise.all(jobs.slice(i,i+4).map(run=>run())));
 const reviewed=results.at(-1),byURL=new Map(),hidden=new Set((reviewed.suppressed??[]).map(key));
 let generated=[],editionStatus=model?"loaded":"not_configured";if(model)try{generated=await pipelineCards(db,model,lang,now,launchOnly);}catch{editionStatus="unavailable";}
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
 const all=[...byURL.values()].filter(a=>!launchOnly||launchUrlAllowed(a.url,a.publisher));
 const duplicates=duplicatePreview(all);
 const grouped=new Map(duplicates.groups.map(g=>[key(g.leadUrl),g]));
 const articles=all.filter(a=>!duplicates.suppressed.has(key(a.url))).map(a=>{const group=grouped.get(key(a.url));return group?{...a,alternateSources:group.alternateSources,duplicateMatchBasis:group.matchBasis}:a;}).sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)||a.url.localeCompare(b.url));
 return {schema:1,mode:"private-combined-preview",publishable:false,language:lang,articles,officialArticles,duplicateCoverage:{exactHeadlineSuppressed:duplicates.suppressed.size,possibleMatches:duplicates.candidates.length,candidates:duplicates.candidates,groups:duplicates.groups,possibleClaimDifferences:duplicates.candidates.reduce((n,c)=>n+c.comparisons.filter(p=>p.differenceFlags.length).length,0)},collection:await collectionStatus(db,now,launchOnly),translationCoverage:{status:editionStatus,requestedLanguage:lang,prepared:articles.filter(a=>a.integration==="editorial"&&a.language===lang&&!a.previousDraft).length,previousCompatible:articles.filter(a=>a.previousDraft&&a.language===lang).length,original:articles.filter(a=>a.integration!=="editorial").length,unchangedTutto:articles.filter(a=>a.publisher==="Tutto Calcio Como").length},sources:results.map(r=>({name:r.publisher,status:r.status,count:r.articles.length,...(r.feedLanguage?{feedLanguage:r.feedLanguage}:{}),...(r.feedAttempts?{feedAttempts:r.feedAttempts}:{}),...(r.diagnostic?{diagnostic:r.diagnostic}:{})})),externalSources:(launchOnly?[]:OPTIONAL_SOURCE_KEYS).map(k=>({name:SOURCES[k].name,url:SOURCES[k].website}))};
}
