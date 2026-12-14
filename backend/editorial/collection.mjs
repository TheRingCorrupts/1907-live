// Scheduled private collection. RSS is a discovery index, never factual evidence.
// Only the project's own independently authored summaries may enter AI intake.
// No publisher body scraping, automatic rights attestations or publication.
import {discover,discoverOfficial,SOURCES} from "./discovery.mjs";
import {AUTO_EVIDENCE_PUBLISHERS,COLLECTION_IDS,LAUNCH_PUBLISHERS} from "./source-policy.mjs";
import {fetchPublisherFeed} from "./publisher-feed.mjs";
import {FRESH_EVIDENCE} from "./fresh-evidence.mjs";
import {editorialPriority,priorityRank} from "./editorial-priority.mjs";
import {readPrivateInput,evidenceMode} from "./private-evidence.mjs";
const PROJECT_URL="https://raw.githubusercontent.com/TheRingCorrupts/1907-live/main/data/snapshot.json";
const CURATED_URL="https://raw.githubusercontent.com/TheRingCorrupts/1907-live/editorial-ai-pilot/backend/editorial/data/curated-evidence.json";
const KEYS=["como-it","calcio-como"];
const DAYS=30*86400000, RESEARCH_WINDOW=72*3600000, DISCOVERY_LIMIT=80;
const hosts={"Como 1907":"comofootball.com","Calcio Como":"calciocomo.it","Lariosport":"lariosport.it","Espansione TV":"espansionetv.it","TUTTOmercatoWEB":"tuttomercatoweb.com","Gianluca Di Marzio":"gianlucadimarzio.com","UEFA":"uefa.com"};
const categories=["Football","Matchday","Transfers","Academy","Women","Tickets","Club"];
function urlKey(raw,host){
 try{const u=new URL(raw);if(u.protocol!=="https:"||u.username||u.password||u.port||u.hostname.replace(/^www\./,"")!==host||u.pathname==="/")return null;
 u.hostname=host;u.hash="";for(const k of [...u.searchParams.keys()])if(/^utm_|^(fbclid|gclid)$/i.test(k))u.searchParams.delete(k);u.searchParams.sort();return u.href.replace(/\/$/,"");}catch{return null;}
}
function recent(date,now){const t=Date.parse(date);return Number.isFinite(t)&&t<=now+3600000&&t>=now-DAYS;}
export function normalizeProject(snapshot,now=Date.now()){
 if(snapshot?.schema!==1||!Number.isInteger(snapshot.revision)||snapshot.revision<14||!Array.isArray(snapshot.news)||snapshot.news.length>500)throw Error("Invalid project snapshot");
 const seen=new Set(),notes=[];
 for(const a of snapshot.news){
  if(!a||!AUTO_EVIDENCE_PUBLISHERS.includes(a.publisher)||!Object.hasOwn(hosts,a.publisher)||!["1907 Plus","1907 Live"].includes(a.credit)||!categories.includes(a.category)||typeof a.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(a.date)||!recent(a.date,now)||typeof a.summary!=="string"||a.summary.trim().length<30||a.summary.length>700||/[<>\x00-\x1f]/.test(a.summary))continue;
  const url=urlKey(a.url,hosts[a.publisher]);if(!url||seen.has(url))continue;
  seen.add(url);
  // Only existing English project summary, never source headline, titleIT,
  // description or body. Prior editorial claims are not independently verified
  // by this collector. Mark media reports conservatively.
  notes.push({publisher:a.publisher,url,category:a.category,status:a.publisher==="Como 1907"?"official":"reported",date:a.date,factNotes:a.summary.trim(),credit:a.credit,headlineAnchors:[],sourceRevision:snapshot.revision});
 }
 return {revision:snapshot.revision,items:notes.sort((a,b)=>b.date.localeCompare(a.date)||a.url.localeCompare(b.url)).slice(0,40)};
}
// Strict input contract for a separately maintained, project-authored batch.
export function normalizeCurated(batch,now=Date.now()){
 if(batch?.schema!==1||batch.kind!=="1907-plus-original-editorial-notes"||!Number.isSafeInteger(batch.revision)||batch.revision<1||!Array.isArray(batch.notes)||batch.notes.length>40)throw Error("Invalid curated batch");
 const seen=new Set(),items=[];
 for(const n of batch.notes){
  if(!n||!AUTO_EVIDENCE_PUBLISHERS.includes(n.publisher)||!categories.includes(n.category)||!["official","reported","rumor"].includes(n.status)||(n.status==="official"&&n.publisher!=="Como 1907")||n.credit!=="1907 Plus"||typeof n.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(n.date)||!Number.isFinite(Date.parse(n.date))||new Date(n.date).toISOString().slice(0,10)!==n.date||Date.parse(n.date)>now+3600000||typeof n.factNotes!=="string"||n.factNotes.trim().length<30||n.factNotes.length>700||/[<>\x00-\x1f]/.test(n.factNotes)||!Array.isArray(n.headlineAnchors)||n.headlineAnchors.length>8||n.headlineAnchors.some(a=>typeof a!=="string"||!a.trim()||a.length>80||!n.factNotes.includes(a)))throw Error("Invalid curated note");
  const url=urlKey(n.url,hosts[n.publisher]);
  if(typeof n.url!=="string"||n.url.length>500||!url||seen.has(url))throw Error("Invalid curated URL");
  seen.add(url);
  const coveredUrls=n.coveredUrls??[];
  if(!Array.isArray(coveredUrls)||coveredUrls.length>4||coveredUrls.some(a=>typeof a!=="string"||a.length>500||!urlKey(a,"calciocomo.it")))throw Error("Invalid alternate evidence URL");
  // Preserve the original source URL spelling to avoid changing existing draft keys.
  if(recent(n.date,now))items.push({publisher:n.publisher,url:n.url,category:n.category,status:n.status,date:n.date,factNotes:n.factNotes.trim(),credit:n.credit,headlineAnchors:[...n.headlineAnchors],coveredUrls:[...coveredUrls]});
 }
 const decisions=batch.researchDecisions??[];
 if(!Array.isArray(decisions)||decisions.length>80)throw Error("Invalid research decisions");
 const decided=new Set(),records=[];
 for(const d of decisions){
  if(!d||!AUTO_EVIDENCE_PUBLISHERS.includes(d.publisher)||!categories.includes(d.category)||typeof d.url!=="string"||d.url.length>500||!["outdated_preview","peripheral_to_como","routine_coverage"].includes(d.reason)||typeof d.publishedAt!=="string"||!Number.isFinite(Date.parse(d.publishedAt))||Date.parse(d.publishedAt)>now+3600000)throw Error("Invalid research decision");
  const url=urlKey(d.url,hosts[d.publisher]);
  if(!url||decided.has(url)||seen.has(url))throw Error("Conflicting research decision");
  decided.add(url);
  if(recent(d.publishedAt,now))records.push({kind:"research-decision",publisher:d.publisher,url,category:d.category,decisionPublishedAt:new Date(d.publishedAt).toISOString(),reason:d.reason});
 }
 // Decision records deliberately have neither date nor publishedAt and are
 // ignored by the existing note readers, including the previous revision.
 return {revision:batch.revision,items:[...items.sort((a,b)=>b.date.localeCompare(a.date)||a.url.localeCompare(b.url)),...records.sort((a,b)=>a.url.localeCompare(b.url))]};
}
async function readProjectJson(url,fetcher){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);let reader;
 try{
  const r=await fetcher(url,{redirect:"manual",signal:controller.signal,headers:{Accept:"application/json,text/plain;q=0.9","Cache-Control":"no-cache"}});
  if(!r.ok||!r.body||Number(r.headers.get("Content-Length"))>2_000_000)throw Error("Project unavailable");
  reader=r.body.getReader();const decoder=new TextDecoder();let size=0,body="";
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2_000_000)throw Error("Project too large");body+=decoder.decode(value,{stream:true});}
  body+=decoder.decode();
  return JSON.parse(body);
 }finally{clearTimeout(timer);if(reader){try{await reader.cancel();}catch{}reader.releaseLock();}}
}
async function project(fetcher,now){return normalizeProject(await readProjectJson(PROJECT_URL,fetcher),now);}
async function curated(fetcher,now){return normalizeCurated(await readProjectJson(CURATED_URL,fetcher),now);}
function linkItems(articles,now){
 return articles.filter(a=>recent(a.publishedAt,now)).map(a=>({publisher:a.publisher,url:a.url,publishedAt:a.publishedAt,category:a.category})).slice(0,20);
}
// Retain a bounded history for editorial-eligible RSS sources only.
 // This is a link index, not an article archive or a source of facts.
