import {NextRequest,NextResponse} from 'next/server';
import type {RowDataPacket} from 'mysql2';
import {database} from '@/lib/db';
import {handleError} from '@/lib/http';
import {notFound,ownedBot,requireBuilder} from '@/lib/chatbot/server/access';
export const runtime='nodejs';
export const dynamic='force-dynamic';

/** Basic analytics and the latest conversations from visitors (test chats excluded). */
export async function GET(req:NextRequest,{params}:{params:Promise<{id:string}>}){try{
  const gate=await requireBuilder(req);if(gate.response)return gate.response;
  const bot=await ownedBot(gate.user.id,(await params).id);if(!bot)return notFound();
  const db=database();
  const [[totals]]=await db.execute<RowDataPacket[]>(`SELECT
    (SELECT COUNT(*) FROM chatbot_conversations WHERE chatbot_id=? AND is_test=0) AS conversations,
    (SELECT COUNT(*) FROM chatbot_messages m JOIN chatbot_conversations c ON c.id=m.conversation_id WHERE c.chatbot_id=? AND c.is_test=0 AND m.role='user') AS questions,
    (SELECT COUNT(*) FROM chatbot_messages m JOIN chatbot_conversations c ON c.id=m.conversation_id WHERE c.chatbot_id=? AND c.is_test=0 AND m.role='assistant' AND m.answered=0) AS unanswered`,[bot.id,bot.id,bot.id]);
  const [days]=await db.execute<RowDataPacket[]>(`SELECT DATE_FORMAT(m.created_at,'%Y-%m-%d') AS day,COUNT(*) AS n FROM chatbot_messages m
    JOIN chatbot_conversations c ON c.id=m.conversation_id WHERE c.chatbot_id=? AND c.is_test=0 AND m.role='user'
    AND m.created_at>=DATE_SUB(CURRENT_DATE,INTERVAL 13 DAY) GROUP BY day ORDER BY day`,[bot.id]);
  const [recent]=await db.execute<RowDataPacket[]>(`SELECT c.id,c.message_count,DATE_FORMAT(c.last_message_at,'%Y-%m-%d %H:%i') AS last_at,
    (SELECT m.content FROM chatbot_messages m WHERE m.conversation_id=c.id AND m.role='user' ORDER BY m.id LIMIT 1) AS first_question
    FROM chatbot_conversations c WHERE c.chatbot_id=? AND c.is_test=0 ORDER BY c.last_message_at DESC LIMIT 30`,[bot.id]);
  return NextResponse.json({
    totals:{conversations:Number(totals.conversations),questions:Number(totals.questions),unanswered:Number(totals.unanswered)},
    days:days.map(d=>({day:String(d.day),count:Number(d.n)})),
    conversations:recent.map(c=>({id:c.id,messages:Number(c.message_count),lastAt:c.last_at,firstQuestion:String(c.first_question||'').slice(0,160)})),
  },{headers:{'Cache-Control':'no-store'}});
}catch(e){return handleError(e)}}
