import {createHash,randomBytes,timingSafeEqual} from 'node:crypto';
import {NextRequest,NextResponse} from 'next/server';
import type {RowDataPacket} from 'mysql2';
import {passwordHash,passwordVerify} from '@/lib/auth';
import {database} from '@/lib/db';
import {failJson,handleError,readJson,unexpected} from '@/lib/http';
import {throttle} from '@/lib/rate';
import {adminPath} from '@/lib/admin/path';
import {dashboardPage,loginPage} from '@/lib/admin/pages';
import {adminUser,endAdminSession,rotateAdminSession,sameSiteRequest,setAdminCookie,startAdminSession} from '@/lib/admin/session';
import {totpAccept,totpRequired,totpSecret} from '@/lib/admin/totp';

export const runtime='nodejs';
export const dynamic='force-dynamic';

type Context={params:Promise<{key:string;action:string}>};
const WINDOW=15*60_000;
const WRONG='The sign-in details are not correct.';
const digest=(value:string)=>createHash('sha256').update(value).digest();
const notFound=()=>new NextResponse('Not found',{status:404,headers:{'Content-Type':'text/plain; charset=utf-8'}});

/** Private answers: never stored and never indexed. */
function secure(res:NextResponse){
  res.headers.set('Cache-Control','private, no-store');
  res.headers.set('X-Robots-Tag','noindex, nofollow, noarchive');
  return res;
}
function html(render:(nonce:string)=>string){
  const nonce=randomBytes(16).toString('base64');
  return new NextResponse(render(nonce),{headers:{'Content-Type':'text/html; charset=utf-8'}});
}
// A relative redirect, so the answer never depends on the proxy's idea of the host name.
const go=(action:string)=>new NextResponse(null,{status:303,headers:{Location:action}});
async function known(context:Context){
  const {key,action}=await context.params,expected=adminPath();
  return expected&&timingSafeEqual(digest(key),digest(expected))?action:null;
}

export async function GET(req:NextRequest,context:Context){
  const action=await known(context);
  if(action!=='login'&&action!=='dashboard')return secure(notFound());
  try{
    const admin=await adminUser(req);
    if(action==='login')return secure(admin?go('dashboard'):html(nonce=>loginPage(nonce,totpRequired())));
    const token=admin&&await rotateAdminSession(req);
    if(!admin||!token)return secure(go('login'));
    const res=html(nonce=>dashboardPage(nonce,admin.name,totpRequired()));
    setAdminCookie(res,token);
    return secure(res);
  }catch(error){return secure(unexpected(error))}
}

// Checked when there is no such administrator, so a wrong email takes as long as a wrong password.
let decoy:ReturnType<typeof passwordHash>|undefined;

async function signIn(req:NextRequest){
  const ip=req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()||'unknown';
  const busy=()=>failJson('Too many sign-in attempts. Try again in 15 minutes.',429);
  if(throttle('admin-login:'+ip,8,WINDOW))return busy();
  const body=await readJson(req,4096),email=String(body.email||'').trim().toLowerCase(),password=String(body.password||'');
  if(!email||email.length>190||!password||password.length>128)return failJson(WRONG,401);
  // Forwarded addresses can be rotated; the account cannot.
  if(throttle('admin-login-email:'+email,8,WINDOW))return busy();
  if(totpRequired()&&!totpSecret()){
    console.error('Editgoo admin sign-in is closed: EDITGOO_ADMIN_TOTP_SECRET is not a valid base32 secret.');
    return failJson('Sign-in is not available. Check the server configuration.',503);
  }
  const [rows]=await database().execute<RowDataPacket[]>("SELECT id,password_hash,password_salt FROM users WHERE email=? AND active=1 AND role='admin' LIMIT 1",[email]);
  const user=rows[0],stored=user?{hash:user.password_hash,salt:user.password_salt}:await (decoy??=passwordHash(randomBytes(32).toString('hex')));
  const matches=await passwordVerify(password,stored.salt,stored.hash);
  if(!user||!matches||(totpRequired()&&!totpAccept(user.id,String(body.code||'')))){
    console.warn('Editgoo admin sign-in refused.');
    return failJson(WRONG,401);
  }
  await endAdminSession(req);
  const res=NextResponse.json({ok:true});
  setAdminCookie(res,await startAdminSession(user.id));
  return res;
}

export async function POST(req:NextRequest,context:Context){
  const action=await known(context);
  if(action!=='login'&&action!=='logout')return secure(notFound());
  if(!sameSiteRequest(req))return secure(failJson('Invalid request origin.',403));
  try{
    if(action==='login')return secure(await signIn(req));
    await endAdminSession(req);
    const res=NextResponse.json({ok:true});
    setAdminCookie(res,'');
    return secure(res);
  }catch(error){return secure(handleError(error))}
}
