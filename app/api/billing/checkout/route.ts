import {NextRequest,NextResponse} from 'next/server';
import {currentUser,validOrigin} from '@/lib/auth';
import {BodyError,failJson,readJson,unexpected} from '@/lib/http';
import {throttle} from '@/lib/rate';
import {BillingError,billingConfig,createCheckout} from '@/lib/billing/lemonsqueezy';
import {isPro} from '@/lib/chatbot/server/access';
import {proPlan} from '@/lib/pro-plans';
export const runtime='nodejs';
export const dynamic='force-dynamic';
/** Starts the Pro checkout. Pro itself is granted only by the verified webhook (app/api/billing/webhook). */
export async function POST(req:NextRequest){
  if(!validOrigin(req))return failJson('Invalid origin.',403);
  try{
    if(!billingConfig())return failJson('Payments are not configured yet.',503);
    const user=await currentUser(req);
    if(!user)return failJson('Sign in to upgrade to Pro.',401);
    if(throttle('checkout:'+user.id,10,3600000))return failJson('Too many attempts. Try again later.',429);
    if(await isPro(user.id))return failJson('Your account already has Pro.',409);
    let body:Record<string,unknown>={};
    try{body=await readJson(req,1024)}catch(e){if(e instanceof BodyError)return failJson(e.message,e.status);throw e}
    return NextResponse.json({url:await createCheckout(user,proPlan(body.plan).id)});
  }catch(e){return e instanceof BillingError?failJson(e.message,e.message.includes('not available')?400:502):unexpected(e)}
}
