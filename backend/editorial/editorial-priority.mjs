// Advisory triage using already collected URL/category metadata, not article text.
// Never assume facts from a slug, hide a story, or send a slug to AI.
export function editorialPriority(item){
 const slug=new URL(item.url).pathname.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]+/g," ");
 const has=r=>r.test(slug);
 // Important developments override low-priority format clues.
 if(has(/\b(infortun\w*|lesion\w*|smentit\w*|rettific\w*|comunicato|ufficiale|esonero|dimissioni|divieto|restrizion\w*|squalific\w*|ricors\w*|rinvi\w*|annull\w*|sospes\w*|sospension\w*)\b/))return {priority:"high",reason:"potential_material_development"};
 // Explicit ratings/polls are low priority even in a broad academy or club
 // category; do not downgrade a transfer/ticket update or a material alert.
 if(!["Transfers","Tickets"].includes(item.category)&&has(/\b(pagelle|voti|sondaggio|lettori|probabili formazioni|formazione dei tifosi|formazioni di|formazioni ufficiali)\b/))return {priority:"low",reason:"ratings_poll_or_lineup"};
 if(["Transfers","Tickets","Club","Academy","Women"].includes(item.category))return {priority:"high",reason:"potential_material_development"};
 if(has(/\b(fabregas|palladino|intervista|conferenza|finale|risultato|rimonta)\b/))return {priority:"high",reason:"potential_result_or_reaction"};
 return {priority:"normal",reason:"review_context"};
}
export const priorityRank={high:0,normal:1,low:2};
