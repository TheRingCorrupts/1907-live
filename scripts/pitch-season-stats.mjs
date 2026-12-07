// 1907 Live 0.4.7 — private Serie A season stats verification, not a publication job.
import { readFile, writeFile, rename, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
function key(s){return String(s??"").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]/g,"")}

function id(v,p){return typeof v==="string"&&v.startsWith(p)&&/^[a-zA-Z0-9_-]{3,100}$/.test(v)}

function metric(stats,keys,max,decimal=false){
  const values=[];let invalid=false;
  function visit(v,depth){
    if(!v||typeof v!=="object"||depth>8)return;
    if(Array.isArray(v)){for(const x of v)visit(x,depth+1);return;}
    if(keys.includes(key(v.key))){
      const s=v.stat??v;
      if(["integer","double"].includes(s.type)&&typeof s.value==="number"&&Number.isFinite(s.value)&&s.value>=0&&s.value<=max&&(decimal||Number.isInteger(s.value)))values.push(s.value);
      else invalid=true;
      return;
    }
    for(const x of Object.values(v))visit(x,depth+1);
  }
  visit(stats,0);
  return !invalid&&values.length&&values.every(v=>v===values[0])?values[0]:null;
}

const competitions=Object.freeze({
  SA:{name:"Serie A",worker:"serie-a",catalog:l=>key(l?.name)==="seriea"&&["it","ita"].includes(key(l.country_code))},
  CL:{name:"Champions League",worker:"champions-league",catalog:l=>key(l?.name)==="championsleague"}
});
function coachRecord(fixture,sheet,teamId){
  const raw=typeof sheet.coach==="string"?sheet.coach:sheet.coach?.name;
  const name=typeof raw==="string"?raw.trim():null;
  const home=fixture.home_team?.id===teamId;
  const scored=home?fixture.score_home:fixture.score_away, conceded=home?fixture.score_away:fixture.score_home;
  if(!name||name.length>120||!/[\p{L}]/u.test(name)||![scored,conceded].every(v=>Number.isInteger(v)&&v>=0))return null;
  return {name,goalsFor:scored,goalsAgainst:conceded,formation:typeof sheet.formation==="string"&&/^\d(?:-\d){1,4}$/.test(sheet.formation)?sheet.formation:null};
}
function coachTotals(ledger,competition,complete){
  if(!complete)return {coverageStatus:"partial",attributedMatches:0,coaches:[]};
  const coaches=new Map();let attributedMatches=0;
  for(const match of ledger){
    const c=match.coach;if(!c)continue;
    const normalized=key(c.name);
    const k=["cescfabregas","francescfabregas","francescfabregassoler","cescfabregassoler"].includes(normalized)?"cescfabregas":normalized;let out=coaches.get(k);
    if(!out){out={name:k==="cescfabregas"?"Cesc Fàbregas":c.name,matches:0,wins:0,draws:0,losses:0,goalsFor:0,goalsAgainst:0,cleanSheets:0,formations:{}};coaches.set(k,out);}
    attributedMatches++;out.matches++;out.wins+=Number(c.goalsFor>c.goalsAgainst);out.draws+=Number(c.goalsFor===c.goalsAgainst);out.losses+=Number(c.goalsFor<c.goalsAgainst);out.goalsFor+=c.goalsFor;out.goalsAgainst+=c.goalsAgainst;out.cleanSheets+=Number(c.goalsAgainst===0);
    if(c.formation)out.formations[c.formation]=(out.formations[c.formation]??0)+1;
  }
  return {coverageStatus:attributedMatches===ledger.length?"complete":"partial",attributedMatches,coaches:[...coaches.values()].map(c=>({...c,winRate:Math.round(1000*c.wins/c.matches)/10,pointsPerGame:competition==="SA"?Math.round(100*(3*c.wins+c.draws)/c.matches)/100:null})),resultBasis:"match score, not penalty shootout advancement"};
}

function reconcileFixtures(pitch,reference,season,teamId,competition="SA"){
  const isComo=t=>["como","como1907","calciocomo","calciocomo1907","comocalcio","calciocomo1907","comofc"].some(n=>[t?.name,t?.shortName].map(key).includes(n));
  if(reference?.competition?.code!==competition||!Array.isArray(reference.matches))throw Error("independent fixtures unavailable");
  const year=Number(season.slice(0,4));const ref=reference.matches.filter(m=>m?.status==="FINISHED"&&(isComo(m.homeTeam)||isComo(m.awayTeam)));
  if(!ref.length||ref.some(m=>String(m.season?.startDate??"").slice(0,4)!==String(year)))throw Error("independent season mismatch");
  const signature=(date,home,h,a)=>{
    const t=Date.parse(date);
    if(!Number.isFinite(t)||!Number.isInteger(h)||h<0||!Number.isInteger(a)||a<0)throw Error("invalid completed fixture");
    return [new Date(t).toISOString().slice(0,10),home?"H":"A",h,a].join("|");
  };
  const expected=ref.map(m=>signature(m.utcDate,isComo(m.homeTeam),m.score?.fullTime?.home,m.score?.fullTime?.away));
  const actual=pitch.map(m=>signature(m.time_utc,m.home_team?.id===teamId,m.score_home,m.score_away));
  const matchKey=s=>s.split("|").slice(0,2).join("|");
  const expectedKeys=expected.map(matchKey),actualKeys=actual.map(matchKey);
  const duplicateFootballData=expectedKeys.length-new Set(expectedKeys).size;
  const duplicatePitchAPI=actualKeys.length-new Set(actualKeys).size;
  const missingInPitchAPI=expectedKeys.filter(x=>!actualKeys.includes(x));
  const missingInFootballData=actualKeys.filter(x=>!expectedKeys.includes(x));
  const scoreDisagreement=expected.filter(x=>actualKeys.includes(matchKey(x))&&!actual.includes(x)).map(matchKey);
  const matchedIds=pitch.filter((m,i)=>expected.includes(actual[i])).map(m=>m.id);
  const complete=!missingInPitchAPI.length&&!missingInFootballData.length;
  const result={complete,referenceCount:expected.length,pitchCount:actual.length,expectedCount:new Set([...expectedKeys,...actualKeys]).size,matchedCount:matchedIds.length,matchedIds,missingInPitchAPI,missingInFootballData};
  if(!complete||scoreDisagreement.length||duplicateFootballData||duplicatePitchAPI)console.log("FIXTURE_RECONCILIATION_DIAGNOSTIC "+JSON.stringify({footballDataCount:expected.length,pitchAPICount:actual.length,matchedCount:matchedIds.length,duplicateFootballData,duplicatePitchAPI,missingInPitchAPI,missingInFootballData,scoreDisagreement}));
  if(duplicateFootballData||duplicatePitchAPI||scoreDisagreement.length)throw Error("independent fixture conflict");
  if(!matchedIds.length)throw Error("no independently verified fixtures");
  return result;
}

