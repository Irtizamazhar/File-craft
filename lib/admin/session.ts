import {createHmac,randomBytes,scrypt as derive,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {NextResponse,type NextRequest} from 'next/server';
import {validOrigin} from '@/lib/auth';
import {adminPath} from './path';

export const ADMIN_COOKIE='editgoo_admin';
const idleTimeout=30*60_000;
const sessionLimit=8*60*60_000;
const scrypt=promisify(derive);
const sessions=new Map<string,{expires:number;idleUntil:number}>();

function configuration(){
  const email=process.env.EDITGOO_ADMIN_EMAIL?.trim().toLowerCase();
  const passwordHash=process.env.EDITGOO_ADMIN_PASSWORD_HASH;
  const secret=process.env.EDITGOO_ADMIN_SESSION_SECRET;
  const path=adminPath();
  if(!email||email.length>190||!/^\S+@\S+$/.test(email)||!passwordHash||!secret||!path)return null;
  if(!/^scrypt:[a-f0-9]{32}:[a-f0-9]{128}$/.test(passwordHash)||!/^[a-f0-9]{64}$/.test(secret))return null;
  const [,salt,hash]=passwordHash.split(':');
  return {email,salt,hash,secret,path,passwordHash};
}

export async function verifyAdminCredentials(email:string,password:string){
  const config=configuration();
  if(!config)return false;
  const derived=await scrypt(password,config.salt,64) as Buffer;
  return timingSafeEqual(derived,Buffer.from(config.hash,'hex'))&&email===config.email;
}

function signature(id:string,expires:number,config:NonNullable<ReturnType<typeof configuration>>){
  return createHmac('sha256',Buffer.from(config.secret,'hex'))
    .update(JSON.stringify(['editgoo-admin-v1',config.email,config.path,config.passwordHash,id,expires]))
    .digest('hex');
}

function activeSession(req:NextRequest){
  const config=configuration();
  const token=req.cookies.get(ADMIN_COOKIE)?.value;
  const match=token?.match(/^([a-f0-9]{64})\.(\d{13})\.([a-f0-9]{64})$/);
  if(!config||!match)return null;
  const [,id,time,mac]=match;
  const expires=Number(time),now=Date.now(),session=sessions.get(id);
  if(!session||session.expires!==expires||session.idleUntil<=now||expires<=now)return null;
  if(!timingSafeEqual(Buffer.from(mac,'hex'),Buffer.from(signature(id,expires,config),'hex')))return null;
  return {id,session,config};
}

export function adminUser(req:NextRequest){
  const active=activeSession(req);
  if(!active)return null;
  active.session.idleUntil=Math.min(Date.now()+idleTimeout,active.session.expires);
  return {name:active.config.email};
}

export function startAdminSession(expires=Date.now()+sessionLimit){
  const config=configuration();
  if(!config)return null;
  const now=Date.now();
  for(const [id,session] of sessions)if(session.idleUntil<=now)sessions.delete(id);
  if(sessions.size>=64){
    const oldest=sessions.keys().next().value;
    if(oldest)sessions.delete(oldest);
  }
  const id=randomBytes(32).toString('hex');
  sessions.set(id,{expires,idleUntil:Math.min(expires,now+idleTimeout)});
  return id+'.'+expires+'.'+signature(id,expires,config);
}

export function rotateAdminSession(req:NextRequest){
  const active=activeSession(req);
  if(!active)return null;
  sessions.delete(active.id);
  return startAdminSession(active.session.expires);
}

export function endAdminSession(req:NextRequest){
  const active=activeSession(req);
  if(active)sessions.delete(active.id);
}

export function setAdminCookie(res:NextResponse,token:string){
  res.cookies.set(ADMIN_COOKIE,token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',path:'/'+adminPath(),...(token?{}:{maxAge:0})});
}

export const sameSiteRequest=(req:NextRequest)=>!!req.headers.get('origin')&&validOrigin(req)&&req.headers.get('x-editgoo-admin')==='1';

export const adminDenied=()=>NextResponse.json({error:'Admin access required.'},{status:403,headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex'}});
