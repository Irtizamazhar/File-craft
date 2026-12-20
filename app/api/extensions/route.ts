import {NextRequest,NextResponse} from 'next/server';
import type {RowDataPacket} from 'mysql2';
import {currentUser,validOrigin} from '@/lib/auth';
import {database} from '@/lib/db';
import {extensionBySlug} from '@/lib/extension-marketplace';
import {failJson,handleError,readJson} from '@/lib/http';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const privateJson=(data:unknown)=>NextResponse.json(data,{headers:{'Cache-Control':'private, no-store'}});

/** The extensions this account has activated. Every extension is free; an account is the only requirement. */
export async function GET(req:NextRequest){try{
  const user=await currentUser(req);
  if(!user)return privateJson({authenticated:false,active:[]});
  const [rows]=await database().execute<RowDataPacket[]>('SELECT slug FROM extension_activations WHERE user_id=?',[user.id]);
  return privateJson({authenticated:true,active:rows.map(row=>String(row.slug)).filter(slug=>extensionBySlug(slug))});
}catch(error){return handleError(error)}}

export async function POST(req:NextRequest){try{
  if(!validOrigin(req))return failJson('Invalid origin.',403);
  const user=await currentUser(req);
  if(!user)return failJson('Sign in to activate an extension.',401);
  const {slug,activate}=await readJson(req,512);
  const extension=typeof slug==='string'?extensionBySlug(slug):undefined;
  if(!extension||typeof activate!=='boolean')return failJson('Choose a valid extension and action.');
  await database().execute(activate
    ?'INSERT INTO extension_activations (user_id,slug) VALUES (?,?) ON DUPLICATE KEY UPDATE slug=slug'
    :'DELETE FROM extension_activations WHERE user_id=? AND slug=?',[user.id,extension.slug]);
  return privateJson({slug:extension.slug,active:activate});
}catch(error){return handleError(error)}}