function seasonResult(reconciliation,subset){
  const complete=reconciliation.complete&&subset.complete&&subset.coveredMatches===reconciliation.expectedCount;
  const participationVerified=complete&&subset.participationVerified;
  const metrics=["appearances","starts","minutes","goals","assists","averageRating","ratingSum","ratedMatches","xg","xa","saves","clearances","interceptions","touches","chancesCreated","cleanSheets"];
  const players=subset.players.map(p=>{
    if(participationVerified)return p;
    return {...p,...Object.fromEntries(metrics.map(k=>[k,null]))};
  });
  return {complete,participationVerified,unresolvedBench:subset.unresolvedBench,expectedMatches:reconciliation.expectedCount,coveredMatches:subset.coveredMatches,players,coverageStatus:complete?(participationVerified?"complete":"participation_unresolved"):"partial",fixtureCoverage:{referenceCount:reconciliation.referenceCount,pitchCount:reconciliation.pitchCount,matchedCount:reconciliation.matchedCount,missingInPitchAPI:reconciliation.missingInPitchAPI,missingInFootballData:reconciliation.missingInFootballData}};
}

function eventParticipants(timeline,fixture,teamId,starters,squad){
  if(timeline?.match_id!==fixture.id||!Array.isArray(timeline.events))throw Error("invalid substitution timeline");
  const played=new Set(starters);
  for(const e of timeline.events){
    if(key(e?.event_type)!=="substitution")continue;
    if(!id(e.team_id,"t_"))throw Error("unidentified substitution team");
    if(e.team_id!==teamId)continue;
    const incoming=e.sub_in_player?.id;
    const outgoing=e.player?.id;
    if(!id(incoming,"p_")||!id(outgoing,"p_")||incoming===outgoing||!squad.has(incoming)||!squad.has(outgoing)||starters.has(incoming))throw Error("invalid substitution identities");
    played.add(incoming);played.add(outgoing);
  }
  return played;
}

function normalizeMatch(fixture,lineup,rows,teamId,timeline=null){
  if(!id(fixture?.id,"m_")||fixture.status!=="finished"||!id(teamId,"t_"))throw Error("invalid fixture");
  const side=fixture.home_team?.id===teamId?"home":fixture.away_team?.id===teamId?"away":null;
  if(!side||lineup?.match_id!==fixture.id||lineup?.[side+"_team"]?.id!==teamId)throw Error("lineup identity mismatch");
  const sheet=lineup[side];
  if(sheet?.confirmed!==true||!Array.isArray(sheet.starters)||sheet.starters.length!==11||!Array.isArray(sheet.subs)||!Array.isArray(rows))throw Error("missing confirmed match data");
  const squad=[...sheet.starters,...sheet.subs],ids=squad.map(p=>p?.player_id);
  if(ids.some(p=>!id(p,"p_"))||new Set(ids).size!==ids.length)throw Error("invalid lineup identities");
  const starts=new Set(ids.slice(0,11)),names=new Map(squad.map(p=>[p.player_id,p.name])),seen=new Set(),players=[];
  const participants=timeline===null?null:eventParticipants(timeline,fixture,teamId,starts,new Set(ids));
  for(const row of rows){
    if(!row||!id(row.team_id,"t_"))throw Error("invalid stats row");
    if(row.team_id!==teamId)continue;
    const pid=row.player?.id;
    if(!id(pid,"p_")||!names.has(pid)||seen.has(pid))throw Error("unexpected or duplicate player");
    seen.add(pid);
    const minutes=metric(row.stats,["minutesplayed","minutes"],150);
    const started=starts.has(pid);
    if(participants){
      if(!participants.has(pid)){if(minutes>0)throw Error("substitution and minutes disagree");continue;}
    }else if(!started&&(minutes===null||minutes===0))continue;
    if(started&&minutes===0)throw Error("zero-minute starter");
    players.push({id:pid,name:names.get(pid),started,minutes,goals:metric(row.stats,["goals"],20),assists:metric(row.stats,["assists"],20),rating:metric(row.stats,["rating","ratingtitle"],10,true),xg:metric(row.stats,["expectedgoals"],20,true),xa:metric(row.stats,["expectedassists"],20,true),saves:metric(row.stats,["saves"],50),clearances:metric(row.stats,["clearances"],100),interceptions:metric(row.stats,["interceptions"],100),touches:metric(row.stats,["touches"],300),chancesCreated:metric(row.stats,["chancescreated"],50)});
  }
  if([...starts].some(p=>!seen.has(p)))throw Error("missing starter stats");
  if(participants&&[...participants].some(p=>!players.some(x=>x.id===p)))throw Error("missing substitute participation");
  // Finished lineups mark players who took part; unknown bench statuses do not prove an appearance.
  const playedStatuses=new Set(["on_pitch","subbed_off","sent_off"]);
  if(sheet.subs.some(p=>playedStatuses.has(p.status)&&!players.some(x=>x.id===p.player_id)))throw Error("missing substitute participation");
  return {id:fixture.id,goalsAgainst:matchGoalsAgainst(fixture,teamId),coach:coachRecord(fixture,sheet,teamId),players,unresolvedBench:participants?0:rows.filter(r=>r?.team_id===teamId&&!starts.has(r.player?.id)&&metric(r.stats,["minutesplayed","minutes"],150)===null&&!sheet.subs.some(p=>p.player_id===r.player?.id&&p.status==="bench")).length};
}

