import 'server-only';
import {spawn} from 'node:child_process';
import {mkdir,open,readFile,rm,stat,statfs,truncate} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type {RowDataPacket} from 'mysql2';
import {database} from '@/lib/db';
import {MAX_CHUNKS_PER_BOT,MAX_INDEXED_CHARS,UPLOAD_CHUNK_BYTES,type DocKind} from '../config';
import {chunkText,toBlob} from '../rag';
import {AiError,aiConfig,embed} from './ai';
import {invalidate} from './chat';

/** Upload parts live here until their text is extracted, then they are deleted. */
export function uploadDir(){return process.env.CHATBOT_UPLOAD_DIR||path.join(os.tmpdir(),'editgoo-chatbot-uploads')}
const partPath=(id:string)=>path.join(uploadDir(),id+'.part');

export type UploadRow={id:string;chatbot_id:string;file_name:string;file_type:DocKind;size_bytes:number;received_bytes:number;status:'uploading'|'complete'|'failed'};
export class UploadError extends Error{constructor(message:string,public status=400,public received?:number){super(message)}}

// One write at a time per upload (the app runs as one Node process).
const locks=new Map<string,Promise<unknown>>();
function withLock<T>(key:string,fn:()=>Promise<T>):Promise<T>{
  const run=(locks.get(key)||Promise.resolve()).then(fn);
  const tail=run.catch(()=>undefined);
  locks.set(key,tail);
  void tail.then(()=>{if(locks.get(key)===tail)locks.delete(key)});
  return run;
}

export async function getUpload(botId:string,uploadId:string){
  const [rows]=await database().execute<RowDataPacket[]>('SELECT * FROM chatbot_uploads WHERE id=? AND chatbot_id=? LIMIT 1',[uploadId,botId]);
  const row=rows[0];
  return row?{...row,size_bytes:Number(row.size_bytes),received_bytes:Number(row.received_bytes)} as UploadRow:null;
}

/** Deletes unfinished uploads older than a day (their part files too). */
export async function cleanStaleUploads(){
  const [rows]=await database().query<RowDataPacket[]>("SELECT id FROM chatbot_uploads WHERE status='uploading' AND updated_at<DATE_SUB(CURRENT_TIMESTAMP,INTERVAL 1 DAY) LIMIT 100");
  for(const r of rows){await rm(partPath(String(r.id)),{force:true});await database().execute('DELETE FROM chatbot_uploads WHERE id=?',[r.id])}
}

export async function ensureSpace(bytes:number){
  await mkdir(uploadDir(),{recursive:true});
  try{const s=await statfs(uploadDir());if(Number(s.bavail)*Number(s.bsize)<bytes+200*1024*1024)throw new UploadError('The server does not have enough free storage for this file right now.',507)}
  catch(e){if(e instanceof UploadError)throw e}
}

/** Reads a request body of at most `max` bytes. */
async function readBody(body:ReadableStream<Uint8Array>|null,max:number){
  const reader=body?.getReader();if(!reader)throw new UploadError('The upload chunk is missing.');
  const parts:Uint8Array[]=[];let size=0;
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max){await reader.cancel();throw new UploadError('The upload chunk is too large.',413)}parts.push(value)}
  return Buffer.concat(parts);
}

/** Appends the chunk that starts at `offset`. Chunks are sent in order; a chunk already stored is accepted again
 * (so a retry after a lost response is safe). Returns the bytes the server now holds. */
