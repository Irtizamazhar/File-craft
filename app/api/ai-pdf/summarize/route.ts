import {NextRequest,NextResponse} from 'next/server';
import {failJson,unexpected} from '@/lib/http';
import {AI_PDF_LIMITS} from '@/lib/ai-pdf';
import {chat} from '@/lib/chatbot/server/ai';
import {aiFailure,aiPdfGate,summaryPrompt} from '@/lib/ai-pdf-server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=120;
const MERGE_CHARS=12_000;
/** One step of a summary: a part of the PDF's text, or the part summaries to combine. Nothing is stored. */
export async function POST(req:NextRequest){try{
  const gate=await aiPdfGate(req,'summarize',400,MERGE_CHARS*2+2048);if(gate.response)return gate.response;
  const {text,stage,length,pages}=gate.body;
  const step=stage==='merge'?'merge':stage==='part'?'part':null;
  if(!step)return failJson('Choose stage part or merge.');
  const max=step==='part'?AI_PDF_LIMITS.partChars+200:MERGE_CHARS;
  if(typeof text!=='string'||!text.trim()||text.length>max)return failJson(`Send text of up to ${max} characters.`);
  const size=length==='detailed'?'detailed':'short';
  const range=typeof pages==='string'&&/^[\w .,–-]{1,40}$/.test(pages)?pages:'part of the document';
  const summary=await chat([{role:'system',content:summaryPrompt(step,size,range)},{role:'user',content:text.trim()}]);
  return NextResponse.json({summary},{headers:{'Cache-Control':'no-store'}});
}catch(e){return aiFailure(e)??unexpected(e)}}