// Individual clean sheet definition: a player appears for at least 60 minutes
// in a completed match in which Como concedes no goals. This does not claim
// goals conceded only while a substituted player was on the pitch.
function matchGoalsAgainst(fixture,teamId){
  const score=fixture?.home_team?.id===teamId?fixture.score_away:fixture?.away_team?.id===teamId?fixture.score_home:null;
  return Number.isInteger(score)&&score>=0?score:null;
}
function playerCleanSheet(minutes,goalsAgainst){
  if(!Number.isInteger(minutes)||minutes<0||!Number.isInteger(goalsAgainst)||goalsAgainst<0)return null;
  return minutes>=60&&goalsAgainst===0?1:0;
}
function aggregate(expected,ledger){
  const wanted=new Set(expected);if(wanted.size!==expected.length)throw Error("duplicate expected match");
  const seen=new Set(),players=new Map();
  const sums=["minutes","goals","assists","xg","xa","saves","clearances","interceptions","touches","chancesCreated","cleanSheets"];
  for(const match of ledger){
    if(!wanted.has(match.id)||seen.has(match.id))throw Error("unexpected or duplicate match");
    seen.add(match.id);const local=new Set();
    for(const p of match.players){
      if(local.has(p.id))throw Error("duplicate player");local.add(p.id);
      let out=players.get(p.id);
      if(!out){out={id:p.id,name:p.name,appearances:0,starts:0,ratingSum:0,ratedMatches:0,...Object.fromEntries(sums.map(k=>[k,0]))};players.set(p.id,out);}
      out.appearances++;out.starts+=p.started?1:0;
      for(const k of sums){const v=k==="cleanSheets"?playerCleanSheet(p.minutes,match.goalsAgainst):p[k];out[k]=out[k]===null||v==null?null:out[k]+v;}
      if(p.rating!=null){out.ratingSum+=p.rating;out.ratedMatches++;}
    }
  }
  const complete=seen.size===wanted.size&&wanted.size>0;
  const unresolvedBench=ledger.reduce((n,m)=>n+(m.unresolvedBench??0),0);
  const participationVerified=complete&&unresolvedBench===0;
  const result=[...players.values()].map(({ratingSum,...p})=>{
    const averageRating=p.ratedMatches?Math.round(ratingSum/p.ratedMatches*100)/100:null;
    const totals=Object.fromEntries(sums.map(k=>[k,participationVerified&&p[k]!=null?Math.round(p[k]*100)/100:null]));
    return {...p,ratingSum:participationVerified?ratingSum:null,...totals,appearances:participationVerified?p.appearances:null,starts:complete?p.starts:null,averageRating:participationVerified?averageRating:null};
  });
  return {complete,participationVerified,unresolvedBench,expectedMatches:wanted.size,coveredMatches:seen.size,players:result};
}

function rosterCandidates(players,roster){
  if(!Array.isArray(roster?.men))throw Error("invalid roster");
  const matches=[],used=new Set();
  for(const entry of roster.men){
    const name=key(entry?.name);
    const candidates=players.filter(p=>name&&key(p.name)===name);
    if(candidates.length!==1||roster.men.filter(x=>key(x?.name)===name).length!==1||used.has(candidates[0].id))continue;
    used.add(candidates[0].id);
    matches.push({rosterName:entry.name,playerId:candidates[0].id,birthDate:entry.profile?.birthDate??null,identityStatus:"candidate_exact_name"});
  }
  return {matches,rosterCount:roster.men.length,matchedCount:matches.length,unmatchedRoster:roster.men.length-matches.length,unmatchedPlayed:players.length-matches.length};
}

const verifiedNameAliases=Object.freeze({nicolaspaz:["nicopaz"],kaikibruno:["kaiki"]});
function referenceCandidates(players,roster,references){
  const shirt=v=>typeof v==="number"&&Number.isInteger(v)&&v>=1&&v<=99?v:typeof v==="string"&&/^[1-9]\d?$/.test(v)?Number(v):null;
  const byId=new Map(),duplicates=new Set();
  for(const p of references){
    if(!id(p?.id,"p_")||typeof p.name!=="string"||!p.name.trim())continue;
    if(byId.has(p.id))duplicates.add(p.id);
    byId.set(p.id,p);
  }
  const matches=[];
  const plausible=[];
  for(const entry of roster.men){
    const normalized=key(entry.name),number=shirt(entry.number);
    if(!normalized||number===null||roster.men.filter(x=>key(x.name)===normalized).length!==1)continue;
    for(const player of players){
      const p=byId.get(player.id);
      if(!p||duplicates.has(player.id))continue;
      const accepted=[normalized,...(verifiedNameAliases[normalized]??[])];
      if(!accepted.includes(key(p.name))&&!accepted.includes(key(player.name)))continue;
      // Explicit aliases still require an unambiguous provider ID and matching shirt number.
      const providerNumber=shirt(p.shirt_number??p.number);
      if(providerNumber!==number)continue;
      plausible.push({rosterName:entry.name,playerId:player.id,birthDate:entry.profile?.birthDate??null,identityStatus:"candidate_reference_name_and_number"});
    }
  }
  for(const p of plausible)if(plausible.filter(x=>x.rosterName===p.rosterName).length===1&&plausible.filter(x=>x.playerId===p.playerId).length===1)matches.push(p);
  return {matches,referenceCount:byId.size,matchedCount:matches.length,unmatchedRoster:roster.men.filter(x=>!matches.some(p=>p.rosterName===x.name)).map(p=>p.name),unmatchedPlayed:players.length-matches.length};
}

function scorerCheck(players,roster,reference,season){
  const summary={status:"checked",matched:0,goalsCompared:0,goalsAgree:0,assistsCompared:0,assistsAgree:0,unmatched:0,disputedMetrics:[]};
  if(reference?.competition?.code!=="SA"||String(reference?.season?.startDate??"").slice(0,4)!==season.slice(0,4)||!Array.isArray(reference.scorers))return {...summary,status:"unavailable"};
  for(const row of reference.scorers){
    const teamNames=[row.team?.name,row.team?.shortName].map(key);
    if(!teamNames.some(n=>["como","como1907","calciocomo","calciocomo1907","comocalcio","comocalcio1907","comofc"].includes(n)))continue;
    const name=key(row.player?.name);
    const mapping=roster.matches.filter(p=>key(p.rosterName)===name&&p.birthDate&&p.birthDate===row.player?.dateOfBirth);
    const candidate=mapping.length===1?players.find(p=>p.id===mapping[0].playerId):null;
    if(!candidate){summary.unmatched++;continue;}
    summary.matched++;
    for(const field of ["goals","assists"]){
      if(Number.isInteger(row[field])&&row[field]>=0&&Number.isInteger(candidate[field])){
        summary[field+"Compared"]++;
        if(candidate[field]===row[field])summary[field+"Agree"]++;
        else {summary.disputedMetrics.push({playerId:candidate.id,field});console.log("METRIC_DISAGREEMENT "+JSON.stringify({name:mapping[0].rosterName,field}));}
      }
    }
  }
  return summary;
}

