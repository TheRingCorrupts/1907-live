import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const code=fs.readFileSync(new URL("./pitch-append.js",import.meta.url),"utf8").split("// Rename the old")[0];
const context=vm.createContext({Response,Request,URL,AbortSignal,Date,Map,console});
vm.runInContext(code,context);
const now=Date.parse("2026-12-05T14:00:00Z");
const match={id:"m_abc",league:{name:"Serie A"},home_team:{name:"Monza"},away_team:{name:"Como"},time_utc:"2026-12-05T13:00:00Z"};
const live={match_id:"m_abc",home_team:match.home_team,away_team:match.away_team,status:"started",live:true,score_home:1,score_away:0,clock:{minute:67,display:"67'",period:"2H"},fetched_at:"2026-12-05T13:59:55Z",age_seconds:5,stale:false};
test("correct score, freshness and match identity",()=>{const result=context.pitchNormalize(match,live,now);assert.equal(result.homeScore,1);assert.equal(result.minute,67);assert.equal(result.stale,false);assert.equal(context.pitchNormalize(match,{...live,match_id:"m_wrong"},now),null);assert.equal(context.pitchNormalize(match,{...live,age_seconds:100},now).stale,true);});
test("unknown score not invented, half-time and finish",()=>{assert.equal(context.pitchNormalize(match,{...live,score_home:null},now).homeScore,null);assert.equal(context.pitchNormalize(match,{...live,clock:{period:"HT"}},now).status,"PAUSED");assert.equal(context.pitchNormalize(match,{...live,status:"finished",live:false},now).status,"FINISHED");});
test("missing secret fails closed",async()=>{const result=await context.pitchLive(new Request("https://example.com/pitch/live"),{});assert.equal(result.status,503);});

test("match centre validates identity, predicted sheets, events and provider stats",()=>{
 const players=Array.from({length:11},(_,i)=>({name:"Player "+i,shirt_number:String(i+1),is_captain:i===0,stats:[{key:"rating",value:7.2}]}));
 const sheet={confirmed:false,formation:"4-3-3",starters:players,subs:[{name:"Bench",shirt_number:"22",status:"bench"}]};
 const snap={...live,home_team:{...live.home_team,id:"t_home"},away_team:{...live.away_team,id:"t_away"},lineups:{home:sheet,away:{...sheet,confirmed:true}},events:[{type:"yellow_card",minute:51,added:0,team_id:"t_home",player:{name:"Player 2"}},{type:"goal",minute:45,added:2,team_id:"t_away",player:{name:"Player 3"}},{type:"goal",minute:-1}],stats:[{key:"possession",title:"Possession",home:"45%",away:"55%",group:"Top stats"},{key:"missing",title:"Missing",home:null,away:"0"}]};
 const result=context.pitchDetailNormalize(match,snap,now);
 assert.equal(result.homeLineup.confirmed,false);assert.equal(result.awayLineup.confirmed,true);
 assert.equal(result.homeLineup.starters[0].rating,null);assert.equal(result.awayLineup.starters[0].rating,7.2);assert.equal(result.homeLineup.bench[0].status,"bench");
 assert.equal(result.events.length,2);assert.equal(result.events[0].added,2);assert.equal(result.events[0].side,"away");
 assert.equal(result.stats.length,1);assert.equal(result.stats[0].home,"45%");
 assert.equal(context.pitchDetailNormalize(match,{...snap,match_id:"m_wrong"},now),null);
 assert.equal(context.pitchDetailNormalize(match,{...snap,status:"not_started"},now).stats.length,0);
 assert.equal(context.pitchDetailNormalize(match,{...snap,age_seconds:180},now).stale,true);
});
test("match centre rejects invalid date and missing secret",async()=>{
 assert.equal((await context.pitchDetails(new Request("https://example.com"),{},"2026-12-05")).status,503);
 assert.equal((await context.pitchDetails(new Request("https://example.com"),{PITCHAPI_KEY:"test"},"2026-02-31")).status,400);
});

