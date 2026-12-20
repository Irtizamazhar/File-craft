import {ReplyLimitError} from '@/lib/chatbot/server/usage';
import {NextRequest} from 'next/server';
import {BodyError,readJson} from '@/lib/http';
import {throttle} from '@/lib/rate';
import {clientIp} from '@/lib/chatbot/server/access';
import {AiError} from '@/lib/chatbot/server/ai';
import {ChatInputError,answer} from '@/lib/chatbot/server/chat';
import {corsJson,preflight,publishedBot} from '@/lib/chatbot/server/public';
import {siteAllowed} from '@/lib/chatbot/sites';
export const runtime='nodejs';
export const dynamic='force-dynamic';

/** A visitor's question from the embed widget. */
export async function POST(req:NextRequest,{params}:{params:Promise<{id:string}>}){
  try{
    const bot=await publishedBot((await params).id);
    if(!bot)return corsJson({error:'This chatbot is not available.'},404);
    if(!siteAllowed(bot.allowed_sites,req.headers.get('origin')))return corsJson({error:'This chatbot is not enabled on this website.'},403);
    if(throttle('widget:'+bot.id+':'+clientIp(req),20,60000)||throttle('widget:'+bot.id,600,3600000))return corsJson({error:'Too many messages. Please wait a moment.'},429);
    const data=await readJson(req,8*1024);
    const result=await answer(bot,String(data.message||''),data.conversationId?String(data.conversationId):null,false,data.requestId);
    return corsJson({conversationId:result.conversationId,reply:result.reply});
  }catch(e){
    if(e instanceof ReplyLimitError)return corsJson({error:e.reached?'This assistant has reached its replies for today. Please try again after '+e.resetLabel+'.':e.message},e.status);
    if(e instanceof ChatInputError||e instanceof BodyError)return corsJson({error:e.message},e instanceof BodyError?e.status:400);
    if(e instanceof AiError)return corsJson({error:'The assistant is unavailable right now. Please try again later.'},503);
    console.error('Editgoo widget chat failed:',e instanceof Error?e.message:'Unknown error');
    return corsJson({error:'Service temporarily unavailable.'},503);
  }
}
export const OPTIONS=preflight;
