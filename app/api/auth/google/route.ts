import {NextRequest,NextResponse} from 'next/server';
import {GOOGLE_STATE_COOKIE,GOOGLE_STATE_PATH,encodeState,googleAuthUrl,googleConfig,newGoogleState,siteOrigin} from '@/lib/google-auth';
export const runtime='nodejs';

// Starts "Continue with Google": remembers a one-time state and PKCE verifier in a short-lived cookie, then goes to Google.
export async function GET(req:NextRequest){
  const mode=req.nextUrl.searchParams.get('mode')==='register'?'register':'login';
  const config=googleConfig();
  if(!config)return NextResponse.redirect(siteOrigin(req)+'/'+mode+'?google=not-configured',303);
  const value=newGoogleState(mode);
  const res=NextResponse.redirect(googleAuthUrl(req,config.clientId,value),303);
  res.cookies.set(GOOGLE_STATE_COOKIE,encodeState(value),{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:GOOGLE_STATE_PATH,maxAge:600});
  res.headers.set('Cache-Control','no-store');
  return res;
}
