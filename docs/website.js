(() => {
  'use strict';
  const it = document.documentElement.lang === 'it';
  const t = (a,b) => it ? a : b;
  const by = id => document.getElementById(id);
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
  // The only public distribution channels are owner-verified TestFlight and Google Play links.
  async function loadDistribution(){
    try {
      const config=await getJSON(new URL(it?'distribution.json':'../distribution.json',location.href));
      if(config.schema!==1)return;
      const channels=[['testflight',config.testflight,u=>u.origin==='https://testflight.apple.com'&&/^\/join\/[A-Za-z0-9]+$/.test(u.pathname)],['google-play',config.googlePlay,u=>u.origin==='https://play.google.com'&&u.pathname==='/store/apps/details'&&/^[A-Za-z0-9_.]+$/.test(u.searchParams.get('id')||'')]];
      for(const [id,value,valid] of channels){
        if(typeof value!=='string')continue;
        let u;try{u=new URL(value);}catch{continue;}
        if(u.username||u.password||!valid(u))continue;
        const link=by(id+'-link');link.href=u.href;link.hidden=false;by(id+'-status').hidden=true;
      }
    }catch {/* unavailable is the safe default */}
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
      if(next){by('next-match').replaceChildren(matchDisplay(next,false));by('next-block').hidden=false;}
      if(previous){by('last-match').replaceChildren(matchDisplay(previous,true));by('last-block').hidden=false;}
      if(next||previous){by('match-grid').hidden=false;by('match-source-status').textContent=t('Dati non in diretta','Not a live feed');by('match-attribution').hidden=false;}else unavailable();
    }catch{unavailable();}
  }
  by('match-source-status').textContent=t('Verifica in corso','Checking availability');
  loadDistribution();loadMatches();
})();
