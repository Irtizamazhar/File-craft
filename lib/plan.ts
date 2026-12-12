import 'server-only';
import type {RowDataPacket} from 'mysql2';
import type {PoolConnection} from 'mysql2/promise';
import {database} from './db';

/**
 * The one place that decides a user's plan. Pro is active only while pro_memberships.expires_at is in the future,
 * compared with the database clock (UTC) on every call, so an expired membership falls back to Free on its own.
 */
export type UserPlan={plan:'pro'|'free';planName:'Pro'|'Free';proExpiresAt:string|null};

const iso=(value:unknown)=>value?new Date(value as string).toISOString():null;

export async function getUserPlan(userId:string):Promise<UserPlan>{
  let rows:RowDataPacket[]=[];
  try{
    [rows]=await database().execute<RowDataPacket[]>(
      'SELECT expires_at,expires_at>UTC_TIMESTAMP() AS active FROM pro_memberships WHERE user_id=? LIMIT 1',[userId]);
  }catch(e){
    // A deploy can go live before `npm run db:init` creates pro_memberships: until then everyone is Free, and the
    // pages that read the plan (header, pricing, dashboard) keep working. Any other database error still fails.
    if((e as {code?:string})?.code!=='ER_NO_SUCH_TABLE')throw e;
  }
  const row=rows[0];
  return row&&Number(row.active)?{plan:'pro',planName:'Pro',proExpiresAt:iso(row.expires_at)}:{plan:'free',planName:'Free',proExpiresAt:null};
}

export async function isPro(userId:string){return (await getUserPlan(userId)).plan==='pro'}

/** SQL condition for "this user id has active Pro", for queries that check another user (e.g. a chatbot owner). */
export const PRO_ACTIVE_SQL='EXISTS (SELECT 1 FROM pro_memberships pm WHERE pm.user_id=%s AND pm.expires_at>UTC_TIMESTAMP())';

/** Adds months to the membership: from the current expiry while Pro is active, otherwise from now. Returns the new expiry. */
export async function extendPro(conn:PoolConnection,userId:string,months=1){
  const n=Math.max(1,Math.trunc(months));
  await conn.execute(`INSERT INTO pro_memberships (user_id,expires_at) VALUES (?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL ${n} MONTH))
    ON DUPLICATE KEY UPDATE expires_at=DATE_ADD(GREATEST(expires_at,UTC_TIMESTAMP()),INTERVAL ${n} MONTH)`,[userId]);
  const [rows]=await conn.execute<RowDataPacket[]>('SELECT expires_at FROM pro_memberships WHERE user_id=?',[userId]);
  return iso(rows[0]?.expires_at);
}

/** Takes back months granted by a refunded payment. Pro ends at once when the remaining time is used up. */
export async function shortenPro(conn:PoolConnection,userId:string,months=1){
  await conn.execute(`UPDATE pro_memberships SET expires_at=DATE_SUB(expires_at,INTERVAL ${Math.max(1,Math.trunc(months))} MONTH) WHERE user_id=?`,[userId]);
}
