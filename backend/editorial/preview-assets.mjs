// Public, content-free UI shell. All data requests require the operator token.
// No third-party assets, storage, analytics, credentials in URLs or publishing.
export const HTML='<!doctype html>'+
'<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><title>1907 Plus · Editorial preview</title><link rel="stylesheet" href="/preview/style.css?v=33"><script defer src="/preview/app.js?v=33"></script></head>'+
'<body><main><header class="masthead"><span class="brand">1907<span>+</span></span><span class="edition">PRIVATE EDITORIAL PREVIEW</span></header>'+
'<div class="topline"><h1>News</h1><button id="theme" type="button" aria-label="Toggle colour theme">Theme</button></div>'+
'<section id="gate" aria-label="Operator access"><p>Private testing only. Enter the editorial access token, not your Gemini API key. The token stays in this page’s memory until you lock or reload it.</p><form id="login"><label for="token">Editorial access token</label><input id="token" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" required minlength="32"><button id="unlock" class="primary" type="submit" disabled>Unlock preview</button></form><p id="startup" role="status">Starting preview… If this message remains, reload the page.</p></section>'+
'<section id="workspace" hidden><div class="controlbar"><span class="eyebrow">Preview mode</span><button id="lock" type="button">Lock</button></div>'+
'<nav class="tabs" aria-label="Preview mode"><button type="button" data-mode="news" aria-pressed="true">All news</button><button type="button" data-mode="tcc" aria-pressed="false">Tutto Calcio Como</button><button type="button" data-mode="official" aria-pressed="false">Official</button><button type="button" data-mode="manage" aria-pressed="false">Editorial desk</button></nav>'+
'<p class="note" id="mode-note"></p><div id="feed-controls"><div id="discovery-controls" hidden><label>Publisher<select id="discovery-source"><option value="como-en">Como 1907 · English</option><option value="como-it">Como 1907 · Italiano</option><option value="calcio-como">Calcio Como</option><option value="tmw">TUTTOmercatoWEB</option><option value="lariosport">Lariosport</option><option value="espansione">Espansione TV</option><option value="provincia">La Provincia di Como</option><option value="sky">Sky Sport</option><option value="corriere">Corriere dello Sport</option><option value="dimarzio">Gianluca Di Marzio</option><option value="romano">Fabrizio Romano</option><option value="uefa">UEFA</option></select></label><p class="note"><a id="discovery-website" target="_blank" rel="noopener noreferrer">Open original publisher</a></p></div><nav id="category-tabs" class="tabs category-tabs" aria-label="News categories"></nav><div class="filters"><label id="lang-label">Language<select id="lang"><option value="it">Italiano</option><option value="en">English</option><option value="fr">Français</option><option value="es">Español</option><option value="de">Deutsch</option><option value="id">Indonesia</option></select></label>'+
'<label id="publisher-label">Source<select id="publisher"><option value="all">All sources</option><option value="Tutto Calcio Como">Tutto Calcio Como</option><option value="Como 1907">Como 1907</option><option value="Calcio Como">Calcio Como</option><option value="TUTTOmercatoWEB">TUTTOmercatoWEB</option><option value="reviewed-only">Reviewed stories only</option></select></label>'+
'<label id="rss-label" hidden>RSS section<select id="rss-section"><option value="all">Latest news</option><option value="transfers">Transfers</option><option value="academy">Academy</option><option value="women">Women’s football</option></select></label>'+
'<label id="category-label" hidden>Category<select id="category"><option value="all">All categories</option><option value="Football">Football</option><option value="Matchday">Matchday</option><option value="Transfers">Transfers</option><option value="Academy">Academy</option><option value="Women">Women</option><option value="Tickets">Tickets</option><option value="Club">Club</option></select></label></div>'+
'<label for="search" class="search-label">Search news</label><input id="search" type="search" placeholder="Search headlines or publishers">'+
'<div class="controlbar"><span id="count" aria-live="polite"></span><button id="prepare-editions" type="button">Prepare editions</button><button id="refresh" type="button">Refresh</button></div><p id="edition-status" class="note" role="status"></p><div id="articles"></div><details><summary>Source status and other websites</summary><div id="source-status"></div></details></div><section id="desk" hidden><h2>Editorial desk</h2><p class="note">Save independent fact notes, generate drafts with Workers AI, review every edition and assemble a private snapshot. No automatic publication.</p><form id="story-form"><h3>New story</h3><div class="filters"><label>Publisher<select id="story-publisher"><option value="Como 1907">Como 1907</option><option value="Tutto Calcio Como">Tutto Calcio Como</option><option value="Calcio Como">Calcio Como</option><option value="Lariosport">Lariosport</option><option value="Espansione TV">Espansione TV</option><option value="TUTTOmercatoWEB">TUTTOmercatoWEB</option><option value="Gianluca Di Marzio">Gianluca Di Marzio</option><option value="UEFA">UEFA</option></select></label><label>Category<select id="story-category"><option value="Football">Football</option><option value="Matchday">Matchday</option><option value="Transfers">Transfers</option><option value="Academy">Academy</option><option value="Women">Women</option><option value="Tickets">Tickets</option><option value="Club">Club</option></select></label><label>Event<select id="story-event"><option value="other">other</option><option value="interest">interest</option><option value="enquiry">enquiry</option><option value="offer">offer</option><option value="negotiations">negotiations</option><option value="agreement">agreement</option><option value="signing">signing</option><option value="denial">denial</option><option value="correction">correction</option><option value="injury">injury</option><option value="recovery">recovery</option><option value="availability">availability</option><option value="squad">squad</option><option value="lineup">lineup</option><option value="preview">preview</option><option value="result">result</option><option value="interview">interview</option><option value="tickets">tickets</option><option value="stadium">stadium</option><option value="club">club</option></select></label><label>Status<select id="story-status"><option value="reported">reported</option><option value="rumor">rumor</option><option value="official">official</option></select></label><label>Team<select id="story-team"><option value="men">men</option><option value="women">women</option><option value="academy">academy</option><option value="club">club</option></select></label><label>Publication time (local)<input id="story-date" type="datetime-local" required></label></div><label>Source article URL<input id="story-url" type="url" required maxlength="500"></label><label>Headline (original publisher title only for Tutto; otherwise your own)<input id="story-title" required minlength="5" maxlength="350"></label><label>Subjects (comma separated, up to 5)<input id="story-subjects" required maxlength="410"></label><label>Original factual notes, not copied article text<textarea id="story-notes" required minlength="10" maxlength="700" rows="4"></textarea></label><label class="check"><input id="story-rights" type="checkbox" required> I wrote the factual notes independently and checked the relevant rights. For Tutto, the headline is the unchanged authorised RSS title; for other sources, the headline is my own.</label><div class="actions"><button id="save-story" type="submit" class="primary">Save story</button><button id="generate-draft" type="button">Generate six-language draft</button></div><p class="note">Draft generation is explicit and uses Workers AI only. Tutto titles are never sent for translation here.</p></form><div class="controlbar"><h3>Saved stories</h3><button id="desk-refresh" type="button">Reload</button></div><div id="saved-stories"></div><h3>Review drafts</h3><div id="saved-drafts"></div><h3>Assemble reviewed snapshot</h3><p class="note">Choose stories below. Give duplicates the same group number only after checking they report the same facts. Leave group blank for a separate card. Non-Tutto groups need an accepted matching draft. This replaces the private preview, not the live apps.</p><div id="stage-rows"></div><label class="check"><input id="stage-reviewed" type="checkbox"> I reviewed all selected stories, checked rights and confirmed any grouped stories contain the same facts. This is the complete intended preview.</label><button id="stage-feed" type="button" class="primary">Stage private snapshot</button><p id="desk-status" role="status" aria-live="polite"></p></section></section>'+
'<p id="status" role="status" aria-live="polite"></p><footer>1907 Plus · Independent supporter project · Not a public news feed.</footer></main></body></html>';

