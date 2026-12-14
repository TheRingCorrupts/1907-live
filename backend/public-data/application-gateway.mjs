import { SOURCE_DIRECTORY, launchArticle } from "./source-directory.mjs";
// Application-specific football gateway. No provider credentials or raw response exposure.
const HOST="data.1907plus.com", SOURCE="https://api.1907plus.com/serie-a/";
const ROUTES=new Map([["/v1/serie-a/standings.json","standings"],["/v1/serie-a/matches.json","matches"]]);
const CACHE_KEY=new Request("https://"+HOST+"/internal-cache/serie-a-v1");
const STATUSES=new Set(["SCHEDULED","TIMED","IN_PLAY","PAUSED","FINISHED","POSTPONED","SUSPENDED","CANCELLED"]);
const ATTRIBUTION="Football data provided by the Football-Data.org API";
function require(ok){if(!ok)throw Error("Invalid upstream data");}
function integer(v,min=0,max=2147483647){require(Number.isSafeInteger(v)&&v>=min&&v<=max);return v;}
function name(v){require(typeof v==="string"&&v.length>0&&v.length<=120&&v.trim()===v&&!/[\x00-\x1f\x7f<>]|:\/\//.test(v));return v;}
function team(t){return {id:integer(t.id,1),name:name(t.name),...(t.shortName==null?{}:{shortName:name(t.shortName)})};}
function season(s,year){const v=s.startDate;require(typeof v==="string"&&new RegExp("^"+year+"-\\d{2}-\\d{2}$").test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v);return {startDate:v};}
function utc(v){require(typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().replace(".000Z","Z")===v);return v;}
export function project(t,m,year){
 const s=season(t.season,year), total=t.standings.filter(x=>x.type==="TOTAL");
 require(total.length===1&&total[0].table.length===20);
 const rows=total[0].table.map(r=>{const out={team:team(r.team),position:integer(r.position,1,20),points:integer(r.points,-200,200),goalDifference:integer(r.goalDifference,-500,500)};for(const k of ["playedGames","won","draw","lost"])out[k]=integer(r[k],0,38);require(out.playedGames===out.won+out.draw+out.lost);return out;});
 const teams=new Map(rows.map(r=>[r.team.id,r.team]));
 require(teams.size===20&&new Set(rows.map(r=>r.position)).size===20);
 const como=rows.filter(r=>[r.team.name,r.team.shortName].some(n=>typeof n==="string"&&/\bcomo\b/i.test(n)));
 require(como.length===1);const cid=como[0].team.id;
 const matches=[], pairs=new Set();let won=0,draw=0,lost=0;
 for(const x of m.matches){const h=x.homeTeam?.id,a=x.awayTeam?.id;if(h!==cid&&a!==cid)continue;
 require(teams.has(h)&&teams.has(a)&&h!==a&&season(x.season,year).startDate===s.startDate&&STATUSES.has(x.status)&&[null,undefined,"REGULAR_SEASON"].includes(x.stage));
 const finished=x.status==="FINISHED", hs=finished?integer(x.score?.fullTime?.home,0,100):null,as=finished?integer(x.score?.fullTime?.away,0,100):null;
 if(finished){const own=h===cid?hs:as,other=h===cid?as:hs;if(own>other)won++;else if(own===other)draw++;else lost++;}
 const key=h+":"+a;require(!pairs.has(key));pairs.add(key);
 matches.push({id:integer(x.id,1),season:s,utcDate:utc(x.utcDate),status:x.status,matchday:integer(x.matchday,1,38),homeTeam:teams.get(h),awayTeam:teams.get(a),score:{fullTime:{home:hs,away:as}},...(x.stage?{stage:x.stage}:{})});}
 require(matches.length===38&&new Set(matches.map(x=>x.id)).size===38&&new Set(matches.map(x=>x.matchday)).size===38);
 require(won===como[0].won&&draw===como[0].draw&&lost===como[0].lost);
 return {standings:{season:s,standings:[{type:"TOTAL",table:rows.sort((a,b)=>a.position-b.position)}]},matches:{matches:matches.sort((a,b)=>a.matchday-b.matchday)}};
}
function response(body,status=200,extra={}){return Response.json(body,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex","X-Data-Attribution":ATTRIBUTION,...extra}});}
async function boundedJSON(res){require(res.status===200&&res.body);const reader=res.body.getReader(), chunks=[];let len=0;try{for(;;){const {done,value}=await reader.read();if(done)break;len+=value.byteLength;require(len<=2000000);chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}const bytes=new Uint8Array(len);let pos=0;for(const c of chunks){bytes.set(c,pos);pos+=c.byteLength;}return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));}
async function load(env){const year=Number(env.SEASON_START_YEAR);require(Number.isInteger(year)&&year>=2026&&year<=2100);
 const req=p=>new Request(SOURCE+p,{headers:{"Accept":"application/json","User-Agent":"1907Plus-data-gateway/1.0"},redirect:"manual"});
 const [t,m]=await Promise.all(["standings","matches"].map(p=>env.FOOTBALL.fetch(req(p)).then(boundedJSON)));
 return {observedAt:Date.now(),data:project(t,m,year)};
}
// Operator-only smoke test: no public data, cache mutation or upstream credential exposure.
async function probeAuthorized(request,env){
 const secret=env.GATEWAY_PROBE_TOKEN, supplied=request.headers.get("Authorization");
 if(typeof secret!=="string"||!(/^[a-f0-9]{64}$/.test(secret))||typeof supplied!=="string"||!(/^Bearer [a-f0-9]{64}$/.test(supplied)))return false;
 const enc=new TextEncoder(), [a,b]=await Promise.all([secret,supplied.slice(7)].map(x=>crypto.subtle.digest("SHA-256",enc.encode(x))));
 const left=new Uint8Array(a),right=new Uint8Array(b);let diff=0;
 for(let i=0;i<left.length;i++)diff|=left[i]^right[i];
 return diff===0;
}
async function probe(request,env){
 if(!await probeAuthorized(request,env))return response({error:"Not found"},404);
 try{
 const ip=request.headers.get("CF-Connecting-IP");if(!ip)return response({error:"Data unavailable"},503);
 if(!(await env.APP_LIMIT.limit({key:"probe:"+ip})).success)return response({error:"Too many requests"},429,{"Retry-After":"60"});
 const result=await load(env);
 return response({ready:true,serviceBinding:"verified",seasonStartYear:Number(env.SEASON_START_YEAR),
 standingsRows:result.data.standings.standings[0].table.length,comoFixtures:result.data.matches.matches.length,
 publicDataEnabled:env.FOOTBALL_ENABLED==="true",observedAt:new Date(result.observedAt).toISOString()});
 }catch{return response({ready:false,error:"Upstream request or validation failed"},503);}
}
export async function handle(request,env,ctx,cache=globalThis.caches?.default,reviewedContent={}){
 const url=new URL(request.url);
 if(url.protocol!=="https:"||url.hostname!==HOST||url.port||url.search||url.username||url.password)return response({error:"Not found"},404);
 if(request.method!=="GET")return response({error:"Method not allowed"},405,{Allow:"GET"});
 if(url.pathname==="/internal/connection-check")return probe(request,env);
 if(url.pathname==="/ready.json")return response({service:"1907-public-data",schema:1,mode:"application-gateway",enabled:env.FOOTBALL_ENABLED==="true"});
 if(url.pathname==="/v1/news-sources.json"){
   if(env.NEWS_CONFIG_ENABLED!=="true")return response({error:"Source directory unavailable"},503);
   return Response.json(SOURCE_DIRECTORY,{headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex"}});
 }
 // Reserved contract paths. No approved release data has been bundled yet.
 if(["/v1/editorial.json","/v1/cup.json","/v1/club-rosters.json","/v1/women-football.json","/v1/broadcasts.json"].includes(url.pathname)){
   const item=Object.hasOwn(reviewedContent,url.pathname)?reviewedContent[url.pathname]:null;
   if(env.CONTENT_ENABLED!=="true"||typeof item?.body!=="string"||!(/^[a-f0-9]{64}$/.test(item.sha256)))return response({error:"Content release unavailable"},503);
   // A previous approved snapshot may predate the publisher pause. Do not
   // mutate signed content bytes; require a fresh reviewed release instead.
   if(url.pathname==="/v1/editorial.json"){
     try{const value=JSON.parse(item.body);if(!Array.isArray(value.news)||!value.news.every(launchArticle))return response({error:"Content release unavailable"},503);}
     catch{return response({error:"Content release unavailable"},503);}
   }
   return new Response(item.body,{headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex","X-Content-SHA256":item.sha256}});
 }
 const route=ROUTES.get(url.pathname);if(!route)return response({error:"Not found"},404);
 if(env.FOOTBALL_ENABLED!=="true")return response({error:"Data unavailable"},503);
 // Rate limiting is approximate and per Cloudflare location; not authentication.
 // No IP logs, account identifier, tracking cookie or persistent user profile.
 try{
 const ip=request.headers.get("CF-Connecting-IP");if(!ip)return response({error:"Data unavailable"},503);
 if(!(await env.APP_LIMIT.limit({key:ip})).success)return response({error:"Too many requests"},429,{"Retry-After":"60"});
 let stored;try{const hit=await cache.match(CACHE_KEY);if(hit)stored=await hit.json();}catch{}
 if(!stored||!Number.isFinite(stored.observedAt)||Date.now()-stored.observedAt>=120000||stored.observedAt>Date.now()){
   stored=await load(env);
   try{await cache.put(CACHE_KEY,Response.json(stored,{headers:{"Cache-Control":"public, max-age=120"}}));}catch{}
 }
 return response(stored.data[route],200,{"X-Data-Observed-At":new Date(stored.observedAt).toISOString()});
 }catch{return response({error:"Data temporarily unavailable"},503,{"Retry-After":"60"});}
}
export default {fetch:handle};
