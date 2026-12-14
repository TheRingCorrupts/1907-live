import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
import {FRESH_EVIDENCE} from "./fresh-evidence.mjs";
import {CASES} from "./benchmark.mjs";
import {LANGS,checkEvidence,checkEditorialQuality,validateOutput} from "./editorial-quality.mjs";
import {localizeEditorial} from "./editorial-locale.mjs";

const BASE="https://1907-editorial-pilot.ekowasamoa.workers.dev";
export const EXPECTED_REVISION=34;
export function recentInput(index){
 const n=FRESH_EVIDENCE[index];
 if(!Number.isInteger(index)||!n)throw Error("Unknown recent case");
 return {category:n.category,status:n.status,sources:[{name:n.publisher,url:n.url,factNotes:n.factNotes}],mustPreserve:[...n.headlineAnchors],notesAreOriginal:true,rightsAttested:true};
}
export function catalog(){
 return {recent:FRESH_EVIDENCE.map((n,index)=>({index,date:n.date,publisher:n.publisher,category:n.category,anchors:n.headlineAnchors})),fictional:Object.keys(CASES),revision:EXPECTED_REVISION};
}
export async function runLive({mode,index=0,caseId="proposal",provider="both",token,attest=false,freeProjectAttested=false,fetcher=globalThis.fetch}){
 if(!["recent","historical","benchmark"].includes(mode)||!attest)throw Error("Explicit --run --attest required; review evidence and rights first.");
 if(typeof token!=="string"||token.length<32)throw Error("Set TOKEN locally; never commit or print it.");
 let path,input;
 if(mode==="benchmark"){
  if(!Object.hasOwn(CASES,caseId)||!["both","cloudflare","gemini"].includes(provider))throw Error("Invalid fictional benchmark selection");
  if(provider!=="cloudflare"&&!freeProjectAttested)throw Error("Verify unbilled Gemini project and supply --free-project");
  path="/benchmark";input={case:caseId,provider,privateTestAttested:true,...(provider!=="cloudflare"?{freeProjectAttested:true}:{})};
 }else{
  path="/draft";
  if(mode==="recent")input=recentInput(index);
  else{
   const cases=JSON.parse(await readFile(new URL("./fixtures/review-cases.json",import.meta.url),"utf8"));
   if(!Number.isInteger(index)||!cases[index])throw Error("Unknown historical case");
   const {label,...rest}=cases[index];input=rest;
  }
 }
 const headers={Authorization:"Bearer "+token};
 async function request(path,body){
  const r=await fetcher(BASE+path,{method:body?"POST":"GET",headers:{...headers,...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:"error",signal:AbortSignal.timeout(45000)});
  return {ok:r.ok,status:r.status,body:await r.json()};
 }
 const health=await request("/health");
 if(!health.ok||health.body.service!=="1907-editorial-pilot"||health.body.mode!=="draft-only"||health.body.revision!==EXPECTED_REVISION||!health.body.aiConfigured)throw Error("Expected private pilot revision "+EXPECTED_REVISION+" is not ready");
 if(mode==="benchmark"&&provider!=="cloudflare"&&(!health.body.geminiConfigured||health.body.geminiMode!=="private-fictional-benchmark-only"))throw Error("Fictional Gemini benchmark is not configured");
 const result=await request(path,input);
 if(!result.ok)throw Error("Private inference failed: HTTP "+result.status);
 if(result.body.publishable!==false||result.body.reviewRequired!==true)throw Error("Unexpected draft safety envelope");
 if(mode==="benchmark"){
  if(result.body.fictional!==true||result.body.mode!=="private-benchmark")throw Error("Unexpected benchmark envelope");
  return {mode,caseId,provider,httpStatus:result.status,result:result.body,humanReviewRequired:true};
 }
 if(result.body.mode!=="draft")throw Error("Unexpected draft response");
 // Check the returned text against the local rules; never claim semantic accuracy.
 const editions=localizeEditorial(validateOutput({response:{editions:result.body.editions}}),input);
 checkEvidence(editions,input);checkEditorialQuality(editions,{...input,headlineAnchors:mode==="recent"?input.mustPreserve:[]});
 return {mode,index,httpStatus:result.status,languageCount:LANGS.length,localStructuralChecks:"passed",humanReviewRequired:true,publishable:false,editions};
}
async function main(){
 const args=process.argv.slice(2);
 if(!args.length||args[0]==="--list"){console.log(JSON.stringify(catalog(),null,2));return;}
 const [mode,selection,provider]=args;
 if(!args.includes("--run")||!args.includes("--attest"))throw Error("No live inference without --run --attest");
 const result=await runLive({mode,index:Number(selection??0),caseId:selection,provider:provider??"both",token:process.env.TOKEN,attest:true,freeProjectAttested:args.includes("--free-project")});
 console.log(JSON.stringify(result,null,2));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(error=>{console.error(error instanceof Error&&/^(Unknown |Explicit |Set TOKEN|Verify unbilled|Invalid fictional|Expected private|Fictional Gemini|Private inference|Unexpected draft|Unexpected benchmark|No live inference)/.test(error.message)?error.message:"Live test failed; inspect configuration and local evidence checks.");process.exitCode=1;});
