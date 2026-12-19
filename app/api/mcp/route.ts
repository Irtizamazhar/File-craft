import {Server} from '@modelcontextprotocol/sdk/server/index.js';
import {WebStandardStreamableHTTPServerTransport} from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import {CallToolRequestSchema,ListToolsRequestSchema,McpError,ErrorCode} from '@modelcontextprotocol/sdk/types.js';
import {executePublicTool,publicTools,type PublicToolName} from '@/lib/public-agent';
import {mcpIdentity} from '@/lib/mcp-discovery';
import {editgooUrl} from '@/lib/seo';
import {siteUrl} from '@/lib/site';

export const runtime='nodejs';
const limit=16_384;
let resetAt=0;
let requests=0;
let active=0;
const allowed=new Set([new URL(editgooUrl).origin,new URL(siteUrl).origin]);
const allowedHosts=new Set([...allowed].map(origin=>new URL(origin).host));
function failure(status:number,message:string,headers:Record<string,string>={}){
  return Response.json({jsonrpc:'2.0',id:null,error:{code:-32000,message}},{status,headers:{'Cache-Control':'no-store',...headers}});
}

async function readJson(request:Request){
  if(Number(request.headers.get('content-length'))>limit)throw failure(413,'Request too large');
  const reader=request.body?.getReader();
  if(!reader)throw failure(400,'Expected JSON request body');
  let timedOut=false;
  const timer=setTimeout(()=>{
    timedOut=true;
    void reader.cancel('timeout').catch(()=>{});
  },5000);
  try{
    let size=0;
    const decoder=new TextDecoder('utf-8',{fatal:true});
    let body='';
    while(true){
      const chunk=await reader.read();
      if(chunk.done)break;
      size+=chunk.value.length;
      if(size>limit)throw failure(413,'Request too large');
      body+=decoder.decode(chunk.value,{stream:true});
    }
    if(timedOut)throw failure(408,'Request body timed out');
    return JSON.parse(body+decoder.decode()) as unknown;
  }catch(error){
    throw error instanceof Response?error:failure(400,'Invalid or incomplete JSON request body');
  }finally{
    clearTimeout(timer);
    void reader.cancel().catch(()=>{});
  }
}
export async function POST(request:Request){
  const origin=request.headers.get('origin');
  if(!allowedHosts.has(request.headers.get('host')??'')||(origin!==null&&!allowed.has(origin)))return failure(403,'Host or origin is not allowed');
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return failure(415,'Expected application/json');
  const now=Date.now();
  if(now>=resetAt){resetAt=now+60_000;requests=0}
  if(requests>=240||active>=16)return failure(429,'Temporarily rate limited',{'Retry-After':String(Math.max(1,Math.ceil((resetAt-now)/1000)))});
  requests++;
  active++;
  let server:Server|undefined;
  try{
    const body=await readJson(request);
    server=new Server(mcpIdentity,{capabilities:{tools:{}}});
    server.setRequestHandler(ListToolsRequestSchema,()=>({
      tools:Object.entries(publicTools).map(([name,definition])=>({name,...definition,annotations:{readOnlyHint:true,openWorldHint:false}})),
    }));
    server.setRequestHandler(CallToolRequestSchema,({params})=>{
      if(!Object.hasOwn(publicTools,params.name))throw new McpError(ErrorCode.InvalidParams,'Unknown public tool');
      try{
        const result=executePublicTool(params.name as PublicToolName,params.arguments??{});
        return {content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result};
      }catch(error){
        return {isError:true,content:[{type:'text',text:error instanceof Error?error.message:'Invalid tool arguments'}]};
      }
    });
    const transport=new WebStandardStreamableHTTPServerTransport({enableJsonResponse:true});
    await server.connect(transport);
    const response=await transport.handleRequest(request,{parsedBody:body});
    response.headers.set('Cache-Control','no-store');
    return response;
  }catch(error){
    return error instanceof Response?error:failure(500,'Unable to complete the MCP request');
  }finally{
    active--;
    await server?.close();
  }
}
export function GET(){return failure(405,'Use POST for MCP requests',{Allow:'POST'})}
export function DELETE(){return GET()}
