import {NextRequest,NextResponse} from 'next/server';
import {failJson,unexpected} from '@/lib/http';
import {AI_PDF_LIMITS} from '@/lib/ai-pdf';
import {chat} from '@/lib/chatbot/server/ai';
import {NOT_FOUND,aiFailure,aiPdfGate,answerPrompt} from '@/lib/ai-pdf-server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=120;
/** Answers a question from the passages the browser found in the PDF. Nothing is stored. */
export async function POST(req:NextRequest){try{
  const gate=await aiPdfGate(req,'answer',200,AI_PDF_LIMITS.passages*(AI_PDF_LIMITS.passageChars+64)+AI_PDF_LIMITS.questionChars+1024);if(gate.response)return gate.response;
  const {question,passages,fileName}=gate.body;
  if(typeof question!=='string'||!question.trim()||question.length>AI_PDF_LIMITS.questionChars)return failJson(`Ask a question of up to ${AI_PDF_LIMITS.questionChars} characters.`);
  const list=Array.isArray(passages)?passages:[];
  const clean=list.flatMap(p=>{
    const item=p as {page?:unknown;text?:unknown};
    return Number.isInteger(item?.page)&&Number(item.page)>0&&typeof item.text==='string'&&item.text.trim()&&item.text.length<=AI_PDF_LIMITS.passageChars?[{page:Number(item.page),text:item.text}]:[];
  });
  if(!clean.length||clean.length!==list.length||clean.length>AI_PDF_LIMITS.passages)return failJson(`Send 1 to ${AI_PDF_LIMITS.passages} passages.`);
  const name=typeof fileName==='string'&&fileName.trim()?fileName.trim().slice(0,120):'document.pdf';
  const reply=await chat([{role:'system',content:answerPrompt(name,clean)},{role:'user',content:question.trim()}]);
  const answered=!reply.includes(NOT_FOUND.slice(0,40));
  return NextResponse.json({answer:answered?reply:NOT_FOUND,answered},{headers:{'Cache-Control':'no-store'}});
}catch(e){return aiFailure(e)??unexpected(e)}}
