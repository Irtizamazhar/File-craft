import {NextRequest,NextResponse} from 'next/server';
import type {RowDataPacket} from 'mysql2';
import {currentUser} from '@/lib/auth';
import {database} from '@/lib/db';
import {extensionBySlug} from '@/lib/extension-marketplace';
import {failJson,handleError} from '@/lib/http';
export const runtime='nodejs';
export const dynamic='force-dynamic';

/**
 * Asked by an installed extension, with the Editgoo sign-in cookie of the browser it runs in. `use=1` is sent when the
 * person opens or runs the extension: the day is noted once per account and extension, and nothing else is stored.
 */
export async function GET(req:NextRequest){try{
  const extension=extensionBySlug(req.nextUrl.searchParams.get('slug')??'');
  if(!extension)return failJson('Unknown extension.',404);
  const user=await currentUser(req);
  let active=false;
  if(user){
    const [rows]=await database().execute<RowDataPacket[]>('SELECT 1 FROM extension_activations WHERE user_id=? AND slug=?',[user.id,extension.slug]);
    active=rows.length>0;
    if(active&&req.nextUrl.searchParams.get('use')==='1')
      await database().execute('INSERT IGNORE INTO extension_usage_days (day,slug,user_id) VALUES (UTC_DATE(),?,?)',[extension.slug,user.id]);
  }
  return NextResponse.json({authenticated:!!user,active},{headers:{'Cache-Control':'private, no-store'}});
}catch(error){return handleError(error)}}
