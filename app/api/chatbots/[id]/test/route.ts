import {ReplyLimitError,chatbotUsage} from '@/lib/chatbot/server/usage';
import {NextRequest,NextResponse} from 'next/server';
import {failJson,handleError,readJson} from '@/lib/http';
import {throttle} from '@/lib/rate';
import {notFound,ownedBot,requireBuilder} from '@/lib/chatbot/server/access';
import {AiError} from '@/lib/chatbot/server/ai';
import {ChatInputError,answer} from '@/lib/chatbot/server/chat';
export const runtime='nodejs';
export const dynamic='force-dynamic';

/** Test mode: the owner chats with the chatbot before (or after) publishing. Test chats are kept out of analytics. */
export async function POST(req:NextRequest,{params}:{params:Promise<{id:string}>}){try{
  const gate=await requireBuilder(req,true);if(gate.response)return gate.response;
  const bot=await ownedBot(gate.user.id,(await params).id);if(!bot)return notFound();
  if(throttle('bot-test:'+gate.user.id,30,60000))return failJson('Too many messages. Wait a minute.',429);
  const data=await readJson(req,8*1024);
  const result=await answer(bot,String(data.message||''),data.conversationId?String(data.conversationId):null,true,data.requestId);
  return NextResponse.json({...result,usage:await chatbotUsage(gate.user.id)});
}catch(e){
  if(e instanceof ReplyLimitError)return failJson(e.message,e.status);
  if(e instanceof ChatInputError)return failJson(e.message,400);
  if(e instanceof AiError)return failJson(e.message,503);
  return handleError(e);
}}
