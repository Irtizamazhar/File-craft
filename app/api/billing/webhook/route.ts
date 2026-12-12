import {NextRequest,NextResponse} from 'next/server';
import {failJson,unexpected} from '@/lib/http';
import {applyEvent,billingConfig,validSignature} from '@/lib/billing/lemonsqueezy';
export const runtime='nodejs';
export const dynamic='force-dynamic';
/** Lemon Squeezy webhook (order_created, order_refunded). The raw body must match the X-Signature HMAC. */
export async function POST(req:NextRequest){
  try{
    if(!billingConfig())return failJson('Payments are not configured.',503);
    if(Number(req.headers.get('content-length')||0)>512*1024)return failJson('Too large.',413);
    const raw=await req.text();
    if(raw.length>512*1024||!validSignature(raw,req.headers.get('x-signature')))return failJson('Invalid signature.',401);
    let event:unknown;try{event=JSON.parse(raw)}catch{return failJson('Invalid JSON.',400)}
    const result=await applyEvent(event as Parameters<typeof applyEvent>[0]);
    return NextResponse.json({ok:true,result});
  }catch(e){return unexpected(e)}
}
