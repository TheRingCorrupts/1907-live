// 1907 Live 0.4.7 — private Serie A season stats verification, not a publication job.
import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
function key(s){return String(s??"").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]/g,"")}

function id(v,p){return typeof v==="string"&&v.startsWith(p)&&/^[a-zA-Z0-9_-]{3,100}$/.test(v)}

function metric(stats,keys,max){const values=[];function visit(v,depth){if(!v||typeof v!=="object"||depth>8)return;if(Array.isArray(v)){for(const x of v)visit(x,depth+1);return;}if(keys.includes(key(v.key))){if(v.type==="integer"&&Number.isInteger(v.value)&&v.value>=0&&v.value<=max)values.push(v.value);return;}for(const x of Object.values(v))visit(x,depth+1)}visit(stats,0);return values.length&&values.every(v=>v===values[0])?values[0]:null}

function normalizeMatch(fixture,lineup,rows,teamId){if(!id(fixture?.id,"m_")||fixture.status!=="finished"||!id(teamId,"t_"))throw Error("invalid fixture");const side=fixture.home_team?.id===teamId?"home":fixture.away_team?.id===teamId?"away":null;if(!side||lineup?.match_id!==fixture.id||lineup?.[side+"_team"]?.id!==teamId)throw Error("lineup identity mismatch");const sheet=lineup[side];if(sheet?.confirmed!==true||!Array.isArray(sheet.starters)||sheet.starters.length!==11||!Array.isArray(sheet.subs)||!Array.isArray(rows))throw Error("missing confirmed match data");const squad=[...sheet.starters,...sheet.subs],ids=squad.map(p=>p?.player_id);if(ids.some(p=>!id(p,"p_"))||new Set(ids).size!==ids.length)throw Error("invalid lineup identities");const starts=new Set(ids.slice(0,11));const names=new Map(squad.map(p=>[p.player_id,p.name]));const seen=new Set(),players=[];for(const row of rows){if(!row||!id(row.team_id,"t_"))throw Error("invalid stats row");if(row.team_id!==teamId)continue;const pid=row.player?.id;if(!id(pid,"p_")||!names.has(pid)||seen.has(pid))throw Error("unexpected or duplicate player");seen.add(pid);players.push({id:pid,name:names.get(pid),started:starts.has(pid),minutes:metric(row.stats,["minutesplayed","minutes"],150),goals:metric(row.stats,["goals"],20),assists:metric(row.stats,["assists"],20)})}if([...starts].some(p=>!seen.has(p)))throw Error("missing starter stats");return {id:fixture.id,players}}

function aggregate(expected,ledger){const wanted=new Set(expected);if(wanted.size!==expected.length)throw Error("duplicate expected match");const seen=new Set(),players=new Map();for(const match of ledger){if(!wanted.has(match.id)||seen.has(match.id))throw Error("unexpected or duplicate match");seen.add(match.id);const local=new Set();for(const p of match.players){if(local.has(p.id))throw Error("duplicate player");local.add(p.id);let out=players.get(p.id);if(!out){out={id:p.id,name:p.name,appearances:0,starts:0,minutes:0,goals:0,assists:0};players.set(p.id,out)}out.appearances++;out.starts+=p.started?1:0;for(const k of ["minutes","goals","assists"])out[k]=out[k]===null||p[k]===null?null:out[k]+p[k]}}const complete=seen.size===wanted.size&&wanted.size>0;return {complete,expectedMatches:wanted.size,coveredMatches:seen.size,players:[...players.values()].map(p=>complete?p:{...p,appearances:null,starts:null,minutes:null,goals:null,assists:null})}}

function selfTest(){const assert=(ok)=>{if(!ok)throw Error("self test failed")};const mustThrow=(fn)=>{let hit=false;try{fn()}catch{hit=true}assert(hit)};const f={id:"m_a",status:"finished",home_team:{id:"t_a"},away_team:{id:"t_b"}};const starters=Array.from({length:11},(_,i)=>({player_id:"p_"+i,name:"Player "+i}));const lineup={match_id:f.id,home_team:f.home_team,home:{confirmed:true,starters,subs:[{player_id:"p_sub",name:"Unused"}]}};const rows=starters.map(p=>({team_id:"t_a",player:{id:p.player_id},stats:{top_stats:[{key:"minutesPlayed",type:"integer",value:90},{key:"goals",type:"integer",value:0}]}}));const a=normalizeMatch(f,lineup,rows,"t_a");assert(a.players.length===11);assert(a.players[0].minutes===90&&a.players[0].goals===0&&a.players[0].assists===null);assert(aggregate(["m_a"],[a]).players[0].appearances===1);assert(aggregate(["m_a","m_b"],[a]).players[0].appearances===null);mustThrow(()=>aggregate(["m_a"],[a,a]));mustThrow(()=>normalizeMatch(f,lineup,rows.slice(1),"t_a"));mustThrow(()=>normalizeMatch(f,{...lineup,home:{...lineup.home,confirmed:false}},rows,"t_a"));mustThrow(()=>normalizeMatch(f,lineup,[...rows,rows[0]],"t_a"));assert(metric([{key:"goals",type:"integer",value:1},{key:"goals",type:"integer",value:2}],["goals"],20)===null);return 9}
export { metric, normalizeMatch, aggregate, selfTest };

