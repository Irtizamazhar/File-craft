import {NextRequest,NextResponse} from 'next/server';
import type {RowDataPacket} from 'mysql2';
import {database} from '@/lib/db';
import {failJson,handleError} from '@/lib/http';
import {notFound,ownedBot,requireBuilder} from '@/lib/chatbot/server/access';
import {toCsv} from '@/lib/chatbot/csv';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const MAX_ROWS=50000;
const utc=(value:unknown)=>value?new Date(value as string).toISOString().replace('T',' ').slice(0,19):'';

/** CSV downloads of a chatbot's visitor chats (test chats left out): ?type=history or ?type=unanswered. */
export async function GET(req:NextRequest,{params}:{params:Promise<{id:string}>}){try{
  const gate=await requireBuilder(req);if(gate.response)return gate.response;
  const bot=await ownedBot(gate.user.id,(await params).id);if(!bot)return notFound();
  const type=req.nextUrl.searchParams.get('type');
  let csv:string,name:string;
  if(type==='history'){
    const [rows]=await database().query<RowDataPacket[]>(`SELECT c.id AS conversation,c.created_at AS started,m.created_at AS at,m.role,m.content,m.answered
      FROM chatbot_messages m JOIN chatbot_conversations c ON c.id=m.conversation_id
      WHERE c.chatbot_id=? AND c.is_test=0 ORDER BY c.created_at,m.id LIMIT ${MAX_ROWS}`,[bot.id]);
    csv=toCsv(['Conversation','Conversation started (UTC)','Message time (UTC)','From','Message','Answered from documents'],
      rows.map(r=>[r.conversation,utc(r.started),utc(r.at),r.role==='user'?'Visitor':'Chatbot',r.content,r.role==='user'?'':r.answered?'Yes':'No']));
    name='chat-history';
  }else if(type==='unanswered'){
    const [rows]=await database().query<RowDataPacket[]>(`SELECT m.created_at AS at,c.id AS conversation,
        (SELECT u.content FROM chatbot_messages u WHERE u.conversation_id=m.conversation_id AND u.id<m.id AND u.role='user' ORDER BY u.id DESC LIMIT 1) AS question
      FROM chatbot_messages m JOIN chatbot_conversations c ON c.id=m.conversation_id
      WHERE c.chatbot_id=? AND c.is_test=0 AND m.role='assistant' AND m.answered=0 ORDER BY m.created_at DESC LIMIT ${MAX_ROWS}`,[bot.id]);
    csv=toCsv(['Asked (UTC)','Question','Conversation'],rows.map(r=>[utc(r.at),r.question,r.conversation]));
    name='unanswered-questions';
  }else return failJson('Choose type=history or type=unanswered.');
  const slug=bot.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'chatbot';
  return new NextResponse(csv,{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename="${slug}-${name}.csv"`,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}catch(e){return handleError(e)}}