export function writeChunk(upload:UploadRow,offset:number,body:ReadableStream<Uint8Array>|null){
  return withLock(upload.id,async()=>{
    const fresh=await getUpload(upload.chatbot_id,upload.id);
    if(!fresh||fresh.status!=='uploading')throw new UploadError('This upload is no longer active. Start it again.',410);
    const file=partPath(fresh.id);
    let received=fresh.received_bytes;
    const onDisk=await stat(file).then(s=>s.size).catch(()=>0);
    if(onDisk>received)await truncate(file,received);
    if(onDisk<received){received=onDisk;await database().execute('UPDATE chatbot_uploads SET received_bytes=? WHERE id=?',[received,fresh.id])}
    const expected=Math.min(UPLOAD_CHUNK_BYTES,fresh.size_bytes-offset);
    if(!Number.isSafeInteger(offset)||offset<0||offset%UPLOAD_CHUNK_BYTES!==0||expected<=0)throw new UploadError('Invalid chunk offset.',400,received);
    if(offset+expected<=received){await body?.cancel();return received}
    if(offset!==received){await body?.cancel();throw new UploadError('Chunk out of order.',409,received)}
    const data=await readBody(body,UPLOAD_CHUNK_BYTES);
    if(data.length!==expected)throw new UploadError('The chunk arrived incomplete. Retrying will resend it.',400,received);
    await mkdir(uploadDir(),{recursive:true});
    const handle=await open(file,'a');
    try{await handle.write(data)}finally{await handle.close()}
    received+=data.length;
    await database().execute('UPDATE chatbot_uploads SET received_bytes=? WHERE id=?',[received,fresh.id]);
    return received;
  });
}

async function looksValid(kind:DocKind,file:string){
  const handle=await open(file,'r');
  try{
    const buf=Buffer.alloc(kind==='txt'?65536:1024);const {bytesRead}=await handle.read(buf,0,buf.length,0);const head=buf.subarray(0,bytesRead);
    if(kind==='pdf')return head.toString('latin1').includes('%PDF-');
    if(kind==='docx')return head[0]===0x50&&head[1]===0x4b&&head[2]===0x03&&head[3]===0x04;
    return !head.includes(0);
  }finally{await handle.close()}
}

/** Checks the finished upload and turns it into a document that is processed in the background. */
export function completeUpload(upload:UploadRow){
  return withLock(upload.id,async()=>{
    const fresh=await getUpload(upload.chatbot_id,upload.id);
    if(!fresh)throw new UploadError('Upload not found.',404);
    if(fresh.status==='complete')return fresh.id;
    const onDisk=await stat(partPath(fresh.id)).then(s=>s.size).catch(()=>-1);
    if(fresh.received_bytes!==fresh.size_bytes||onDisk!==fresh.size_bytes)throw new UploadError('The upload is not finished yet.',409,Math.max(0,Math.min(onDisk,fresh.received_bytes)));
    if(!await looksValid(fresh.file_type,partPath(fresh.id))){
      await rm(partPath(fresh.id),{force:true});
      await database().execute("UPDATE chatbot_uploads SET status='failed' WHERE id=?",[fresh.id]);
      throw new UploadError(`This file is not a valid ${fresh.file_type.toUpperCase()} file.`,422);
    }
    await database().execute('INSERT INTO chatbot_documents (id,chatbot_id,file_name,file_type,size_bytes) VALUES (?,?,?,?,?)',
      [fresh.id,fresh.chatbot_id,fresh.file_name,fresh.file_type,fresh.size_bytes]);
    await database().execute("UPDATE chatbot_uploads SET status='complete' WHERE id=?",[fresh.id]);
    enqueue(fresh.id);
    return fresh.id;
  });
}

// Documents are processed one at a time so a large file does not starve the server or the AI server.
let queue:Promise<void>=Promise.resolve();
const active=new Map<string,Promise<void>>();
export const isProcessing=(docId:string)=>active.has(docId);
/** Queues a document for text extraction and the AI index. The promise settles when its turn is over (never rejects). */
export function enqueue(docId:string):Promise<void>{
  const running=active.get(docId);if(running)return running;
  const job=queue.then(()=>processDocument(docId)).catch(()=>undefined).finally(()=>{active.delete(docId)});
  active.set(docId,job);
  queue=job;
  return job;
}

