import {NextRequest,NextResponse} from 'next/server';
import {failJson,unexpected} from '@/lib/http';
import {AI_PDF_LIMITS} from '@/lib/ai-pdf';
import {embed} from '@/lib/chatbot/server/ai';
import {aiFailure,aiPdfGate,strings} from '@/lib/ai-pdf-server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=60;
/** Search vectors for passages of a PDF (or a question). Nothing is stored. */
export async function POST(req:NextRequest){try{
  const gate=await aiPdfGate(req,'embed',2000,AI_PDF_LIMITS.embedBatch*AI_PDF_LIMITS.passageChars*2+2048);if(gate.response)return gate.response;
  const texts=strings(gate.body.texts,AI_PDF_LIMITS.embedBatch,AI_PDF_LIMITS.passageChars);
  if(!texts)return failJson(`Send 1 to ${AI_PDF_LIMITS.embedBatch} passages of up to ${AI_PDF_LIMITS.passageChars} characters.`);
  const kind=gate.body.kind==='query'?'query':'document';
  const vectors=await embed(texts,kind);
  return NextResponse.json({vectors:vectors.map(v=>v.map(x=>Math.round(x*1e5)/1e5))},{headers:{'Cache-Control':'no-store'}});
}catch(e){return aiFailure(e)??unexpected(e)}}
