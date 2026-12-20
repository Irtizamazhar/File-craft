import {randomUUID} from 'node:crypto';
import {NextRequest,NextResponse} from 'next/server';
import type {RowDataPacket} from 'mysql2';
import {database} from '@/lib/db';
import {handleError,failJson,readJson} from '@/lib/http';
import {LIMITS,botJson,requireBuilder,type BotRow} from '@/lib/chatbot/server/access';
import {chatbotUsage} from '@/lib/chatbot/server/usage';
export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function GET(req:NextRequest){try{
  const gate=await requireBuilder(req);if(gate.response)return gate.response;
  const [rows]=await database().execute<RowDataPacket[]>('SELECT * FROM chatbots WHERE user_id=? ORDER BY created_at',[gate.user.id]);
  return NextResponse.json({chatbots:(rows as BotRow[]).map(botJson),max:LIMITS.chatbots,usage:await chatbotUsage(gate.user.id)},{headers:{'Cache-Control':'no-store'}});
}catch(e){return handleError(e)}}

export async function POST(req:NextRequest){try{
  const gate=await requireBuilder(req,true);if(gate.response)return gate.response;
  const data=await readJson(req);
  const name=String(data.name||'').trim().slice(0,80)||'My chatbot';
  const id=randomUUID();
  const conn=await database().getConnection();
  try{
    await conn.beginTransaction();
    await conn.execute('SELECT id FROM users WHERE id=? FOR UPDATE',[gate.user.id]);
    const [[count]]=await conn.execute<RowDataPacket[]>('SELECT COUNT(*) AS n FROM chatbots WHERE user_id=?',[gate.user.id]);
    if(Number(count.n)>=LIMITS.chatbots){
      await conn.rollback();
      return failJson('You can have up to '+LIMITS.chatbots+' chatbots. Delete one to add another.',409);
    }
    await conn.execute('INSERT INTO chatbots (id,user_id,name,welcome_message) VALUES (?,?,?,?)',[id,gate.user.id,name,'Hi! Ask me anything about '+name+'.']);
    await conn.commit();
  }catch(error){await conn.rollback();throw error}
  finally{conn.release()}
  const [rows]=await database().execute<RowDataPacket[]>('SELECT * FROM chatbots WHERE id=?',[id]);
  return NextResponse.json({chatbot:botJson(rows[0] as BotRow)},{status:201});
}catch(e){return handleError(e)}}
