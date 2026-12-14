import {collectedNotes,curatedNotes} from "./collection.mjs";
import {AUTO_EVIDENCE_PUBLISHERS,launchUrlAllowed} from "./source-policy.mjs";
import {editorialPriority,priorityRank} from "./editorial-priority.mjs";
import {localizeEditorial} from "./editorial-locale.mjs";
// Private automatic draft preparation from original project/editorial evidence.
// Raw RSS headlines, bodies, images and descriptions never enter this pipeline.
import {SEED} from "./pipeline-seed.mjs";
import {draftKey,savedDraft,LibraryError,evidenceKey} from "./library.mjs";
import {validateOutput,checkEvidence,checkEditorialQuality} from "./editorial-quality.mjs";
const DAY=86400000, LIMIT=6, BATCH=2;
const canonical=raw=>{const u=new URL(raw);u.hostname=u.hostname.replace(/^www\./,"");u.hash="";for(const k of [...u.searchParams.keys()])if(/^utm_|^(fbclid|gclid)$/i.test(k))u.searchParams.delete(k);u.searchParams.sort();return u.href.replace(/\/$/,"");};
const hosts={"Como 1907":"comofootball.com","Calcio Como":"calciocomo.it","Lariosport":"lariosport.it","Espansione TV":"espansionetv.it","TUTTOmercatoWEB":"tuttomercatoweb.com","Gianluca Di Marzio":"gianlucadimarzio.com","UEFA":"uefa.com"};
function candidate(s,kind,now){
 try{
  const u=new URL(s.url),host=u.hostname.replace(/^www\./,""),publishedAt=kind==="editor-notes"?s.publishedAt:s.date+"T00:00:00.000Z",t=Date.parse(publishedAt);
  if(!Object.hasOwn(hosts,s.publisher)||host!==hosts[s.publisher]||u.protocol!=="https:"||u.username||u.password||u.port||!Number.isFinite(t)||t>now+3600000||t<now-30*DAY||typeof s.factNotes!=="string"||s.factNotes.trim().length<10||s.factNotes.length>700||!["Football","Matchday","Transfers","Academy","Women","Tickets","Club"].includes(s.category)||!["official","reported","rumor"].includes(s.status)||(s.status==="official"&&host!=="comofootball.com"))return null;
  if(kind!=="editor-notes"&&!AUTO_EVIDENCE_PUBLISHERS.includes(s.publisher))return null;
  if(kind!=="editor-notes"&&!["1907 Plus","1907 Live"].includes(s.credit))return null;
  const headlineAnchors=(kind==="project-summary"||kind==="fresh-editorial")?(s.headlineAnchors??[]):[];
  if(headlineAnchors.some(a=>!s.factNotes.includes(a)))return null;
  return {publisher:s.publisher,url:s.url,category:s.category,status:s.status,publishedAt,datePrecision:kind==="editor-notes"?"time":"day",evidenceKind:kind,input:{category:s.category,status:s.status,sources:[{name:s.publisher,url:s.url,factNotes:s.factNotes.trim()}],mustPreserve:[],headlineAnchors}};
 }catch{return null;}
}
export async function candidates(db,model,now=Date.now(),launchOnly=false){
 const rows=await db.prepare("SELECT story_json FROM editorial_stories ORDER BY published_at DESC,id LIMIT 40").all();
 const byURL=new Map();
 // Prefer current operator-authored records over the historic project seed.
 // If multiple stored versions share an article URL, do not automatically
 // choose between competing evidence; a manual review is needed.
 const ambiguous=new Set();
 for(const r of rows.results){
  const c=candidate(JSON.parse(r.story_json),"editor-notes",now);if(!c)continue;
  const k=canonical(c.url);
  if(byURL.has(k)){ambiguous.add(k);continue;}
  byURL.set(k,c);
 }
 for(const s of await curatedNotes(db,now)){const c=candidate(s,"fresh-editorial",now);if(c&&!byURL.has(canonical(c.url)))byURL.set(canonical(c.url),c);}
 for(const s of SEED){const c=candidate(s,"project-summary",now);if(c&&!byURL.has(canonical(c.url)))byURL.set(canonical(c.url),c);}
 // Fresh project-authored notes supplement the curated historical seed.
 // Never replace a richer seed or operator-authored version for the same URL.
 for(const s of await collectedNotes(db,now)){const c=candidate(s,"project-sync",now);if(c&&!byURL.has(canonical(c.url)))byURL.set(canonical(c.url),c);}
 const sorted=[...byURL].filter(([k])=>!ambiguous.has(k)).map(([,c])=>c).filter(c=>!launchOnly||(c.publisher==="Como 1907"&&launchUrlAllowed(c.url,c.publisher))).sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)||a.url.localeCompare(b.url)).slice(0,40);
 // Give different media publishers a turn before filling the queue with club
 // announcements, rather than spending all inference on the newest publisher.
 const seen=new Set(),first=[],rest=[];
 for(const c of sorted){if(seen.has(c.publisher))rest.push(c);else{seen.add(c.publisher);first.push(c);}}
 first.sort((a,b)=>Number(a.publisher==="Como 1907")-Number(b.publisher==="Como 1907")||b.publishedAt.localeCompare(a.publishedAt));
 const ordered=[...first,...rest];
 // New evidence takes priority over historical seed backlog; fair ordering
 // within each class remains stable.
 ordered.sort((a,b)=>Number(a.evidenceKind==="project-summary")-Number(b.evidenceKind==="project-summary"));
 return Promise.all(ordered.map(async c=>({...c,id:await draftKey(c.input,model)})));
}
async function existing(db,items){
 if(!items.length)return new Map();
 const rows=await db.prepare("SELECT id,draft_json,review_state FROM editorial_drafts WHERE id IN ("+items.map(()=>"?").join(",")+")").bind(...items.map(c=>c.id)).all();
 return new Map(rows.results.map(r=>[r.id,r]));
}
// A bounded, read-only fallback for exactly the same evidence. It is never
// a current cache hit, review approval, or a reason to skip regeneration.
async function previousDrafts(db,items,cached){
 const wanted=new Map(items.filter(c=>!cached.has(c.id)).map(c=>[evidenceKey(c.input),c]));
 const out=new Map(),seen=new Set();
 if(!wanted.size)return out;
 const rows=await db.prepare("SELECT id,input_json,draft_json,review_state FROM editorial_drafts ORDER BY created_at DESC,id LIMIT 80").all();
 for(const r of rows.results){
  try{
   const input=JSON.parse(r.input_json),key=evidenceKey(input),c=wanted.get(key);
   if(!c||seen.has(key))continue;
   seen.add(key); // newest record controls, including rejection or invalid output
   if(r.review_state==="rejected")continue;
   const d=JSON.parse(r.draft_json);
   if(d.mode!=="draft"||d.publishable!==false||d.category!==c.category||d.status!==c.status)continue;
   const editions=localizeEditorial(validateOutput({response:{editions:d.editions}}),c.input);
   checkEvidence(editions,c.input);checkEditorialQuality(editions,c.input);
   out.set(c.id,{id:r.id,editions});
  }catch{} // incompatible historical record is not a fallback
 }
 return out;
}
// Scheduling only: do not remove lower-priority stories from candidates or previews.
// Explicitly entered operator notes take precedence. Low-priority routine
// coverage goes last even if it is newer than material developments.
export function generationOrder(items){
 const tier=c=>{
  if(c.evidenceKind==="editor-notes")return 0;
  if(editorialPriority(c).priority==="low")return 4;
  if(c.evidenceKind==="project-summary")return 3;
  return 1+priorityRank[editorialPriority(c).priority];
 };
 return [...items].sort((a,b)=>tier(a)-tier(b));
}
export async function runPipeline(db,model,generate,now=Date.now(),launchOnly=false){
 const items=await candidates(db,model,now,launchOnly),cached=await existing(db,items),day=new Date(now).toISOString().slice(0,10),attempted=[];
 for(const c of generationOrder(items)){
  if(attempted.length>=BATCH)break;
  if(cached.has(c.id))continue;
  // Atomic reservation before inference: no concurrent run exceeds six
  // automated attempts per UTC day, and failed inputs are not retried that day.
  const reservation=await db.prepare("INSERT OR IGNORE INTO editorial_pipeline_attempts (day,draft_id,attempted_at) SELECT ?,?,? WHERE (SELECT COUNT(*) FROM editorial_pipeline_attempts WHERE day=?)<?").bind(day,c.id,new Date(now).toISOString(),day,LIMIT).run();
  if(reservation.meta?.changes!==1)continue;
  try{const result=await savedDraft(db,c.input,model,generate);attempted.push({id:c.id,publisher:c.publisher,status:result.cacheHit?"cached":"draft_saved"});}
  catch(error){attempted.push({id:c.id,publisher:c.publisher,status:"failed_validation_or_ai",code:error instanceof LibraryError?error.code:"draft_storage_or_generation_failed"});}
 }
 const count=await db.prepare("SELECT COUNT(*) AS n FROM editorial_pipeline_attempts WHERE day=?").bind(day).first();
 return {schema:1,mode:"private-pipeline",publishable:false,eligible:items.length,alreadyCached:cached.size,attempted,automatedAttemptsToday:Number(count?.n??0),dailyAttemptLimit:LIMIT,diagnostics:await pipelineStatus(db,model,now,true,launchOnly)};
}
export async function pipelineCards(db,model,lang,now=Date.now(),launchOnly=false){
 const items=await candidates(db,model,now,launchOnly),cached=await existing(db,items),cards=[];
 const previous=await previousDrafts(db,items,cached);
 for(const c of items){
  const row=cached.get(c.id),old=previous.get(c.id);
  if(!row){
   if(old)cards.push({id:old.id,publisher:c.publisher,url:c.url,category:c.category,status:c.status,publishedAt:c.publishedAt,datePrecision:c.datePrecision,language:lang,integration:"editorial",headline:old.editions[lang].headline,summary:old.editions[lang].summary,reviewed:false,aiDraft:true,previousDraft:true,evidenceKind:c.evidenceKind});
   continue;
  }
  if(row.review_state==="rejected")continue;
  const draft=JSON.parse(row.draft_json),edition=localizeEditorial(draft.editions??{},c.input)?.[lang];
  if(draft.mode!=="draft"||typeof edition?.headline!=="string"||typeof edition?.summary!=="string")continue;
  cards.push({id:c.id,publisher:c.publisher,url:c.url,category:c.category,status:c.status,publishedAt:c.publishedAt,datePrecision:c.datePrecision,language:lang,integration:"editorial",headline:edition.headline,summary:edition.summary,reviewed:row.review_state==="accepted",aiDraft:true,evidenceKind:c.evidenceKind});
 }
 return cards;
}

