import 'server-only';
import {randomBytes,createHash,timingSafeEqual} from 'node:crypto';
import type {NextRequest} from 'next/server';

/* "Continue with Google" (OAuth 2.0 authorization code flow with PKCE). Server-side env vars only:
   GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET from a Google Cloud "Web application" OAuth client whose authorised
   redirect URI is <site>/api/auth/callback/google. Without them the button reports that it is not configured. */

export const GOOGLE_STATE_COOKIE='fc_google';
/** The state cookie is sent to the start route and the callback route, both under /api/auth. */
export const GOOGLE_STATE_PATH='/api/auth';
export type GoogleMode='login'|'register';
export type GoogleState={state:string;verifier:string;mode:GoogleMode};
export type GoogleProfile={email:string;name:string};

export function googleConfig(){
  const clientId=process.env.GOOGLE_CLIENT_ID?.trim(),clientSecret=process.env.GOOGLE_CLIENT_SECRET?.trim();
  return clientId&&clientSecret?{clientId,clientSecret}:null;
}

/** The site origin Google returns to: the canonical site URL in production, the page's own origin in development. */
export function siteOrigin(req:NextRequest){
  const configured=process.env.NEXT_PUBLIC_SITE_URL;
  if(process.env.NODE_ENV==='production'&&configured){try{return new URL(configured).origin}catch{/* fall through */}}
  return req.nextUrl.origin;
}
export const redirectUri=(req:NextRequest)=>siteOrigin(req)+'/api/auth/callback/google';

const base64url=(buffer:Buffer)=>buffer.toString('base64url');

export function newGoogleState(mode:GoogleMode):GoogleState{
  return {state:base64url(randomBytes(24)),verifier:base64url(randomBytes(48)),mode};
}
export const encodeState=(value:GoogleState)=>Buffer.from(JSON.stringify(value)).toString('base64url');
export function decodeState(raw:string|undefined):GoogleState|null{
  if(!raw||raw.length>600)return null;
  try{
    const value=JSON.parse(Buffer.from(raw,'base64url').toString('utf8'));
    if(typeof value?.state!=='string'||typeof value?.verifier!=='string'||(value.mode!=='login'&&value.mode!=='register'))return null;
    return value as GoogleState;
  }catch{return null}
}
export function sameState(a:string,b:string){
  const x=Buffer.from(a),y=Buffer.from(b);
  return x.length===y.length&&timingSafeEqual(x,y);
}

export function googleAuthUrl(req:NextRequest,clientId:string,value:GoogleState){
  const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search=new URLSearchParams({
    client_id:clientId,redirect_uri:redirectUri(req),response_type:'code',scope:'openid email profile',
    state:value.state,code_challenge:base64url(createHash('sha256').update(value.verifier).digest()),code_challenge_method:'S256',
    prompt:'select_account',
  }).toString();
  return url.toString();
}

/** Exchanges the code at Google's token endpoint and reads the verified email and name from the ID token. The token
 *  comes straight from Google over TLS, so its claims are checked without verifying the signature (as Google allows). */
export async function googleProfile(req:NextRequest,code:string,verifier:string):Promise<GoogleProfile>{
  const config=googleConfig();
  if(!config)throw Error('not-configured');
  const response=await fetch('https://oauth2.googleapis.com/token',{
    method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},signal:AbortSignal.timeout(10000),cache:'no-store',
    body:new URLSearchParams({code,client_id:config.clientId,client_secret:config.clientSecret,redirect_uri:redirectUri(req),grant_type:'authorization_code',code_verifier:verifier}),
  });
  if(!response.ok)throw Error('token '+response.status);
  const {id_token:idToken}=await response.json() as {id_token?:string};
  const payload=idToken?.split('.')[1];
  if(!payload)throw Error('no id token');
  const claims=JSON.parse(Buffer.from(payload,'base64url').toString('utf8')) as Record<string,unknown>;
  const issuer=claims.iss==='https://accounts.google.com'||claims.iss==='accounts.google.com';
  const email=typeof claims.email==='string'?claims.email.trim().toLowerCase():'';
  if(!issuer||claims.aud!==config.clientId||typeof claims.exp!=='number'||claims.exp*1000<Date.now())throw Error('invalid id token');
  if(claims.email_verified!==true||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>190)throw Error('unverified');
  let name=typeof claims.name==='string'?claims.name.trim().slice(0,120):'';
  if(name.length<2)name=email.split('@')[0].slice(0,120);
  if(name.length<2)name='Editgoo user';
  return {email,name};
}
