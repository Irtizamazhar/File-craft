import 'server-only';
import {randomUUID} from 'node:crypto';
import type {RowDataPacket} from 'mysql2';
import {database} from '@/lib/db';
import {MAX_QUESTION_CHARS} from '../config';
import {NO_ANSWER,fromBlob,systemPrompt,topMatches} from '../rag';
import {chat,embed,type ChatMessage} from './ai';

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
export async function answer(bot:{id:string;name:string},question:string,conversationId:string|null,isTest:boolean){
  const text=question.trim();
  if(!text)throw new ChatInputError('Type a question.');
  if(text.length>MAX_QUESTION_CHARS)throw new ChatInputError('Questions can be up to '+MAX_QUESTION_CHARS+' characters.');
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
    const [query]=await embed([text],'query');
    const matches=topMatches(query,index,5,.25);
    if(matches.length){
      const ids=matches.map(m=>m.item.id);
      const [rows]=await db.query<RowDataPacket[]>('SELECT id,content FROM chatbot_chunks WHERE id IN (?)',[ids]);
      const byId=new Map(rows.map(r=>[Number(r.id),String(r.content)]));
      passages=ids.map(id=>byId.get(id)).filter((p):p is string=>!!p);
    }
  }
  const reply=await chat([{role:'system',content:systemPrompt(bot.name,passages)},...history,{role:'user',content:text}]);
  const answered=passages.length>0&&!reply.includes(NO_ANSWER.slice(0,40));

  if(!convId){
    convId=randomUUID();
    await db.execute('INSERT INTO chatbot_conversations (id,chatbot_id,is_test) VALUES (?,?,?)',[convId,bot.id,isTest?1:0]);
  }
  await db.execute('INSERT INTO chatbot_messages (conversation_id,role,content,answered) VALUES (?,?,?,1),(?,?,?,?)',
    [convId,'user',text,convId,'assistant',reply,answered?1:0]);
  await db.execute('UPDATE chatbot_conversations SET message_count=message_count+2,last_message_at=CURRENT_TIMESTAMP WHERE id=?',[convId]);
  return {conversationId:convId,reply,answered};
}
