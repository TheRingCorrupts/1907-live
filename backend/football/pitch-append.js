// Add to the existing football Worker, not the news Worker.
// Routes /pitch/live and /pitch/details/YYYY-MM-DD; do not replace existing routes.
// PitchAPI OpenAPI: https://pitchapi.dev/openapi.json
const pitchPending = new Map();
const pitchRevision = "0.6.5";
const pitchBase = "https://api.pitchapi.dev/v1";
const pitchName = s => String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
const pitchComo = s => ["como","como1907","calciocomo","comocalcio","comocalcio1907","comofc"].includes(pitchName(s));
const pitchCompetitions = Object.freeze({seriea:"Serie A",italianseriea:"Serie A",championsleague:"UEFA Champions League",uefachampionsleague:"UEFA Champions League"});
const pitchCompetition = s => Object.hasOwn(pitchCompetitions,pitchName(s))?pitchCompetitions[pitchName(s)]:undefined;
function pitchSameTeam(a,b) {
  if(!a||!b)return false;
  if(a.id!=null&&b.id!=null)return a.id===b.id;
  const x=pitchName(a.name),y=pitchName(b.name);
  return Boolean(x&&y&&(x===y||(pitchComo(x)&&pitchComo(y))));
}
function pitchSameMatch(match,live) {
  return Boolean(live&&live.match_id===match.id&&pitchSameTeam(live.home_team,match.home_team)&&pitchSameTeam(live.away_team,match.away_team));
}
const pitchJSON = (body,status=200,ttl=0) => new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":ttl ? "public, max-age="+ttl : "no-store"}});
// Defence in depth: no caller-controlled upstream URLs, bounded concurrent
// work and a short isolate-local cooldown after provider rate limiting.
let pitchActiveFetches=0;
let pitchCooldownUntil=0;
async function pitchFetch(path,env) {
  if(typeof path!=="string"||!(/^\/date\/\d{4}-\d{2}-\d{2}\?status=all$/.test(path)||/^\/matches\/m_[A-Za-z0-9_-]{1,80}\/(live|lineups|stats|events|players)$/.test(path)))throw new Error("invalid_upstream_path");
  if(Date.now()<pitchCooldownUntil)throw new Error("upstream_cooldown");
  if(pitchActiveFetches>=12)throw new Error("upstream_busy");
  pitchActiveFetches++;
  try {
    const response=await fetch(pitchBase+path,{headers:{"X-API-KEY":env.PITCHAPI_KEY,"Accept":"application/json"},redirect:"manual",signal:AbortSignal.timeout(8000)});
    if(response.status===429)pitchCooldownUntil=Math.max(pitchCooldownUntil,Date.now()+60000);
    if(!response.ok)throw new Error("upstream_"+response.status);
    const body=await response.json();
    if(!body?.data||body.error)throw new Error("invalid_envelope");
    return body.data;
  }finally{pitchActiveFetches--;}
}
// Optional Cloudflare Rate Limiting binding. Absence preserves compatibility
// with existing deployments; a configured but failing binding fails closed.
async function pitchAdmission(request,env) {
  if(request.method!=="GET")return pitchJSON({error:"method_not_allowed"},405);
  if(!env.PITCH_RATE_LIMITER)return null;
  const ip=request.headers.get("CF-Connecting-IP");
  if(!ip||ip.length>64)return pitchJSON({error:"rate_limit_unavailable"},503);
  try{
    const result=await env.PITCH_RATE_LIMITER.limit({key:"pitch:"+ip});
    if(result?.success===true)return null;
    if(result?.success!==false)return pitchJSON({error:"rate_limit_unavailable"},503);
    return new Response(JSON.stringify({error:"rate_limited"}),{status:429,headers:{"Content-Type":"application/json","Cache-Control":"no-store","Retry-After":"60"}});
  }catch{return pitchJSON({error:"rate_limit_unavailable"},503);}
}
async function pitchCache(request,key,ttl,load) {
  const cache=Reflect.get(globalThis,"caches")?.default;
  const url=new URL(request.url);url.pathname="/__pitch_cache/"+key;url.search="";
  const cacheKey=new Request(url.toString());
  const hit=cache && await cache.match(cacheKey);
  if(hit) return await hit.json();
  if(pitchPending.has(key)) return pitchPending.get(key);
  if(pitchPending.size>=64)throw new Error("upstream_busy");
  const task=(async()=>{
    const result=await load();
    if(cache) await cache.put(cacheKey,pitchJSON(result,200,typeof ttl==="function"?ttl(result):ttl));
    return result;
  })();
  pitchPending.set(key,task);
  try{return await task;}finally{pitchPending.delete(key);}
}
function pitchNormalize(match,live,now=Date.now()) {
  if(!pitchSameMatch(match,live))return null;
  if(!["started","finished"].includes(live.status))return null;
  const valid=Number.isInteger(live.score_home)&&live.score_home>=0&&Number.isInteger(live.score_away)&&live.score_away>=0;
  if(live.status==="finished"&&!valid)return null;
  const stamp=Date.parse(live.fetched_at||"");
  const stale=live.stale===true || (live.status==="started" && (live.live!==true || !Number.isFinite(stamp) || now-stamp>90000 || stamp-now>30000 || (live.age_seconds??Infinity)>90));
  return {competition:pitchCompetition(match.league?.name),home:match.home_team.name,away:match.away_team.name,kickoff:match.time_utc,status:live.status==="finished"?"FINISHED":live.clock?.period==="HT"?"PAUSED":"IN_PLAY",homeScore:valid?live.score_home:null,awayScore:valid?live.score_away:null,minute:Number.isInteger(live.clock?.minute)&&live.clock.minute>=0&&live.clock.minute<=150?live.clock.minute:null,clock:typeof live.clock?.display==="string"&&/^[0-9]{1,3}(\+[0-9]{1,2})?['′]$/.test(live.clock.display)?live.clock.display:null,updated:Number.isFinite(stamp)?new Date(stamp).toISOString():null,stale};
}
async function pitchLive(request,env) {
  if(request.method!=="GET")return pitchJSON({error:"method_not_allowed"},405);
  if(!env.PITCHAPI_KEY)return pitchJSON({error:"pitch_not_configured"},503);
  try {
    const now=Date.now();
    const dates=[...new Set([new Date(now).toISOString().slice(0,10),new Date(now-4*3600000).toISOString().slice(0,10),new Date(now+15*60000).toISOString().slice(0,10)])];
    const fixtures=(await Promise.all(dates.map(date=>pitchCache(request,"date-"+date,300,async()=>{
      const data=await pitchFetch("/date/"+date+"?status=all",env);
      if(!Array.isArray(data.matches))throw new Error("invalid_fixtures");
      return data.matches.filter(m=>m&&pitchCompetition(m.league?.name)&&(pitchComo(m.home_team?.name)||pitchComo(m.away_team?.name))&&/^m_[A-Za-z0-9_-]{1,80}$/.test(m.id));
    })))).flat();
    const candidates=fixtures.filter(m=>{const delta=now-Date.parse(m.time_utc);return delta>=-900000&&delta<=14400000;});
    const matches=await Promise.all(candidates.slice(0,2).map(async match=>{
      const live=await pitchCache(request,"live-"+match.id,15,()=>pitchFetch("/matches/"+match.id+"/live",env));
      return pitchNormalize(match,live,now);
    }));
    return pitchJSON({provider:"PitchAPI",revision:pitchRevision,matches:matches.filter(Boolean)});
  }catch(e){
    const reason=String(e.message||"");
    return pitchJSON({error:"pitch_unavailable",reason:/^(upstream_\d{3}|upstream_cooldown|upstream_busy|invalid_envelope|invalid_fixtures)$/.test(reason)?reason:"upstream_error"},503);
  }
}


// Match-centre route: fixed date window and Como-only fixtures, never an arbitrary upstream proxy.
function pitchText(value,max=100) {
  return typeof value==="string" && value.trim().length && value.length<=max ? value.trim():null;
}
function pitchCoordinate(v){return typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<=1?v:null;}
function pitchMetric(stats,keys,max,decimal=false) {
  const values=pitchFlattenStats(stats).filter(s=>keys.includes(pitchName(s.key))||keys.includes(pitchName(s.title))).map(s=>s.value);
  return values.length&&values.every(v=>typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<=max&&(decimal||Number.isInteger(v))&&v===values[0])?values[0]:null;
}
function pitchFlattenStats(raw,depth=0) {
  if(!raw||typeof raw!=="object"||depth>8)return [];
  if(typeof raw.key==="string"){
    const stat=raw.stat??raw;
    if(Object.prototype.hasOwnProperty.call(stat,"value")){
      if(raw.stat&&!["integer","double"].includes(stat.type))return [];
      return [{key:raw.key,title:raw.title,value:stat.value}];
    }
  }
  return Object.values(raw).slice(0,100).flatMap(x=>pitchFlattenStats(x,depth+1)).slice(0,300);
}
function pitchEnrichLineups(lineups,players,live) {
  if(!lineups)return lineups;
  const lines=Array.isArray(players)?players:Array.isArray(players?.players)?players.players:[];
  function side(sheet,team) {
    if(!sheet||!Array.isArray(sheet.starters)||!Array.isArray(sheet.subs))return sheet;
    const enrich=p=>{
      if(!p||typeof p!=="object")return p;
      const found=lines.find(x=>x&&x.player?.id===p.player_id&&x.team_id===team?.id&&p.player_id);
      const stats=found?pitchFlattenStats(found.stats):[];
      if(!stats.length)return p;
      const existing=pitchFlattenStats(p.stats);
      return {...p,stats:[...stats,...existing.filter(s=>s&&!stats.some(n=>pitchName(n.key)===pitchName(s.key)||(["rating","ratingtitle"].includes(pitchName(n.key))&&["rating","ratingtitle"].includes(pitchName(s.key)))||(["minutes","minutesplayed"].includes(pitchName(n.key))&&["minutes","minutesplayed"].includes(pitchName(s.key)))))]};
    };
    return {...sheet,starters:sheet.starters.map(enrich),subs:sheet.subs.map(enrich)};
  }
  return {home:side(lineups.home,live.home_team),away:side(lineups.away,live.away_team)};
}
function pitchDetailPlayer(p,showStats=true) {
  const name=pitchText(p?.name);
  if(!name)return null;
  const rating=pitchMetric(p.stats,["rating","ratingtitle"],10,true);
  return {name,number:pitchText(p.shirt_number,4),captain:p.is_captain===true,
    pitchX:pitchCoordinate(p.pitch_x),pitchY:pitchCoordinate(p.pitch_y),
    minutes:showStats?pitchMetric(p.stats,["minutesplayed","minutes"],150):null,goals:showStats?pitchMetric(p.stats,["goals"],20):null,assists:showStats?pitchMetric(p.stats,["assists"],20):null,
    rating:showStats&&typeof rating==="number"&&Number.isFinite(rating)&&rating>=0&&rating<=10?rating:null,
    status:["on_pitch","bench","subbed_off","sent_off"].includes(p.status)?p.status:null};
}
function pitchDetailSide(side,played=true) {
  if(!side||typeof side.confirmed!=="boolean"||!Array.isArray(side.starters)||!Array.isArray(side.subs))return null;
  const showStats=side.confirmed&&played;
  const starters=side.starters.slice(0,11).map(p=>pitchDetailPlayer(p,showStats)).filter(Boolean);
  if(starters.length!==11)return null;
  return {confirmed:side.confirmed,formation:pitchText(side.formation,16),starters,bench:side.subs.slice(0,25).map(p=>pitchDetailPlayer(p,showStats)).filter(Boolean)};
}
function pitchDetailNormalize(match,live,now=Date.now()) {
  if(!pitchSameMatch(match,live))return null;
  if(!["not_started","started","finished"].includes(live.status))return null;
  const competition=pitchCompetition(match.league?.name);
  if(!competition||!(pitchComo(match.home_team?.name)||pitchComo(match.away_team?.name)))return null;
  const stamp=Date.parse(live.fetched_at||"");
  const stale=live.stale===true||(live.status==="started"&&(live.live!==true||!Number.isFinite(stamp)||now-stamp>90000||stamp-now>30000||(live.age_seconds??Infinity)>90));
  const events=(Array.isArray(live.events)?live.events:[]).slice(0,150).flatMap(e=>{
    if(!e||!["goal","own_goal","penalty","yellow_card","red_card","second_yellow","substitution"].includes(e.type)||!Number.isInteger(e.minute)||e.minute<0||e.minute>150)return [];
    const side=e.team_id && e.team_id===live.home_team?.id?"home":e.team_id && e.team_id===live.away_team?.id?"away":null;
    const player=pitchText(e.player?.name),incoming=pitchText(e.player_in?.name),outgoing=pitchText(e.player_out?.name);
    return [{type:e.type,minute:e.minute,added:Number.isInteger(e.added)&&e.added>=0&&e.added<=30?e.added:0,side,player,incoming,outgoing}];
  }).sort((a,b)=>a.minute-b.minute||a.added-b.added);
  const seen=new Set();
  const stats=(Array.isArray(live.stats)?live.stats:[]).slice(0,160).flatMap(s=>{
    if(!s)return [];
    const key=pitchText(s.key,80),title=pitchText(s.title,80),home=pitchText(s.home,40),away=pitchText(s.away,40);
    if(!key||!title||!home||!away||seen.has(key))return [];
    seen.add(key);return [{key,title,home,away,group:pitchText(s.group,80)}];
  });
  return {competition,home:match.home_team.name,away:match.away_team.name,kickoff:match.time_utc,status:live.status,stale,updated:Number.isFinite(stamp)?new Date(stamp).toISOString():null,
    incomplete:live.status==="finished"&&typeof live.incomplete==="boolean"?live.incomplete:null,
    homeLineup:pitchDetailSide(live.lineups?.home,live.status!=="not_started"),awayLineup:pitchDetailSide(live.lineups?.away,live.status!=="not_started"),events:live.status==="not_started"?[]:events,stats:live.status==="not_started"?[]:stats};
}
// Completed matches require archival resources, not just the live snapshot.
function pitchArchiveParts(archive,match) {
  const read=i=>archive[i]?.match_id===match.id?archive[i]:null;
  const lineups=read(0),teamStats=read(1),timeline=read(2);
  const periods=Array.isArray(teamStats?.periods)?teamStats.periods:[];
  const fullMatch=periods.find(p=>p&&["all","fulltime","fullmatch","match","total"].includes(pitchName(p.period)));
  const stats=(Array.isArray(fullMatch?.groups)?fullMatch.groups:[]).flatMap(g=>
    (Array.isArray(g?.items)?g.items:[]).filter(s=>s&&typeof s==="object").map(s=>({...s,group:g.group_name})));
  const events=(Array.isArray(timeline?.events)?timeline.events:[]).slice(0,150).filter(e=>e&&typeof e==="object").map(e=>{
    const kind=pitchName(e.event_type);
    const types={yellowcard:"yellow_card",redcard:"red_card",secondyellow:"second_yellow",secondyellowcard:"second_yellow",substitution:"substitution"};
    return {type:kind==="goal"?e.is_own_goal?"own_goal":e.is_penalty?"penalty":"goal":Object.hasOwn(types,kind)?types[kind]:null,
      minute:e.minute,added:e.minute_added,team_id:e.team_id,player:e.player,
      player_in:kind==="substitution"?e.sub_in_player:null,
      player_out:kind==="substitution"?e.player:null};
  });
  const home=pitchDetailSide(lineups?.home),away=pitchDetailSide(lineups?.away);
  const complete=Boolean(home?.confirmed&&away?.confirmed&&stats.some(s=>pitchText(s.key,80)&&pitchText(s.title,80)&&pitchText(s.home,40)&&pitchText(s.away,40))&&Array.isArray(timeline?.events));
  const playerResponse=archive[3];
  const players=Array.isArray(playerResponse) || playerResponse?.match_id===match.id?playerResponse:null;
  const playerRows=Array.isArray(players)?players:players?.players;
  return {lineups,home,away,stats,events,complete,players,hasPlayers:Array.isArray(playerRows)&&playerRows.some(p=>p?.player?.id!=null)};
}
async function pitchArchive(request,env,match,live) {
  if(!["finished","not_started"].includes(live.status))return live;
  const finished=live.status==="finished";
  const resources=finished?["lineups","stats","events","players"]:["lineups"];
  // Cache partial responses (including failures) briefly; complete archives longer.
  const archive=await pitchCache(request,"archive-v4-"+live.status+"-"+match.id,values=>{
    const parts=pitchArchiveParts(values,match);
    return finished&&parts.complete&&parts.hasPlayers?3600:90;
  },async()=> {
    const results=await Promise.allSettled(resources.map(resource=>pitchFetch("/matches/"+match.id+"/"+resource,env)));
    return results.map(result=>result.status==="fulfilled"?result.value:null);
  });
  const {lineups,home,away,stats,events,complete,players,hasPlayers}=pitchArchiveParts(archive,match);
  const mergedLineups={home:home?lineups.home:live.lineups?.home,away:away?lineups.away:live.lineups?.away};
  let enriched=mergedLineups;
  try {enriched=pitchEnrichLineups(mergedLineups,players,live);} catch { /* Preserve usable lineups. */ }
  // Keep the legacy stale contract for older apps; incomplete is additive.
  return {...live,stale:finished?!complete:live.stale===true,incomplete:finished?(!complete||!hasPlayers):null,
    lineups:enriched,stats:stats.length?stats:live.stats,events:events.length?events:live.events};
}
async function pitchDetails(request,env,date) {
  if(request.method!=="GET")return pitchJSON({error:"method_not_allowed"},405);
  if(!env.PITCHAPI_KEY)return pitchJSON({error:"pitch_not_configured"},503);
  const now=Date.now(),day=Date.parse(date+"T00:00:00Z");
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(day)||new Date(day).toISOString().slice(0,10)!==date||day<now-370*86400000||day>now+3*86400000)return pitchJSON({error:"date_out_of_range"},400);
  try {
    const fixtures=await pitchCache(request,"date-"+date,300,async()=>{
      const data=await pitchFetch("/date/"+date+"?status=all",env);
      if(!Array.isArray(data.matches))throw new Error("invalid_fixtures");
      return data.matches.filter(m=>m&&pitchCompetition(m.league?.name)&&(pitchComo(m.home_team?.name)||pitchComo(m.away_team?.name))&&/^m_[A-Za-z0-9_-]{1,80}$/.test(m.id));
    });
    const matches=await Promise.all(fixtures.filter(m=>{
      const kickoff=Date.parse(m.time_utc);return Number.isFinite(kickoff)&&kickoff<=now+48*3600000;
    }).slice(0,2).map(async match=>{
      const delta=now-Date.parse(match.time_utc);
      const ttl=delta>=-15*60000&&delta<=4*3600000?15:delta<0?120:600;
      const key=ttl===15?"live-"+match.id:"details-"+match.id;
      const live=await pitchCache(request,key,ttl,()=>pitchFetch("/matches/"+match.id+"/live",env));
      if(!pitchSameMatch(match,live))return null;
      return pitchDetailNormalize(match,await pitchArchive(request,env,match,live),now);
    }));
    return pitchJSON({provider:"PitchAPI",revision:pitchRevision,matches:matches.filter(Boolean)});
  }catch(e){return pitchJSON({error:"pitch_details_unavailable"},503);}
}


// Read-only statistics endpoint. A separate, validated snapshot writer will populate this key.
// Never query upstream providers per profile tap, or expose private candidate/ledger files.
async function pitchComoStatistics(request,env) {
  if(request.method!=="GET")return pitchJSON({error:"method_not_allowed"},405);
  if(!env.PLAYER_STATS)return pitchJSON({error:"statistics_not_configured"},503);
  const fields=new Set(["appearances","starts","minutes","goals","assists","averageRating","saves","clearances","interceptions","touches","chancesCreated","xg","xa","matches","wins","draws","losses","winRate","pointsPerLeagueMatch","goalsFor","goalsAgainst","cleanSheets"]);
  const safePerson=p=>{
    if(!p||typeof p.name!=="string"||!p.name.trim()||p.name.length>120||!p.metrics||typeof p.metrics!=="object"||Array.isArray(p.metrics))throw Error("invalid person");
    const metrics={};
    for(const [k,v] of Object.entries(p.metrics)){
      if(!fields.has(k))continue;
      if(v!==null&&(typeof v!=="number"||!Number.isFinite(v)||v<0||v>10000000))throw Error("invalid metric");
      if((k==="averageRating"&&v>10)||(k==="winRate"&&v>100)||(k==="pointsPerLeagueMatch"&&v>3))throw Error("invalid metric range");
      metrics[k]=v;
    }
    const birthDate=p.birthDate??null;
    if(birthDate!==null&&(typeof birthDate!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)))throw Error("invalid birth date");
    return {name:p.name,birthDate,metrics};
  };
  try{
    const raw=await env.PLAYER_STATS.get("como-statistics:v1","json");
    if(raw?.schema!==1||typeof raw.updated!=="string"||!Number.isFinite(Date.parse(raw.updated))||!Array.isArray(raw.scopes)||!raw.scopes.length||raw.scopes.length>40)throw Error("invalid snapshot");
    const seen=new Set();
    const scopes=raw.scopes.map(s=>{
      if(!s||typeof s.id!=="string"||!/^[-a-zA-Z0-9_]{1,60}$/.test(s.id)||seen.has(s.id)||typeof s.season!=="string"||s.season.length>40||typeof s.competition!=="string"||s.competition.length>80||!Number.isInteger(s.covered)||!Number.isInteger(s.expected)||s.covered<0||s.expected<s.covered||s.expected>10000||typeof s.complete!=="boolean"||(s.complete&&s.expected!==s.covered)||!Array.isArray(s.players)||s.players.length>300||!Array.isArray(s.coaches)||s.coaches.length>100)throw Error("invalid scope");
      seen.add(s.id);
      return {id:s.id,season:s.season,competition:s.competition,covered:s.covered,expected:s.expected,complete:s.complete,players:s.complete?s.players.map(safePerson):[],coaches:s.complete?s.coaches.map(safePerson):[]};
    });
    return pitchJSON({schema:1,updated:raw.updated,scopes},200,300);
  }catch{return pitchJSON({error:"statistics_unavailable"},503);}
}

// Rename the old 'export default {' to 'const existingWorker = {' first.
export default {
  ...existingWorker,
  async fetch(request,env,ctx) {
    const path=new URL(request.url).pathname;
    if(path==="/pitch/live"){const denied=await pitchAdmission(request,env);return denied??pitchLive(request,env); }
    if(path==="/pitch/como-statistics")return pitchComoStatistics(request,env);
    const detail=path.match(/^\/pitch\/details\/(\d{4}-\d{2}-\d{2})$/);
    if(detail){const denied=await pitchAdmission(request,env);return denied??pitchDetails(request,env,detail[1]);}
    return existingWorker.fetch(request,env,ctx);
  }
};