function ledgerSignature(fixture,teamId){
  if(!id(fixture?.id,"m_")||fixture.status!=="finished"||!id(fixture.home_team?.id,"t_")||!id(fixture.away_team?.id,"t_")||fixture.home_team.id===fixture.away_team.id||![fixture.home_team.id,fixture.away_team.id].includes(teamId)||!Number.isFinite(Date.parse(fixture.time_utc))||![fixture.score_home,fixture.score_away].every(v=>Number.isInteger(v)&&v>=0))throw Error("invalid ledger fixture");
  return [fixture.id,new Date(fixture.time_utc).toISOString(),fixture.home_team.id,fixture.away_team.id,fixture.score_home,fixture.score_away].join("|");
}

function emptyLedger(season,teamId,competition="Serie A"){return {schema:3,provider:"PitchAPI",competition,season,teamId,entries:[]};}

function validateLedger(state,season,teamId,competition="Serie A"){
  if(state?.schema!==3||state.provider!=="PitchAPI"||state.competition!==competition||state.season!==season||state.teamId!==teamId||!Array.isArray(state.entries)||state.entries.length>38)throw Error("invalid private ledger");
  const seen=new Set(),dates=new Set();
  const bounds={minutes:150,goals:20,assists:20,rating:10,xg:20,xa:20,saves:50,clearances:100,interceptions:100,touches:300,chancesCreated:50};
  for(const entry of state.entries){
    const fixture=entry?.fixture, match=entry?.match;
    if(entry?.signature!==ledgerSignature(fixture,teamId)||match?.id!==fixture.id||seen.has(fixture.id)||dates.has(fixture.time_utc.slice(0,10))||!Number.isFinite(Date.parse(entry.verifiedAt))||Date.parse(entry.verifiedAt)<Date.parse(fixture.time_utc)||match.unresolvedBench!==0||!Array.isArray(match.players)||match.players.length<11||match.players.length>16||match.players.filter(p=>p?.started===true).length!==11)throw Error("invalid ledger entry");
    if(match.goalsAgainst!==undefined&&match.goalsAgainst!==matchGoalsAgainst(fixture,teamId))throw Error("invalid ledger score");
    seen.add(fixture.id);dates.add(fixture.time_utc.slice(0,10));
    const players=new Set();
    for(const p of match.players){
      if(!id(p?.id,"p_")||players.has(p.id)||typeof p.name!=="string"||!p.name.trim()||typeof p.started!=="boolean")throw Error("invalid ledger player");
      players.add(p.id);
      for(const [k,max] of Object.entries(bounds)){
        const v=p[k];if(v!==null&&(typeof v!=="number"||!Number.isFinite(v)||v<0||v>max||(!["rating","xg","xa"].includes(k)&&!Number.isInteger(v))))throw Error("invalid ledger metric");
      }
      if(p.started&&p.minutes===0)throw Error("invalid ledger minutes");
    }
  }
  return state;
}

function ledgerPlan(state,fixtures,teamId,now,force=false){
  const existing=new Map(state.entries.map(e=>[e.fixture.id,e]));
  const reusable=new Map();
  for(const f of fixtures){
    const e=existing.get(f.id);
    // Refresh recent results, incomplete core metrics and older snapshots periodically.
    if(!force&&e&&e.signature===ledgerSignature(f,teamId)&&now-Date.parse(f.time_utc)>48*3600000&&now-Date.parse(e.verifiedAt)>=0&&now-Date.parse(e.verifiedAt)<30*86400000&&e.match.players.every(p=>p.minutes!==null))reusable.set(f.id,{...e.match,goalsAgainst:matchGoalsAgainst(f,teamId)});
  }
  return {reusable,fetch:fixtures.filter(f=>!reusable.has(f.id))};
}

function ledgerUpsert(state,fixture,match,teamId,now){
  const entry={fixture:{id:fixture.id,status:fixture.status,time_utc:fixture.time_utc,home_team:{id:fixture.home_team.id},away_team:{id:fixture.away_team.id},score_home:fixture.score_home,score_away:fixture.score_away},signature:ledgerSignature(fixture,teamId),verifiedAt:new Date(now).toISOString(),match};
  const next={...state,entries:[...state.entries.filter(e=>e.fixture.id!==fixture.id),entry]};
  return validateLedger(next,state.season,teamId,state.competition);
}

function ledgerCoverageGuard(reconciliation,state,finished,teamId){
  const currentIds=new Set(finished.map(f=>f.id));
  const historicalMissing=state.entries.filter(e=>!currentIds.has(e.fixture.id));
  // Never claim complete totals if a previously verified fixture disappears from both feeds.
  const currentKeys=new Set(finished.map(f=>new Date(f.time_utc).toISOString().slice(0,10)+"|"+(f.home_team.id===teamId?"H":"A")));
  const missingKeys=new Set(historicalMissing.map(e=>new Date(e.fixture.time_utc).toISOString().slice(0,10)+"|"+(e.fixture.home_team.id===teamId?"H":"A")));
  const extra=[...missingKeys].filter(k=>!currentKeys.has(k)&&!reconciliation.missingInPitchAPI.includes(k));
  return {...reconciliation,complete:reconciliation.complete&&historicalMissing.length===0,expectedCount:reconciliation.expectedCount+extra.length,historicalMissing:historicalMissing.length};
}

