import {NextRequest,NextResponse} from 'next/server';
import type {RowDataPacket} from 'mysql2';
import {database} from '@/lib/db';
import {BodyError,failJson,handleError,readJson} from '@/lib/http';
import {throttle} from '@/lib/rate';
import {MAX_DOCUMENTS_PER_BOT} from '@/lib/chatbot/config';
import {notFound,ownedBot,requirePro} from '@/lib/chatbot/server/access';
import {WebsiteError,startWebsite} from '@/lib/chatbot/server/website';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=30;

/**
 * Pro: adds a website to a chatbot. Answers at once (202) with the new document; Editgoo finds and reads the pages in
 * the background (up to MAX_WEBSITE_PAGES), and the documents list shows the progress until the website is Ready.
 */
export async function POST(req:NextRequest,{params}:{params:Promise<{id:string}>}){try{
  const gate=await requirePro(req,true);if(gate.response)return gate.response;
  const bot=await ownedBot(gate.user.id,(await params).id);if(!bot)return notFound();
  let body:Record<string,unknown>;
  try{body=await readJson(req,2048)}catch(e){if(e instanceof BodyError)return failJson(e.message,e.status);throw e}
  const [[count]]=await database().execute<RowDataPacket[]>('SELECT COUNT(*) AS n FROM chatbot_documents WHERE chatbot_id=?',[bot.id]);
  if(Number(count.n)>=MAX_DOCUMENTS_PER_BOT)return failJson('A chatbot can have up to '+MAX_DOCUMENTS_PER_BOT+' documents.',409);
  if(throttle('chatbot-web:'+gate.user.id,10,3600000))return failJson('You have added several websites in a short time. Try again later.',429);
  try{
    const document=await startWebsite(gate.user.id,bot.id,String(body.url??''));
    return NextResponse.json({document},{status:202,headers:{'Cache-Control':'no-store'}});
  }catch(e){
    if(e instanceof WebsiteError)return failJson(e.message,e.status);
    throw e;
  }
}catch(e){return handleError(e)}}
