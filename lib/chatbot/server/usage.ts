import 'server-only';
import {randomUUID} from 'node:crypto';
import type {ResultSetHeader,RowDataPacket} from 'mysql2';
import type {PoolConnection} from 'mysql2/promise';
import {database} from '@/lib/db';
import {DAILY_REPLY_LIMIT} from '../config';
import {aiConfig} from './ai';

/** The daily allowance. EDITGOO_CHATBOT_DAILY_REPLIES changes it for every account without a code change. */
export function dailyReplyLimit(){
  const configured=Number(process.env.EDITGOO_CHATBOT_DAILY_REPLIES);
  return Number.isSafeInteger(configured)&&configured>=1&&configured<=100_000?configured:DAILY_REPLY_LIMIT;
}

/** A reply that cannot start: the allowance is used up (`reached`), or the last replies are still being generated. */
export class ReplyLimitError extends Error{
  constructor(message:string,public reached:boolean,public status=429,public resetLabel='00:00 UTC'){super(message)}
}

export type ReplyUsage={limit:number;used:number;remaining:number;resetsAt:string};
const usageOf=(limit:number,used:number,resetsAt:unknown):ReplyUsage=>
  ({limit,used,remaining:Math.max(0,limit-used),resetsAt:new Date(resetsAt as string).toISOString()});

/** Days and expiry use the database clock, so every server process agrees on when a UTC day ends. */
export async function chatbotUsage(userId:string):Promise<ReplyUsage>{
  const [[row]]=await database().execute<RowDataPacket[]>(
    "SELECT COUNT(*) AS used,CAST(UTC_DATE()+INTERVAL 1 DAY AS DATETIME) AS resets FROM chatbot_replies WHERE user_id=? AND day=UTC_DATE() AND status='done'",[userId]);
  return usageOf(dailyReplyLimit(),Number(row.used),row.resets);
}

/** Longer than embedding plus answering can take, so a running reply never loses its place to another one. */
const leaseSeconds=()=>Math.ceil((aiConfig()?.timeoutMs??120_000)*2/1000)+60;

export type Reservation={id:string}|{id?:undefined;conversationId:string;messageId:number};

/**
 * Takes one place in today's allowance before any inference starts. Requests of one account wait for each other on the
 * user row, so parallel requests cannot exceed the limit. Places of replies that never finished expire on their own.
 * Sending the same requestId again returns the saved reply (or 409 while it is still running) and uses no extra place.
 */
export async function reserveReply(userId:string,chatbotId:string,requestId:string):Promise<Reservation>{
  const limit=dailyReplyLimit(),conn=await database().getConnection();
  try{
    await conn.beginTransaction();
    await conn.execute('SELECT id FROM users WHERE id=? FOR UPDATE',[userId]);
    await conn.execute("DELETE FROM chatbot_replies WHERE user_id=? AND status='pending' AND expires_at<=UTC_TIMESTAMP(3)",[userId]);
    const [[same]]=await conn.execute<RowDataPacket[]>('SELECT status,conversation_id,message_id FROM chatbot_replies WHERE chatbot_id=? AND request_id=?',[chatbotId,requestId]);
    if(same){
      await conn.rollback();
      if(same.status==='done'&&same.message_id)return {conversationId:String(same.conversation_id),messageId:Number(same.message_id)};
      throw new ReplyLimitError('This message is already being answered.',false,409);
    }
    const [[row]]=await conn.execute<RowDataPacket[]>(
      "SELECT COUNT(*) AS taken,COALESCE(SUM(status='done'),0) AS done FROM chatbot_replies WHERE user_id=? AND day=UTC_DATE()",[userId]);
    if(Number(row.taken)>=limit){
      await conn.rollback();
      throw Number(row.done)>=limit
        ?new ReplyLimitError(`You have used all ${limit} AI replies for today. The allowance resets at 00:00 UTC.`,true)
        :new ReplyLimitError('Other replies are still being generated. Please try again in a moment.',false);
    }
    const id=randomUUID();
    await conn.execute('INSERT INTO chatbot_replies (id,user_id,chatbot_id,request_id,day,expires_at) VALUES (?,?,?,?,UTC_DATE(),UTC_TIMESTAMP(3)+INTERVAL ? SECOND)',
      [id,userId,chatbotId,requestId,leaseSeconds()]);
    await conn.commit();
    return {id};
  }catch(error){await conn.rollback().catch(()=>{});throw error}
  finally{conn.release()}
}

/** Counts the reply, in the same transaction that saves its text. */
export async function completeReply(conn:PoolConnection,id:string,conversationId:string,messageId:number){
  const [result]=await conn.execute<ResultSetHeader>("UPDATE chatbot_replies SET status='done',conversation_id=?,message_id=? WHERE id=? AND status='pending'",[conversationId,messageId,id]);
  if(result.affectedRows!==1)throw new Error('The reply reservation expired.');
}

/** Gives the place back after a failed reply. */
export const releaseReply=(id:string)=>database().execute("DELETE FROM chatbot_replies WHERE id=? AND status='pending'",[id]);
