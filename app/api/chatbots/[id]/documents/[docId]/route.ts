import {NextRequest,NextResponse} from 'next/server';
import type {RowDataPacket} from 'mysql2';
import {database} from '@/lib/db';
import {failJson,handleError} from '@/lib/http';
import {notFound,ownedBot,requireBuilder,validId} from '@/lib/chatbot/server/access';
import {deleteFiles,enqueue,isProcessing} from '@/lib/chatbot/server/documents';
import {invalidate} from '@/lib/chatbot/server/chat';
export const runtime='nodejs';
export const dynamic='force-dynamic';
type Ctx={params:Promise<{id:string;docId:string}>};

async function load(req:NextRequest,ctx:Ctx){
  const gate=await requireBuilder(req,true);if(gate.response)return {response:gate.response};
  const {id,docId}=await ctx.params;
  const bot=await ownedBot(gate.user.id,id);if(!bot||!validId(docId))return {response:notFound()};
  const [rows]=await database().execute<RowDataPacket[]>('SELECT id,status,file_type,chunk_count FROM chatbot_documents WHERE id=? AND chatbot_id=?',[docId,bot.id]);
  return rows[0]?{bot,doc:rows[0]}:{response:failJson('Document not found.',404)};
}

/** Retries a failed document (text extraction or embeddings). */
export async function POST(req:NextRequest,ctx:Ctx){try{
  const r=await load(req,ctx);if(r.response)return r.response;
  if(r.doc.status!=='failed'||isProcessing(String(r.doc.id)))return failJson('Only a failed document can be retried.',409);
  // A website whose pages were never stored has nothing to retry: it is read again with "Add a website".
  if(r.doc.file_type==='web'&&!Number(r.doc.chunk_count))return failJson('Add the website again to read it.',409);
  await database().execute("UPDATE chatbot_documents SET status='processing',error=NULL WHERE id=?",[r.doc.id]);
  enqueue(String(r.doc.id));
  return NextResponse.json({status:'processing'});
}catch(e){return handleError(e)}}

export async function DELETE(req:NextRequest,ctx:Ctx){try{
  const r=await load(req,ctx);if(r.response)return r.response;
  await database().execute('DELETE FROM chatbot_documents WHERE id=?',[r.doc.id]);
  await deleteFiles([String(r.doc.id)]);
  invalidate(r.bot.id);
  const [left]=await database().execute<RowDataPacket[]>("SELECT 1 FROM chatbot_documents WHERE chatbot_id=? AND status='ready' LIMIT 1",[r.bot.id]);
  if(!left.length&&r.bot.status==='published')await database().execute("UPDATE chatbots SET status='draft' WHERE id=?",[r.bot.id]);
  return NextResponse.json({ok:true,unpublished:!left.length&&r.bot.status==='published'});
}catch(e){return handleError(e)}}
