import {NextRequest,NextResponse} from 'next/server';
import {currentUser} from '@/lib/auth';
import {failJson,unexpected} from '@/lib/http';
import {latestPayment} from '@/lib/billing/lemonsqueezy';
import {getUserPlan} from '@/lib/plan';
export const runtime='nodejs';
export const dynamic='force-dynamic';
/** Plan and latest order, read from the server, for the page that waits for a payment to be confirmed. */
export async function GET(req:NextRequest){
  try{
    const user=await currentUser(req);
    if(!user)return failJson('Sign in to see your plan.',401);
    const [plan,payment]=await Promise.all([getUserPlan(user.id),latestPayment(user.id)]);
    return NextResponse.json({...plan,payment},{headers:{'Cache-Control':'no-store'}});
  }catch(e){return unexpected(e)}
}
