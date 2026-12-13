#!/usr/bin/env node
// Operator-side transfer, never executes source content or prints evidence.
import {readFileSync,statSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {parseArgs} from "node:util";
import {normalizeProject} from "./collection.mjs";
import {validatePrivateInput} from "./private-evidence.mjs";
const ORIGIN="https://editorial-api.1907plus.com";
const MAX_SOURCE=2_000_000;
const keys=["publisher","url","category","date","summary","credit"];
function read(path){
 if(statSync(path).size>MAX_SOURCE)throw Error("Source file too large");
 return JSON.parse(readFileSync(path,"utf8"));
}
export function projectPayload(snapshot,now=Date.now()){
 if(snapshot?.schema!==1||!Number.isSafeInteger(snapshot.revision)||snapshot.revision<14||!Array.isArray(snapshot.news)||snapshot.news.length>500)throw Error("Invalid source snapshot");
 const news=[],seen=new Set();
 for(const a of snapshot.news){
  if(!a||typeof a.date!=="string"||!Number.isFinite(Date.parse(a.date))||Date.parse(a.date)>now+3600000)continue;
  const row=Object.fromEntries(keys.map(k=>[k,a[k]]));
  const result=normalizeProject({schema:1,revision:snapshot.revision,news:[row]},Date.parse(a.date));
  if(result.items.length!==1||seen.has(result.items[0].url))continue;
  seen.add(result.items[0].url);news.push(row);
 }
 return {schema:1,revision:snapshot.revision,news};
}
export function prepareInputs(snapshot,curated,now=Date.now()){
 const wrap=payload=>({schema:1,notesAreOriginal:true,rightsAttested:true,payload});
 const project=wrap(projectPayload(snapshot,now)),batch=wrap(curated);
 validatePrivateInput("project",project,now);validatePrivateInput("curated",batch,now);
 return {project,curated:batch};
}
export async function upload(id,input,token,fetcher=globalThis.fetch){
 if(!["project","curated"].includes(id)||typeof token!=="string"||token.length<32||token.length>505)throw Error("Invalid import credentials");
 const response=await fetcher(ORIGIN+"/library/collection/import/"+id,{method:"POST",redirect:"error",signal:AbortSignal.timeout(20000),headers:{"Content-Type":"application/json","User-Agent":"1907Plus-private-evidence-sync/1.0",Authorization:"Bearer "+token},body:JSON.stringify(input)});
 if(response.status!==200)throw Error(id+" import HTTP "+response.status);
 const result=await response.json();
 if(result.accepted!==true||result.source!==id||result.revision!==input.payload.revision||result.publishable!==false||typeof result.changed!=="boolean"||!/^[a-f0-9]{64}$/.test(result.sha256))throw Error("Unexpected import receipt");
 return {source:id,revision:result.revision,changed:result.changed,sha256:result.sha256};
}
async function main(){
 const {values}=parseArgs({options:{project:{type:"string"},curated:{type:"string"},send:{type:"boolean"},attest:{type:"boolean"}},strict:true});
 if(!values.project||!values.curated)throw Error("Both --project and --curated paths are required");
 const snapshot=read(values.project),curated=read(values.curated);
 const inputs=prepareInputs(snapshot,curated);
 console.log("Project revision",inputs.project.payload.revision,"notes",inputs.project.payload.news.length,"excluded from original news array",snapshot.news.length-inputs.project.payload.news.length);
 console.log("Curated revision",inputs.curated.payload.revision,"notes",inputs.curated.payload.notes.length,"decisions",inputs.curated.payload.researchDecisions?.length??0);
 if(!values.send){console.log("Dry run only. No attestation transmitted, no network requests.");return;}
 if(!values.attest)throw Error("Sending requires explicit --attest for original notes and applicable rights");
 const token=process.env.EDITORIAL_SYNC_TOKEN;
 for(const id of ["project","curated"])console.log(JSON.stringify(await upload(id,inputs[id],token)));
 console.log("Imports staged. No mode change, no AI calls, no publication.");
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)main().catch(error=>{console.error("Private evidence sync failed:",error instanceof Error?error.message:"unknown error");process.exitCode=1;});
