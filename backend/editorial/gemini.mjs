// Private, manually invoked benchmark only; never used by live app routes.
export const GEMINI_MODEL="gemini-3.1-flash-lite";
const endpoint="https://generativelanguage.googleapis.com/v1beta/models/"+GEMINI_MODEL+":generateContent";
export const geminiConfigured=env=>typeof env?.GEMINI_API_KEY==="string"&&env.GEMINI_API_KEY.trim().length>=20;
export class GeminiError extends Error{
  constructor(code,status,providerStatus){super(code);this.code=code;this.status=status;this.providerStatus=providerStatus;}
}
// Read bounded error data internally. Never return raw provider messages: they
// may contain secrets or account identifiers. Only fixed diagnostic codes leave.
async function diagnose(response){
  const httpStatus=response.status;
  let providerCode="",message="",reader;
  try{
    if(response.body){
      reader=response.body.getReader();
      let size=0,raw="";const decoder=new TextDecoder();
      for(;;){
        const {done,value}=await reader.read();if(done)break;
        size+=value.byteLength;if(size>8192)break;
        raw+=decoder.decode(value,{stream:true});
      }
      if(size<=8192){
        raw+=decoder.decode();
        const error=JSON.parse(raw)?.error;
        providerCode=typeof error?.status==="string"?error.status:"";
        message=typeof error?.message==="string"?error.message.toLowerCase():"";
      }
    }
  }catch{}finally{if(reader){try{await reader.cancel();}catch{}reader.releaseLock();}}
  let code="gemini_http_error";
  if(httpStatus===429)code="gemini_quota_or_rate_limit";
  else if(/location|country|region|territor/.test(message)&&/unsupported|not supported|not available|not eligible|restrict/.test(message))code="gemini_region_unavailable";
  else if(/billing|paid tier|paid plan|payment/.test(message))code="gemini_billing_required_or_restricted";
  else if(/api key|api_key/.test(message)&&/invalid|expired|blocked|not valid|missing|restrict/.test(message))code="gemini_key_rejected";
  else if(httpStatus===401||httpStatus===403)code="gemini_access_denied";
  else if(httpStatus===404)code="gemini_model_unavailable";
  else if(httpStatus===400&&providerCode==="FAILED_PRECONDITION")code="gemini_project_precondition";
  else if(httpStatus===400&&/schema|generationconfig|generation.config|thinking|mime/.test(message))code="gemini_generation_config_rejected";
  else if(httpStatus===400)code="gemini_invalid_request";
  else if(httpStatus>=500)code="gemini_provider_unavailable";
  return new GeminiError(code,httpStatus===429?429:502,httpStatus);
}
export async function generateGemini(env,{system,evidence,schema},fetcher=(url,options)=>globalThis.fetch(url,options)){
  if(!geminiConfigured(env))throw new GeminiError("gemini_key_missing",503);
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
  let reader;
  try{
    const response=await fetcher(endpoint,{method:"POST",redirect:"manual",signal:controller.signal,headers:{"Content-Type":"application/json","x-goog-api-key":env.GEMINI_API_KEY},body:JSON.stringify({
      systemInstruction:{parts:[{text:system}]},
      contents:[{role:"user",parts:[{text:JSON.stringify(evidence)}]}],
      generationConfig:{responseMimeType:"application/json",responseJsonSchema:schema,maxOutputTokens:2400,temperature:0.1}
    })});
    // Older Workers compatibility dates reject redirect:"error" before I/O.
    // Manual mode plus explicit rejection prevents forwarding API credentials.
    if(response.status>=300&&response.status<400){
      try{await response.body?.cancel();}catch{}
      throw new GeminiError("gemini_redirect_rejected",502,response.status);
    }
    if(!response.ok)throw await diagnose(response);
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
    const message=typeof error?.message==="string"?error.message:"";
    const code=controller.signal.aborted?"gemini_timeout":
      /illegal invocation/i.test(message)?"gemini_runtime_invocation_failed":
      error instanceof SyntaxError?"gemini_response_decode_failed":
      /redirect/i.test(message)?"gemini_runtime_redirect_failed":"gemini_transport_or_decode_failed";
    throw new GeminiError(code,502);
  }finally{clearTimeout(timer);if(reader){try{await reader.cancel();}catch{}reader.releaseLock();}}
}
