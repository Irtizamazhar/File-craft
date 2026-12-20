import 'server-only';
import {randomUUID} from 'node:crypto';
import type {ResultSetHeader,RowDataPacket} from 'mysql2';
import {database} from '@/lib/db';
import {MAX_QUESTION_CHARS} from '../config';
import {NO_ANSWER,fromBlob,systemPrompt,topMatches} from '../rag';
import {chat,embed,type ChatMessage} from './ai';
import {ReplyLimitError,completeReply,releaseReply,reserveReply} from './usage';

type Indexed={id:number;vector:Float32Array};
// Embeddings of each chatbot, kept in memory for 10 minutes (least recently used first out, about 200 MB at most).
const cache=new Map<string,{at:number;bytes:number;items:Indexed[]}>();
const CACHE_BYTES=200*1024*1024;
export function invalidate(botId:string){cache.delete(botId)}

async function loadIndex(botId:string){
  const hit=cache.get(botId);
  if(hit&&Date.now()-hit.at<600000){cache.delete(botId);cache.set(botId,hit);return hit.items}
  const [rows]=await database().query<RowDataPacket[]>(
    "SELECT c.id,c.embedding FROM chatbot_chunks c JOIN chatbot_documents d ON d.id=c.document_id WHERE c.chatbot_id=? AND d.status='ready' AND c.embedding IS NOT NULL",[botId]);
  const items=rows.map(r=>({id:Number(r.id),vector:fromBlob(r.embedding as Buffer)}));
  const bytes=items.reduce((sum,i)=>sum+i.vector.byteLength+32,0);
  cache.set(botId,{at:Date.now(),bytes,items});
  let total=[...cache.values()].reduce((s,e)=>s+e.bytes,0);
  for(const [key,entry] of cache){if(total<=CACHE_BYTES||key===botId)break;cache.delete(key);total-=entry.bytes}
  return items;
}

export class ChatInputError extends Error{}

/** Answers one question from the chatbot's documents and saves both messages to the conversation. */
export async function answer(bot:{id:string;name:string;user_id:string},question:string,conversationId:string|null,isTest:boolean,requestId?:unknown){
  const text=question.trim();
  if(!text)throw new ChatInputError('Type a question.');
  if(text.length>MAX_QUESTION_CHARS)throw new ChatInputError('Questions can be up to '+MAX_QUESTION_CHARS+' characters.');
  const request=typeof requestId==='string'&&/^[0-9a-f-]{36}$/.test(requestId)?requestId:randomUUID();
  const reserved=await reserveReply(bot.user_id,bot.id,request);
  if(reserved.id===undefined)return savedReply(bot.id,reserved.conversationId,reserved.messageId,text,isTest);
  try{return await generateReply(bot,text,conversationId,isTest,reserved.id)}
  catch(error){await releaseReply(reserved.id).catch(()=>{});throw error}
}

/** The reply already given to a repeated request, when it is the same question in the same chatbot and mode. */
async function savedReply(botId:string,conversationId:string,messageId:number,question:string,isTest:boolean){
  const [rows]=await database().execute<RowDataPacket[]>(`SELECT m.role,m.content,m.answered FROM chatbot_messages m JOIN chatbot_conversations c ON c.id=m.conversation_id
    WHERE c.id=? AND c.chatbot_id=? AND c.is_test=? AND m.id<=? ORDER BY m.id DESC LIMIT 2`,[conversationId,botId,isTest?1:0,messageId]);
  if(rows.length!==2||rows[0].role!=='assistant'||rows[1].content!==question)throw new ReplyLimitError('This request was already used. Send the message again.',false,409);
  return {conversationId,reply:String(rows[0].content),answered:!!rows[0].answered};
}

async function generateReply(bot:{id:string;name:string},text:string,conversationId:string|null,isTest:boolean,reservation:string){
  const db=database();
  let convId:string|null=null;
  if(conversationId&&/^[0-9a-f-]{36}$/.test(conversationId)){
    const [rows]=await db.execute<RowDataPacket[]>('SELECT id FROM chatbot_conversations WHERE id=? AND chatbot_id=? AND is_test=? LIMIT 1',[conversationId,bot.id,isTest?1:0]);
    if(rows.length)convId=conversationId;
  }
  const history:ChatMessage[]=[];
  if(convId){
    const [rows]=await db.execute<RowDataPacket[]>('SELECT role,content FROM chatbot_messages WHERE conversation_id=? ORDER BY id DESC LIMIT 6',[convId]);
    for(const r of rows.reverse())history.push({role:r.role,content:String(r.content)});
  }

  const index=await loadIndex(bot.id);
  let passages:string[]=[];
  if(index.length){
    const find=async(query:string)=>topMatches((await embed([query],'query'))[0],index,5);
    let matches=await find(text);
    // A follow-up such as "And on Saturday?" only makes sense together with the question before it.
    const previous=history.filter(m=>m.role==='user').at(-1)?.content;
    if(!matches.length&&previous)matches=await find(previous+'\n'+text);
    if(matches.length){
      const ids=matches.map(m=>m.item.id);
      const [rows]=await db.query<RowDataPacket[]>('SELECT id,content FROM chatbot_chunks WHERE id IN (?)',[ids]);
      const byId=new Map(rows.map(r=>[Number(r.id),String(r.content)]));
      passages=ids.map(id=>byId.get(id)).filter((p):p is string=>!!p);
    }
  }
  // Without a matching passage the model would answer from its own knowledge, so it is not asked.
  const reply=!passages.length?NO_ANSWER:await chat([{role:'system',content:systemPrompt(bot.name,passages)},...history,{role:'user',content:text}]);
  const answered=passages.length>0&&!reply.includes(NO_ANSWER.slice(0,40));

  const conn=await db.getConnection();
  try{
    await conn.beginTransaction();
    if(!convId){
      convId=randomUUID();
      await conn.execute('INSERT INTO chatbot_conversations (id,chatbot_id,is_test) VALUES (?,?,?)',[convId,bot.id,isTest?1:0]);
    }
    await conn.execute("INSERT INTO chatbot_messages (conversation_id,role,content) VALUES (?,'user',?)",[convId,text]);
    const [saved]=await conn.execute<ResultSetHeader>("INSERT INTO chatbot_messages (conversation_id,role,content,answered) VALUES (?,'assistant',?,?)",[convId,reply,answered?1:0]);
    await conn.execute('UPDATE chatbot_conversations SET message_count=message_count+2,last_message_at=CURRENT_TIMESTAMP WHERE id=?',[convId]);
    await completeReply(conn,reservation,convId,saved.insertId);
    await conn.commit();
  }catch(error){await conn.rollback().catch(()=>{});throw error}
  finally{conn.release()}
  return {conversationId:convId,reply,answered};
}
