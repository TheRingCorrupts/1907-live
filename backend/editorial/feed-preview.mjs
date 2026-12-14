// Private reviewed snapshot; never a public endpoint or an app credential.
import {LibraryError} from "./library.mjs";
import {comparisonPlan} from "./story-review.mjs";
import {launchUrlAllowed} from "./source-policy.mjs";
const LANGS=["en","it","fr","es","de","id"];
const PUBLISHER="Tutto Calcio Como";
const idOk=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const invalid=()=>new LibraryError("invalid_feed_selection",400);
const conflict=()=>new LibraryError("feed_review_conflict",409);
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(x))))).map(b=>b.toString(16).padStart(2,"0")).join("");
function canonical(url){
 const u=new URL(url);u.hostname=u.hostname.replace(/^www\./,"");u.hash="";
 for(const k of [...u.searchParams.keys()])if(/^utm_|^(fbclid|gclid)$/i.test(k))u.searchParams.delete(k);
 u.searchParams.sort();return u.href;
}
const priority=(a,b)=>Number(b.publisher===PUBLISHER)-Number(a.publisher===PUBLISHER)||b.publishedAt.localeCompare(a.publishedAt)||a.id.localeCompare(b.id);
function validateSelection(body){
 if(!body||body.humanReviewAttested!==true||body.rightsRechecked!==true||body.completeSnapshotAttested!==true||!Array.isArray(body.groups)||body.groups.length<1||body.groups.length>30)throw invalid();
 const seen=new Set();
 for(const group of body.groups){
  if(!group||!Array.isArray(group.storyIds)||group.storyIds.length<1||group.storyIds.length>8||group.storyIds.some(id=>!idOk(id))||(group.draftId!=null&&!idOk(group.draftId)))throw invalid();
  if(group.storyIds.length>1&&group.sameFactsAttested!==true)throw invalid();
  for(const id of group.storyIds){if(seen.has(id))throw invalid();seen.add(id);}
 }
 if(seen.size>40)throw invalid();
 return [...seen];
}
export async function stageFeed(db,body,launchOnly=false){
 const ids=validateSelection(body),marks=ids.map(()=>"?").join(",");
 const rows=await db.prepare("SELECT story_json FROM editorial_stories WHERE id IN ("+marks+")").bind(...ids).all();
 const stories=new Map(rows.results.map(r=>{const s=JSON.parse(r.story_json);return [s.id,s];}));
 if(stories.size!==ids.length||launchOnly&&[...stories.values()].some(s=>!launchUrlAllowed(s.url,s.publisher)))throw conflict();
 const draftIds=[...new Set(body.groups.flatMap(g=>g.draftId?[g.draftId]:[]))];
 const drafts=new Map();
 if(draftIds.length){
  const found=await db.prepare("SELECT id,input_json,draft_json,review_state FROM editorial_drafts WHERE id IN ("+draftIds.map(()=>"?").join(",")+")").bind(...draftIds).all();
  for(const d of found.results)drafts.set(d.id,d);
 }
 const cards=[];
 const leadUrls=new Set();
 for(const group of body.groups){
  const members=group.storyIds.map(id=>stories.get(id)).sort(priority);
  const plan=comparisonPlan(members);
  // Same context, stage, status, numeric evidence and time window must match
  // for every pair. Semantic equivalence requires explicit human attestation.
  if(plan.exact.length+plan.candidates.length!==members.length*(members.length-1)/2)throw conflict();
  const lead=members[0],url=canonical(lead.url);
  if(leadUrls.has(url))throw conflict();leadUrls.add(url);
  let editions,originalLanguage=null;
  if(lead.publisher===PUBLISHER){
   if(group.draftId!=null)throw conflict();
   editions={it:{headline:lead.title}};originalLanguage="it";
  }else{
   const row=drafts.get(group.draftId);
   if(!row||row.review_state!=="accepted")throw conflict();
   const draft=JSON.parse(row.draft_json),input=JSON.parse(row.input_json);
   // A reviewed draft must correspond to this exact selected lead evidence.
   if(draft.mode!=="draft"||draft.category!==lead.category||draft.status!==lead.status||
      !input.sources.some(s=>canonical(s.url)===url&&s.factNotes.trim().normalize("NFC")===lead.factNotes.trim().normalize("NFC"))||
      !input.sources.every(s=>members.some(m=>canonical(m.url)===canonical(s.url)&&m.factNotes.trim().normalize("NFC")===s.factNotes.trim().normalize("NFC")))||
      !LANGS.every(l=>typeof draft.editions?.[l]?.headline==="string"&&typeof draft.editions?.[l]?.summary==="string"))throw conflict();
   editions=Object.fromEntries(LANGS.map(l=>[l,{headline:draft.editions[l].headline,summary:draft.editions[l].summary}]));
  }
  cards.push({id:lead.id,integration:lead.integration,publisher:lead.publisher,url:lead.url,category:lead.category,status:lead.status,team:lead.team,publishedAt:lead.publishedAt,originalLanguage,editions,translationPubliclyEnabled:false,alternateUrls:members.slice(1).map(m=>m.url)});
 }
 cards.sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)||a.id.localeCompare(b.id));
 const id=await digest(cards);
 // Unique snapshots are immutable. Re-staging the same payload makes it the
 // latest selected preview without regenerating or copying any article.
 const createdAt=new Date().toISOString();
 await db.prepare("INSERT INTO editorial_feed_snapshots (id,created_at,cards_json) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET created_at=excluded.created_at").bind(id,createdAt,JSON.stringify(cards)).run();
 return {schema:1,mode:"private-feed-preview",snapshotId:id,createdAt,cardCount:cards.length,publishable:false};
}
export async function previewFeed(db,params,{internal=false,launchOnly=false}={}){
 const lang=params.get("lang")??"it",publisher=params.get("publisher")??"all";
 if(!LANGS.includes(lang)||!["all","tutto-calcio-como","editorial"].includes(publisher)||[...params.keys()].some(k=>!["lang","publisher"].includes(k)))throw invalid();
 const row=await db.prepare("SELECT id,created_at,cards_json FROM editorial_feed_snapshots ORDER BY created_at DESC,id DESC LIMIT 1").first();
 const cards=(row?JSON.parse(row.cards_json):[]).filter(c=>!launchOnly||(launchUrlAllowed(c.url,c.publisher)&&(c.alternateUrls??[]).every(u=>launchUrlAllowed(u))));
 const articles=cards.filter(c=>publisher==="all"||(publisher==="tutto-calcio-como"?c.integration==="direct-rss":c.integration==="editorial")).map(c=>{
  const language=c.integration==="direct-rss"?"it":lang,edition=c.editions[language];
  return {id:c.id,integration:c.integration,publisher:c.publisher,url:c.url,category:c.category,status:c.status,team:c.team,publishedAt:c.publishedAt,language,headline:edition.headline,...(c.integration==="editorial"?{summary:edition.summary}:{originalLanguage:"it",translationStatus:"permission_pending"})};
 });
 return {schema:1,mode:"private-feed-preview",snapshotId:row?.id??null,createdAt:row?.created_at??null,language:lang,publisher,publishable:false,articles,...(internal?{suppressed:cards.flatMap(c=>c.alternateUrls??[])}:{})};
}
