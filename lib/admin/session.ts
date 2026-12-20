import {createHash,randomBytes} from 'node:crypto';
import {NextResponse,type NextRequest} from 'next/server';
import type {ResultSetHeader,RowDataPacket} from 'mysql2';
import {database} from '@/lib/db';
import {validOrigin} from '@/lib/auth';
import {adminPath} from './path';

// Admin sessions live in the existing sessions table, but their tokens are hashed with their own prefix. A customer
// session token is therefore never a valid admin token, an admin token is never a valid customer token, and a password
// change still ends both. No database change is needed.
export const ADMIN_COOKIE='editgoo_admin';
const IDLE_MINUTES=30,MAX_HOURS=8;
const hash=(token:string)=>createHash('sha256').update('editgoo-admin:'+token).digest('hex');
const newToken=()=>randomBytes(32).toString('hex');
const tokenOf=(req:NextRequest)=>{const token=req.cookies.get(ADMIN_COOKIE)?.value;return token&&/^[a-f0-9]{64}$/.test(token)?token:null};
const EXPIRY=`LEAST(DATE_ADD(UTC_TIMESTAMP(),INTERVAL ${IDLE_MINUTES} MINUTE),DATE_ADD(created_at,INTERVAL ${MAX_HOURS} HOUR))`;

export type AdminUser={id:string;name:string;email:string};

/** The signed-in administrator: a live admin session AND an active account that still has the admin role. Extends the idle limit. */
export async function adminUser(req:NextRequest):Promise<AdminUser|null>{
  const token=tokenOf(req);
  if(!token)return null;
  const [rows]=await database().execute<RowDataPacket[]>(`SELECT u.id,u.name,u.email FROM sessions s JOIN users u ON u.id=s.user_id
    WHERE s.token_hash=? AND s.expires_at>UTC_TIMESTAMP() AND u.active=1 AND u.role='admin' LIMIT 1`,[hash(token)]);
  if(!rows.length)return null;
  await database().execute(`UPDATE sessions SET expires_at=${EXPIRY} WHERE token_hash=? AND expires_at>UTC_TIMESTAMP()`,[hash(token)]);
  return rows[0] as AdminUser;
}

export async function startAdminSession(userId:string){
  const token=newToken();
  await database().execute(`INSERT INTO sessions (token_hash,user_id,created_at,expires_at)
    VALUES (?,?,UTC_TIMESTAMP(),DATE_ADD(UTC_TIMESTAMP(),INTERVAL ${IDLE_MINUTES} MINUTE))`,[hash(token),userId]);
  return token;
}

/** Gives the session a new token; the old one stops working at once. The eight-hour limit keeps counting from sign-in. */
export async function rotateAdminSession(req:NextRequest){
  const old=tokenOf(req);
  if(!old)return null;
  const token=newToken();
  const [result]=await database().execute<ResultSetHeader>('UPDATE sessions SET token_hash=? WHERE token_hash=? AND expires_at>UTC_TIMESTAMP()',[hash(token),hash(old)]);
  return result.affectedRows===1?token:null;
}

export async function endAdminSession(req:NextRequest){
  const token=tokenOf(req);
  if(token)await database().execute('DELETE FROM sessions WHERE token_hash=?',[hash(token)]);
}

/** A browser-session cookie, sent only to the private path itself. An empty token removes it. */
export function setAdminCookie(res:NextResponse,token:string){
  res.cookies.set(ADMIN_COOKIE,token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',path:'/'+adminPath(),...(token?{}:{maxAge:0})});
}

/** CSRF: the exact site origin must be stated, and the custom header cannot be sent by another site without CORS approval. */
export const sameSiteRequest=(req:NextRequest)=>!!req.headers.get('origin')&&validOrigin(req)&&req.headers.get('x-editgoo-admin')==='1';

export const adminDenied=()=>NextResponse.json({error:'Admin access required.'},{status:403,headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex'}});
