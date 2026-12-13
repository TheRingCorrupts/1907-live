import {handle} from "./application-gateway.mjs";
import {APPROVED_CONTENT} from "./dist-content-release/approved-content.mjs";
export default {fetch(request,env,ctx){return handle(request,env,ctx,globalThis.caches?.default,APPROVED_CONTENT);}};