export const CSS=':root{color-scheme:light dark;--bg:#f5f5f2;--surface:#fff;--ink:#0b2e4b;--muted:#526170;--line:#cbd2d8;--accent:#0756d9;--onblue:#dbeaff}'+
'@media(prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#0c0d10;--surface:#17191e;--ink:#eef3fa;--muted:#a9b5c5;--line:#353c46;--accent:#459bff}}'+
':root[data-theme=dark]{color-scheme:dark;--bg:#0c0d10;--surface:#17191e;--ink:#eef3fa;--muted:#a9b5c5;--line:#353c46;--accent:#459bff}:root[data-theme=light]{color-scheme:light}'+
'*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 system-ui,-apple-system,sans-serif}main{max-width:760px;margin:auto;padding:18px}button,input,select{font:inherit;color:inherit}textarea{font:inherit;color:inherit;background:var(--surface);border:1px solid var(--line);border-radius:8px;width:100%;padding:10px;resize:vertical}button,select{cursor:pointer}button,input,select{min-height:44px;border:1px solid var(--line);border-radius:8px;background:var(--surface);padding:8px 12px}button:focus-visible,input:focus-visible,select:focus-visible,a:focus-visible{outline:3px solid var(--accent);outline-offset:3px}input{width:100%}button.primary{background:#0756d9;color:#fff;border-color:#0756d9;margin-top:8px}button:disabled{opacity:.5;cursor:default}[hidden]{display:none!important}.masthead{display:flex;align-items:baseline;justify-content:space-between;border-bottom:1px solid var(--line);padding:6px 0 14px;gap:12px}.brand{font-size:38px;line-height:1;font-weight:900;letter-spacing:-2.5px}.brand span{color:var(--accent)}.edition,.eyebrow{font-size:11px;letter-spacing:.08em;font-weight:700;color:var(--muted)}.topline,.controlbar{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:12px 0}.topline h1{font-size:34px;letter-spacing:-1.3px;margin:0}.tabs{display:flex;flex-wrap:wrap;gap:8px;border-bottom:1px solid var(--line)}.tabs button{border:0;border-bottom:3px solid transparent;border-radius:0;background:transparent;font-weight:650}.tabs button[aria-pressed=true]{border-bottom-color:var(--accent);color:var(--accent)}.note,#count,#status,footer{font-size:13px;color:var(--muted)}.filters{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin:14px 0}label{display:block;font-size:12px;font-weight:650}label select{display:block;width:100%;margin-top:4px}#gate{padding:18px;background:var(--surface);border:1px solid var(--line);border-radius:10px}#gate p{margin-top:0;font-size:14px}.search-label{margin-bottom:4px}.article{display:block;padding:15px 0;border-bottom:1px solid var(--line);color:inherit;text-decoration:none}.article .meta{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 12px;font-size:11px;color:var(--muted);font-weight:600}.article .tag{color:var(--accent);text-transform:uppercase;letter-spacing:.07em;font-weight:750}.article h2{font-size:19px;line-height:1.28;margin:7px 0;font-weight:680;overflow-wrap:anywhere}.article p{font-size:14px;margin:5px 0 10px}.article .byline{font-size:12px;color:var(--muted);display:flex;justify-content:space-between;gap:8px}.article.lead{background:#0756d9;color:#fff;padding:18px;border:0;margin:6px -18px 4px}.article.lead h2{font-size:28px;line-height:1.19;font-weight:800;letter-spacing:-.4px}.article.lead .meta,.article.lead .tag,.article.lead .byline,.article.lead p{color:#dbeaff}.article.lead .byline{border-top:1px solid #ffffff45;padding-top:10px}.article:hover h2{text-decoration:underline;text-decoration-thickness:1px}.empty{padding:24px 0;color:var(--muted)}footer{margin-top:24px;border-top:1px solid var(--line);padding:12px 0}#desk form{background:var(--surface);padding:14px;border:1px solid var(--line);border-radius:8px}#desk label{margin:8px 0}#desk label>input:not([type=checkbox]),#desk textarea{display:block;width:100%;margin-top:4px}#desk .check{display:flex;align-items:flex-start;gap:8px;font-size:13px;font-weight:500}#desk input[type=checkbox]{width:18px;height:18px;min-height:0;flex:none;margin:3px 0}#desk h3{margin:16px 0 8px}#desk .actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}#desk .actions button{margin:0}.desk-row{padding:12px 0;border-bottom:1px solid var(--line)}.desk-row h4{margin:5px 0}.desk-row details{margin:8px 0}.desk-row details p{font-size:14px}.desk-row .note{overflow-wrap:anywhere}.stage-row{display:grid;grid-template-columns:1fr;gap:4px;padding:8px 0;border-bottom:1px solid var(--line)}#desk-status{font-size:14px;color:var(--muted);overflow-wrap:anywhere}';

