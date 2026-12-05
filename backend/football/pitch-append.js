// Add to the existing football Worker, not the news Worker.
// Route only /pitch/live to pitchLive; do not replace existing routes.
// PitchAPI OpenAPI: https://pitchapi.dev/openapi.json
const pitchPending = new Map();
const pitchBase = "https://api.pitchapi.dev/v1";
const pitchName = s => String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
const pitchComo = s => ["como","como1907","calciocomo","comocalcio","comocalcio1907","comofc"].includes(pitchName(s));
const pitchCompetition = s => ({seriea:"Serie A",italianseriea:"Serie A",championsleague:"UEFA Champions League",uefachampionsleague:"UEFA Champions League"})[pitchName(s)];
const pitchJSON = (body,status=200,ttl=0) => new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":ttl ? "public, max-age="+ttl : "no-store"}});
async function pitchFetch(path,env) {
  const response=await fetch(pitchBase+path,{headers:{"X-API-KEY":env.PITCHAPI_KEY,"Accept":"application/json"},redirect:"manual",signal:AbortSignal.timeout(8000)});
  if (!response.ok) throw new Error("upstream_"+response.status);
  const body=await response.json();
  if (!body.data || body.error) throw new Error("invalid_envelope");
  return body.data;
}
async function pitchCache(request,key,ttl,load) {
  const cache=Reflect.get(globalThis,"caches")?.default;
  const url=new URL(request.url);url.pathname="/__pitch_cache/"+key;url.search="";
  const cacheKey=new Request(url.toString());
  const hit=cache && await cache.match(cacheKey);
  if(hit) return await hit.json();
  if(pitchPending.has(key)) return pitchPending.get(key);
  const task=(async()=>{
    const result=await load();
    if(cache) await cache.put(cacheKey,pitchJSON(result,200,ttl));
    return result;
  })();
  pitchPending.set(key,task);
  try{return await task;}finally{pitchPending.delete(key);}
}
function pitchNormalize(match,live,now=Date.now()) {
  if(live.match_id!==match.id || pitchName(live.home_team?.name)!==pitchName(match.home_team?.name) || pitchName(live.away_team?.name)!==pitchName(match.away_team?.name))return null;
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
      return data.matches.filter(m=>pitchCompetition(m.league?.name)&&(pitchComo(m.home_team?.name)||pitchComo(m.away_team?.name))&&/^m_[A-Za-z0-9_-]{1,80}$/.test(m.id));
    })))).flat();
    const candidates=fixtures.filter(m=>{const delta=now-Date.parse(m.time_utc);return delta>=-900000&&delta<=14400000;});
    const matches=await Promise.all(candidates.slice(0,2).map(async match=>{
      const live=await pitchCache(request,"live-"+match.id,15,()=>pitchFetch("/matches/"+match.id+"/live",env));
      return pitchNormalize(match,live,now);
    }));
    return pitchJSON({provider:"PitchAPI",matches:matches.filter(Boolean)});
  }catch(e){
    const reason=String(e.message||"");
    return pitchJSON({error:"pitch_unavailable",reason:/^(upstream_\d{3}|invalid_envelope|invalid_fixtures)$/.test(reason)?reason:e.name},503);
  }
}

// Rename the old 'export default {' to 'const existingWorker = {' first.
export default {
  ...existingWorker,
  async fetch(request,env,ctx) {
    if(new URL(request.url).pathname==="/pitch/live")return pitchLive(request,env);
    return existingWorker.fetch(request,env);
  }
};
