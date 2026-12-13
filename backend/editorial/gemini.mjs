// Private, manually invoked benchmark only; never used by live app routes.
export const GEMINI_MODEL="gemini-3.1-flash-lite";
const endpoint="https://generativelanguage.googleapis.com/v1beta/models/"+GEMINI_MODEL+":generateContent";
export const geminiConfigured=env=>typeof env?.GEMINI_API_KEY==="string"&&env.GEMINI_API_KEY.trim().length>=20;
export class GeminiError extends Error{
  constructor(code,status){super(code);this.code=code;this.status=status;}
}
export async function generateGemini(env,{system,evidence,schema},fetcher=globalThis.fetch){
  if(!geminiConfigured(env))throw new GeminiError("gemini_key_missing",503);
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
  let reader;
  try{
    const response=await fetcher(endpoint,{method:"POST",redirect:"error",signal:controller.signal,headers:{"Content-Type":"application/json","x-goog-api-key":env.GEMINI_API_KEY},body:JSON.stringify({
      systemInstruction:{parts:[{text:system}]},
      contents:[{role:"user",parts:[{text:JSON.stringify(evidence)}]}],
      generationConfig:{responseMimeType:"application/json",responseJsonSchema:schema,maxOutputTokens:2400,temperature:0.1,thinkingConfig:{thinkingLevel:"MINIMAL"}}
    })});
    if(!response.ok){
      if(response.status===429)throw new GeminiError("gemini_quota_or_rate_limit",429);
      if([401,403].includes(response.status))throw new GeminiError("gemini_access_denied",502);
      if(response.status===404)throw new GeminiError("gemini_model_unavailable",502);
      throw new GeminiError("gemini_request_failed",502);
    }
    if(!response.body)throw new GeminiError("gemini_invalid_response",502);
    reader=response.body.getReader();
    const decoder=new TextDecoder();let size=0,raw="";
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>64000)throw new GeminiError("gemini_response_too_large",502);raw+=decoder.decode(value,{stream:true});}
    raw+=decoder.decode();
    const body=JSON.parse(raw),candidate=body.candidates?.[0];
    if(candidate?.finishReason!=="STOP")throw new GeminiError("gemini_incomplete_response",502);
    const text=candidate.content?.parts?.filter(p=>!p.thought&&typeof p.text==="string").map(p=>p.text).join("");
    if(!text||text.length>16000)throw new GeminiError("gemini_invalid_response",502);
    return {response:text};
  }catch(error){
    if(error instanceof GeminiError)throw error;
    throw new GeminiError(controller.signal.aborted?"gemini_timeout":"gemini_request_failed",502);
  }finally{clearTimeout(timer);if(reader){try{await reader.cancel();}catch{}reader.releaseLock();}}
}