function selfTest(){const assert=(ok)=>{if(!ok)throw Error("self test failed")};assert(playerCleanSheet(90,0)===1);assert(playerCleanSheet(60,0)===1);assert(playerCleanSheet(59,0)===0);assert(playerCleanSheet(90,1)===0);assert(playerCleanSheet(null,0)===null);assert(playerCleanSheet(90,null)===null);const mustThrow=(fn)=>{let hit=false;try{fn()}catch{hit=true}assert(hit)};const f={id:"m_a",status:"finished",home_team:{id:"t_a"},away_team:{id:"t_b"}};const starters=Array.from({length:11},(_,i)=>({player_id:"p_"+i,name:"Player "+i}));const lineup={match_id:f.id,home_team:f.home_team,home:{confirmed:true,starters,subs:[{player_id:"p_sub",name:"Unused"}]}};const rows=starters.map(p=>({team_id:"t_a",player:{id:p.player_id},stats:{top_stats:[{key:"minutesPlayed",type:"integer",value:90},{key:"goals",type:"integer",value:0}]}}));const a=normalizeMatch(f,lineup,rows,"t_a");assert(a.players.length===11);assert(a.players[0].minutes===90&&a.players[0].goals===0&&a.players[0].assists===null);assert(aggregate(["m_a"],[a]).players[0].appearances===1);assert(aggregate(["m_a","m_b"],[a]).players[0].appearances===null);mustThrow(()=>aggregate(["m_a"],[a,a]));mustThrow(()=>normalizeMatch(f,lineup,rows.slice(1),"t_a"));mustThrow(()=>normalizeMatch(f,{...lineup,home:{...lineup.home,confirmed:false}},rows,"t_a"));mustThrow(()=>normalizeMatch(f,lineup,[...rows,rows[0]],"t_a"));assert(metric([{key:"goals",type:"integer",value:1},{key:"goals",type:"integer",value:2}],["goals"],20)===null);const fixture={...f,time_utc:"2026-12-05T14:00:00Z",score_home:2,score_away:1};const reference={competition:{code:"SA"},matches:[{status:"FINISHED",season:{startDate:"2026-08-23"},utcDate:fixture.time_utc,homeTeam:{name:"Como 1907"},awayTeam:{name:"Monza"},score:{fullTime:{home:2,away:1}}}]};assert(reconcileFixtures([fixture],reference,"2026/2027","t_a").matchedCount===1);mustThrow(()=>reconcileFixtures([],reference,"2026/2027","t_a"));mustThrow(()=>reconcileFixtures([{...fixture,score_home:3}],reference,"2026/2027","t_a"));assert(metric([{key:"top_stats",stats:{"Minutes played":{key:"minutes_played",stat:{type:"integer",value:87}}}}],["minutesplayed"],150)===87);assert(metric([{key:"rating_title",stat:{type:"double",value:7.6}}],["ratingtitle"],10,true)===7.6);assert(metric([{key:"goals",stat:{type:"integer",value:0}}],["goals"],20)===0);assert(metric([{key:"goals",stat:{type:"integer",value:"0"}}],["goals"],20)===null);const unused={team_id:"t_a",player:{id:"p_sub"},stats:[]};const sheetWithBench={...lineup,home:{...lineup.home,subs:[{player_id:"p_sub",name:"Unused",status:"bench"}]}};const b=normalizeMatch(f,sheetWithBench,[...rows,unused],"t_a");assert(b.players.length===11&&b.unresolvedBench===0);const sub={...unused,stats:[{key:"minutes_played",stat:{type:"integer",value:15}}]};assert(normalizeMatch(f,lineup,[...rows,sub],"t_a").players.length===12);assert(aggregate(["m_a"],[{...a,unresolvedBench:1}]).players[0].appearances===null);const timeline={match_id:f.id,events:[{event_type:"substitution",team_id:"t_a",player:{id:"p_0"},sub_in_player:{id:"p_sub"}}]};const played=normalizeMatch(f,lineup,[...rows,sub], "t_a",timeline);assert(played.players.length===12&&played.unresolvedBench===0);assert(normalizeMatch(f,lineup,[...rows,unused],"t_a",{match_id:f.id,events:[]}).unresolvedBench===0);mustThrow(()=>normalizeMatch(f,lineup,[...rows,sub],"t_a",{match_id:f.id,events:[]}));mustThrow(()=>normalizeMatch(f,lineup,rows,"t_a",timeline));const late={...unused,stats:[{key:"minutes_played",stat:{type:"integer",value:0}}]};assert(normalizeMatch(f,lineup,[...rows,late],"t_a",timeline).players.length===12);mustThrow(()=>normalizeMatch(f,lineup,[...rows,sub],"t_a",{...timeline,match_id:"m_other"}));const roster={men:[{name:"Player 0",profile:{birthDate:"2000-01-01"}},{name:"Unplayed"}]};const candidatePlayers=[{id:"p_0",name:"Player 0",goals:2,assists:1}];const mapping=rosterCandidates(candidatePlayers,roster);assert(mapping.matchedCount===1&&mapping.unmatchedRoster===1);assert(rosterCandidates([...candidatePlayers,{...candidatePlayers[0],id:"p_duplicate"}],roster).matchedCount===0);const scorer={competition:{code:"SA"},season:{startDate:"2026-08-23"},scorers:[{team:{name:"Como 1907"},player:{name:"Player 0",dateOfBirth:"2000-01-01"},goals:2,assists:0}]};const comparison=scorerCheck(candidatePlayers,mapping,scorer,"2026/2027");assert(comparison.goalsAgree===1&&comparison.assistsCompared===1&&comparison.assistsAgree===0);assert(scorerCheck(candidatePlayers,mapping,{...scorer,scorers:[{...scorer.scorers[0],player:{...scorer.scorers[0].player,dateOfBirth:"1999-01-01"}}]},"2026/2027").matched===0);const extraFixture={...fixture,id:"m_b",time_utc:"2026-12-06T14:00:00Z"};const partial=reconcileFixtures([fixture,extraFixture],reference,"2026/2027","t_a");assert(!partial.complete&&partial.matchedCount===1&&partial.expectedCount===2&&partial.missingInFootballData.length===1);const partialSeason=seasonResult(partial,aggregate(["m_a"],[a]));assert(partialSeason.coverageStatus==="partial"&&partialSeason.players[0].starts===null&&partialSeason.players[0].minutes===null&&partialSeason.coveredMatches===1);const reverse=reconcileFixtures([fixture],{...reference,matches:[...reference.matches,{...reference.matches[0],utcDate:extraFixture.time_utc}]},"2026/2027","t_a");assert(!reverse.complete&&reverse.missingInPitchAPI.length===1);mustThrow(()=>reconcileFixtures([fixture,{...fixture,id:"m_dup",score_home:3}],reference,"2026/2027","t_a"));const full=seasonResult(reconcileFixtures([fixture],reference,"2026/2027","t_a"),aggregate(["m_a"],[a]));assert(full.complete&&full.players[0].minutes===90);assert(!seasonResult(reconcileFixtures([fixture],reference,"2026/2027","t_a"),aggregate(["m_a"],[])).complete);const ledgerFixture={...fixture,home_team:{id:"t_a"},away_team:{id:"t_b"}};const now=Date.parse("2026-12-10T12:00:00Z");const empty=emptyLedger("2026/2027","t_a");const stored=ledgerUpsert(empty,ledgerFixture,{...a,goalsAgainst:1},"t_a",now-86400000);assert(stored.entries.length===1&&ledgerPlan(stored,[ledgerFixture],"t_a",now).reusable.size===1);assert(ledgerPlan(stored,[ledgerFixture],"t_a",now,true).fetch.length===1);assert(ledgerPlan(stored,[{...ledgerFixture,score_home:3}],"t_a",now).fetch.length===1);assert(ledgerPlan(stored,[ledgerFixture],"t_a",Date.parse("2026-12-06T15:00:00Z")).fetch.length===1);assert(ledgerUpsert(stored,ledgerFixture,{...a,goalsAgainst:1},"t_a",now).entries.length===1);mustThrow(()=>validateLedger(stored,"2025/2026","t_a"));mustThrow(()=>validateLedger({...stored,entries:[...stored.entries,...stored.entries]},"2026/2027","t_a"));assert(!ledgerCoverageGuard({complete:true,expectedCount:1,missingInPitchAPI:[]},stored,[],"t_a").complete);assert(ledgerCoverageGuard({complete:true,expectedCount:1,missingInPitchAPI:[]},stored,[ledgerFixture],"t_a").complete);assert(ledgerPlan(stored,[ledgerFixture],"t_a",now+31*86400000).fetch.length===1);const refRoster={men:[{name:"Player Zero",number:10,profile:{birthDate:"2000-01-01"}},{name:"Other",number:11}]};const profilePlayers=[{id:"p_0",name:"P. Zero"},{id:"p_1",name:"Other"}];const profiles=[{id:"p_0",name:"Player Zero",shirt_number:"10"},{id:"p_1",name:"Other",shirt_number:12}];const profileMatch=referenceCandidates(profilePlayers,refRoster,profiles);assert(profileMatch.matchedCount===1&&profileMatch.matches[0].playerId==="p_0");assert(profileMatch.unmatchedRoster[0]==="Other");assert(referenceCandidates(profilePlayers,refRoster,[...profiles,profiles[0]]).matchedCount===0);assert(referenceCandidates(profilePlayers,refRoster,[{id:"p_0",name:"Someone Else",shirt_number:10}]).matchedCount===0);assert(referenceCandidates(profilePlayers,refRoster,[{id:"p_0",name:"Player Zero",shirt_number:null}]).matchedCount===0);const coach=coachRecord(ledgerFixture,{coach:"Cesc Fàbregas",formation:"4-2-3-1"},"t_a");assert(coach.goalsFor===2&&coach.goalsAgainst===1);const coaches=coachTotals([{coach},{coach:{...coach,goalsFor:0,goalsAgainst:0}}],"SA",true);assert(coaches.coaches[0].matches===2&&coaches.coaches[0].pointsPerGame===2&&coaches.coaches[0].cleanSheets===1);assert(coachTotals([{coach}],"CL",true).coaches[0].pointsPerGame===null);assert(coachTotals([{coach},{}],"SA",true).coverageStatus==="partial");assert(coachRecord(ledgerFixture,{},"t_a")===null);assert(reconcileFixtures([fixture],{...reference,competition:{code:"CL"}},"2026/2027","t_a","CL").complete);mustThrow(()=>validateLedger(stored,"2026/2027","t_a","Champions League"));assert(coachRecord(ledgerFixture,{coach:{name:"Cesc Fàbregas"},formation:"4-3-3"},"t_a").name==="Cesc Fàbregas");assert(coachTotals([{coach},{coach:{...coach,name:"Francesc Fàbregas Soler"}}],"SA",true).coaches.length===1);const aliases=referenceCandidates([{id:"p_10",name:"Nico Paz"},{id:"p_16",name:"Kaiki"}],{men:[{name:"Nicolás Paz",number:10},{name:"Kaiki Bruno",number:16}]},[{id:"p_10",name:"Nico Paz",shirt_number:"10"},{id:"p_16",name:"Kaiki",shirt_number:"16"}]);assert(aliases.matchedCount===2);assert(referenceCandidates([{id:"p_10",name:"Nico Paz"}],{men:[{name:"Nicolás Paz",number:10}]},[{id:"p_10",name:"Nico Paz",shirt_number:"11"}]).matchedCount===0);return 67}
export { metric, normalizeMatch, aggregate, reconcileFixtures, selfTest , validateLedger, coachTotals };