async function run(){
  if(process.argv.includes("--self-test")){console.log(selfTest()+" synthetic checks passed");return;}
  const token=process.env.PITCHAPI_KEY;
  if(!token)throw Error("PITCHAPI_KEY must be configured locally; never paste it into source or chat");
  const season=process.argv[2];
  if(!/^\d{4}\/\d{4}$/.test(season??"")||Number(season.slice(5))!==Number(season.slice(0,4))+1)throw Error("Usage: node scripts/pitch-season-stats.mjs YYYY/YYYY [private-output.json]");
  async function get(path){
    const res=await fetch("https://api.pitchapi.dev/v1"+path,{headers:{"X-API-KEY":token,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(15000)});
    if(!res.ok)throw Error("provider HTTP "+res.status);
    const body=await res.json();if(body.error||body.data==null)throw Error("invalid provider envelope");return body.data;
  }
  const catalog=await get("/leagues");
  const leagues=Array.isArray(catalog)?catalog:catalog?.leagues;
  if(!Array.isArray(leagues))throw Error("invalid league catalog");
  const matches=leagues.filter(l=>key(l?.name)==="seriea"&&["it","ita"].includes(key(l.country_code))&&id(l.id,"l_"));
  if(matches.length!==1)throw Error("ambiguous Italian Serie A league");
  const listing=await get("/leagues/"+matches[0].id+"/matches?season="+encodeURIComponent(season)+"&status=played");
  if(listing?.league?.id!==matches[0].id||listing?.league?.season!==season||!Array.isArray(listing.matches))throw Error("league season mismatch");
  const isComo=t=>["como","como1907","calciocomo","calciocomo1907","comocalcio","comocalcio1907","comofc"].includes(key(t?.name));
  const clubIds=new Set(listing.matches.flatMap(m=>[m?.home_team,m?.away_team]).filter(isComo).map(t=>t.id));
  if(clubIds.size!==1)throw Error("Como identity unresolved");
  const teamId=[...clubIds][0];if(!id(teamId,"t_"))throw Error("invalid Como ID");
  const clubFixtures=listing.matches.filter(m=>m?.home_team?.id===teamId||m?.away_team?.id===teamId);
  const finished=clubFixtures.filter(m=>m.status==="finished");
  if(!finished.length||finished.length>38||finished.some(m=>!id(m.id,"m_"))||new Set(finished.map(m=>m.id)).size!==finished.length)throw Error("invalid fixture list");
  const ledger=[],failed=[];
  for(const match of finished){
    try{
      const lineup=await get("/matches/"+match.id+"/lineups");
      const rows=await get("/matches/"+match.id+"/players");
      ledger.push(normalizeMatch(match,lineup,rows,teamId));
    }catch{failed.push(match.id)}
  }
  const result=aggregate(finished.map(m=>m.id),ledger);
  const candidate={schema:1,provider:"PitchAPI",competition:"Serie A",season,teamId,checkedAt:new Date().toISOString(),coverageBasis:"provider fixture list only; independent reconciliation required",failedMatches:failed,...result};
  console.log(JSON.stringify({season,expectedMatches:result.expectedMatches,coveredMatches:result.coveredMatches,players:result.players.length,missingMinutes:result.players.filter(p=>p.minutes===null).length,missingGoals:result.players.filter(p=>p.goals===null).length,missingAssists:result.players.filter(p=>p.assists===null).length,independentVerificationRequired:true},null,2));
  if(process.argv[3])await writeFile(process.argv[3],JSON.stringify(candidate,null,2)+"\n",{flag:"wx",mode:0o600});
  if(!result.complete)process.exitCode=2;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run().catch(e=>{console.error(e.message);process.exitCode=1;});
