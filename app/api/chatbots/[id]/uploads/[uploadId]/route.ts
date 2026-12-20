import {NextRequest,NextResponse} from 'next/server';
import {database} from '@/lib/db';
import {handleError} from '@/lib/http';
import {notFound,ownedBot,requireBuilder,validId} from '@/lib/chatbot/server/access';
import {UploadError,completeUpload,deleteFiles,getUpload,writeChunk} from '@/lib/chatbot/server/documents';
export const runtime='nodejs';
export const dynamic='force-dynamic';
type Ctx={params:Promise<{id:string;uploadId:string}>};

async function load(req:NextRequest,ctx:Ctx,write:boolean){
  const gate=await requireBuilder(req,write);if(gate.response)return {response:gate.response};
  const {id,uploadId}=await ctx.params;
  const bot=await ownedBot(gate.user.id,id);if(!bot||!validId(uploadId))return {response:notFound()};
  const upload=await getUpload(bot.id,uploadId);
  return upload?{upload}:{response:NextResponse.json({error:'Upload not found. Start it again.'},{status:404})};
}
const fail=(e:unknown)=>e instanceof UploadError?NextResponse.json({error:e.message,received:e.received},{status:e.status}):handleError(e);

/** Bytes the server holds, so an interrupted upload resumes where it stopped. */
export async function GET(req:NextRequest,ctx:Ctx){try{
  const r=await load(req,ctx,false);if(r.response)return r.response;
  return NextResponse.json({received:r.upload.received_bytes,size:r.upload.size_bytes,status:r.upload.status},{headers:{'Cache-Control':'no-store'}});
}catch(e){return fail(e)}}

/** One chunk of raw bytes at ?offset=. */
export async function PUT(req:NextRequest,ctx:Ctx){try{
  const r=await load(req,ctx,true);if(r.response)return r.response;
  const received=await writeChunk(r.upload,Number(req.nextUrl.searchParams.get('offset')),req.body);
  return NextResponse.json({received});
}catch(e){return fail(e)}}

/** Finishes the upload: the server checks the size and file type, then processes the document. */
export async function POST(req:NextRequest,ctx:Ctx){try{
  const r=await load(req,ctx,true);if(r.response)return r.response;
  const documentId=await completeUpload(r.upload);
  return NextResponse.json({documentId,status:'processing'});
}catch(e){return fail(e)}}

export async function DELETE(req:NextRequest,ctx:Ctx){try{
  const r=await load(req,ctx,true);if(r.response)return r.response;
  if(r.upload.status==='uploading'){await database().execute('DELETE FROM chatbot_uploads WHERE id=?',[r.upload.id]);await deleteFiles([r.upload.id])}
  return NextResponse.json({ok:true});
}catch(e){return fail(e)}}
