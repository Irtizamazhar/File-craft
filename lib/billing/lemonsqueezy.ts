import 'server-only';
import {createHmac,randomUUID,timingSafeEqual} from 'node:crypto';
import type {RowDataPacket} from 'mysql2';
import {database} from '@/lib/db';
import {siteUrl} from '@/lib/site';
import type {AuthUser} from '@/lib/auth';
import {extendPro,shortenPro} from '@/lib/plan';
import {PRO_PLANS,proPlan,type ProPlan,type ProPlanId} from '@/lib/pro-plans';

// Pro is sold through Lemon Squeezy (hosted checkout, merchant of record): $3.99 for one month, or $9.99 for three
// months when LEMONSQUEEZY_PRO3_VARIANT_ID is set (lib/pro-plans.ts). Each paid order adds its months (lib/plan.ts).
// Pro is granted ONLY by the signed webhook below, never by the browser, the redirect or a URL.
// All keys are server-side environment variables.
const ENV=['LEMONSQUEEZY_API_KEY','LEMONSQUEEZY_STORE_ID','LEMONSQUEEZY_PRO_VARIANT_ID','LEMONSQUEEZY_WEBHOOK_SECRET'] as const;
export const PROVIDER='lemonsqueezy';

export function missingBillingEnv(){return ENV.filter(name=>!process.env[name]?.trim())}
export function billingConfig(){
  if(missingBillingEnv().length)return null;
  return {
    apiKey:process.env.LEMONSQUEEZY_API_KEY!.trim(),
    storeId:process.env.LEMONSQUEEZY_STORE_ID!.trim(),
    variantId:process.env.LEMONSQUEEZY_PRO_VARIANT_ID!.trim(),
    /** Optional: the 3-month product's variant. Without it only the one-month plan is offered. */
    variant3Id:process.env.LEMONSQUEEZY_PRO3_VARIANT_ID?.trim()||'',
    secret:process.env.LEMONSQUEEZY_WEBHOOK_SECRET!.trim(),
    /** Test (sandbox) mode: checkouts use test cards and test-mode orders are accepted. Keep false in production. */
    testMode:process.env.LEMONSQUEEZY_TEST_MODE==='true',
  };
}

export class BillingError extends Error{}

/** The plans that can be bought now (the 3-month plan needs its own variant). */
export function purchasablePlans():ProPlanId[]{
  const config=billingConfig();if(!config)return [];
  return config.variant3Id?['pro','pro-3m']:['pro'];
}
function variantOf(plan:ProPlan){const config=billingConfig()!;return plan.id==='pro-3m'?config.variant3Id:config.variantId}
/** The plan a paid variant stands for, or null for another product. */
function planForVariant(variantId:string):ProPlan|null{
  const config=billingConfig();if(!config||!variantId)return null;
  if(variantId===config.variantId)return PRO_PLANS.pro;
  if(config.variant3Id&&variantId===config.variant3Id)return PRO_PLANS['pro-3m'];
  return null;
}

/** Creates a hosted checkout for the signed-in user and returns its URL. */
export async function createCheckout(user:AuthUser,planId:ProPlanId='pro'){
  const config=billingConfig();if(!config)throw new BillingError('Payments are not configured yet.');
  if(!purchasablePlans().includes(planId))throw new BillingError('This plan is not available yet.');
  const plan=proPlan(planId);
  const res=await fetch('https://api.lemonsqueezy.com/v1/checkouts',{method:'POST',signal:AbortSignal.timeout(15000),
    headers:{Accept:'application/vnd.api+json','Content-Type':'application/vnd.api+json',Authorization:'Bearer '+config.apiKey},
    body:JSON.stringify({data:{type:'checkouts',
      attributes:{
        checkout_data:{email:user.email,name:user.name,custom:{user_id:user.id}},
        product_options:{redirect_url:siteUrl+'/pricing?checkout=done'},
        test_mode:config.testMode,
      },
      relationships:{store:{data:{type:'stores',id:config.storeId}},variant:{data:{type:'variants',id:variantOf(plan)}}}}})});
  const data=await res.json().catch(()=>null) as {data?:{attributes?:{url?:string}}}|null;
  const url=data?.data?.attributes?.url;
  if(!res.ok||!url)throw new BillingError('The payment provider could not start checkout.');
  return url;
}