function auditStats(rows,teamId,report) {
  const clean=s=>typeof s==="string"&&/^[A-Za-z][A-Za-z0-9_ -]{0,64}$/.test(s)?s:"other";
  const inc=(map,k)=>map[k]=(map[k]||0)+1;
  for(const row of rows.filter(r=>r?.team_id===teamId)){
    report.rows++;
    const stats=row.stats;
    inc(report.rootShapes,Array.isArray(stats)?"array":stats===null?"null":typeof stats);
    if(!stats||typeof stats!=="object")continue;
    for(const k of Object.keys(stats).slice(0,40))if(!Array.isArray(stats))inc(report.rootFields,clean(k));
    const perRow=new Set();
    function visit(v,depth,path){
      if(!v||typeof v!=="object"||depth>8)return;
      if(Array.isArray(v)){for(const x of v.slice(0,150))visit(x,depth+1,path+"[]");return;}
      if(typeof v.key==="string"){
        const s=v.stat??v;
        const descriptor=clean(v.key)+" / "+clean(s.type)+" / "+(s.value===null?"null":typeof s.value);
        perRow.add(descriptor);
      }
      if(depth<4)for(const k of Object.keys(v).slice(0,60)) {
        const val=v[k]; if(val===null||typeof val==="object")inc(report.structure,(path+"."+clean(k)).slice(0,180)+":"+ (Array.isArray(val)?"array":val===null?"null":"object"));
        else if(typeof val==="number")inc(report.numericFields,(path+"."+clean(k)).slice(0,180));
      }
      for(const [k,x] of Object.entries(v).slice(0,150))if(x&&typeof x==="object")visit(x,depth+1,path+"."+clean(k));
    }
    visit(stats,0,"stats");
    for(const descriptor of perRow)inc(report.metrics,descriptor);
  }
}
function compactCounts(obj,limit=120){return Object.fromEntries(Object.entries(obj).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,limit));}