test("completed match uses archival lineups, stats and events",async()=>{
 const players=Array.from({length:11},(_,i)=>({name:"Player "+i,shirt_number:String(i+1)}));
 const side={confirmed:true,formation:"4-3-3",starters:players,subs:[]};
 const data={lineups:{match_id:match.id,home:side,away:side},stats:{match_id:match.id,periods:[{period:"All",groups:[{group_name:"Top stats",items:[{key:"BallPossesion",title:"Ball possession",home:"33",away:"67"}]}]}]},events:{match_id:match.id,events:[{event_type:"goal",minute:29,team_id:"h",player:{name:"Player 1"}}]}};
 context.fetch=async url=>new Response(JSON.stringify({data:data[url.split("/").pop()]}));
 const finished={...live,status:"finished",stale:true,home_team:{...live.home_team,id:"h"}};
 const result=context.pitchDetailNormalize(match,await context.pitchArchive(new Request("https://example.com"),{PITCHAPI_KEY:"test"},match,finished),now);
 assert.equal(result.stale,false);assert.equal(result.incomplete,true);assert.equal(result.homeLineup.starters.length,11);
 assert.equal(result.stats[0].home,"33");assert.equal(result.events[0].player,"Player 1");assert.equal(result.events[0].outgoing,null);
});

test("archive player stats and coordinates are validated",()=>{
 const sheet={confirmed:true,formation:"4-3-3",starters:Array.from({length:11},(_,i)=>({name:"Player "+i,player_id:"p_"+i,shirt_number:String(i+1),pitch_x:0.2,pitch_y:0.5})),subs:[]};
 const enriched=context.pitchEnrichLineups({home:sheet,away:sheet},[{player:{id:"p_0"},team_id:"h",stats:{top_stats:[{key:"rating",value:7.8},{key:"minutesPlayed",value:90}]}}],{home_team:{id:"h"},away_team:{id:"a"}});
 assert.equal(context.pitchDetailSide(enriched.home).starters[0].rating,7.8);
 assert.equal(context.pitchDetailSide(enriched.home).starters[0].minutes,90);
 assert.equal(context.pitchDetailSide(enriched.away).starters[0].rating,null);
 assert.equal(context.pitchDetailSide(enriched.home).starters[0].pitchX,0.2);
 assert.equal(context.pitchCoordinate(4),null);
});

test("team aliases and stable IDs cannot confuse matches",()=>{
 assert.equal(context.pitchNormalize(match,{...live,away_team:{name:"Como 1907"}},now).away,"Como");
 assert.equal(context.pitchNormalize({...match,away_team:{id:"t1",name:"Como"}},{...live,away_team:{id:"t2",name:"Como"}},now),null);
 assert.equal(vm.runInContext('pitchCompetition("constructor")',context),undefined);
 assert.equal(vm.runInContext('pitchCompetition("UEFA Champions League")',context),"UEFA Champions League");
});
test("partial archive retains other lineup and marks result stale; second yellow survives",async()=>{
 const side={confirmed:true,formation:"4-3-3",starters:Array.from({length:11},(_,i)=>({name:"Player "+i})),subs:[]};
 const data={lineups:{match_id:match.id,home:side},events:{match_id:match.id,events:[{event_type:"second_yellow",minute:75,player:{name:"Player 2"}}]}};
 context.fetch=async url=>new Response(JSON.stringify({data:data[url.split("/").pop()]}));
 const finished={...live,status:"finished",stale:false,lineups:{away:side}};
 const result=context.pitchDetailNormalize(match,await context.pitchArchive(new Request("https://example.com"),{PITCHAPI_KEY:"test"},match,finished),now);
 assert.equal(result.stale,true);assert.equal(result.incomplete,true);assert.equal(result.awayLineup.starters.length,11);assert.equal(result.events[0].type,"second_yellow");
});