export function mergeDiscovery(id,older,incoming,now){
 const publisher=SOURCES[id]?.name,host=hosts[publisher],byURL=new Map();
 if(!["como-it","calcio-como"].includes(id)||!host)return [];
 for(const a of [...older,...incoming]){
  if(a?.publisher!==publisher||typeof a.url!=="string"||a.url.length>500||!categories.includes(a.category)||!recent(a.publishedAt,now))continue;
  const url=urlKey(a.url,host);if(!url)continue;
  const existing=byURL.get(url);
  const at=new Date(a.publishedAt).toISOString();
  // Retain the newest publication timestamp observed for this URL.
  if(!existing||at>=existing.publishedAt)byURL.set(url,{publisher,url,publishedAt:at,category:a.category});
 }
 return [...byURL.values()].sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)||a.url.localeCompare(b.url)).slice(0,DISCOVERY_LIMIT);
}
async function saveDiscovery(db,id,items,now){
 const at=new Date(now).toISOString();
 // Compare-and-swap prevents concurrent collectors from overwriting a history
 // assembled from a stale row. A slower collector cannot roll back a newer one.
 for(let retry=0;retry<4;retry++){
  const old=await db.prepare("SELECT checked_at,items_json,status,last_success_at FROM editorial_collection WHERE source_id=?").bind(id).first();
  if(old&&old.checked_at>at)return;
  const merged=JSON.stringify(mergeDiscovery(id,old?JSON.parse(old.items_json):[],items,now));
  const result=old
   ?await db.prepare("UPDATE editorial_collection SET checked_at=?,last_success_at=?,status='loaded',items_json=? WHERE source_id=? AND checked_at=? AND items_json=? AND status=? AND last_success_at IS ?").bind(at,at,merged,id,old.checked_at,old.items_json,old.status,old.last_success_at).run()
   :await db.prepare("INSERT OR IGNORE INTO editorial_collection(source_id,checked_at,last_success_at,status,items_json) VALUES (?,?,?,'loaded',?)").bind(id,at,at,merged).run();
  if(result.meta?.changes===1)return;
 }
 throw Error("Concurrent collection conflict");
}
async function save(db,id,result,now){
 const at=new Date(now).toISOString();
 if(result.status!=="loaded"){
  await db.prepare("INSERT INTO editorial_collection(source_id,checked_at,status) VALUES (?,?,'unavailable') ON CONFLICT(source_id) DO UPDATE SET checked_at=excluded.checked_at,status='unavailable' WHERE excluded.checked_at>=editorial_collection.checked_at").bind(id,at).run();
  return;
 }
 if(["como-it","calcio-como"].includes(id))return saveDiscovery(db,id,result.items,now);
 // Reject older snapshot revisions and slower overlapping collectors. Keep
 // the last good data if a later request returns an older project revision.
 await db.prepare("INSERT INTO editorial_collection(source_id,checked_at,last_success_at,status,items_json,source_revision) VALUES (?,?,?,'loaded',?,?) ON CONFLICT(source_id) DO UPDATE SET checked_at=excluded.checked_at,last_success_at=excluded.last_success_at,status='loaded',items_json=excluded.items_json,source_revision=excluded.source_revision WHERE excluded.checked_at>=editorial_collection.checked_at AND (editorial_collection.source_revision IS NULL OR excluded.source_revision>=editorial_collection.source_revision)").bind(id,at,at,JSON.stringify(result.items),result.revision??null).run();
}
export async function collectNews(db,fetcher=(url,options)=>globalThis.fetch(url,options),now=Date.now(),mode="legacy",launchOnly=false){
 mode=evidenceMode(mode);
 // Check schema before network operations. No migration or writes on a GET.
 await db.prepare("SELECT source_id FROM editorial_collection LIMIT 1").first();
 const jobs=[
  ["project",async()=>{const r=await (mode==="private"?readPrivateInput(db,"project",now):project(fetcher,now));return {status:"loaded",...r};}],
  ["curated",async()=>{const r=await (mode==="private"?readPrivateInput(db,"curated",now):curated(fetcher,now));return {status:"loaded",...r};}],
  ["tcc",async()=>({status:"loaded",items:linkItems(await fetchPublisherFeed("all",fetcher,now),now)})],
  ...KEYS.filter(k=>!launchOnly||k==="como-it").map(k=>[k,async()=>{const r=await (k==="como-it"?discoverOfficial("it",fetcher,now):discover(k,fetcher,now));return {status:r.status,items:linkItems(r.articles,now),...(r.feedAttempts?{feedAttempts:r.feedAttempts}:{}),...(r.diagnostic?{diagnostic:r.diagnostic}:{})};}])
 ];
 const diagnostics={};
 for(let i=0;i<jobs.length;i+=4)await Promise.all(jobs.slice(i,i+4).map(async([id,run])=>{
  let result;try{result=await run();}catch{result={status:"unavailable"};}
  if(result.feedAttempts||result.diagnostic)diagnostics[id]={...(result.feedAttempts?{feedAttempts:result.feedAttempts}:{}),...(result.diagnostic?{diagnostic:result.diagnostic}:{})};
  await save(db,id,result,now);
 }));
 const status=await collectionStatus(db,now,launchOnly);
 return {...status,sources:status.sources.map(s=>({...s,...(diagnostics[s.id]??{})}))};
}
export async function collectedNotes(db,now=Date.now()){
 try{
  const row=await db.prepare("SELECT items_json FROM editorial_collection WHERE source_id='project'").first();
  return row?JSON.parse(row.items_json).filter(n=>AUTO_EVIDENCE_PUBLISHERS.includes(n.publisher)&&recent(n.date,now)):[];
 }catch{return [];} // existing seed and operator evidence remain usable
}
export async function curatedNotes(db,now=Date.now()){
 try{
  const row=await db.prepare("SELECT items_json,last_success_at FROM editorial_collection WHERE source_id='curated'").first();
  // Last successful synced batch is authoritative, even if a later request fails.
  // An intentional empty batch is not replaced by historical embedded notes.
  if(row?.last_success_at)return JSON.parse(row.items_json).filter(n=>AUTO_EVIDENCE_PUBLISHERS.includes(n.publisher)&&recent(n.date,now));
 }catch{}
 return FRESH_EVIDENCE.filter(n=>recent(n.date,now)&&AUTO_EVIDENCE_PUBLISHERS.includes(n.publisher));
}
export async function collectionStatus(db,now=Date.now(),launchOnly=false){
 const base={schema:1,mode:"private-collection",publishable:false,ready:false,sources:[],projectEvidenceCount:0,curatedEvidenceCount:0,discoveredLinks:0,awaitingEvidence:0,evidenceQueue:[],researchQueue:[],researchReadyCount:0,editoriallyDeferredCount:0,deferredCounts:{lowPriority:0,olderThan72Hours:0},priorityCounts:{high:0,normal:0,low:0}};
 let rows;
 try{rows=(await db.prepare("SELECT source_id,checked_at,last_success_at,status,items_json,source_revision FROM editorial_collection ORDER BY source_id").all()).results;}catch{return {...base,code:"collection_migration_missing_or_unavailable"};}
 const known=new Set(),links=new Map(),sources=[],decisions=new Map();
 for(const r of rows){
  if(!COLLECTION_IDS.includes(r.source_id)||(launchOnly&&r.source_id==="calcio-como"))continue;
  const records=JSON.parse(r.items_json);
  if(r.source_id==="curated")for(const d of records){
   if(d.kind==="research-decision"&&recent(d.decisionPublishedAt,now))decisions.set(d.url,d);
  }
  const items=records.filter(x=>(!launchOnly||LAUNCH_PUBLISHERS.includes(x.publisher))&&x.kind!=="research-decision"&&recent(x.date??x.publishedAt,now)&&(r.source_id!=="project"||AUTO_EVIDENCE_PUBLISHERS.includes(x.publisher)));
  const isProject=r.source_id==="project",isCurated=r.source_id==="curated";
  for(const a of items){
   const host=hosts[a.publisher]??(a.publisher==="Tutto Calcio Como"?"tuttocalciocomo.it":null),url=host?urlKey(a.url,host):a.url;
   if(!url)continue;
   if(isProject||isCurated)known.add(url);else if(r.source_id!=="tcc"&&host&&AUTO_EVIDENCE_PUBLISHERS.includes(a.publisher))links.set(url,{publisher:a.publisher,url,publishedAt:a.publishedAt,category:a.category});
  }
  sources.push({id:r.source_id,name:isProject?"1907 Plus editorial evidence":isCurated?"1907 Plus curated evidence sync":r.source_id==="tcc"?"Tutto Calcio Como":SOURCES[r.source_id]?.name??r.source_id,status:r.status,checkedAt:r.checked_at,lastSuccessAt:r.last_success_at,count:items.length,revision:r.source_revision??null});
 }
 // Account for independently entered evidence as well, without returning notes.
 try{const stored=await db.prepare("SELECT story_json FROM editorial_stories ORDER BY published_at DESC,id LIMIT 80").all();for(const r of stored.results){const s=JSON.parse(r.story_json),host=hosts[s.publisher];if(host&&recent(s.publishedAt,now)){const url=urlKey(s.url,host);if(url)known.add(url);}}}catch{}
 const curated=(await curatedNotes(db,now)).filter(n=>!launchOnly||LAUNCH_PUBLISHERS.includes(n.publisher));
 for(const n of curated){const url=urlKey(n.url,hosts[n.publisher]);if(url)known.add(url);for(const alternate of n.coveredUrls??[]){const match=urlKey(alternate,"calciocomo.it");if(match)known.add(match);}}
 const pending=[...links].filter(([url])=>!known.has(url)).map(([url,item])=>{
  const d=decisions.get(url);
  // A changed category or publication timestamp reopens the item.
  const applies=d&&d.publisher===item.publisher&&d.category===item.category&&d.decisionPublishedAt===new Date(item.publishedAt).toISOString();
  return {...item,...editorialPriority(item),...(applies?{researchDisposition:"editorially_deferred",researchReason:d.reason}:{})};
 }).sort((a,b)=>priorityRank[a.priority]-priorityRank[b.priority]||b.publishedAt.localeCompare(a.publishedAt)||a.url.localeCompare(b.url));
 const priorityCounts={high:0,normal:0,low:0};for(const item of pending)priorityCounts[item.priority]++;
 // Advisory research workload, separate from the complete evidence index.
 // Do not exclude any prepared evidence from the existing generation pipeline.
 const undecided=pending.filter(a=>a.researchDisposition!=="editorially_deferred");
 const actionable=undecided.filter(a=>a.priority!=="low"&&Date.parse(a.publishedAt)>=now-RESEARCH_WINDOW);
 const editoriallyDeferredCount=pending.length-undecided.length;
 const deferredCounts={lowPriority:undecided.filter(a=>a.priority==="low").length,olderThan72Hours:undecided.filter(a=>a.priority!=="low"&&Date.parse(a.publishedAt)<now-RESEARCH_WINDOW).length};
 return {...base,ready:true,code:sources.length?"ready":"not_collected_yet",sources,projectEvidenceCount:sources.find(s=>s.id==="project")?.count??0,curatedEvidenceCount:curated.length,curatedEvidenceOrigin:sources.find(s=>s.id==="curated")?.lastSuccessAt?"synced_batch":"embedded_fallback",discoveredLinks:links.size,awaitingEvidence:pending.length,evidenceQueue:pending.slice(0,40),priorityCounts,researchReadyCount:actionable.length,researchQueue:actionable.slice(0,12),editoriallyDeferredCount,deferredCounts,discoveryRetention:{days:30,maxLinksPerEditorialSource:DISCOVERY_LIMIT,queueLimit:40,researchQueueLimit:12}};
}