async function run(){
  if(process.argv.includes("--self-test")){console.log(selfTest()+" synthetic checks passed");return;}
  const token=process.env.PITCHAPI_KEY;
  if(!token)throw Error("PITCHAPI_KEY must be configured locally; never paste it into source or chat");
  const season=process.argv[2];
  const competition=process.env.PITCH_COMPETITION??"SA";
  if(!Object.hasOwn(competitions,competition))throw Error("unsupported competition");
  const config=competitions[competition];
  if(!/^\d{4}\/\d{4}$/.test(season??"")||Number(season.slice(5))!==Number(season.slice(0,4))+1)throw Error("Usage: node scripts/pitch-season-stats.mjs YYYY/YYYY [private-output.json]");
  async function get(path){
    const res=await fetch("https://api.pitchapi.dev/v1"+path,{headers:{"X-API-KEY":token,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(15000)});
    if(!res.ok){const e=Error("provider HTTP "+res.status);e.status=res.status;throw e;}
    const body=await res.json();if(body.error||body.data==null)throw Error("invalid provider envelope");return body.data;
  }
  const catalog=await get("/leagues");
  const leagues=Array.isArray(catalog)?catalog:catalog?.leagues;
  if(!Array.isArray(leagues))throw Error("invalid league catalog");
  const matches=leagues.filter(l=>config.catalog(l)&&id(l.id,"l_"));
  if(matches.length!==1)throw Error("ambiguous requested league");
  const listing=await get("/leagues/"+matches[0].id+"/matches?season="+encodeURIComponent(season)+"&status=played");
  if(listing?.league?.id!==matches[0].id||listing?.league?.season!==season||!Array.isArray(listing.matches))throw Error("league season mismatch");
  const isComo=t=>["como","como1907","calciocomo","calciocomo1907","comocalcio","comocalcio1907","comofc"].includes(key(t?.name));
  const clubIds=new Set(listing.matches.flatMap(m=>[m?.home_team,m?.away_team]).filter(isComo).map(t=>t.id));
  if(clubIds.size!==1)throw Error("Como identity unresolved");
  const teamId=[...clubIds][0];if(!id(teamId,"t_"))throw Error("invalid Como ID");
  const clubFixtures=listing.matches.filter(m=>m?.home_team?.id===teamId||m?.away_team?.id===teamId);
  const finished=clubFixtures.filter(m=>m.status==="finished");
  if(!finished.length||finished.length>38||finished.some(m=>!id(m.id,"m_"))||new Set(finished.map(m=>m.id)).size!==finished.length)throw Error("invalid fixture list");
  const independentToken=process.env.FOOTBALL_DATA_TOKEN;
  const referenceURL=independentToken?"https://api.football-data.org/v4/competitions/"+competition+"/matches?season="+season.slice(0,4):"https://1907-live-api.ekowasamoa.workers.dev/"+config.worker+"/matches";
  console.log("REFERENCE_SOURCE "+(independentToken?"football-data.org direct":"existing Worker cache"));
  async function readReference(){
    const response=await fetch(referenceURL,{headers:independentToken?{"X-Auth-Token":independentToken,Accept:"application/json","Cache-Control":"no-cache"}:{Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw Error("independent football data HTTP "+response.status);
    return reconcileFixtures(finished,await response.json(),season,teamId,competition);
  }
  let reconciliation=await readReference();
  if(!reconciliation.complete&&independentToken){
    // Bounded retry only when a response is incomplete. Never merge inconsistent scores.
    for(let i=0;i<2&&!reconciliation.complete;i++){
      await new Promise(resolve=>setTimeout(resolve,1500));
      const retry=await readReference();
      if(retry.complete||retry.matchedCount>reconciliation.matchedCount)reconciliation=retry;
    }
  }
  const ledgerPath=process.env.PITCH_PRIVATE_LEDGER_PATH;
  let privateLedger=emptyLedger(season,teamId,config.name);
  if(ledgerPath){
    try{privateLedger=validateLedger(JSON.parse(await readFile(ledgerPath,"utf8")),season,teamId,config.name);}
    catch(e){if(e.code!=="ENOENT")throw Error("private ledger invalid or unreadable; refusing to overwrite");}
    reconciliation=ledgerCoverageGuard(reconciliation,privateLedger,finished,teamId);
  }
  const referenceCount=reconciliation.referenceCount;
  const verifiedFixtures=finished.filter(m=>reconciliation.matchedIds.includes(m.id));
  const plan=ledgerPlan(privateLedger,verifiedFixtures,teamId,Date.now(),process.env.PITCH_FORCE_REFRESH==="true");
  const ledger=[...plan.reusable.values()],failed=[];
  console.log("INCREMENTAL_PLAN "+JSON.stringify({cachedMatches:plan.reusable.size,matchesToFetch:plan.fetch.length,privatePersistenceEnabled:!!ledgerPath,historicalMissing:reconciliation.historicalMissing??0}));
  const audit={rows:0,rootShapes:Object.create(null),rootFields:Object.create(null),metrics:Object.create(null),structure:Object.create(null),numericFields:Object.create(null)};
  for(const match of plan.fetch){
    try{
      const lineup=await get("/matches/"+match.id+"/lineups");
      const rows=await get("/matches/"+match.id+"/players");
      const timeline=await get("/matches/"+match.id+"/events");
      if(Array.isArray(rows))auditStats(rows,teamId,audit);
      const normalized=normalizeMatch(match,lineup,rows,teamId,timeline);
      if(ledgerPath)privateLedger=ledgerUpsert(privateLedger,match,normalized,teamId,Date.now());
      ledger.push(normalized);
    }catch(e){if([401,403,429].includes(e.status))throw e;failed.push(match.id);const reason=String(e?.message??"");console.log("MATCH_VALIDATION_FAILURE "+JSON.stringify({date:String(match.time_utc).slice(0,10),reason:/^(provider HTTP \d{3}|invalid fixture|lineup identity mismatch|missing confirmed match data|invalid lineup identities|invalid stats row|unexpected or duplicate player|zero-minute starter|missing starter stats|missing substitute participation|invalid substitution timeline|unidentified substitution team|invalid substitution identities|substitution and minutes disagree|invalid provider envelope)$/.test(reason)?reason:"other validation error"}));}
  }
  console.log("STAT_SCHEMA_AUDIT "+JSON.stringify({rows:audit.rows,rootShapes:audit.rootShapes,rootFields:compactCounts(audit.rootFields),metrics:compactCounts(audit.metrics,180),structure:compactCounts(audit.structure,60),numericFields:compactCounts(audit.numericFields,60)}));
  const subset=aggregate(verifiedFixtures.map(m=>m.id),ledger);
  const result=seasonResult(reconciliation,subset);
  const roster=JSON.parse(await readFile(new URL("../data/club-rosters.json",import.meta.url),"utf8"));
  const mapping=rosterCandidates(result.players,roster);
  let identityAudit={status:"not_checked",matches:[]};
  // Run once on a cold collection; subsequent ledger reuse does not repeat lookups.
  if((plan.reusable.size===0||process.env.PITCH_FORCE_IDENTITY==="true")&&result.players.length&&process.env.PITCH_SKIP_IDENTITY!=="true"){
    const references=[];
    let unavailable=0;
    for(const player of result.players){
      try{
        const profile=await get("/players/"+player.id);
        if(profile?.id===player.id)references.push(profile);else unavailable++;
      }catch(e){if([401,403,429].includes(e.status))throw e;unavailable++;}
    }
    const identity=referenceCandidates(result.players,roster,references);
    const unassigned=references.filter(p=>!identity.matches.some(m=>m.playerId===p.id));
    console.log("IDENTITY_REVIEW "+JSON.stringify(unassigned.map(p=>({name:p.name,number:p.shirt_number??p.number??null})).filter(p=>typeof p.name==="string"&&p.name.length<=100)));
    identityAudit={status:"checked",...identity,unavailable};
    console.log("REFERENCE_IDENTITY_AUDIT "+JSON.stringify({referenceCount:identity.referenceCount,matchedCount:identity.matchedCount,unmatchedRoster:identity.unmatchedRoster,unmatchedPlayed:identity.unmatchedPlayed,unavailable,approvalRequired:true}));
  }
  let scorerAudit={status:"not_checked"};
  if(independentToken&&result.participationVerified&&competition==="SA"){
    try{
      const response=await fetch("https://api.football-data.org/v4/competitions/SA/scorers?season="+season.slice(0,4)+"&limit=100",{headers:{"X-Auth-Token":independentToken,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(15000)});
      scorerAudit=response.ok?scorerCheck(result.players,mapping,await response.json(),season):{status:"http_"+response.status};
    }catch{scorerAudit={status:"request_failed"}}
  }
  console.log("ROSTER_CANDIDATES "+JSON.stringify({rosterCount:mapping.rosterCount,matchedCount:mapping.matchedCount,unmatchedRoster:mapping.unmatchedRoster,unmatchedPlayed:mapping.unmatchedPlayed,identityApprovalRequired:true}));
  const {disputedMetrics=[],...scorerSummary}=scorerAudit;
  for(const dispute of disputedMetrics){const player=result.players.find(p=>p.id===dispute.playerId);if(player)player[dispute.field]=null;}
  console.log("INDEPENDENT_SCORER_CHECK "+JSON.stringify({...scorerSummary,disputedCount:disputedMetrics.length}));
  const coaching=coachTotals(ledger,competition,result.complete);
  console.log("COACH_COVERAGE "+JSON.stringify({competition,season,attributedMatches:coaching.attributedMatches,coverageStatus:coaching.coverageStatus,coachCount:coaching.coaches.length}));
  const candidate={schema:1,verifiedMatchIds:ledger.map(m=>m.id),coaching,rosterCandidates:mapping.matches,referenceIdentityCandidates:identityAudit.matches,scorerAudit,provider:"PitchAPI",competition:config.name,season,teamId,checkedAt:new Date().toISOString(),coverageBasis:"intersection of independently matching completed fixtures; partial totals withheld",verifiedSubset:subset,referenceCount,failedMatches:failed,...result};
  console.log(JSON.stringify({season,competition,expectedMatches:result.expectedMatches,coveredMatches:result.coveredMatches,players:result.players.length,missingMinutes:result.players.filter(p=>p.minutes===null).length,missingGoals:result.players.filter(p=>p.goals===null).length,missingAssists:result.players.filter(p=>p.assists===null).length,referenceCount,coverageStatus:result.coverageStatus,fixtureCoverage:result.fixtureCoverage,verifiedSubsetMetricsCoverage:Object.fromEntries(["appearances","starts","minutes","goals","assists","averageRating"].map(k=>[k,subset.players.filter(p=>p[k]!=null).length])),participationVerified:result.participationVerified,unresolvedBench:result.unresolvedBench,metricsCoverage:Object.fromEntries(["appearances","starts","minutes","goals","assists","averageRating","xg","xa","saves","clearances","interceptions","touches","chancesCreated"].map(k=>[k,result.players.filter(p=>p[k]!=null).length])),playerTotalsSpotCheckRequired:true,identityApprovalRequired:true},null,2));
  if(ledgerPath){
    const temp=ledgerPath+".tmp-"+randomUUID();
    try{await writeFile(temp,JSON.stringify(privateLedger)+"\n",{flag:"wx",mode:0o600});await rename(temp,ledgerPath);}
    finally{await unlink(temp).catch(()=>{});}
  }
  if(process.argv[3])await writeFile(process.argv[3],JSON.stringify(candidate,null,2)+"\n",{flag:"wx",mode:0o600});
  if(!subset.complete||!subset.participationVerified)process.exitCode=2;
  else if(!reconciliation.complete)console.log("PARTIAL_VERIFICATION: independently matched fixtures processed; season totals withheld.");
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run().catch(e=>{console.error(e.message);process.exitCode=1;});