export async function pipelineStatus(db,model,now=Date.now(),aiConfigured=false,launchOnly=false){
 const base={schema:1,mode:"private-pipeline-status",publishable:false,aiConfigured,dailyAttemptLimit:LIMIT,eligible:0,saved:0,previousCompatibleDrafts:0,rejected:0,waiting:0,automatedAttemptsToday:0,attemptsWithStoredDraft:0,attemptsWithoutStoredDraft:0,attemptsForPreviousOrOutOfScopeInputs:0,editions:{en:0,it:0,fr:0,es:0,de:0,id:0}};
 let items,cached;
 try{items=await candidates(db,model,now,launchOnly);cached=await existing(db,items);}
 catch{return {...base,ready:false,code:"library_tables_unavailable"};}
 const result={...base,eligible:items.length,waiting:items.length-cached.size};
 try{result.previousCompatibleDrafts=(await previousDrafts(db,items,cached)).size;}catch{}
 for(const row of cached.values()){
  if(row.review_state==="rejected"){result.rejected++;continue;}
  let draft;try{draft=JSON.parse(row.draft_json);}catch{continue;}
  if(draft.mode!=="draft")continue;
  result.saved++;
  for(const lang of Object.keys(result.editions))if(typeof draft.editions?.[lang]?.headline==="string"&&typeof draft.editions?.[lang]?.summary==="string")result.editions[lang]++;
 }
 try{
  const day=new Date(now).toISOString().slice(0,10);
  const attempts=await db.prepare("SELECT a.draft_id,d.id AS saved_id FROM editorial_pipeline_attempts a LEFT JOIN editorial_drafts d ON a.draft_id=d.id WHERE a.day=?").bind(day).all();
  const current=new Set(items.map(c=>c.id));
  result.automatedAttemptsToday=attempts.results.length;
  result.attemptsWithStoredDraft=attempts.results.filter(a=>a.saved_id!=null).length;
  result.attemptsWithoutStoredDraft=attempts.results.length-result.attemptsWithStoredDraft;
  result.attemptsForPreviousOrOutOfScopeInputs=attempts.results.filter(a=>!current.has(a.draft_id)).length;
 }catch{return {...result,ready:false,code:"pipeline_migration_missing_or_unavailable"};}
 return {...result,ready:aiConfigured,code:!aiConfigured?"ai_unavailable":result.saved===0&&result.automatedAttemptsToday>=LIMIT?(result.attemptsWithStoredDraft>0?"daily_limit_previous_drafts_exist":"daily_limit_no_saved_drafts"):result.waiting===0?"queue_complete":"ready"};
}
