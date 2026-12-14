// Locale conventions apply only to independently authored editorial prose.
// Do not modify source RSS, attribution labels, URLs or the official brand.
export const LOCALE_STYLE = "LOCAL NAMING: French: use Côme in ordinary sports prose, lac de Côme for the lake, Milan, Parme, Naples, Rome and Turin when referring to cities; customary club names such as AC Milan, l'Inter, Naples, la Lazio, la Juventus, le Bayern Munich. Italian: il Como, Milano, Parma, Napoli, Roma, Torino; Serie A, calciomercato, Primavera. English: Como, Milan, Parma, Naples for the city but Napoli for the club, Rome for the city but Roma for the club; use British football vocabulary (squad, fixture, transfer window, loan, penalty shootout). Spanish: el Como, Milán for the city, Nápoles for the city and club in conventional football prose, Roma, Turín for the city; mercado de fichajes, cesión, tanda de penaltis. German: Como, Mailand, Parma, Neapel, Rom, Turin for cities; AC Mailand, Inter Mailand, SSC Neapel, AS Rom, Juventus Turin, FC Turin for clubs only when identity is certain; Transfermarkt, Leihe, Elfmeterschießen. Indonesian: Como, Milan, Parma, Napoli (club), Roma (club), Turin (city); bursa transfer, pemain pinjaman, adu penalti. Preserve official publisher names (including Calcio Como and Tutto Calcio Como), the full official brand Como 1907 when specifically cited, personal names and accents, competition identity, facts and scores. Localise conventional names naturally, never translate literal words inside personal names, never invent a club identity. Headline anchors can use their established locale equivalent. Do not mix languages.";
const variants={
 fr:{Como:["Côme","Como 1907"],Milan:["Milan"],Parma:["Parme","Parma"],Napoli:["Naples","Napoli"],Roma:["Rome","Roma"],Torino:["Turin","Torino"]},
 es:{Como:["Como"],Milan:["Milán","Milan"],Napoli:["Nápoles","Napoli"],Roma:["Roma"],Torino:["Turín","Torino"]},
 de:{Como:["Como"],Milan:["Mailand","Milan"],Napoli:["Neapel","Napoli"],Roma:["Rom","Roma"],Torino:["Turin","Torino"]},
 en:{Como:["Como"],Napoli:["Napoli"],Roma:["Roma"]},
 it:{Como:["Como"],Milan:["Milan"],Napoli:["Napoli"]},
 id:{Como:["Como"],Milan:["Milan"],Napoli:["Napoli"]}
};
const esc=s=>s.replace(/[.*+?^\x24{}()|[\]\\]/g,"\\$&");
export function hasLocalizedAnchor(text,anchor,lang){
 const a=anchor.normalize("NFC"),t=text.normalize("NFC");
 // Short French Como must be localized; full official brand is allowed.
 const names=variants[lang]?.[a]??[a];
 // Check complete anchors, not substrings of unrelated names or numbers.
 return names.some(n=>new RegExp("(?<![\\p{L}\\p{N}])"+esc(n)+"(?![\\p{L}\\p{N}])","u").test(t));
}
export function localizeEditorial(editions,input){
 const fr=editions.fr;if(!fr)return editions;
 // Mask proper publisher/brand names by splitting on exact protected spans.
 // No changes to originals, names in source fields, or explicitly protected
 // full strings. Replace only standalone capitalized Como in French prose.
 const protectedNames=[...new Set(["Tutto Calcio Como","Calcio Como","Como 1907","1907 Plus",...(input.sources??[]).map(s=>s.name),...(input.mustPreserve??[]).filter(s=>s!=="Como")])].filter(s=>s&&s!=="Como").sort((a,b)=>b.length-a.length);
 const matcher=new RegExp("("+protectedNames.map(esc).join("|")+")","g");
 const protectedSet=new Set(protectedNames);
 const rewrite=text=>text.split(matcher).map(part=>protectedSet.has(part)?part:part.replace(/(?<![\p{L}\p{N}])Como(?![\p{L}\p{N}])/gu,"Côme")).join("");
 return {...editions,fr:{headline:rewrite(fr.headline),summary:rewrite(fr.summary)}};
}
