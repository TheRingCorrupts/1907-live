(() => {
  'use strict';
  const it = document.documentElement.lang === 'it';
  const t = (a,b) => it ? a : b;
  const by = id => document.getElementById(id);
  const source = 'https://raw.githubusercontent.com/TheRingCorrupts/1907-live/main/source.json';
  const gateway = 'https://data.1907plus.com';
  const locale = it ? 'it-IT' : 'en-GB';
  const date = (value, options = {}) => new Intl.DateTimeFormat(locale,{timeZone:'Europe/Rome',day:'numeric',month:'short',year:'numeric',...options}).format(new Date(value));
  const element = (tag, cls, content) => {const e=document.createElement(tag); if(cls)e.className=cls; if(content!==undefined)e.textContent=content;return e;};
  async function getJSON(url) {
    const controller = new AbortController();
    const timer = setTimeout(()=>controller.abort(),6000);
    try {
      const response=await fetch(url,{signal:controller.signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
      if(!response.ok) throw new Error('unavailable');
      return await response.json();
    } finally {clearTimeout(timer);}
  }
  const validRelease = release => release && typeof release.version==='string' && /^\d+\.\d+\.\d+$/.test(release.version) && typeof release.buildVersion==='string' && /^\d{1,12}$/.test(release.buildVersion) && typeof release.date==='string' && Number.isFinite(Date.parse(release.date));
  const knownNotes={
    '0.6.9':[t('Classifica in homepage','Home standings'),t('Riepilogo della classifica coerente con la tabella completa; correzioni al centro partita, al calendario e ai dati pre-partita.','Consistent standings summary on Home and the full table; fixes for the match centre, fixtures and pre-match information.')],
    '0.6.8':[t('Centro partita unificato','Unified match centre'),t('Nuova gerarchia per le squadre, schede coerenti per panoramica, formazioni e statistiche, e informazioni TV integrate.','Updated team hierarchy, consistent overview, lineups and statistics tabs, with broadcast information integrated.')]
  };
  function releaseRow(r) {
    const article=element('article','release-row'), left=element('div','release-version'), right=element('div');
    left.append(element('strong',null,r.version),element('span',null,`Build ${r.buildVersion} · ${date(r.date)}`));
    const notes=knownNotes[r.version];
    if(notes){right.append(element('h3',null,notes[0]),element('p',null,notes[1]));}
    else {
      right.append(element('h3',null,t('Note della release (originali)','Release notes')));
      right.append(element('p',null,typeof r.localizedDescription==='string' && r.localizedDescription.trim()?r.localizedDescription.slice(0,2500):t('Nessuna nota disponibile.','No release notes available.')));
    }
    article.append(left,right);return article;
  }
  async function loadRelease(){
    try{
      const manifest=await getJSON(source);
      const app=Array.isArray(manifest.apps)?manifest.apps.find(x=>x && x.bundleIdentifier==='com.theringcorrupts.live1907'):null;
      if(!app)throw new Error('app unavailable');
      const latest={version:app.version,buildVersion:app.buildVersion,date:app.versionDate,localizedDescription:app.versionDescription};
      if(!validRelease(latest))throw new Error('invalid release');
      const history=Array.isArray(app.versions)?app.versions.filter(validRelease).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)):[];
      const unique=new Map([[latest.version,latest]]);
      for(const r of history)if(!unique.has(r.version))unique.set(r.version,r);
      by('hero-version').textContent=`${latest.version} · ${latest.buildVersion}`;
      by('hero-version-status').textContent=`Sideloading · ${date(latest.date)}`;
      by('sideload-version').textContent=`${latest.version} · Build ${latest.buildVersion} · ${date(latest.date)}`;
      const matched=history.find(r=>r.version===latest.version&&r.buildVersion===latest.buildVersion);
      const min=matched?.minOSVersion;
      if(typeof min==='string'&&/^\d+(?:\.\d+){0,2}$/.test(min))by('sideload-details').textContent=t(`Build di sviluppo · iOS ${min} o successivo`,`Development build · iOS ${min} or later`);
      by('release-list').replaceChildren(...Array.from(unique.values()).slice(0,4).map(releaseRow));
      by('release-status').textContent=t('Aggiornato automaticamente dalla sorgente iOS.','Updated automatically from the iOS source.');
    }catch{by('release-status').textContent=t('Sorgente non raggiungibile. Ultima verifica: 16 dicembre 2026.','Source unavailable. Last verified: 16 December 2026.');}
  }
  function normalizeMatch(m){
    if(!m || typeof m.utcDate!=='string' || !Number.isFinite(Date.parse(m.utcDate)) || !/(?:Z|[+-]\d\d:\d\d)$/.test(m.utcDate))return null;
    const home=m.homeTeam?.name, away=m.awayTeam?.name;
    if(typeof home!=='string'||typeof away!=='string'||!home.trim()||!away.trim())return null;
    const como = name=>/^(?:como|como 1907)(?:\s+calcio)?$/i.test(name.trim());
    if(como(home)===como(away))return null;
    const full=m.score?.fullTime;
    return {home,away,when:Date.parse(m.utcDate),status:m.status,homeScore:full?.home,awayScore:full?.away};
  }
  function matchDisplay(match, finished){
    const wrapper=document.createDocumentFragment(), teams=element('div','fixture-teams');
    teams.append(element('span',null,match.home),element('span','score',finished?`${match.homeScore} – ${match.awayScore}`:'–'),element('span',null,match.away));
    const when=date(match.when,finished?{}:{hour:'2-digit',minute:'2-digit'});
    wrapper.append(teams,element('p','fixture-meta',finished?`${t('Finale','Full time')} · ${when}`:when));return wrapper;
  }
  async function loadMatches(){
    const unavailable=()=>{by('match-source-status').textContent=t('Dati non disponibili','Data unavailable');};
    try{
      const ready=await getJSON(`${gateway}/ready.json`);
      if(ready.service!=='1907-public-data'||ready.schema!==1||ready.enabled!==true){unavailable();return;}
      const payload=await getJSON(`${gateway}/v1/serie-a/matches.json`);
      // Accept only the explicit football-data match contract; unknown schemas fail closed.
      const raw=Array.isArray(payload.matches)?payload.matches:Array.isArray(payload.data?.matches)?payload.data.matches:null;
      if(!raw)throw new Error('unrecognized fixtures');
      const matches=raw.map(normalizeMatch).filter(Boolean), now=Date.now();
      // TIMED is the only accepted status with a confirmed kickoff. Never invent scores or final status.
      const next=matches.filter(m=>m.status==='TIMED'&&m.when>now).sort((a,b)=>a.when-b.when)[0];
      const previous=matches.filter(m=>m.status==='FINISHED'&&m.when<=now&&Number.isInteger(m.homeScore)&&Number.isInteger(m.awayScore)&&m.homeScore>=0&&m.awayScore>=0).sort((a,b)=>b.when-a.when)[0];
      if(next)by('next-match').replaceChildren(matchDisplay(next,false));
      if(previous)by('last-match').replaceChildren(matchDisplay(previous,true));
      if(next||previous){by('match-source-status').textContent=t('Dati non in diretta','Not a live feed');by('match-attribution').hidden=false;}else unavailable();
    }catch{unavailable();}
  }
  by('copy-source').hidden=false;
  by('copy-source').addEventListener('click',async()=>{
    try{if(!navigator.clipboard)throw new Error('clipboard');await navigator.clipboard.writeText(source);by('copy-status').textContent=t('Sorgente copiata.','Source copied.');}
    catch{by('copy-status').textContent=t('Copia non disponibile. Apri la sorgente e copia l’indirizzo.','Copy unavailable. Open the source and copy its address.');}
  });
  by('match-source-status').textContent=t('Verifica in corso','Checking availability');
  loadRelease();loadMatches();
})();
