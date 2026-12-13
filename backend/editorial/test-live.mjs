import {readFile} from "node:fs/promises";
// Run only on an explicit local request; no CI or scheduled AI calls.
const token=process.env.TOKEN;
if(!token||token.length<32)throw Error("Set TOKEN locally; never commit or print it.");
const base="https://1907-editorial-pilot.ekowasamoa.workers.dev";
const cases=JSON.parse(await readFile(new URL("./fixtures/review-cases.json",import.meta.url),"utf8"));
const index=Number(process.argv[2]??0);
if(!Number.isInteger(index)||index<0||index>=cases.length)throw Error("Choose case 0, 1 or 2");
const {label,...input}=cases[index];
const health=await fetch(base+"/health",{headers:{Authorization:"Bearer "+token}});
const h=await health.json();
if(!health.ok||h.revision!==29||!h.aiConfigured)throw Error("Pilot revision 29 not ready: "+(h.code??"check deployment"));
const response=await fetch(base+"/draft",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(input)});
const output=await response.json();
console.log(JSON.stringify({label,httpStatus:response.status,...output},null,2));
if(!response.ok)process.exitCode=1;
