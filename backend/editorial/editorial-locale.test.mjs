import test from "node:test";
import assert from "node:assert/strict";
import {localizeEditorial,hasLocalizedAnchor} from "./editorial-locale.mjs";
test("French news uses Côme while source identity and official brand remain unchanged",()=>{
 const input={sources:[{name:"Calcio Como"}],mustPreserve:["Como"]};
 const en={headline:"Como face Napoli",summary:"Como 1907 news"};
 const fr={headline:"Selon Calcio Como, Como envisage un transfert",summary:"Como 1907 à Como, près du lac de Como. Tutto Calcio Como et Calcio Como."};
 const out=localizeEditorial({fr,en},input);
 assert.equal(out.fr.headline,"Selon Calcio Como, Côme envisage un transfert");
 assert.equal(out.fr.summary,"Como 1907 à Côme, près du lac de Côme. Tutto Calcio Como et Calcio Como.");
 assert.deepEqual(out.en,en);
 assert.equal(fr.headline,"Selon Calcio Como, Como envisage un transfert");
 assert.equal(hasLocalizedAnchor(out.fr.headline,"Como","fr"),true);
 assert.equal(hasLocalizedAnchor("Como s'impose","Como","fr"),false);
 assert.equal(hasLocalizedAnchor("Como 1907 s'impose","Como","fr"),true);
});
test("conventional opponent aliases pass locale-aware fact checks",()=>{
 for(const [lang,anchor,text] of [["fr","Parma","Côme reçoit Parme"],["fr","Napoli","Côme reçoit Naples"],["es","Milan","El Como visita Milán"],["de","Milan","Como trifft auf AC Mailand"],["de","Napoli","Como empfängt den SSC Neapel"],["it","Milan","Il Como sfida il Milan"]])assert.equal(hasLocalizedAnchor(text,anchor,lang),true);
 assert.equal(hasLocalizedAnchor("Côme reçoit Monza","Parma","fr"),false);
});

test("anchors cannot match a longer unrelated name or numeric token",()=>{
 assert.equal(hasLocalizedAnchor("Pazienza joins the squad","Paz","en"),false);
 assert.equal(hasLocalizedAnchor("Nico Paz joins the squad","Paz","en"),true);
 assert.equal(hasLocalizedAnchor("120 goals","20","en"),false);
 assert.equal(hasLocalizedAnchor("Example FC won 2–1.","2–1","en"),true);
 assert.equal(hasLocalizedAnchor("Example FC won 12–1.","2–1","en"),false);
});