test("null player entries and existing stats do not break enrichment",()=>{
 const sheet={confirmed:true,starters:Array.from({length:11},(_,i)=>({name:"Player "+i,player_id:"p_"+i,stats:[null,{key:"goals",value:1}]})),subs:[null]};
 const data=[null,{player:{id:"p_0"},team_id:"h",stats:[{key:"rating",value:7.8}]}];
 const out=context.pitchEnrichLineups({home:sheet,away:sheet},data,{home_team:{id:"h"},away_team:{id:"a"}});
 assert.equal(context.pitchDetailSide(out.home).starters[0].rating,7.8);
 assert.equal(context.pitchDetailSide(out.home).starters[0].goals,1);
 assert.equal(context.pitchDetailSide(out.away).starters[0].rating,null);
});
test("predicted and pre-match sheets never display performance metrics",()=>{
 const sheet={confirmed:false,starters:Array.from({length:11},(_,i)=>({name:"Player "+i,stats:[{key:"rating",value:7.2},{key:"minutesPlayed",value:90},{key:"goals",value:1},{key:"assists",value:2}]})),subs:[]};
 for(const side of [context.pitchDetailSide(sheet),context.pitchDetailSide({...sheet,confirmed:true},false)]){
  for(const key of ["rating","minutes","goals","assists"])assert.equal(side.starters[0][key],null);
 }
});
test("archive caches incomplete responses briefly, complete archives longer, and reuses failed requests",async()=>{
 const entries=new Map();let calls=0;
 context.caches={default:{match:async req=>entries.get(req.url)?.clone(),put:async(req,res)=>{entries.set(req.url,res.clone());}}};
 try {
  const sheet={confirmed:true,starters:Array.from({length:11},(_,i)=>({name:"Player "+i})),subs:[]};
  const data={lineups:{match_id:match.id,home:sheet,away:sheet},stats:{match_id:match.id,periods:[{period:"All",groups:[{items:[{key:"possession",title:"Possession",home:"40%",away:"60%"}]}]}]},events:{match_id:match.id,events:[]},players:{match_id:match.id,players:[{player:{id:"p_0"}}]}};
  context.fetch=async url=>{calls++;const resource=url.split("/").pop();return resource==="players"?new Response("",{status:404}):new Response(JSON.stringify({data:data[resource]}));};
  const request=new Request("https://example.com"),finished={...live,status:"finished"};
  await context.pitchArchive(request,{PITCHAPI_KEY:"test"},match,finished);
  assert.equal([...entries.values()][0].headers.get("Cache-Control"),"public, max-age=90");
  await context.pitchArchive(request,{PITCHAPI_KEY:"test"},match,finished);
  assert.equal(calls,4);
  entries.clear();
  context.fetch=async url=>new Response(JSON.stringify({data:data[url.split("/").pop()]}));
  const complete=await context.pitchArchive(request,{PITCHAPI_KEY:"test"},match,finished);
  assert.equal(complete.incomplete,false);
  assert.equal([...entries.values()][0].headers.get("Cache-Control"),"public, max-age=3600");
 } finally {delete context.caches;}
});

test("real nested provider shape yields ratings and minutes without guessing",()=>{
 const sheet={confirmed:true,starters:Array.from({length:11},(_,i)=>({name:"Player "+i,player_id:"p_"+i,stats:[{key:"rating",value:6.1}]})),subs:[]};
 const data=[{player:{id:"p_0"},team_id:"h",stats:[{key:"top_stats",stats:{
  "Rating":{key:"rating_title",stat:{type:"double",value:7.8}},
  "Minutes played":{key:"minutes_played",stat:{type:"integer",value:90}},
  "Goals":{key:"goals",stat:{type:"integer",value:0}},
  "Assists":{key:"assists",stat:{type:"integer",value:null}}
 }}]}];
 const out=context.pitchEnrichLineups({home:sheet,away:sheet},data,{home_team:{id:"h"},away_team:{id:"a"}});
 const player=context.pitchDetailSide(out.home).starters[0];
 assert.equal(player.rating,7.8);assert.equal(player.minutes,90);assert.equal(player.goals,0);assert.equal(player.assists,null);
 assert.equal(context.pitchDetailSide(out.home,false).starters[0].rating,null);
 assert.equal(context.pitchDetailSide(out.away).starters[0].rating,6.1);
});
test("conflicting nested numerical values remain unknown",()=>{
 const p={name:"Player",stats:[{key:"goals",stat:{type:"integer",value:1}},{key:"goals",stat:{type:"integer",value:2}},{key:"rating_title",stat:{type:"double",value:11}}]};
 const out=context.pitchDetailPlayer(p);assert.equal(out.goals,null);assert.equal(out.rating,null);
});

