import 'server-only';
import {NextResponse,type NextRequest} from 'next/server';
import {currentUser,validOrigin,type AuthUser} from '@/lib/auth';
import {BodyError,failJson,readJson} from '@/lib/http';
import {throttle} from '@/lib/rate';
import {AiError,chatbotsEnabled} from '@/lib/chatbot/server/ai';
import {CONTEXT_END} from '@/lib/chatbot/rag';

export const NOT_FOUND='I could not find that in this PDF. Try asking in another way, or about another part of the document.';

type Gate={user:AuthUser;body:Record<string,unknown>;response?:undefined}|{user?:undefined;body?:undefined;response:NextResponse};

/** AI switched on + signed in + same origin, a per-user rate limit, then the JSON body. */
export async function aiPdfGate(req:NextRequest,name:string,perHour:number,maxBody:number):Promise<Gate>{
  if(!chatbotsEnabled())return {response:NextResponse.json({error:'This tool is coming soon. It is not available yet.',code:'unavailable'},{status:503})};
  if(!validOrigin(req))return {response:failJson('Invalid origin.',403)};
  const user=await currentUser(req);
  if(!user)return {response:NextResponse.json({error:'Sign in to use this tool.',code:'auth'},{status:401})};
  if(throttle('ai-pdf-'+name+':'+user.id,perHour,3600000))return {response:failJson('You have used this a lot in the last hour. Try again later.',429)};
  try{return {user,body:await readJson(req,maxBody)}}
  catch(e){if(e instanceof BodyError)return {response:failJson(e.message,e.status)};throw e}
}

export function aiFailure(e:unknown){
  if(e instanceof AiError)return NextResponse.json({error:e.message,code:'ai'},{status:503});
  return null;
}

export const strings=(value:unknown,max:number,each:number)=>Array.isArray(value)&&value.length>=1&&value.length<=max&&value.every(v=>typeof v==='string'&&v.trim().length>0&&v.length<=each)?value as string[]:null;

export function answerPrompt(fileName:string,passages:{page:number;text:string}[]){
  const context=passages.map((p,i)=>`[${i+1}] (page ${p.page}) ${p.text}`).join('\n\n');
  return `You answer questions about the PDF "${fileName}". Use ONLY the numbered excerpts below. `+
    'Mention the page of each fact like (p. 4). Answer in the language of the question, clearly and concisely. '+
    `If the excerpts do not contain the answer, reply exactly: "${NOT_FOUND}" Never invent facts, numbers or quotes.\n\nExcerpts:\n${context}`+CONTEXT_END.replaceAll('context','excerpts');
}

export function summaryPrompt(stage:'part'|'merge',length:'short'|'detailed',pages:string){
  const points=length==='short'?'3 to 5':'6 to 10';
  if(stage==='part')return `Summarize this part of a document (${pages}) in ${points} bullet points starting with "- ". `+
    'Keep important names, numbers, dates and decisions. Use only the text given and add nothing. Write in the language of the text.';
  return `These are summaries of consecutive parts of one document. Combine them into one summary: first a short overview of 2 or 3 sentences, `+
    `then a line "Key points:" and ${length==='short'?'5':'10'} bullet points starting with "- ". Do not repeat points. Use only the information given. `+
    'Write in the language of the summaries.';
}