function extract(kind:DocKind,input:string,output:string,maxChars:number){
  return new Promise<void>((resolve,reject)=>{
    const child=spawn(process.execPath,['--max-old-space-size=4096',path.join(process.cwd(),'scripts','chatbot-extract.mjs'),kind,input,output,String(maxChars)],{stdio:['ignore','ignore','pipe'],windowsHide:true});
    let err='';
    child.stderr.on('data',d=>{err=(err+d).slice(-2000)});
    const timer=setTimeout(()=>child.kill(),20*60*1000);
    child.on('error',()=>{clearTimeout(timer);reject(new Error('Text extraction could not start.'))});
    child.on('close',code=>{
      clearTimeout(timer);
      if(code===0)return resolve();
      let message='Text extraction failed.';
      try{message=JSON.parse(err.slice(err.indexOf('{"error"'))).error||message}catch{if(code===null)message='Text extraction took too long.'}
      reject(new Error(message));
    });
  });
}

const setStatus=(docId:string,status:string,error:string|null)=>database().execute('UPDATE chatbot_documents SET status=?,error=? WHERE id=?',[status,error?.slice(0,255)??null,docId]);

async function processDocument(docId:string){
  const db=database();
  const [docs]=await db.execute<RowDataPacket[]>('SELECT id,chatbot_id,file_type,chunk_count FROM chatbot_documents WHERE id=? LIMIT 1',[docId]);
  const doc=docs[0];if(!doc)return;
  const botId=String(doc.chatbot_id);
  let note:string|null=null;
  try{
    if(Number(doc.chunk_count)===0){
      const input=partPath(docId),output=input+'.txt';
      if(await stat(input).then(()=>false,()=>true))throw new Error('The uploaded file is no longer on the server. Delete this document and upload it again.');
      await db.execute('DELETE FROM chatbot_chunks WHERE document_id=?',[docId]); // left over from an interrupted run
      const [[used]]=await db.execute<RowDataPacket[]>('SELECT COUNT(*) AS n FROM chatbot_chunks WHERE chatbot_id=?',[botId]);
      const room=MAX_CHUNKS_PER_BOT-Number(used.n);
      if(room<=0)throw new Error('This chatbot already holds the most text it can search. Delete a document first.');
      await extract(doc.file_type,input,output,MAX_INDEXED_CHARS);
      const text=await readFile(output,'utf8');
      await rm(output,{force:true});
      let chunks=chunkText(text);
      if(!chunks.length)throw new Error('No text was found. Scanned documents without a text layer are not supported.');
      if(text.length>=MAX_INDEXED_CHARS)note='Only the first 3 million characters were added.';
      if(chunks.length>room){chunks=chunks.slice(0,room);note='Only part of this document was added: the chatbot reached its text limit.'}
      for(let i=0;i<chunks.length;i+=200){
        const slice=chunks.slice(i,i+200);
        await db.query('INSERT INTO chatbot_chunks (document_id,chatbot_id,position,content) VALUES ?',[slice.map((c,j)=>[docId,botId,i+j,c])]);
      }
      await db.execute('UPDATE chatbot_documents SET chunk_count=?,error=? WHERE id=?',[chunks.length,note,docId]);
      await rm(input,{force:true});
    }else{
      const [[row]]=await db.execute<RowDataPacket[]>('SELECT error FROM chatbot_documents WHERE id=?',[docId]);
      note=row?.error&&String(row.error).startsWith('Only ')?String(row.error):null;
    }
    if(!aiConfig())throw new AiError('Text extracted, but the AI server is not configured (OLLAMA_URL). Set it up, then select Retry.');
    for(;;){
      const [rows]=await db.execute<RowDataPacket[]>('SELECT id,content FROM chatbot_chunks WHERE document_id=? AND embedding IS NULL ORDER BY position LIMIT 64',[docId]);
      if(!rows.length)break;
      const vectors=await embed(rows.map(r=>String(r.content)),'document');
      for(let i=0;i<rows.length;i++)await db.execute('UPDATE chatbot_chunks SET embedding=? WHERE id=?',[Buffer.from(toBlob(vectors[i])),rows[i].id]);
    }
    await setStatus(docId,'ready',note);
  }catch(e){
    await setStatus(docId,'failed',e instanceof Error?e.message:'Processing failed.').catch(()=>undefined);
  }finally{
    invalidate(botId);
  }
}

export async function deleteFiles(ids:string[]){
  for(const id of ids){await rm(partPath(id),{force:true});await rm(partPath(id)+'.txt',{force:true})}
}