export const JS=String.raw`(function(){
 "use strict";
 const $=id=>document.getElementById(id);
 const gate=$("gate"),workspace=$("workspace"),status=$("status");
 let token="",mode="news",articles=[],officialArticles=[],sequence=0,controller=null;
 let deskStories=[],deskDrafts=[],stageRows=[],deskEpoch=0,deskBusy=false,deskController=null;
 const validLangs=new Set(["en","it","fr","es","de","id"]);
 const hosts=new Set(["tuttocalciocomo.it","calciocomo.it","lariosport.it","espansionetv.it","comofootball.com","tuttomercatoweb.com","gianlucadimarzio.com","uefa.com","sport.sky.it","corrieredellosport.it"]);
 function safeLink(raw,direct){
   try{
     const u=new URL(raw),host=u.hostname.replace(/^www\./,"");
     return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&hosts.has(host)&&(!direct||host==="tuttocalciocomo.it")?u.href:null;
   }catch{return null;}
 }
 function element(tag,text,cls){
   const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;
 }
 const categories=[["all","All"],["Football","First team"],["Matchday","Matches"],["Transfers","Transfers"],["Academy","Academy"],["Women","Women"],["Tickets","Tickets"],["Club","Club"]];
 function renderFilters(){
   const base=mode==="official"?officialArticles:mode==="tcc"?articles.filter(a=>a.publisher==="Tutto Calcio Como"):articles;
   const source=$("publisher"),selected=source.value||"all",counts=new Map();
   for(const a of base)counts.set(a.publisher,(counts.get(a.publisher)||0)+1);
   source.replaceChildren();
   source.append(deskOption("all","All sources ("+base.length+")"));
   for(const [name,count] of [...counts].sort((a,b)=>a[0].localeCompare(b[0])))source.append(deskOption(name,name+" ("+count+")"));
   source.append(deskOption("reviewed-only","Reviewed stories only ("+base.filter(a=>a.reviewed).length+")"));
   source.value=mode==="tcc"||mode==="official"?"all":selected==="reviewed-only"||counts.has(selected)?selected:"all";
   const tabs=$("category-tabs");tabs.replaceChildren();
   const filtered=base.filter(a=>source.value==="all"||(source.value==="reviewed-only"?a.reviewed:a.publisher===source.value));
   for(const [value,name] of categories){
     const n=value==="all"?filtered.length:filtered.filter(a=>a.category===value).length;
     const button=action(name+" "+n,()=>{$("category").value=value;render();});
     button.setAttribute("aria-pressed",String($("category").value===value));tabs.append(button);
   }
 }
 function render(){
   renderFilters();
   const query=$("search").value.trim().toLocaleLowerCase(),category=$("category").value;
   const publisher=$("publisher").value;
   const base=mode==="official"?officialArticles:articles;
   const visible=base.filter(a=>(mode!=="tcc"||a.publisher==="Tutto Calcio Como")&&(publisher==="all"||(publisher==="reviewed-only"?a.reviewed:a.publisher===publisher))&&(category==="all"||a.category===category)&&(!query||(a.headline+" "+a.publisher).toLocaleLowerCase().includes(query)));
   $("count").textContent=visible.length+" / "+(mode==="tcc"?articles.filter(a=>a.publisher==="Tutto Calcio Como").length:base.length)+" stories";
   $("articles").replaceChildren();
   if(!visible.length){$("articles").append(element("p","No matching stories in this preview.","empty"));return;}
   visible.forEach((a,i)=>{
     const direct=a.integration==="direct-rss",href=safeLink(a.url,direct);if(!href)return;
     const card=element("a",null,"article"+(i===0?" lead":""));card.href=href;card.target="_blank";card.rel="noopener noreferrer";
     const meta=element("div",null,"meta");meta.append(element("span",a.category,"tag"));
     const date=new Date(a.publishedAt);
     meta.append(element("time",Number.isFinite(date.getTime())?new Intl.DateTimeFormat($("lang").value,{day:"numeric",month:"short",...(a.datePrecision==="day"?{}:{hour:"2-digit",minute:"2-digit"}),timeZone:"Europe/Rome"}).format(date):""));
     card.append(meta,element("h2",a.headline));
     if(!direct&&(a.reviewed||a.aiDraft)&&a.summary&&i===0)card.append(element("p",a.summary));
     const byline=element("div",null,"byline");
     byline.append(element("span",a.publisher+(a.reviewed?" · Reviewed":a.previousDraft?" · Previous AI draft — re-review pending":a.aiDraft?" · AI draft — review pending":a.integration==="discovery-only"?" · Original RSS":direct?" · Original Italian":a.status?" · "+a.status:"")),element("span","↗"));
     card.append(byline);$("articles").append(card);
     // Keep alternate publisher links accessible without nested anchors.
     if(Array.isArray(a.alternateSources)&&a.alternateSources.length){
       const links=element("details",null,"note");
       links.append(element("summary","Other sources ("+a.alternateSources.length+") — matching RSS headline"));
       for(const alternate of a.alternateSources){
         const url=safeLink(alternate.url,false);if(!url)continue;
         const link=element("a",alternate.publisher+" ↗");link.href=url;link.target="_blank";link.rel="noopener noreferrer";
         const row=element("p",null,"note");row.append(link);links.append(row);
       }
       $("articles").append(links);
     }
   });
 }
 function lock(message){
   sequence++;controller?.abort();controller=null;token="";articles=[];officialArticles=[];clearDesk();$("prepare-editions").disabled=false;$("edition-status").textContent="";$("token").value="";$("articles").replaceChildren();$("source-status").replaceChildren();$("count").textContent="";$("refresh").disabled=false;$("unlock").disabled=false;gate.hidden=false;workspace.hidden=true;status.textContent=message||"Preview locked.";
 }
 function updateMode(){
   const manage=mode==="manage";
   $("desk").hidden=!manage;$("feed-controls").hidden=manage;
   $("lang-label").hidden=mode==="tcc";$("publisher-label").hidden=mode==="tcc"||mode==="official";$("prepare-editions").hidden=mode==="tcc";$("rss-label").hidden=true;$("discovery-controls").hidden=true;
   document.querySelectorAll("[data-mode]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.mode===mode)));
   $("mode-note").textContent=manage?"Private editorial management. Changes do not publish to either app.":mode==="tcc"?"Original Tutto Calcio Como headlines only. Tap a headline to visit the publisher.":mode==="official"?"Only news originating from the official Como 1907 website. AI drafts are labelled.":"All available publisher headlines and editorial editions together. Prepared AI drafts are labelled and not published. Original RSS titles stay in their source language until an edition is available.";
 }
 async function load(){
   if(!token)return;
   if(mode==="manage"){sequence++;controller?.abort();status.textContent="";return reloadDesk();}
   const current=++sequence;controller?.abort();controller=new AbortController();
   $("refresh").disabled=true;status.textContent="Loading news from available publishers…";
   try{
     const response=await fetch("/preview/news?"+new URLSearchParams({lang:$("lang").value}),{headers:{Authorization:"Bearer "+token},cache:"no-store",credentials:"omit",redirect:"error",signal:controller.signal});
     if(current!==sequence)return;
     if(response.status===401||response.status===404){lock("Access rejected or preview route unavailable. Check your token and deployment.");return;}
     if(!response.ok)throw Error("News preview unavailable. Refresh to retry.");
     const body=await response.json();
     if(current!==sequence)return;
     if(body.publishable!==false||body.mode!=="private-combined-preview"||!Array.isArray(body.articles))throw Error("Unexpected preview response.");
     articles=body.articles.filter(a=>a&&typeof a.publisher==="string"&&typeof a.category==="string"&&typeof a.publishedAt==="string"&&safeLink(a.url,a.integration==="direct-rss")&&typeof a.headline==="string"&&validLangs.has(a.language));
     officialArticles=(body.officialArticles??articles.filter(a=>a.publisher==="Como 1907")).filter(a=>a&&a.publisher==="Como 1907"&&safeLink(a.url,false)&&typeof a.headline==="string"&&validLangs.has(a.language));
     const coverage=body.translationCoverage;
     $("edition-status").textContent=coverage?(coverage.status==="unavailable"?"Stored AI editions unavailable — database read failed.":coverage.prepared+" prepared "+coverage.requestedLanguage.toUpperCase()+" editions · "+(coverage.previousCompatible??0)+" previous compatible drafts · "+coverage.original+" original headlines (including "+coverage.unchangedTutto+" TCC)."):"";
     const sourceBox=$("source-status");sourceBox.replaceChildren();
     const dedup=body.duplicateCoverage;
     if(dedup){
       sourceBox.append(element("p","Duplicate display filter: "+dedup.exactHeadlineSuppressed+" matching headlines grouped with alternate links · "+dedup.possibleMatches+" possible matches kept visible for review · "+(dedup.possibleClaimDifferences??0)+" comparisons with potential claim differences.","note"));
       for(const candidate of dedup.candidates??[]){
         const url=safeLink(candidate.url,false);if(!url)continue;
         const row=element("p",null,"note"),link=element("a",candidate.publisher+" — possible match");link.href=url;link.target="_blank";link.rel="noopener noreferrer";row.append(link);
         for(const comparison of candidate.comparisons??[]){
           const leadUrl=safeLink(comparison.url,true);if(!leadUrl)continue;
           const lead=element("a"," · Tutto Calcio Como ↗");lead.href=leadUrl;lead.target="_blank";lead.rel="noopener noreferrer";row.append(lead,element("span",comparison.differenceFlags?.length?" · Potentially different claim; kept separate":" · Requires editorial comparison"));
         }
         sourceBox.append(row);
       }
     }
     const collected=body.collection;
     if(collected)sourceBox.append(element("p",collected.ready?("Automatic collection: "+collected.projectEvidenceCount+" project evidence notes · "+(collected.curatedEvidenceCount??0)+" freshly researched notes · "+collected.discoveredLinks+" media links · "+collected.awaitingEvidence+" without matching independent evidence."):"Automatic collection unavailable: apply migration 0004.","note"));
     for(const s of collected?.sources??[])sourceBox.append(element("p",s.name+" · collection "+s.status+" · "+s.count+" · last successful "+(s.lastSuccessAt??"never"),"note"));
     for(const s of body.sources??[]){
       sourceBox.append(element("p",s.name+" · "+(s.status==="loaded"?s.count+" stories":"Unavailable"),"note"));
       for(const a of s.feedAttempts??[])sourceBox.append(element("p",a.language.toUpperCase()+" feed · "+(a.code??a.status)+(a.httpStatus?" (HTTP "+a.httpStatus+")":""),"note"));
     }
     if(collected?.evidenceQueue?.length){
       sourceBox.append(element("h3","Awaiting independent evidence"));
       const counts=collected.priorityCounts;
       if(counts)sourceBox.append(element("p",counts.high+" high · "+counts.normal+" normal · "+counts.low+" low priority (suggestions only).","note"));
       if(Number.isInteger(collected.researchReadyCount))sourceBox.append(element("p",collected.researchReadyCount+" recent high/normal priority links to research · "+(collected.deferredCounts?.lowPriority??0)+" low priority · "+(collected.deferredCounts?.olderThan72Hours??0)+" older links deferred · "+(collected.editoriallyDeferredCount??0)+" editorially deferred. The retained index is bounded; no automatic deletion of editorial drafts.","note"));
       for(const a of collected.evidenceQueue){
         const link=element("a",a.publisher+" · "+a.category+" · "+a.publishedAt.slice(0,10));link.href=a.url;link.target="_blank";link.rel="noopener noreferrer";
         const row=element("p",null,"note");row.append(link,element("span"," · "+(a.priority??"normal")+" priority"+(a.researchDisposition==="editorially_deferred"?" · Editorially deferred: "+a.researchReason.replaceAll("_"," "):"")),action("Prepare notes",()=>openEvidence(a)));sourceBox.append(row);
       }
     }
     for(const s of body.externalSources??[]){const link=element("a",s.name+" ↗");link.href=s.url;link.target="_blank";link.rel="noopener noreferrer";const row=element("p",null,"note");row.append(link,element("span"," · Website only"));sourceBox.append(row);}
     gate.hidden=true;workspace.hidden=false;render();
     const failed=(body.sources??[]).filter(s=>s.status!=="loaded").map(s=>s.name);
     status.textContent=articles.length?(failed.length?"Partial feed — unavailable: "+failed.join(", "):"Private news feed loaded. Nothing published."):"No articles returned. Check source status and refresh.";
   }catch(e){if(current!==sequence)return;status.textContent=e.name==="AbortError"?"Preview cancelled.":e.message==="Failed to fetch"?"Unable to reach the Worker.":String(e.message).slice(0,160);}
   finally{if(current===sequence)$("refresh").disabled=false;}
 }
 async function unlock(e){
   e.preventDefault();
   const candidate=$("token").value.trim();
   $("token").value="";
   if(candidate.length<32){lock("Enter a valid editorial token.");return;}
   const current=++sequence;controller?.abort();controller=new AbortController();
   $("unlock").disabled=true;status.textContent="Verifying editorial access…";
   try{
     const response=await fetch("/health",{headers:{Authorization:"Bearer "+candidate},cache:"no-store",credentials:"omit",redirect:"error",signal:controller.signal});
     if(current!==sequence)return;
     const body=await response.json();
     if(!response.ok){
       lock(body.code==="token_mismatch"?"Incorrect editorial token. Copy the current TOKEN from your terminal.":body.code==="secret_not_configured"?"The Worker editorial secret is missing.":"Authentication unavailable. Check the Worker deployment.");return;
     }
     if(body.service!=="1907-editorial-pilot"||body.revision<33||body.mode!=="draft-only"){lock("Unexpected Worker response. Check that revision 33 is deployed.");return;}
     token=candidate;gate.hidden=true;workspace.hidden=false;status.textContent="Access verified.";
     await load();
   }catch(error){if(current===sequence)lock("Could not verify access. Check the network and reload.");}
   finally{if(current===sequence)$("unlock").disabled=false;}
 }

 function openEvidence(a){
   if(!token||deskBusy||!safeLink(a.url,false)||!["Calcio Como","Como 1907"].includes(a.publisher))return;
   if(["story-title","story-subjects","story-notes"].some(id=>$(id).value.trim())){
     status.textContent="The editorial desk already has unsaved text. Save or clear it before preparing another story.";return;
   }
   const date=new Date(a.publishedAt);if(!Number.isFinite(date.getTime()))return;
   const local=new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
   mode="manage";updateMode();
   $("story-publisher").value=a.publisher;$("story-url").value=a.url;$("story-category").value=a.category;$("story-date").value=local;
   $("story-status").value=a.publisher==="Como 1907"?"official":"reported";
   $("story-event").value="other";$("story-team").value=a.category==="Women"?"women":a.category==="Academy"?"academy":a.category==="Club"?"club":"men";
   $("story-title").value="";$("story-subjects").value="";$("story-notes").value="";$("story-rights").checked=false;
   load();
 }
 function clearDesk(){
   deskEpoch++;deskController?.abort();deskController=null;deskBusy=false;deskStories=[];deskDrafts=[];stageRows=[];
   for(const id of ["saved-stories","saved-drafts","stage-rows"])$(id).replaceChildren();
   for(const id of ["story-url","story-title","story-subjects","story-notes","story-date"])$(id).value="";
   $("story-rights").checked=false;$("stage-reviewed").checked=false;$("desk-status").textContent="";
   for(const id of ["save-story","generate-draft","desk-refresh","stage-feed"])$(id).disabled=false;
 }
 const deskMessage=message=>{$("desk-status").textContent=message;};
 async function deskRequest(path,body){
   const headers={Authorization:"Bearer "+token};
   if(body!==undefined)headers["Content-Type"]="application/json";
   const response=await fetch(path,{method:body===undefined?"GET":"POST",headers,body:body===undefined?undefined:JSON.stringify(body),cache:"no-store",credentials:"omit",redirect:"error",signal:deskController?.signal});
   if(!response.ok)throw Error(response.status===409?"Review conflict: check selected facts, draft status and matching source.":response.status===400?"Invalid input or missing review confirmation.":response.status===503?"Private library unavailable. Check D1 and migrations.":response.status===502?"Draft generation failed validation or AI unavailable.":"Request failed ("+response.status+").");
   const result=await response.json();
   if(result.publishable!==false)throw Error("Unexpected response.");
   return result;
 }
 function action(label,fn){
   const button=element("button",label);button.type="button";button.addEventListener("click",fn);return button;
 }
 function deskOption(value,label){const option=element("option",label);option.value=value;return option;}
 function renderDesk(){
   $("saved-stories").replaceChildren();$("saved-drafts").replaceChildren();$("stage-rows").replaceChildren();stageRows=[];
   if(!deskStories.length)$("saved-stories").append(element("p","No saved stories.","note"));
   for(const story of deskStories){
     const row=element("div",null,"desk-row");
     row.append(element("div",story.publisher+" · "+story.category+" · "+story.status,"note"),element("h4",story.title));
     row.append(action("Check duplicates",()=>deskTask(async epoch=>{
       const result=await deskRequest("/library/stories/"+story.id+"/review",{});
       if(epoch!==deskEpoch)return;
       const output=element("div",null,"desk-row");
       output.append(element("p",result.comparisonStatus+" · "+result.historyCandidateCount+" candidates"+(result.historyTruncated?" · truncated":"")));
       for(const g of result.groups??[]){output.append(element("p",g.lead.title+" — "+g.lead.publisher+" · "+g.matchBasis));for(const s of g.alternateSources??[])output.append(element("p","Possible duplicate: "+s.publisher+" · "+s.url,"note"));}
       row.append(output);deskMessage("Duplicate suggestions only. Check material facts before grouping.");
     })));
     $("saved-stories").append(row);
     const stage=element("div",null,"stage-row"),select=element("input"),group=element("input"),draft=element("select");
     select.type="checkbox";group.type="number";group.min="1";group.max="30";group.placeholder="Separate card";draft.append(deskOption("","No draft (Tutto only)"));
     for(const d of deskDrafts.filter(d=>d.reviewState==="accepted"))draft.append(deskOption(d.id,d.draft.editions.it.headline+" · "+d.draft.sources[0].name));
     const label=element("label",null,"check");label.append(select,element("span",story.publisher+" — "+story.title));
     const gl=element("label","Duplicate group number (optional)");gl.append(group);
     const dl=element("label","Matching accepted draft");dl.append(draft);
     stage.append(label,gl,dl);$("stage-rows").append(stage);stageRows.push({story,select,group,draft});
   }
   if(!deskDrafts.length)$("saved-drafts").append(element("p","No drafts yet.","note"));
   for(const d of deskDrafts){
     const row=element("div",null,"desk-row");row.append(element("h4",d.draft.editions.it.headline),element("p",d.reviewState+" · "+d.draft.category+" · "+d.draft.status,"note"));
     for(const s of d.draft.sources??[])row.append(element("p",s.name+" · "+s.url,"note"));
     for(const [lang,edition] of Object.entries(d.draft.editions)){
       const details=element("details");details.append(element("summary",lang.toUpperCase()+" · "+edition.headline),element("p",edition.summary));row.append(details);
     }
     if(d.reviewState==="pending"){
       const confirm=element("input");confirm.type="checkbox";
       const label=element("label",null,"check");label.append(confirm,element("span","I checked all six editions against the facts and rechecked rights."));
       row.append(label,action("Accept for private preview",()=>{if(!confirm.checked){deskMessage("Check all six editions and rights first.");return;}return decide(d.id,"accepted");}),action("Reject draft",()=>{if(!confirm.checked){deskMessage("Confirm you reviewed the draft before rejecting.");return;}return decide(d.id,"rejected");}));
     }
     $("saved-drafts").append(row);
   }
   $("stage-reviewed").checked=false;
 }
 async function refreshDesk(epoch){
   const [stories,drafts]=await Promise.all([deskRequest("/library/stories"),deskRequest("/library/drafts")]);
   if(epoch!==deskEpoch)return;
   deskStories=stories.stories;deskDrafts=drafts.drafts;renderDesk();
 }
 async function deskTask(fn){
   if(!token||deskBusy)return;
   const epoch=deskEpoch;deskBusy=true;deskController=new AbortController();
   for(const id of ["save-story","generate-draft","desk-refresh","stage-feed"])$(id).disabled=true;
   deskMessage("Working…");
   try{await fn(epoch);}catch(e){if(epoch===deskEpoch)deskMessage(e.message||"Request failed.");}
   finally{if(epoch===deskEpoch){deskBusy=false;deskController=null;for(const id of ["save-story","generate-draft","desk-refresh","stage-feed"])$(id).disabled=false;}}
 }
 function reloadDesk(){return deskTask(async epoch=>{await refreshDesk(epoch);if(epoch===deskEpoch)deskMessage("Library loaded. Latest 30 stories and drafts.");});}
 function readStory(){
   if(!$("story-form").reportValidity())return null;
   const publisher=$("story-publisher").value,direct=publisher==="Tutto Calcio Como",date=new Date($("story-date").value);
   if(!Number.isFinite(date.getTime()))throw Error("Enter a valid publication date.");
   return {id:"desk",publisher,url:$("story-url").value.trim(),title:$("story-title").value.trim(),category:$("story-category").value,event:$("story-event").value,status:$("story-status").value,team:$("story-team").value,subjects:$("story-subjects").value.split(",").map(x=>x.trim()).filter(Boolean),publishedAt:date.toISOString(),factNotes:$("story-notes").value.trim(),...(direct?{rssRightsAttested:true}:{editorialTitleAttested:true})};
 }
 function saveStory(e){
   e.preventDefault();return deskTask(async epoch=>{
     const story=readStory();if(!story){deskMessage("Complete required fields.");return;}
     await deskRequest("/library/stories",{notesAreOriginal:true,rightsAttested:true,stories:[story]});
     if(epoch!==deskEpoch)return;await refreshDesk(epoch);if(epoch===deskEpoch)deskMessage("Story saved. No AI requested.");
   });
 }
 function generateDraft(){
   return deskTask(async epoch=>{
     const story=readStory();if(!story){deskMessage("Complete required fields.");return;}
     if(story.publisher==="Tutto Calcio Como"){deskMessage("Tutto is title-only. Save the original headline instead.");return;}
     const result=await deskRequest("/library/drafts",{rightsAttested:true,notesAreOriginal:true,category:story.category,status:story.status,sources:[{name:story.publisher,url:story.url,factNotes:story.factNotes}]});
     if(epoch!==deskEpoch)return;await refreshDesk(epoch);if(epoch===deskEpoch)deskMessage(result.cacheHit?"Existing draft reused.":"Draft saved. Review all six editions.");
   });
 }
 function decide(id,decision){return deskTask(async epoch=>{
   await deskRequest("/library/drafts/"+id+"/review",{decision,humanReviewAttested:true,...(decision==="accepted"?{allLanguagesChecked:true,rightsRechecked:true}:{})});
   if(epoch!==deskEpoch)return;await refreshDesk(epoch);if(epoch===deskEpoch)deskMessage("Review recorded. Nothing published.");
 });}
 function stage(){
   return deskTask(async epoch=>{
     if(!$("stage-reviewed").checked){deskMessage("Confirm the full snapshot and rights review.");return;}
     const groups=new Map();
     for(const [i,row] of stageRows.entries()){
       if(!row.select.checked)continue;
       const key=row.group.value.trim()?"group-"+row.group.value.trim():"single-"+i;
       const g=groups.get(key)??{storyIds:[],draftIds:new Set(),direct:false};
       g.storyIds.push(row.story.id);if(row.draft.value)g.draftIds.add(row.draft.value);if(row.story.integration==="direct-rss")g.direct=true;groups.set(key,g);
     }
     if(!groups.size){deskMessage("Select at least one story.");return;}
     const selections=[];
     for(const g of groups.values()){
       if(g.draftIds.size>1||(!g.direct&&g.draftIds.size!==1)||(g.direct&&g.draftIds.size)){deskMessage("Select one matching draft per editorial group and no draft for Tutto-led groups.");return;}
       selections.push({storyIds:g.storyIds,...(g.storyIds.length>1?{sameFactsAttested:true}:{}),...(!g.direct?{draftId:[...g.draftIds][0]}:{})});
     }
     const result=await deskRequest("/library/feed-preview",{humanReviewAttested:true,rightsRechecked:true,completeSnapshotAttested:true,groups:selections});
     if(epoch!==deskEpoch)return;$("stage-reviewed").checked=false;deskMessage("Private snapshot staged: "+result.cardCount+" cards. Open All news and choose Reviewed stories only to inspect it.");
   });
 }
 $("story-form").addEventListener("submit",saveStory);
 $("generate-draft").addEventListener("click",generateDraft);
 $("desk-refresh").addEventListener("click",reloadDesk);
 $("stage-feed").addEventListener("click",stage);

 $("login").addEventListener("submit",unlock);
 $("lock").addEventListener("click",()=>lock());
 document.querySelectorAll("[data-mode]").forEach(b=>b.addEventListener("click",()=>{const wasDesk=mode==="manage";mode=b.dataset.mode;$("category").value="all";$("publisher").value="all";$("search").value="";updateMode();if(mode==="manage"||wasDesk||!articles.length)load();else render();}));
 async function prepareEditions(){
   if(!token||$("prepare-editions").disabled)return;
   const session=token; $("prepare-editions").disabled=true; status.textContent="Preparing up to two eligible editorial drafts…";
   try{
     const response=await fetch("/library/pipeline/run",{method:"POST",headers:{Authorization:"Bearer "+token},credentials:"omit",cache:"no-store",redirect:"error"});
     if(session!==token)return;
     const result=await response.json();
     if(!response.ok||result.mode!=="private-pipeline"||result.publishable!==false){
       const messages={pipeline_migration_missing_or_unavailable:"Pipeline database table missing or unavailable. Apply migration 0003.",library_tables_unavailable:"Editorial library tables unavailable.",ai_unavailable:"Workers AI binding unavailable.",library_not_configured:"Editorial database binding missing."};
       throw Error(messages[result.code]||"Pipeline request failed: "+(result.code||response.status));
     }
     if(mode!=="manage")await load();
     if(session===token){
       const saved=result.attempted.filter(a=>a.status==="draft_saved").length,failures=result.attempted.filter(a=>a.status==="failed_validation_or_ai");
       status.textContent=saved+" new drafts · "+(result.diagnostics?.saved??0)+" stored editions · "+result.automatedAttemptsToday+"/"+result.dailyAttemptLimit+" automatic attempts today."+(failures.length?" Failed: "+failures.map(a=>a.publisher+" ("+a.code+")").join(", "):!saved&&result.automatedAttemptsToday>=result.dailyAttemptLimit?" Daily attempt limit reached.":!saved?" No new eligible drafts prepared.":"");
     }
   }catch(e){if(session===token)status.textContent=e.message;}
   finally{if(session===token)$("prepare-editions").disabled=false;}
 }
 $("prepare-editions").addEventListener("click",prepareEditions);
 $("lang").addEventListener("change",load);$("publisher").addEventListener("change",render);
 $("category").addEventListener("change",render);$("search").addEventListener("input",render);$("refresh").addEventListener("click",load);
 $("theme").addEventListener("click",()=>{const dark=document.documentElement.dataset.theme==="dark"||(!document.documentElement.dataset.theme&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=dark?"light":"dark";});
 addEventListener("pagehide",()=>lock());
 updateMode();
 $("startup").hidden=true;
 $("unlock").disabled=false;
})();`;

export function servePreview(path){
 const asset=path==="/preview"?[HTML,"text/html; charset=utf-8"]:path==="/preview/style.css"?[CSS,"text/css; charset=utf-8"]:path==="/preview/app.js"?[JS,"text/javascript; charset=utf-8"]:null;
 if(!asset)return null;
 return new Response(asset[0],{headers:{"Content-Type":asset[1],"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","X-Frame-Options":"DENY","Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'","Permissions-Policy":"camera=(), microphone=(), geolocation=()","X-Robots-Tag":"noindex, nofollow"}});
}
