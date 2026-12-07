import {setTimeout as sleep} from "node:timers/promises";
const key=process.env.API_FOOTBALL_KEY;
if(!key)throw Error("API_FOOTBALL_KEY not configured");
let calls=0,last=0,remaining=100;
async function get(path,params={}){
 if(calls>=12||remaining<=5)throw Error("request budget reached");
 const delay=6500-(Date.now()-last);if(delay>0)await sleep(delay);
 const u=new URL("https://v3.football.api-sports.io/"+path);
 for(const [k,v] of Object.entries(params))u.searchParams.set(k,String(v));
 last=Date.now();calls++;
 const res=await fetch(u,{headers:{"x-apisports-key":key,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(25000)});
 const h=res.headers.get("x-ratelimit-requests-remaining");if(h!==null&&/^\d+$/.test(h))remaining=Math.min(remaining,Number(h));
 if(!res.ok)throw Error("provider HTTP "+res.status);
 const b=await res.json(),errors=Object.keys(b.errors??{});
 const rows=Array.isArray(b.response)?b.response:[];
 const report={path,results:rows.length,pages:b.paging?.total??null,errors:errors.map(k=>({code:k,reason:String(b.errors[k]).replaceAll(key,"[redacted]").slice(0,200)})),remaining};
 console.log("DETAIL_PROBE "+JSON.stringify(report));
 return {rows,errors,response:b.response};
}
const status=await get("status");
const account=status.response;
if(Number.isInteger(account?.requests?.limit_day)&&Number.isInteger(account.requests.current))remaining=Math.min(remaining,account.requests.limit_day-account.requests.current);
const listing=await get("fixtures",{team:895,league:136,season:2023,timezone:"Europe/Rome"});
const f=listing.rows.find(x=>x.fixture?.status?.short==="FT");
if(!f||!Number.isInteger(f.fixture?.id))throw Error("no Serie B reference fixture");
const id=f.fixture.id;
const bulk=await get("fixtures",{ids:String(id)});
const single=await get("fixtures",{id});
for(const [kind,x] of [["bulk",bulk],["single",single]]){
 const d=x.rows[0];
 console.log("DETAIL_SHAPE "+JSON.stringify({kind,fixtureId:id,lineups:d?.lineups?.length??0,players:d?.players?.length??0,events:d?.events?.length??0,statistics:d?.statistics?.length??0}));
}
for(const endpoint of ["fixtures/lineups","fixtures/players","fixtures/events"]){
 const x=await get(endpoint,{fixture:id,team:895});
 const row=x.rows[0];
 console.log("ENDPOINT_SHAPE "+JSON.stringify({endpoint,rows:x.rows.length,keys:row?Object.keys(row):[],team:row?.team?.id??null,coach:!!row?.coach?.name,players:row?.players?.length??null,starters:row?.startXI?.length??null}));
}
const season=await get("players",{team:895,league:136,season:2023,page:1});
console.log("SEASON_PLAYER_SHAPE "+JSON.stringify({rows:season.rows.length,keys:Object.keys(season.rows[0]??{}),statisticsKeys:Object.keys(season.rows[0]?.statistics?.[0]??{}),calls,remaining}));
const cup=await get("fixtures",{team:895,league:137,season:2024,timezone:"Europe/Rome"});
console.log("CUP_SCORE_SHAPE "+JSON.stringify(cup.rows.map(f=>({date:f.fixture?.date?.slice(0,10),status:f.fixture?.status?.short,goals:f.goals,score:f.score}))));
