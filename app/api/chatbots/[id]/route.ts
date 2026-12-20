import {NextRequest,NextResponse} from 'next/server';
import type {RowDataPacket} from 'mysql2';
import {database} from '@/lib/db';
import {failJson,handleError,readJson} from '@/lib/http';
import {HEX_COLOR,MAX_LOGO_BYTES} from '@/lib/chatbot/config';
import {botJson,notFound,ownedBot,requireBuilder} from '@/lib/chatbot/server/access';
import {deleteFiles,isProcessing} from '@/lib/chatbot/server/documents';
import {isReadingWebsite} from '@/lib/chatbot/server/website';
import {invalidate} from '@/lib/chatbot/server/chat';
import {MAX_ALLOWED_SITES,cleanSites} from '@/lib/chatbot/sites';
export const runtime='nodejs';
export const dynamic='force-dynamic';
type Ctx={params:Promise<{id:string}>};

export async function GET(req:NextRequest,{params}:Ctx){try{
  const gate=await requireBuilder(req);if(gate.response)return gate.response;
  const bot=await ownedBot(gate.user.id,(await params).id);if(!bot)return notFound();
  const db=database();
  // A document left "processing" by a server restart is marked failed so it can be retried (a website whose pages
  // were not stored yet is added again instead).
  const [docs]=await db.execute<RowDataPacket[]>('SELECT id,file_name,file_type,size_bytes,status,error,chunk_count,created_at FROM chatbot_documents WHERE chatbot_id=? ORDER BY created_at',[bot.id]);
  for(const d of docs)if(d.status==='processing'&&!isProcessing(String(d.id))&&!isReadingWebsite(String(d.id))){
    d.status='failed';
    d.error=d.file_type==='web'&&!Number(d.chunk_count)?'Reading the website was interrupted. Add it again.':'Processing was interrupted. Select Retry.';
    await db.execute("UPDATE chatbot_documents SET status='failed',error=? WHERE id=? AND status='processing'",[d.error,d.id]);
  }
  const [[branding]]=await db.execute<RowDataPacket[]>('SELECT hide_credit FROM chatbot_branding_preferences WHERE chatbot_id=?',[bot.id]);
  return NextResponse.json({chatbot:botJson(bot),hideCredit:!!branding?.hide_credit,documents:docs.map(d=>({id:d.id,fileName:d.file_name,fileType:d.file_type,size:Number(d.size_bytes),status:d.status,message:d.error,chunks:Number(d.chunk_count)}))},{headers:{'Cache-Control':'no-store'}});
}catch(e){return handleError(e)}}

function logoProblem(logo:string){
  const m=/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(logo);
  if(!m)return 'The logo must be a PNG, JPG or WebP image.';
  const bytes=Buffer.from(m[2],'base64');
  if(bytes.length>MAX_LOGO_BYTES)return 'The logo must be 200 KB or smaller.';
  const ok=m[1]==='png'?bytes.subarray(0,4).equals(Buffer.from([0x89,0x50,0x4e,0x47])):m[1]==='jpeg'?bytes[0]===0xff&&bytes[1]===0xd8:bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP';
  return ok?null:'The logo file is not a valid image.';
}

export async function PATCH(req:NextRequest,{params}:Ctx){try{
  const gate=await requireBuilder(req,true);if(gate.response)return gate.response;
  const bot=await ownedBot(gate.user.id,(await params).id);if(!bot)return notFound();
  const data=await readJson(req,400*1024);
  if('hideCredit' in data&&typeof data.hideCredit!=='boolean')return failJson('Choose whether to show the Editgoo credit.');
  const next={...bot};
  if('name' in data){const v=String(data.name??'').trim();if(!v||v.length>80)return failJson('Name must be 1 to 80 characters.');next.name=v}
  if('welcomeMessage' in data){const v=String(data.welcomeMessage??'').trim();if(!v||v.length>500)return failJson('Welcome message must be 1 to 500 characters.');next.welcome_message=v}
  if('primaryColor' in data){const v=String(data.primaryColor);if(!HEX_COLOR.test(v))return failJson('Choose a valid main color.');next.primary_color=v.toLowerCase()}
  if('accentColor' in data){const v=String(data.accentColor);if(!HEX_COLOR.test(v))return failJson('Choose a valid text color.');next.accent_color=v.toLowerCase()}
  if('logo' in data){
    if(data.logo===null)next.logo_data=null;
    else{const v=String(data.logo);const problem=logoProblem(v);if(problem)return failJson(problem);next.logo_data=v}
  }
  if('allowedSites' in data){
    const {sites,invalid}=cleanSites(data.allowedSites);
    if(invalid.length)return failJson('Not a website address: '+invalid.join(', ')+'. Enter addresses like example.com.');
    if(Array.isArray(data.allowedSites)&&data.allowedSites.filter(s=>String(s??'').trim()).length>MAX_ALLOWED_SITES)return failJson(`Add up to ${MAX_ALLOWED_SITES} websites.`);
    next.allowed_sites=sites.length?sites.join('\n'):null;
  }
  if('status' in data){
    const v=data.status==='published'?'published':'draft';
    if(v==='published'){
      const [ready]=await database().execute<RowDataPacket[]>("SELECT 1 FROM chatbot_documents WHERE chatbot_id=? AND status='ready' LIMIT 1",[bot.id]);
      if(!ready.length)return failJson('Add at least one document that is ready before publishing.',409);
    }
    next.status=v;
  }
  await database().execute('UPDATE chatbots SET name=?,welcome_message=?,primary_color=?,accent_color=?,logo_data=?,allowed_sites=?,status=? WHERE id=?',
    [next.name,next.welcome_message,next.primary_color,next.accent_color,next.logo_data,next.allowed_sites??null,next.status,bot.id]);
  if(typeof data.hideCredit==='boolean'){
    await database().execute('INSERT INTO chatbot_branding_preferences (chatbot_id,hide_credit) VALUES (?,?) ON DUPLICATE KEY UPDATE hide_credit=?',
      [bot.id,Number(data.hideCredit),Number(data.hideCredit)]);
  }
  return NextResponse.json({chatbot:botJson(next)});
}catch(e){return handleError(e)}}

export async function DELETE(req:NextRequest,{params}:Ctx){try{
  const gate=await requireBuilder(req,true);if(gate.response)return gate.response;
  const bot=await ownedBot(gate.user.id,(await params).id);if(!bot)return notFound();
  const [ids]=await database().execute<RowDataPacket[]>('SELECT id FROM chatbot_uploads WHERE chatbot_id=? UNION SELECT id FROM chatbot_documents WHERE chatbot_id=?',[bot.id,bot.id]);
  await database().execute('DELETE FROM chatbots WHERE id=?',[bot.id]);
  await deleteFiles(ids.map(r=>String(r.id)));
  invalidate(bot.id);
  return NextResponse.json({ok:true});
}catch(e){return handleError(e)}}
