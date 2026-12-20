import 'server-only';
// Self-hosted AI through an Ollama server (https://ollama.com, MIT). No paid API is called. Recommended models with
// commercial-use licences: chat "qwen2.5:7b-instruct" (Apache-2.0), embeddings "nomic-embed-text" (Apache-2.0).

export class AiError extends Error{}

/** The builder stays off until the owner has connected an AI server, checked real answers and set this switch. */
export const chatbotsEnabled=()=>process.env.EDITGOO_CHATBOT_ENABLED==='true'&&!!aiConfig();

export function aiConfig(){
  const url=(process.env.OLLAMA_URL||'').trim().replace(/\/+$/,'');
  if(!url)return null;
  return {
    url,
    chatModel:process.env.OLLAMA_CHAT_MODEL||'qwen2.5:7b-instruct',
    embedModel:process.env.OLLAMA_EMBED_MODEL||'nomic-embed-text',
    token:process.env.OLLAMA_API_TOKEN||'',
    timeoutMs:Number(process.env.OLLAMA_TIMEOUT_MS)||120000,
  };
}

function requireConfig(){
  const config=aiConfig();
  if(!config)throw new AiError('The AI server is not configured (OLLAMA_URL).');
  return config;
}

async function call<T>(path:string,body:unknown):Promise<T>{
  const config=requireConfig();
  let res:Response;
  try{
    res=await fetch(config.url+path,{method:'POST',headers:{'Content-Type':'application/json',...(config.token?{Authorization:'Bearer '+config.token}:{})},
      body:JSON.stringify(body),signal:AbortSignal.timeout(config.timeoutMs)});
  }catch(e){throw new AiError(e instanceof Error&&e.name==='TimeoutError'?'The AI server took too long to answer.':'The AI server could not be reached.')}
  if(!res.ok){
    const detail=await res.text().catch(()=>'');
    throw new AiError(/model.*not found/i.test(detail)?'The AI model is not installed on the AI server.':'The AI server returned an error ('+res.status+').');
  }
  return await res.json() as T;
}

/** nomic-embed-text expects task prefixes; other models get the text as is. */
const prefix=(kind:'document'|'query')=>/nomic/i.test(aiConfig()?.embedModel||'')?(kind==='document'?'search_document: ':'search_query: '):'';

export async function embed(texts:string[],kind:'document'|'query'):Promise<number[][]>{
  const {embedModel}=requireConfig();
  const out:number[][]=[];
  for(let i=0;i<texts.length;i+=16){
    const batch=texts.slice(i,i+16).map(t=>prefix(kind)+t);
    const data=await call<{embeddings?:number[][]}>('/api/embed',{model:embedModel,input:batch});
    if(!Array.isArray(data.embeddings)||data.embeddings.length!==batch.length)throw new AiError('The AI server returned no embeddings.');
    out.push(...data.embeddings);
  }
  return out;
}

export type ChatMessage={role:'system'|'user'|'assistant';content:string};
export async function chat(messages:ChatMessage[]):Promise<string>{
  const {chatModel}=requireConfig();
  const data=await call<{message?:{content?:string}}>('/api/chat',{model:chatModel,messages,stream:false,options:{temperature:.2,num_ctx:4096}});
  const reply=data.message?.content?.trim();
  if(!reply)throw new AiError('The AI server returned an empty answer.');
  return reply;
}
