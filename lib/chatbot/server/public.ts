import 'server-only';
import {NextResponse} from 'next/server';
import type {RowDataPacket} from 'mysql2';
import {database} from '@/lib/db';
import {chatbotsEnabled} from './ai';
import type {BotRow} from './access';

// The embed widget runs on other websites, so its two routes allow any origin. They never use cookies.
export const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'86400'};
export const corsJson=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{...CORS,'Cache-Control':'no-store'}});
export const preflight=()=>new NextResponse(null,{status:204,headers:CORS});

/** A published chatbot of an active account, else null. */
export async function publishedBot(id:string){
  if(!chatbotsEnabled()||!/^[0-9a-f-]{36}$/.test(id))return null;
  const [rows]=await database().execute<RowDataPacket[]>(`SELECT b.* FROM chatbots b JOIN users u ON u.id=b.user_id
    WHERE b.id=? AND b.status='published' AND u.active=1 LIMIT 1`,[id]);
  return (rows[0] as BotRow|undefined)??null;
}
