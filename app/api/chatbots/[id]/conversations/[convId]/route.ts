import {NextRequest,NextResponse} from 'next/server';
import type {RowDataPacket} from 'mysql2';
import {database} from '@/lib/db';
import {failJson,handleError} from '@/lib/http';
import {notFound,ownedBot,requireBuilder,validId} from '@/lib/chatbot/server/access';
export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function GET(req:NextRequest,{params}:{params:Promise<{id:string;convId:string}>}){try{
  const gate=await requireBuilder(req);if(gate.response)return gate.response;
  const {id,convId}=await params;
  const bot=await ownedBot(gate.user.id,id);if(!bot||!validId(convId))return notFound();
  const [conv]=await database().execute<RowDataPacket[]>('SELECT id FROM chatbot_conversations WHERE id=? AND chatbot_id=?',[convId,bot.id]);
  if(!conv.length)return failJson('Conversation not found.',404);
  const [rows]=await database().execute<RowDataPacket[]>("SELECT role,content,answered,DATE_FORMAT(created_at,'%Y-%m-%d %H:%i') AS at FROM chatbot_messages WHERE conversation_id=? ORDER BY id LIMIT 500",[convId]);
  return NextResponse.json({messages:rows.map(r=>({role:r.role,content:r.content,answered:!!r.answered,at:r.at}))},{headers:{'Cache-Control':'no-store'}});
}catch(e){return handleError(e)}}
