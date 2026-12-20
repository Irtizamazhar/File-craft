import 'server-only';
import {NextResponse,type NextRequest} from 'next/server';
import type {RowDataPacket} from 'mysql2';
import {database} from '@/lib/db';
import {currentUser,validOrigin,type AuthUser} from '@/lib/auth';
import {parseSites} from '@/lib/chatbot/sites';

import {MAX_CHATBOTS,MAX_DOCUMENTS_PER_BOT} from '@/lib/chatbot/config';
import {chatbotsEnabled} from './ai';

export type BotRow={id:string;user_id:string;name:string;welcome_message:string;primary_color:string;accent_color:string;logo_data:string|null;allowed_sites:string|null;status:'draft'|'published'};

/** The same limits for every signed-in account. */
export const LIMITS={chatbots:MAX_CHATBOTS,documents:MAX_DOCUMENTS_PER_BOT};
export const UNAVAILABLE='The AI Chatbot Builder is coming soon. It is not available yet.';

type Gate={user:AuthUser;response?:undefined}|{user?:undefined;response:NextResponse};
const deny=(error:string,status:number,code?:string)=>({response:NextResponse.json({error,code},{status})});

/** Feature switched on + signed in (+ same origin for changes). */
export async function requireBuilder(req:NextRequest,write=false):Promise<Gate>{
  if(!chatbotsEnabled())return deny(UNAVAILABLE,503,'unavailable');
  if(write&&!validOrigin(req))return deny('Invalid origin.',403);
  const user=await currentUser(req);
  if(!user)return deny('Sign in to use the AI Chatbot Builder.',401,'auth');
  return {user};
}

const ID=/^[0-9a-f-]{36}$/;
export const validId=(id:string)=>ID.test(id);

/** The chatbot when it belongs to the user, else null. */
export async function ownedBot(userId:string,botId:string){
  if(!validId(botId))return null;
  const [rows]=await database().execute<RowDataPacket[]>('SELECT * FROM chatbots WHERE id=? AND user_id=? LIMIT 1',[botId,userId]);
  return (rows[0] as BotRow|undefined)??null;
}

export const notFound=()=>NextResponse.json({error:'Chatbot not found.'},{status:404});

export function botJson(bot:BotRow){
  return {id:bot.id,name:bot.name,welcomeMessage:bot.welcome_message,primaryColor:bot.primary_color,accentColor:bot.accent_color,logo:bot.logo_data||null,allowedSites:parseSites(bot.allowed_sites),status:bot.status};
}

export const clientIp=(req:NextRequest)=>req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()||req.headers.get('x-real-ip')||'unknown';
