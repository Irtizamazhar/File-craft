import {NextResponse,type NextRequest} from 'next/server';
import {failJson} from '@/lib/http';
import {throttle} from '@/lib/rate';
import {clientIp,noStore} from '@/lib/new-tools/server/limits';
import {normalizeIp} from '@/lib/new-tools/what-is-my-ip';

// What Is My IP: returns the address the request came from, as the hosting proxy reports it (same method as the
// crawler routes and app/api/remove-background). Nothing is stored or logged.
export const runtime='nodejs';
export const dynamic='force-dynamic';

export function GET(req:NextRequest){
  const raw=clientIp(req);
  if(throttle('my-ip:'+raw,60,60_000))return failJson('Too many requests. Wait a minute and try again.',429);
  const info=normalizeIp(raw);
  return NextResponse.json(info?{ip:info.ip,version:info.version,isPublic:info.isPublic}:{ip:null},{headers:{...noStore,'X-Robots-Tag':'noindex'}});
}
