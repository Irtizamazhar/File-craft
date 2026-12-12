import {randomUUID} from 'node:crypto';
import {NextRequest,NextResponse} from 'next/server';
import type {RowDataPacket} from 'mysql2';
import {database} from '@/lib/db';
import {failJson,handleError,readJson} from '@/lib/http';
import {MAX_DOCUMENTS_PER_BOT,UPLOAD_CHUNK_BYTES,docKind,uploadProblem} from '@/lib/chatbot/config';
import {notFound,ownedBot,requirePro} from '@/lib/chatbot/server/access';
import {UploadError,cleanStaleUploads,ensureSpace} from '@/lib/chatbot/server/documents';
export const runtime='nodejs';
export const dynamic='force-dynamic';

/** Starts a chunked upload: checks the name, type and size, then returns the upload id and chunk size. */
export async function POST(req:NextRequest,{params}:{params:Promise<{id:string}>}){try{
  const gate=await requirePro(req,true);if(gate.response)return gate.response;
  const bot=await ownedBot(gate.user.id,(await params).id);if(!bot)return notFound();
  const data=await readJson(req);
  const fileName=String(data.fileName||'').split(/[\\/]/).pop()!.replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(-255);
  const size=Number(data.size),type=String(data.type||'');
  const problem=uploadProblem(fileName,size,type);if(problem)return failJson(problem,problem.includes('500 MB')?413:415);
  await cleanStaleUploads();
  const [[count]]=await database().execute<RowDataPacket[]>("SELECT (SELECT COUNT(*) FROM chatbot_documents WHERE chatbot_id=?)+(SELECT COUNT(*) FROM chatbot_uploads WHERE chatbot_id=? AND status='uploading') AS n",[bot.id,bot.id]);
  if(Number(count.n)>=MAX_DOCUMENTS_PER_BOT)return failJson('A chatbot can have up to '+MAX_DOCUMENTS_PER_BOT+' documents.',409);
  await ensureSpace(size);
  const id=randomUUID();
  await database().execute('INSERT INTO chatbot_uploads (id,chatbot_id,file_name,file_type,size_bytes) VALUES (?,?,?,?,?)',[id,bot.id,fileName,docKind(fileName)!,size]);
  return NextResponse.json({uploadId:id,chunkSize:UPLOAD_CHUNK_BYTES,received:0},{status:201});
}catch(e){return e instanceof UploadError?failJson(e.message,e.status):handleError(e)}}
