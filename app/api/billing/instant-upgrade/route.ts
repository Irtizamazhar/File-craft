import {NextRequest,NextResponse} from 'next/server';
import {database} from '@/lib/db';
import {currentUser,validOrigin} from '@/lib/auth';
import {BodyError,failJson,readJson,unexpected} from '@/lib/http';
import {throttle} from '@/lib/rate';
import {instantUpgradeEnabled} from '@/lib/billing/instant';
import {extendPro,getUserPlan} from '@/lib/plan';
import {proPlan} from '@/lib/pro-plans';
export const runtime='nodejs';
export const dynamic='force-dynamic';
/** Owner switch (PRO_INSTANT_UPGRADE=true): gives the chosen plan's months of Pro without payment. No payment row is written. */
export async function POST(req:NextRequest){
  if(!validOrigin(req))return failJson('Invalid origin.',403);
  try{
    if(!instantUpgradeEnabled())return failJson('Instant upgrade is turned off.',403);
    const user=await currentUser(req);
    if(!user)return failJson('Sign in to upgrade to Pro.',401);
    if(throttle('instant-upgrade:'+user.id,10,3600000))return failJson('Too many attempts. Try again later.',429);
    if((await getUserPlan(user.id)).plan==='pro')return failJson('Your account already has Pro.',409);
    let body:Record<string,unknown>={};
    try{body=await readJson(req,1024)}catch(e){if(e instanceof BodyError)return failJson(e.message,e.status);throw e}
    const plan=proPlan(body.plan);
    const conn=await database().getConnection();
    try{
      const expiresAt=await extendPro(conn,user.id,plan.months);
      return NextResponse.json({ok:true,plan:'pro',planId:plan.id,proExpiresAt:expiresAt,activationId:'instant-'+expiresAt});
    }finally{conn.release()}
  }catch(e){return unexpected(e)}
}
