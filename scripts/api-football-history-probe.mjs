// Bounded, read-only API-Football historical coverage probe. Never logs credentials or raw payloads.
import { readFile, writeFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
const archive=JSON.parse(await readFile(new URL("../data/historical-como-fixtures.json",import.meta.url),"utf8"));
const key=process.env.API_FOOTBALL_KEY;
if(!key)throw Error("API_FOOTBALL_KEY is not configured");
let calls=0,last=0,remaining=null;
const norm=s=>String(s??"").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]/g,"");
const isComo=s=>["como","como1907","calciocomo","calciocomo1907","comocalcio","comocalcio1907","comofc"].includes(norm(s));
async function get(path,params={}){
 if(calls>=24||remaining!==null&&remaining<=5)throw Error("safe request budget exhausted");
 const wait=6500-(Date.now()-last);if(wait>0)await sleep(wait);
 const url=new URL("https://v3.football.api-sports.io/"+path);
 for(const [k,v] of Object.entries(params))url.searchParams.set(k,String(v));
 last=Date.now();calls++;
 const res=await fetch(url,{headers:{"x-apisports-key":key,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(25000)});
 const header=res.headers.get("x-ratelimit-requests-remaining");
 if(header!==null&&/^\d+$/.test(header))remaining=Number(header);
 if(!res.ok)throw Error("API-Football HTTP "+res.status);
 const body=await res.json();
 if(body.errors&&Object.keys(body.errors).length){
  const codes=Object.keys(body.errors).filter(k=>/^[a-zA-Z_]{1,40}$/.test(k));
  return {unavailable:codes.join(",")||"provider_error",rows:[]};
 }
 if(path==="status"&&body.response&&typeof body.response==="object"&&!Array.isArray(body.response))return {rows:[body.response]};
 if(!Array.isArray(body.response)||body.paging?.total>1)throw Error("unexpected or paginated provider response");
 return {rows:body.response};
}
const status=await get("status");
if(status.unavailable)throw Error("account status rejected: "+status.unavailable);
const account=status.rows[0];
if(account?.requests&&Number.isInteger(account.requests.limit_day)&&Number.isInteger(account.requests.current))remaining=Math.min(remaining??Infinity,account.requests.limit_day-account.requests.current);
console.log("API_FOOTBALL_AUTHENTICATED "+JSON.stringify({calls,remaining}));
let teams=await get("teams",{search:"Como"});
const choose=rows=>rows.filter(t=>isComo(t.team?.name)&&norm(t.team?.country)==="italy"&&t.team?.national!==true&&Number.isInteger(t.team.id));
let clubs=choose(teams.rows);
if(clubs.length!==1){
 teams=await get("teams",{country:"Italy"});
 clubs=choose(teams.rows);
}
console.log("API_FOOTBALL_TEAM_LOOKUP "+JSON.stringify({resultCount:teams.rows.length,errors:teams.unavailable??null,candidates:teams.rows.filter(t=>norm(t.team?.name).includes("como")).map(t=>({name:t.team.name,country:t.team.country,national:t.team.national,id:t.team.id})).slice(0,20)}));
if(clubs.length!==1)throw Error("Como identity unresolved: "+clubs.length);
const team=clubs[0].team.id;
const leagues=await get("leagues",{country:"Italy"});
if(leagues.unavailable)throw Error("competition catalog unavailable");
const results=[], candidates=[];
for(const scope of archive.scopes){
 const year=Number(scope.season.slice(0,4));
 const l=leagues.rows.filter(l=>norm(l.league?.name)===norm(scope.competition)&&l.seasons?.some(s=>s.year===year));
 const report={season:scope.season,competition:scope.competition,expected:scope.expected};
 if(l.length!==1){results.push({...report,status:"catalog_missing_or_ambiguous"});continue;}
 const league=l[0].league.id,season=l[0].seasons.find(s=>s.year===year);
 const fixtures=await get("fixtures",{team,league,season:year,timezone:"Europe/Rome"});
 if(fixtures.unavailable){results.push({...report,status:"restricted",reason:fixtures.unavailable});continue;}
 const finished=fixtures.rows.filter(f=>["FT","AET","PEN"].includes(f.fixture?.status?.short));
 const refs=new Map(scope.matches.map(m=>[m.date,m]));
 const seen=new Set(),matched=[];
 for(const f of finished){
  const date=f.fixture?.date?.slice(0,10),ref=refs.get(date),home=f.teams?.home?.id===team;
  const score=f.fixture.status.short==="PEN"?f.score?.extratime?.home!=null?f.score.extratime:f.score?.fulltime:f.goals;
  if(!ref||seen.has(date)||(!home&&f.teams?.away?.id!==team)||home!==(ref.home==="Como 1907")||score?.home!==ref.scoreHome||score?.away!==ref.scoreAway||!Number.isInteger(f.fixture?.id))continue;
  seen.add(date);matched.push(f);
 }
 const complete=matched.length===scope.expected&&finished.length===scope.expected;
 let details=0,lineups=0,players=0,coaches=0,events=0;
 const detailRows=[];
 if(complete){
  for(let i=0;i<matched.length;i+=20){
   const part=matched.slice(i,i+20);
   const detail=await get("fixtures",{ids:part.map(f=>f.fixture.id).join("-"),timezone:"Europe/Rome"});
   if(detail.unavailable)continue;
   for(const f of part){
    const hits=detail.rows.filter(x=>x.fixture?.id===f.fixture.id);
    if(hits.length!==1)continue;
    const d=hits[0],line=d.lineups?.find(x=>x.team?.id===team),ps=d.players?.find(x=>x.team?.id===team);
    details++;
    if(line?.startXI?.length===11&&Array.isArray(line.substitutes))lineups++;
    if(Array.isArray(ps?.players)&&ps.players.length>=11)players++;
    if(Number.isInteger(line?.coach?.id)&&line.coach.name)coaches++;
    if(Array.isArray(d.events))events++;
    detailRows.push({date:f.fixture.date.slice(0,10),fixtureId:f.fixture.id,home:f.teams.home.id===team,score:f.goals,lineup:line??null,players:ps?.players??null,events:d.events??null});
   }
  }
 }
 const row={...report,status:complete?"fixture_scores_matched":"fixture_mismatch",providerFixtures:finished.length,matched:matched.length,details,lineups,players,coaches,events,coverage:season.coverage?.fixtures??null};
 results.push(row);console.log("API_FOOTBALL_SCOPE "+JSON.stringify(row));
 if(complete&&details===scope.expected)candidates.push({season:scope.season,competition:scope.competition,team,expected:scope.expected,details:detailRows});
}
console.log("API_FOOTBALL_SUMMARY "+JSON.stringify({calls,remaining,scopes:results,completeDetailScopes:candidates.length}));
if(process.argv[2])await writeFile(process.argv[2],JSON.stringify({schema:1,status:"private_unvalidated_candidate",source:"API-Football",scopes:candidates}),{flag:"wx",mode:0o600});
