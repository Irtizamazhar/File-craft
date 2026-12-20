import {NextRequest} from 'next/server';
import {corsJson,preflight,publishedBot} from '@/lib/chatbot/server/public';
import {siteAllowed} from '@/lib/chatbot/sites';
import {database} from '@/lib/db';
import type {RowDataPacket} from 'mysql2';
export const runtime='nodejs';
export const dynamic='force-dynamic';

/** Branding for the embed widget (public/chatbot-widget.js). */
export async function GET(req:NextRequest,{params}:{params:Promise<{id:string}>}){
  try{
    const bot=await publishedBot((await params).id);
    if(!bot)return corsJson({error:'This chatbot is not available.'},404);
    if(!siteAllowed(bot.allowed_sites,req.headers.get('origin')))return corsJson({error:'This chatbot is not enabled on this website.'},403);
    const [[branding]]=await database().execute<RowDataPacket[]>('SELECT hide_credit FROM chatbot_branding_preferences WHERE chatbot_id=?',[bot.id]);
    return corsJson({name:bot.name,welcomeMessage:bot.welcome_message,primaryColor:bot.primary_color,accentColor:bot.accent_color,
      logo:bot.logo_data||null,showCredit:!branding?.hide_credit});
  }catch{return corsJson({error:'Service temporarily unavailable.'},503)}
}
export const OPTIONS=preflight;
