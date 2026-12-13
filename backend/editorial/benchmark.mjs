// Fixed fictional cases only: no user text, real article, personal data or RSS
// headline can reach Gemini through this benchmark.
export const CASES=Object.freeze({
  denial:{category:"Transfers",status:"reported",mustPreserve:["Example Player","Example Gazette"],sources:[{name:"Example Gazette",factNotes:"Fictional test: Example Gazette reports that Example Player is not a January transfer target for Example Club. There is no official club announcement."}]},
  result:{category:"Matchday",status:"official",mustPreserve:["Example FC","Sample United","0–2"],sources:[{name:"Example FC",factNotes:"Fictional test: Example FC confirmed a 0–2 home defeat against Sample United in the cup. Example FC were eliminated."}]},
  proposal:{category:"Club",status:"reported",mustPreserve:["Example Gazette"],sources:[{name:"Example Gazette",factNotes:"Fictional test: Example Gazette reports a general proposal under discussion at Example Club. It has not been approved. No bid or transfer offer is stated."}]}
});
export function benchmarkInput(body){
  if(!body||typeof body!=="object"||Object.keys(body).some(k=>!["case","provider","privateTestAttested","freeProjectAttested"].includes(k))||!Object.hasOwn(CASES,body.case)||!["cloudflare","gemini","both"].includes(body.provider)||body.privateTestAttested!==true)throw Error("Invalid benchmark");
  if(body.provider!=="cloudflare"&&body.freeProjectAttested!==true)throw Error("Unbilled project attestation required");
  return {case:body.case,provider:body.provider,evidence:CASES[body.case]};
}
