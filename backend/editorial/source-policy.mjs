// Active automatic editorial scope, independent of manual editorial permissions.
export const ACTIVE_PUBLISHERS=Object.freeze(["Como 1907","Tutto Calcio Como","Calcio Como"]);
export const AUTO_EVIDENCE_PUBLISHERS=Object.freeze(["Como 1907","Calcio Como"]);
export const COLLECTION_IDS=Object.freeze(["project","curated","tcc","como-it","calcio-como"]);
export const OPTIONAL_SOURCE_KEYS=Object.freeze(["lariosport","espansione"]);

 // Launch scope is separate from stored evidence eligibility, preserving historical records.
export const LAUNCH_PUBLISHERS=Object.freeze(["Como 1907","Tutto Calcio Como"]);
export function launchUrlAllowed(raw,publisher){
 try{
  const u=new URL(raw),host=u.hostname.replace(/^www\./,"");
  if(u.protocol!=="https:"||u.username||u.password||u.port)return false;
  if(publisher===undefined)return ["comofootball.com","tuttocalciocomo.it"].includes(host);
  return publisher==="Como 1907"?host==="comofootball.com":publisher==="Tutto Calcio Como"?host==="tuttocalciocomo.it":false;
 }catch{return false;}
}
