// Private D1 library. No public read, publishing, or automatic background work.
import {validateStoryBatch,reviewStoredStories} from "./story-review.mjs";
import {launchUrlAllowed} from "./source-policy.mjs";
const encoder=new TextEncoder();
const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",encoder.encode(JSON.stringify(value))))).map(b=>b.toString(16).padStart(2,"0")).join("");
const idPattern=/^[a-f0-9]{64}$/;
export const libraryConfigured=env=>typeof env?.EDITORIAL_DB?.prepare==="function";
export class LibraryError extends Error{
 constructor(code,status){super(code);this.code=code;this.status=status;}
}
const invalid=()=>new LibraryError("invalid_library_input",400);
const missing=()=>new LibraryError("library_record_not_found",404);
const stamp=()=>new Date().toISOString();
const readDraft=row=>({id:row.id,createdAt:row.created_at,reviewState:row.review_state,reviewedAt:row.reviewed_at,draft:JSON.parse(row.draft_json),publishable:false});
const viewStory=s=>({id:s.id,publisher:s.publisher,url:s.url,title:s.title,category:s.category,event:s.event,status:s.status,team:s.team,publishedAt:s.publishedAt,integration:s.integration,...(s.integration==="direct-rss"?{originalLanguage:"it",translationPubliclyEnabled:false}:{})});
function canonicalSource(url){
 const u=new URL(url);u.hostname=u.hostname.replace(/^www\./,"");u.hash="";
 for(const k of [...u.searchParams.keys()])if(/^utm_|^(fbclid|gclid)$/i.test(k))u.searchParams.delete(k);
 u.searchParams.sort();return u.href;
}
function evidenceIdentity(input){
 const sources=input.sources.map(s=>({name:s.name,url:canonicalSource(s.url),factNotes:s.factNotes.normalize("NFC")})).sort((a,b)=>a.url.localeCompare(b.url)||a.name.localeCompare(b.name)||a.factNotes.localeCompare(b.factNotes));
 return {category:input.category,status:input.status,sources,mustPreserve:[...new Set(input.mustPreserve)].sort(),headlineAnchors:[...new Set(input.headlineAnchors??[])].sort()};
}
export function evidenceKey(input){return JSON.stringify(evidenceIdentity(input));}
export async function draftKey(input,model){return digest({version:"draft-prompt-2",model,...evidenceIdentity(input)});}
export async function savedDraft(db,input,model,generate){
 const id=await draftKey(input,model);
 const query=()=>db.prepare("SELECT id,created_at,draft_json,review_state,reviewed_at FROM editorial_drafts WHERE id=?").bind(id).first();
 const existing=await query();if(existing)return {...readDraft(existing),cacheHit:true};
 const draft=await generate(input);
 // A successful insert is immutable. Concurrent requests may both generate,
 // but only one result is retained; no overwrite of a reviewed draft.
 const written=await db.prepare("INSERT OR IGNORE INTO editorial_drafts (id,created_at,input_json,draft_json) VALUES (?,?,?,?)").bind(id,stamp(),JSON.stringify(input),JSON.stringify(draft)).run();
 const row=await query();if(!row)throw new LibraryError("library_write_failed",503);
 return {...readDraft(row),cacheHit:written.meta?.changes===0};
}
export async function listDrafts(db){
 const rows=await db.prepare("SELECT id,created_at,draft_json,review_state,reviewed_at FROM editorial_drafts ORDER BY created_at DESC,id LIMIT 30").all();
 return {schema:1,mode:"private-library",publishable:false,drafts:rows.results.map(readDraft)};
}
export async function reviewDraft(db,id,body){
 if(!idPattern.test(id)||!body||!["accepted","rejected"].includes(body.decision)||body.humanReviewAttested!==true||(body.decision==="accepted"&&(body.allLanguagesChecked!==true||body.rightsRechecked!==true)))throw invalid();
 const query=()=>db.prepare("SELECT id,created_at,draft_json,review_state,reviewed_at FROM editorial_drafts WHERE id=?").bind(id).first();
 const before=await query();if(!before)throw missing();
 if(before.review_state!==body.decision){
  if(before.review_state!=="pending")throw new LibraryError("review_already_final",409);
  const updated=await db.prepare("UPDATE editorial_drafts SET review_state=?,reviewed_at=? WHERE id=? AND review_state='pending'").bind(body.decision,stamp(),id).run();
  if(updated.meta?.changes!==1)throw new LibraryError("review_conflict",409);
 }
 return readDraft(await query());
}
const context=async s=>digest([s.category,s.event,s.status,s.team,s.subjects]);
async function stableStory(s){
 const {id,...rest}=s;
 // Tracking parameters and client-assigned IDs do not create new versions.
 const stable={...rest,url:s.urlKey};
 return {...rest,id:await digest(stable)};
}
export async function saveStories(db,input){
 const stories=await Promise.all(validateStoryBatch(input).map(stableStory));
 const unique=[...new Map(stories.map(s=>[s.id,s])).values()];
 const statements=await Promise.all(unique.map(async s=>db.prepare("INSERT OR IGNORE INTO editorial_stories (id,published_at,context_key,story_json) VALUES (?,?,?,?)").bind(s.id,s.publishedAt,await context(s),JSON.stringify(s))));
 await db.batch(statements);
 return {schema:1,mode:"private-story-library",publishable:false,stories:unique.map(viewStory)};
}
export async function listStories(db){
 const rows=await db.prepare("SELECT story_json FROM editorial_stories ORDER BY published_at DESC,id LIMIT 30").all();
 return {schema:1,mode:"private-story-library",publishable:false,stories:rows.results.map(r=>viewStory(JSON.parse(r.story_json)))};
}
export async function reviewHistory(db,id,ai,model,launchOnly=false){
 if(!idPattern.test(id))throw invalid();
 const row=await db.prepare("SELECT story_json FROM editorial_stories WHERE id=?").bind(id).first();
 if(!row)throw missing();
 const anchor=JSON.parse(row.story_json),time=Date.parse(anchor.publishedAt);
 if(launchOnly&&!launchUrlAllowed(anchor.url,anchor.publisher))throw new LibraryError("publisher_paused",403);
 const rows=await db.prepare("SELECT story_json FROM editorial_stories WHERE context_key=? AND published_at BETWEEN ? AND ? AND id<>? ORDER BY published_at DESC,id LIMIT 8").bind(await context(anchor),new Date(time-72*3600000).toISOString(),new Date(time+72*3600000).toISOString(),id).all();
 const peers=rows.results.slice(0,7).map(r=>JSON.parse(r.story_json)).filter(s=>!launchOnly||launchUrlAllowed(s.url,s.publisher));
 // Use the existing guarded comparison and complete-link clustering; no public
 // suppression and no automatic review acceptance.
 const result=await reviewStoredStories([anchor,...peers],ai,model);
 return {...result,anchorId:id,historyCandidateCount:peers.length,historyTruncated:rows.results.length>7,historyWindowHours:72};
}