export function validSignature(raw:string,signature:string|null){
  const config=billingConfig();if(!config||!signature||!/^[a-f0-9]{64}$/i.test(signature))return false;
  const expected=createHmac('sha256',config.secret).update(raw).digest();
  return timingSafeEqual(expected,Buffer.from(signature,'hex'));
}

type OrderEvent={meta?:{event_name?:string;test_mode?:boolean;custom_data?:{user_id?:string}};
  data?:{type?:string;id?:string;attributes?:{status?:string;total?:number;currency?:string;first_order_item?:{variant_id?:number|string}}}};

/** Applies a verified webhook event. Returns what happened (for logs and tests). */
export async function applyEvent(event:OrderEvent):Promise<string>{
  const config=billingConfig();if(!config)return 'ignored: not configured';
  const name=event.meta?.event_name,order=event.data,attrs=order?.attributes;
  if(order?.type!=='orders'||!order.id||!attrs)return 'ignored: not an order';
  if(event.meta?.test_mode&&!config.testMode)return 'ignored: test-mode order on a live site';
  const plan=planForVariant(String(attrs.first_order_item?.variant_id??''));
  if(!plan)return 'ignored: other product';
  const userId=event.meta?.custom_data?.user_id;
  if(!userId||!/^[0-9a-f-]{36}$/.test(userId))return 'ignored: no user';
  const db=database();
  const [users]=await db.execute<RowDataPacket[]>('SELECT id FROM users WHERE id=? LIMIT 1',[userId]);
  if(!users.length)return 'ignored: unknown user';

  const status=attrs.status==='paid'||attrs.status==='refunded'||attrs.status==='failed'?attrs.status:attrs.status==='pending'?'pending':null;
  if(!status)return 'ignored: status '+attrs.status;
  if(name!=='order_created'&&name!=='order_refunded')return 'ignored: '+(name||'unknown event');
  const conn=await db.getConnection();
  try{
    await conn.beginTransaction();
    // One row per order. A refund is final, and a late pending/failed event never undoes a paid order.
    await conn.execute(`INSERT INTO payments (id,user_id,provider,provider_order_id,plan_id,amount_cents,currency,status,test_mode)
      VALUES (?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE status=CASE WHEN status='refunded' THEN status
        WHEN status='paid' AND VALUES(status) IN ('pending','failed') THEN status ELSE VALUES(status) END`,
      [randomUUID(),userId,PROVIDER,String(order.id),plan.id,Math.max(0,Math.round(Number(attrs.total)||0)),String(attrs.currency||'USD').slice(0,3),status,event.meta?.test_mode?1:0]);
    let result:string;
    if(status==='paid'){
      // granted flips 0 -> 1 exactly once per order, so a repeated webhook never adds the months twice.
      const [flip]=await conn.execute<import('mysql2').ResultSetHeader>(
        "UPDATE payments SET granted=1 WHERE provider=? AND provider_order_id=? AND status='paid' AND granted=0",[PROVIDER,String(order.id)]);
      result=flip.affectedRows===1?'granted until '+await extendPro(conn,userId,plan.months):'ignored: already granted';
    }else if(status==='refunded'){
      const [flip]=await conn.execute<import('mysql2').ResultSetHeader>(
        'UPDATE payments SET granted=0 WHERE provider=? AND provider_order_id=? AND granted=1',[PROVIDER,String(order.id)]);
      if(flip.affectedRows===1)await shortenPro(conn,userId,plan.months);
      result='revoked';
    }else result='recorded: '+status;
    await conn.commit();
    return result;
  }catch(e){await conn.rollback();throw e}finally{conn.release()}
}

/** The latest order of a user, for the page that waits for the payment after checkout. */
export async function latestPayment(userId:string){
  const [rows]=await database().execute<RowDataPacket[]>(
    'SELECT id,plan_id,status,granted,created_at FROM payments WHERE user_id=? ORDER BY created_at DESC,updated_at DESC LIMIT 1',[userId]);
  const r=rows[0];
  return r?{id:String(r.id),planId:proPlan(r.plan_id).id,status:String(r.status) as 'pending'|'paid'|'failed'|'refunded',granted:!!r.granted,createdAt:new Date(r.created_at).toISOString()}:null;
}
