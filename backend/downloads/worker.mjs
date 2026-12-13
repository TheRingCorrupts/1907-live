// Read-only download service; private bucket, exact reviewed release only.
export const RELEASE=Object.freeze({"schema":1,"versionCode":28,"versionName":"0.6.4.3-alpha01","url":"https://downloads.1907plus.com/android/build-28/1907-plus-android.apk","sha256":"a95d5ccfb2de4c8bf4bb471b3de8bfab652edf025e0901860c1c2a1287a0e3fa","size":85264444,"notes":"Signed Android testing build."});
export const KEY="android/build-28/"+RELEASE.sha256+"/1907-plus-android.apk";
const HOST="downloads.1907plus.com", PATH="/android/build-28/1907-plus-android.apk";
const base={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex"};
function json(body,status=200,extra={}){return Response.json(body,{status,headers:{...base,...extra}});}
function unavailable(){return json({error:"Downloads unavailable"},503,{"Retry-After":"60"});}
export function parseRange(value,size){
 if(value===null)return null;
 const m=/^bytes=(\d{0,16})-(\d{0,16})$/.exec(value);
 if(!m||(!m[1]&&!m[2]))throw Error("Invalid range");
 let start,end;
 if(!m[1]){const n=Number(m[2]);if(!Number.isSafeInteger(n)||n<=0)throw Error("Invalid range");start=Math.max(0,size-n);end=size-1;}
 else{start=Number(m[1]);end=m[2]?Math.min(Number(m[2]),size-1):size-1;if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=size||start>end)throw Error("Invalid range");}
 return {offset:start,length:end-start+1};
}
export async function handle(request,env){
 const u=new URL(request.url), method=request.method;
 if(u.protocol!=="https:"||u.hostname!==HOST||u.port||u.search||u.username||u.password)return json({error:"Not found"},404);
 if(method!=="GET"&&method!=="HEAD")return json({error:"Method not allowed"},405,{Allow:"GET, HEAD"});
 if(u.pathname==="/ready.json")return new Response(method==="HEAD"?null:JSON.stringify({service:"1907-downloads",schema:1,enabled:env.DOWNLOADS_ENABLED==="true"}),{headers:{...base,"Content-Type":"application/json"}});
 if(u.pathname!=="/android-update.json"&&u.pathname!==PATH)return json({error:"Not found"},404);
 if(env.DOWNLOADS_ENABLED!=="true")return unavailable();
 try{
 const ip=request.headers.get("CF-Connecting-IP");if(!ip)return unavailable();
 if(!(await env.DOWNLOAD_LIMIT.limit({key:ip})).success)return json({error:"Too many requests"},429,{"Retry-After":"60"});
 const head=await env.RELEASES.head(KEY);
 if(!head||head.size!==RELEASE.size||!head.etag||!head.httpEtag)return unavailable();
 // R2 metadata is not proof of SHA-256. Operator verifies exact remote bytes
 // before enabling, and clients must independently verify digest and signature.
 if(u.pathname==="/android-update.json")return new Response(method==="HEAD"?null:JSON.stringify(RELEASE),{headers:{...base,"Content-Type":"application/json"}});
 const headers={...base,"Content-Type":"application/vnd.android.package-archive","Content-Disposition":'attachment; filename="1907-plus-android.apk"',"Accept-Ranges":"bytes","ETag":head.httpEtag,"Content-Length":String(RELEASE.size)};
 if(method==="HEAD")return new Response(null,{headers});
 let range;
 try{const ifRange=request.headers.get("If-Range");range=parseRange(ifRange&&ifRange!==head.httpEtag?null:request.headers.get("Range"),RELEASE.size);}
 catch{return new Response(null,{status:416,headers:{...base,"Content-Range":"bytes */"+RELEASE.size,"Accept-Ranges":"bytes"}});}
 const object=await env.RELEASES.get(KEY,{onlyIf:{etagMatches:head.etag},...(range?{range}:{})});
 if(!object?.body||object.size!==RELEASE.size||object.etag!==head.etag){await object?.body?.cancel().catch(()=>{});return unavailable();}
 if(range){
 if(object.range?.offset!==range.offset||object.range?.length!==range.length){await object.body.cancel().catch(()=>{});return unavailable();}
 headers["Content-Length"]=String(range.length);headers["Content-Range"]="bytes "+range.offset+"-"+(range.offset+range.length-1)+"/"+RELEASE.size;
 }
 return new Response(object.body,{status:range?206:200,headers});
 }catch{return unavailable();}
}
export default {fetch:handle};
