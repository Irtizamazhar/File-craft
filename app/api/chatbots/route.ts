import {randomUUID} from 'node:crypto';
import {NextRequest,NextResponse} from 'next/server';
import type {RowDataPacket} from 'mysql2';
import {database} from '@/lib/db';
import {handleError,failJson,readJson} from '@/lib/http';
import {MAX_CHATBOTS} from '@/lib/chatbot/config';
import {botJson,requirePro,type BotRow} from '@/lib/chatbot/server/access';
import {aiConfig} from '@/lib/chatbot/server/ai';
export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function GET(req:NextRequest){try{
  const gate=await requirePro(req);if(gate.response)return gate.response;
  const [rows]=await database().execute<RowDataPacket[]>('SELECT * FROM chatbots WHERE user_id=? ORDER BY created_at',[gate.user.id]);
  return NextResponse.json({chatbots:(rows as BotRow[]).map(botJson),aiConfigured:!!aiConfig(),max:MAX_CHATBOTS},{headers:{'Cache-Control':'no-store'}});
}catch(e){return handleError(e)}}

export async function POST(req:NextRequest){try{
  const gate=await requirePro(req,true);if(gate.response)return gate.response;
  const data=await readJson(req);
  const name=String(data.name||'').trim().slice(0,80)||'My chatbot';
  const [[count]]=await database().execute<RowDataPacket[]>('SELECT COUNT(*) AS n FROM chatbots WHERE user_id=?',[gate.user.id]);
  if(Number(count.n)>=MAX_CHATBOTS)return failJson('You can have up to '+MAX_CHATBOTS+' chatbots. Delete one to add another.',409);
  const id=randomUUID();
  await database().execute('INSERT INTO chatbots (id,user_id,name,welcome_message) VALUES (?,?,?,?)',[id,gate.user.id,name,'Hi! Ask me anything about '+name+'.']);
  const [rows]=await database().execute<RowDataPacket[]>('SELECT * FROM chatbots WHERE id=?',[id]);
  return NextResponse.json({chatbot:botJson(rows[0] as BotRow)},{status:201});
}catch(e){return handleError(e)}}
