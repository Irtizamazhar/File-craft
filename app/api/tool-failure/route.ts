import {NextRequest,NextResponse} from 'next/server';
import {currentUser,validOrigin} from '@/lib/auth';
import {database} from '@/lib/db';
import {directoryTools} from '@/lib/directory';
import {failJson,handleError,readJson} from '@/lib/http';
import {throttle} from '@/lib/rate';
export const runtime='nodejs';
export const dynamic='force-dynamic';

/** Adds one to a tool's failures of today. The account is only checked, never stored with the failure. */
export async function POST(req:NextRequest){
  if(!validOrigin(req))return failJson('Invalid origin.',403);
  try{
    const user=await currentUser(req);
    if(!user||throttle('tool-failure:'+user.id,30,60000))return NextResponse.json({recorded:false});
    const body=await readJson(req,512);
    const tool=directoryTools.find(item=>item.slug===body.tool);
    if(!tool)return failJson('Unknown tool.');
    await database().execute('INSERT INTO tool_failure_days (day,tool,failures) VALUES (UTC_DATE(),?,1) ON DUPLICATE KEY UPDATE failures=failures+1',[tool.slug]);
    return NextResponse.json({recorded:true});
  }catch(error){return handleError(error)}
}
