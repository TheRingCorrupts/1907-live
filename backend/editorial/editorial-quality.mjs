import {hasLocalizedAnchor} from "./editorial-locale.mjs";
export const LANGS=["en","it","fr","es","de","id"];
const clean=(x,min,max)=>typeof x==="string"&&x.trim().length>=min&&x.trim().length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(x);
const digits=text=>text.normalize("NFKC").match(/\d+/g)??[];
export function checkEvidence(editions,input){
  const evidence=input.sources.map(s=>s.factNotes+" "+s.name).join(" ");
  const known=new Set(digits(evidence).map(n=>n.replace(/^0+(?=\d)/,"")));
  for(const lang of LANGS){
    const text=(editions[lang].headline+" "+editions[lang].summary).normalize("NFC");
    if((input.mustPreserve??[]).some(t=>!hasLocalizedAnchor(text,t,lang)))throw Error("Required fact missing: "+lang);
    if(digits(text).some(n=>!known.has(n.replace(/^0+(?=\d)/,""))))throw Error("Unsupported numeric token: "+lang);
  }
  // These are deliberately narrow checks, not verification of semantics, facts, or legal rights.
}
export function validateOutput(result){
  let raw=result?.response;
  if(typeof raw==="string"){if(raw.length>16000)throw Error("Output too large");raw=JSON.parse(raw);}
  if(!raw||typeof raw!=="object"||Object.keys(raw).length!==1||!raw.editions||Object.keys(raw.editions).length!==LANGS.length)throw Error("Invalid editions");
  const editions={};
  for(const lang of LANGS){
    const row=raw.editions[lang];
    if(!row||Object.keys(row).length!==2||!clean(row.headline,5,160)||!clean(row.summary,10,500)||/[<>]/.test(row.headline+row.summary)||/https?:\/\//i.test(row.headline+row.summary))throw Error("Invalid language edition");
    editions[lang]={headline:row.headline.trim(),summary:row.summary.trim()};
  }
  // Mechanical validation is not factual or language verification.
  if(new Set(LANGS.map(l=>editions[l].headline+" "+editions[l].summary)).size!==LANGS.length)throw Error("Duplicate language editions");
  return editions;
}

// Deterministic guardrails, not a substitute for semantic review.
const uncertainty={
 en:/\b(report(?:s|ed|edly)?|according to|could|may|possible|potential|proposed|proposal|rumou?r|linked)\b/i,
 it:/\b(secondo|indiscrezion[ei]|possibil[ei]|potrebbe|sarebbe|propost[aoe]|ipotesi|riport[ao]|rumor)\b/i,
 fr:/\b(selon|pourrait|serait|possible|projet|proposition|rumeur|évoque|rapporte|d'après)\b/i,
 es:/\b(según|podría|posible|propuesta|proyecto|rumor|informa|estaría)\b/i,
 de:/\b(laut|berichten zufolge|bericht(?:et|e)|könnte|soll|möglich\w*|vorschlag|entwurf|gerücht|pläne)\b/i,
 id:/\b(menurut|dikabarkan|dilaporkan|laporan|kemungkinan|berpotensi|usulan|rencana|rumor|bisa)\b/i
};
export function checkEditorialQuality(editions,input){
 for(const lang of LANGS){
  const row=editions[lang],title=row.headline.trim();
  if(title.length<24||title.split(/\s+/).length<4||/^\p{Ll}/u.test(title))throw Error("Uninformative or uncapitalised headline: "+lang);
  if((input.headlineAnchors??[]).some(a=>!hasLocalizedAnchor(title,a,lang)))throw Error("Missing headline fact: "+lang);
  if(input.status!=="official"){
   if(!input.sources.some(s=>row.summary.includes(s.name)))throw Error("Missing named attribution: "+lang);
   if((input.category==="Transfers"||input.category==="Club")&&!uncertainty[lang].test(title)&&!input.sources.some(s=>title.includes(s.name)))throw Error("Missing headline uncertainty: "+lang);
  }
 }
}

