// Private source snapshots; no public read route and no AI invocation.
import {normalizeProject,normalizeCurated} from "./collection.mjs";
const SOURCES=["project","curated"];
const projectKeys=["publisher","url","category","date","summary","credit"];
const noteKeys=["publisher","url","category","status","date","factNotes","headlineAnchors","coveredUrls","credit"];
const decisionKeys=["publisher","url","category","publishedAt","reason"];
const allowedKeys=(obj,keys)=>obj&&typeof obj==="object"&&!Array.isArray(obj)&&Object.keys(obj).every(k=>keys.includes(k));
const exactKeys=(obj,keys)=>allowedKeys(obj,keys)&&keys.every(k=>Object.hasOwn(obj,k));
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==="object"?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
export function evidenceMode(value){
 if(value===undefined||value==="legacy")return "legacy";
 if(value==="private")return "private";
 throw Error("Invalid evidence mode");
}
function normalize(id,payload,now){
 return id==="project"?normalizeProject(payload,now):normalizeCurated(payload,now);
}
export function validatePrivateInput(id,body,now){
 if(!SOURCES.includes(id)||!exactKeys(body,["schema","notesAreOriginal","rightsAttested","payload"])||body.schema!==1||body.notesAreOriginal!==true||body.rightsAttested!==true)throw Error("Invalid input attestation");
 const p=body.payload;
 if(!p||p.schema!==1||!Number.isSafeInteger(p.revision)||p.revision<1)throw Error("Invalid input revision");
 if(id==="project"){
  if(!exactKeys(p,["schema","revision","news"])||!Array.isArray(p.news)||p.news.length>500||p.revision<14)throw Error("Invalid project input");
  const seen=new Set();
  for(const row of p.news){
   if(!exactKeys(row,projectKeys)||typeof row.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(row.date)||!Number.isFinite(Date.parse(row.date))||new Date(row.date).toISOString().slice(0,10)!==row.date||Date.parse(row.date)>now+3600000||typeof row.url!=="string"||row.url.length>500)throw Error("Invalid project note");
   // Validate every record independently, including older records; age filtering
   // remains the collector's responsibility, not the importer's.
   const n=normalizeProject({schema:1,revision:p.revision,news:[row]},Date.parse(row.date));
   if(n.items.length!==1||seen.has(n.items[0].url))throw Error("Invalid or duplicate project note");
   seen.add(n.items[0].url);
  }
 }else{
  if(!allowedKeys(p,["schema","revision","kind","notes","researchDecisions"])||!Array.isArray(p.notes)||p.notes.some(n=>!allowedKeys(n,noteKeys))||(p.researchDecisions!==undefined&&(!Array.isArray(p.researchDecisions)||p.researchDecisions.some(n=>!exactKeys(n,decisionKeys)))))throw Error("Invalid curated input");
  normalizeCurated(p,now);
 }
 const payload=JSON.stringify(canonical(p));
 if(new TextEncoder().encode(payload).byteLength>128000)throw Error("Private payload too large");
 return {revision:p.revision,payload};
}
export async function importPrivateInput(db,id,body,now=Date.now()){
 const {revision,payload}=validatePrivateInput(id,body,now);
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(payload))),x=>x.toString(16).padStart(2,"0")).join("");
 const at=new Date(now).toISOString();
 // One atomic statement prevents racing uploads or replacing a newer revision.
 // Existing collection revisions form the minimum baseline on first import.
 const write=await db.prepare("INSERT INTO editorial_private_inputs(source_id,source_revision,payload_json,payload_sha256,imported_at) SELECT ?,?,?,?,? WHERE ? >= COALESCE((SELECT source_revision FROM editorial_collection WHERE source_id=?),0) ON CONFLICT(source_id) DO UPDATE SET source_revision=excluded.source_revision,payload_json=excluded.payload_json,payload_sha256=excluded.payload_sha256,imported_at=excluded.imported_at WHERE excluded.source_revision>editorial_private_inputs.source_revision").bind(id,revision,payload,digest,at,revision,id).run();
 const row=await db.prepare("SELECT p.source_revision,p.payload_sha256,p.imported_at,COALESCE(c.source_revision,0) AS minimum_revision FROM editorial_private_inputs p LEFT JOIN editorial_collection c ON c.source_id=p.source_id WHERE p.source_id=?").bind(id).first();
 if(row?.source_revision!==revision||row.payload_sha256!==digest||revision<row.minimum_revision)return {accepted:false,code:"revision_conflict",source:id,revision:row?.source_revision??null};
 return {accepted:true,changed:write.meta?.changes===1,source:id,revision,sha256:digest,importedAt:row.imported_at,publishable:false};
}
export async function readPrivateInput(db,id,now){
 const row=await db.prepare("SELECT p.source_revision,p.payload_json,COALESCE(c.source_revision,0) AS minimum_revision FROM editorial_private_inputs p LEFT JOIN editorial_collection c ON c.source_id=p.source_id WHERE p.source_id=?").bind(id).first();
 if(!row||row.source_revision<row.minimum_revision)throw Error("Private input unavailable");
 const payload=JSON.parse(row.payload_json);
 if(payload.revision!==row.source_revision)throw Error("Private revision mismatch");
 return normalize(id,payload,now);
}
export async function privateInputStatus(db,mode){
 const rows=[];
 for(const id of SOURCES){
  const row=await db.prepare("SELECT source_revision,payload_sha256,imported_at FROM editorial_private_inputs WHERE source_id=?").bind(id).first();
  const old=await db.prepare("SELECT source_revision FROM editorial_collection WHERE source_id=?").bind(id).first();
  const minimum=old?.source_revision??0;
  rows.push({source:id,revision:row?.source_revision??null,minimumRevision:minimum,sha256:row?.payload_sha256??null,importedAt:row?.imported_at??null,ready:!!row&&row.source_revision>=minimum});
 }
 return {schema:1,mode,ready:rows.every(r=>r.ready),sources:rows,publishable:false};
}
