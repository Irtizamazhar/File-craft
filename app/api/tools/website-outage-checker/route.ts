import {NextResponse,type NextRequest} from 'next/server';
import {validOrigin} from '@/lib/auth';
import {BodyError,failJson,readJson,unexpected} from '@/lib/http';
import {throttle} from '@/lib/rate';
import {acquireSlot,clientIp,noStore} from '@/lib/new-tools/server/limits';
import {createSafeFetch,FetchFailure} from '@/lib/new-tools/server/safe-fetch';
import {parseUserUrl,UrlRejected} from '@/lib/new-tools/server/url-policy';
import {CHECK_TIMEOUT_MS,classifyStatus,statusText,type CheckResult} from '@/lib/new-tools/website-outage-checker';

// Website Outage Checker: one request to a public website with the crawler tools' SSRF protection (no private, local or
// reserved addresses, DNS pinned, redirects re-checked), a timeout, and no body download.
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=30;

const PER_IP=20,WINDOW_MS=10*60_000,MAX_CONCURRENT=8;

export async function POST(req:NextRequest){
  if(!validOrigin(req))return failJson('Invalid origin.',403);
  let body:Record<string,unknown>;
  try{body=await readJson(req,4096)}catch(error){return error instanceof BodyError?failJson(error.message,error.status):unexpected(error)}
  let url:URL;
  try{url=parseUserUrl(typeof body.url==='string'?body.url:'')}
  catch(error){return NextResponse.json({error:error instanceof UrlRejected?error.message:'Enter a valid web address.',blocked:error instanceof UrlRejected&&error.blocked},{status:400,headers:noStore})}
  if(throttle('outage:'+clientIp(req),PER_IP,WINDOW_MS))return failJson('You have run many checks in a short time. Wait a few minutes and try again.',429);
  const release=acquireSlot('outage',MAX_CONCURRENT);
  if(!release)return failJson('The checker is busy. Try again in a moment.',429);
  const started=Date.now();
  const base={url:url.href,checkedAt:new Date().toISOString()};
  try{
    const fetch=createSafeFetch();
    const response=await fetch(url,{method:'GET',timeoutMs:CHECK_TIMEOUT_MS,maxRedirects:5,readBody:()=>false,signal:req.signal});
    const result:CheckResult={...base,finalUrl:response.url,state:classifyStatus(response.status),status:response.status,statusText:statusText(response.status),
      responseMs:Date.now()-started,redirects:response.redirects,problem:null};
    return NextResponse.json(result,{headers:noStore});
  }catch(error){
    if(error instanceof FetchFailure){
      if(error.kind==='blocked'||error.kind==='invalid')return NextResponse.json({error:error.kind==='blocked'?'This address points to a private, local or reserved network, so it cannot be checked.':error.message,blocked:error.kind==='blocked'},{status:400,headers:noStore});
      if(error.kind==='aborted')return failJson('The check was stopped.',499);
      const result:CheckResult={...base,finalUrl:null,state:'down',status:null,statusText:'',responseMs:error.kind==='timeout'?Date.now()-started:null,redirects:[],problem:error.message};
      return NextResponse.json(result,{headers:noStore});
    }
    return unexpected(error);
  }finally{release()}
}
