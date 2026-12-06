import {NextRequest,NextResponse} from 'next/server';
import {randomBytes,randomUUID} from 'node:crypto';
import type {RowDataPacket} from 'mysql2';
import {database} from '@/lib/db';
import {passwordHash,startSession,COOKIE,cookieOpts} from '@/lib/auth';
import {throttle} from '@/lib/rate';
import {GOOGLE_STATE_COOKIE,GOOGLE_STATE_PATH,decodeState,googleProfile,sameState,siteOrigin} from '@/lib/google-auth';
export const runtime='nodejs';

/* Google returns here. A verified Google email signs in to the Editgoo account with that email, or creates a free account
   (its password is random and unknown, so that account signs in with Google). */
export async function GET(req:NextRequest){
  const origin=siteOrigin(req),saved=decodeState(req.cookies.get(GOOGLE_STATE_COOKIE)?.value);
  const back=(reason:string)=>{const res=NextResponse.redirect(origin+'/'+(saved?.mode??'login')+'?google='+reason,303);res.cookies.delete({name:GOOGLE_STATE_COOKIE,path:GOOGLE_STATE_PATH});return res};
  const params=req.nextUrl.searchParams,code=params.get('code'),state=params.get('state');
  if(params.get('error'))return back('cancelled');
  if(!saved||!code||!state||!sameState(state,saved.state))return back('expired');
  const ip=req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()||'unknown';
  if(throttle('google:'+ip,20,15*60000))return back('busy');
  let profile;
  try{profile=await googleProfile(req,code,saved.verifier)}catch(e){
    const message=(e as Error).message;
    if(message!=='unverified')console.error('Editgoo Google sign-in failed:',message);
    return back(message==='not-configured'?'not-configured':message==='unverified'?'unverified':'failed');
  }
  try{
    const findUser=async()=>{const [rows]=await database().execute<RowDataPacket[]>('SELECT id,active FROM users WHERE email=? LIMIT 1',[profile.email]);return rows[0] as {id:string;active:number}|undefined};
    let user=await findUser(),token:string;
    if(user){
      if(!user.active)return back('disabled');
      token=await startSession(user.id);
    }else{
      const pass=await passwordHash(randomBytes(32).toString('hex')),id=randomUUID(),conn=await database().getConnection();
      try{
        await conn.beginTransaction();
        await conn.execute('INSERT INTO users (id,name,email,password_hash,password_salt,role) VALUES (?,?,?,?,?,?)',[id,profile.name,profile.email,pass.hash,pass.salt,'user']);
        await conn.execute('INSERT INTO subscriptions (user_id,plan_id) VALUES (?,?)',[id,'free']);
        token=await startSession(id,conn);
        await conn.commit();
      }catch(e:any){
        await conn.rollback();
        if(e?.code!=='ER_DUP_ENTRY')throw e;
        // Created at the same moment by another request: sign in to it.
        user=await findUser();
        if(!user?.active)return back('disabled');
        token=await startSession(user.id);
      }finally{conn.release()}
    }
    const res=NextResponse.redirect(origin+'/dashboard',303);
    res.cookies.set(COOKIE,token,cookieOpts);
    res.cookies.delete({name:GOOGLE_STATE_COOKIE,path:GOOGLE_STATE_PATH});
    res.headers.set('Cache-Control','no-store');
    return res;
  }catch(e){
    console.error('Editgoo Google sign-in failed:',e instanceof Error?e.message:'Unknown error');
    return back('failed');
  }
}