const statisticsFixture=()=>({schema:1,updated:"2026-12-06T18:00:00Z",scopes:[{id:"history",season:"2025/2026–2026/2027",competition:"Available competitions",covered:2,expected:2,complete:true,players:[{name:"Example Player",birthDate:"2000-01-01",metrics:{goals:0,assists:null,averageRating:7.1,internalCounter:123},playerId:"p_private"}],coaches:[{name:"Example Coach",metrics:{matches:2,wins:1,draws:1,losses:0,winRate:50,pointsPerLeagueMatch:2}}]}]});
const statsRequest=()=>new Request("https://example.com/pitch/como-statistics");
const statsEnv=data=>({PLAYER_STATS:{get:async(key,type)=>{assert.equal(key,"como-statistics:v1");assert.equal(type,"json");return data;}}});
test("statistics endpoint exposes only validated public fields and preserves zero/null",async()=>{
 const response=await context.pitchComoStatistics(statsRequest(),statsEnv(statisticsFixture()));
 assert.equal(response.status,200);assert.equal(response.headers.get("Cache-Control"),"public, max-age=300");
 const body=await response.json(),p=body.scopes[0].players[0];
 assert.equal(p.metrics.goals,0);assert.equal(p.metrics.assists,null);assert.equal(p.metrics.averageRating,7.1);
 assert.equal(p.metrics.internalCounter,undefined);assert.equal(p.playerId,undefined);assert.equal(body.scopes[0].coaches[0].metrics.wins,1);
});
test("statistics endpoint fails closed without configuration or published snapshot",async()=>{
 assert.equal((await context.pitchComoStatistics(statsRequest(),{})).status,503);
 assert.equal((await context.pitchComoStatistics(statsRequest(),statsEnv(null))).status,503);
 assert.equal((await context.pitchComoStatistics(new Request(statsRequest(),{method:"POST"}),statsEnv(statisticsFixture()))).status,405);
});
test("statistics endpoint withholds incomplete scopes and rejects misleading coverage",async()=>{
 const data=statisticsFixture();data.scopes[0].covered=1;
 assert.equal((await context.pitchComoStatistics(statsRequest(),statsEnv(data))).status,503);
 data.scopes[0].complete=false;
 const response=await context.pitchComoStatistics(statsRequest(),statsEnv(data));assert.equal(response.status,200);
 const body=await response.json();assert.deepEqual(body.scopes[0].players,[]);assert.deepEqual(body.scopes[0].coaches,[]);
});
test("statistics endpoint rejects out-of-range values and duplicate scopes",async()=>{
 const data=statisticsFixture();data.scopes[0].players[0].metrics.averageRating=11;
 assert.equal((await context.pitchComoStatistics(statsRequest(),statsEnv(data))).status,503);
 const duplicate=statisticsFixture();duplicate.scopes.push(duplicate.scopes[0]);
 assert.equal((await context.pitchComoStatistics(statsRequest(),statsEnv(duplicate))).status,503);
});

test("admission preserves old deployments and enforces a configured rate limit",async()=>{
 const req=new Request("https://example.com/pitch/live",{headers:{"CF-Connecting-IP":"192.0.2.1"}});
 assert.equal(await context.pitchAdmission(req,{}),null);
 assert.equal((await context.pitchAdmission(new Request(req,{method:"POST"}),{})).status,405);
 const env={PITCH_RATE_LIMITER:{limit:async({key})=>{assert.equal(key,"pitch:192.0.2.1");return {success:true};}}};
 assert.equal(await context.pitchAdmission(req,env),null);
 env.PITCH_RATE_LIMITER.limit=async()=>({success:false});
 const denied=await context.pitchAdmission(req,env);
 assert.equal(denied.status,429);assert.equal(denied.headers.get("Retry-After"),"60");
 assert.equal((await context.pitchAdmission(new Request("https://example.com"),env)).status,503);
 env.PITCH_RATE_LIMITER.limit=async()=>{throw Error("private provider details");};
 const unavailable=await context.pitchAdmission(req,env);
 assert.equal(unavailable.status,503);assert.equal((await unavailable.json()).error,"rate_limit_unavailable");
});
test("upstream path allowlist, concurrency and cooldown",async()=>{
 let calls=0;
 const env={PITCHAPI_KEY:"test"};
 const path="/matches/m_abc/live";
 context.fetch=async()=>{calls++;return new Response(JSON.stringify({data:{ok:true}}));};
 await assert.rejects(context.pitchFetch("/matches/m_abc/../../private",env),/invalid_upstream_path/);
 await assert.rejects(context.pitchFetch("/date/2026-12-05?status=all&key=x",env),/invalid_upstream_path/);
 assert.equal(calls,0);
 assert.equal((await context.pitchFetch(path,env)).ok,true);
 let finish;
 const gate=new Promise(resolve=>{finish=resolve;});
 context.fetch=async()=>{await gate;return new Response(JSON.stringify({data:{ok:true}}));};
 const inflight=Array.from({length:12},()=>context.pitchFetch(path,env));
 try{await assert.rejects(context.pitchFetch(path,env),/upstream_busy/);}finally{finish();await Promise.all(inflight);}
 context.fetch=async()=>{calls++;return new Response("",{status:429});};
 try{
  await assert.rejects(context.pitchFetch(path,env),/upstream_429/);
  const after429=calls;
  await assert.rejects(context.pitchFetch(path,env),/upstream_cooldown/);
  assert.equal(calls,after429);
 }finally{vm.runInContext("pitchCooldownUntil=0",context);}
});
