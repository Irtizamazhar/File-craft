import {NextRequest,NextResponse} from 'next/server';
import type {RowDataPacket} from 'mysql2';
import {database} from '@/lib/db';
import {currentUser,validOrigin} from '@/lib/auth';
import {BodyError,failJson,readJson,unexpected} from '@/lib/http';
import {throttle} from '@/lib/rate';
import {isPro} from '@/lib/plan';
import {getTool} from '@/lib/tools';
import {canSavePreset,cleanPreset} from '@/lib/presets';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const noStore={'Cache-Control':'no-store'};

/** Pro: the user's saved settings for one catalog tool (settings only, never files or passwords). */
async function gate(req:NextRequest,slug:string,write:boolean){
  if(write&&!validOrigin(req))return {response:failJson('Invalid origin.',403)};
  const tool=getTool(slug);
  if(!tool||!canSavePreset(tool.controls))return {response:failJson('This tool has no settings to save.',404)};
  const user=await currentUser(req);
  if(!user)return {response:failJson('Sign in to save your settings.',401)};
  if(!await isPro(user.id))return {response:NextResponse.json({error:'Saved settings are part of Editgoo Pro.',code:'pro'},{status:402})};
  return {user,tool,response:undefined};
}

export async function GET(req:NextRequest,{params}:{params:Promise<{slug:string}>}){
  try{
    const {slug}=await params;
    const g=await gate(req,slug,false);if(g.response)return g.response;
    const [rows]=await database().execute<RowDataPacket[]>('SELECT options,updated_at FROM tool_presets WHERE user_id=? AND tool_slug=? LIMIT 1',[g.user.id,slug]);
    let options:Record<string,string>|null=null;
    try{options=rows[0]?cleanPreset(g.tool.controls,JSON.parse(String(rows[0].options))):null}catch{options=null}
    return NextResponse.json({options,updatedAt:rows[0]?new Date(rows[0].updated_at).toISOString():null},{headers:noStore});
  }catch(e){return unexpected(e)}
}

export async function PUT(req:NextRequest,{params}:{params:Promise<{slug:string}>}){
  try{
    const {slug}=await params;
    const g=await gate(req,slug,true);if(g.response)return g.response;
    if(throttle('preset:'+g.user.id,60,3600000))return failJson('Too many changes. Try again later.',429);
    let body:Record<string,unknown>;
    try{body=await readJson(req,4096)}catch(e){if(e instanceof BodyError)return failJson(e.message,e.status);throw e}
    const options=cleanPreset(g.tool.controls,body.options);
    if(!options)return failJson('There are no valid settings to save.',400);
    await database().execute('INSERT INTO tool_presets (user_id,tool_slug,options) VALUES (?,?,?) ON DUPLICATE KEY UPDATE options=VALUES(options)',
      [g.user.id,slug,JSON.stringify(options)]);
    return NextResponse.json({ok:true,options},{headers:noStore});
  }catch(e){return unexpected(e)}
}

export async function DELETE(req:NextRequest,{params}:{params:Promise<{slug:string}>}){
  try{
    const {slug}=await params;
    const g=await gate(req,slug,true);if(g.response)return g.response;
    await database().execute('DELETE FROM tool_presets WHERE user_id=? AND tool_slug=?',[g.user.id,slug]);
    return NextResponse.json({ok:true},{headers:noStore});
  }catch(e){return unexpected(e)}
}
