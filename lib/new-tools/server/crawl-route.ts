import {NextResponse,type NextRequest} from 'next/server';
import {validOrigin} from '@/lib/auth';
import {BodyError,failJson,readJson,unexpected} from '@/lib/http';
import {throttle} from '@/lib/rate';
import {crawlForLinks,crawlForSitemap} from './crawler';
import {acquireSlot,clientIp,noStore} from './limits';
import {createSafeFetch,FetchFailure} from './safe-fetch';
import {parseUserUrl,UrlRejected} from './url-policy';
import {SITEMAP_MAX_PAGES} from '../sitemap-generator';
import {LINK_MAX_LINKS,LINK_MAX_PAGES} from '../broken-link-checker';

/** Crawl budget per request; the route's maxDuration leaves room for the response. */
const CRAWL_MS=55_000;
const PER_IP=5,WINDOW_MS=10*60_000;
/** At most two crawls (of either tool) run at the same time in this process. */
const MAX_CONCURRENT_CRAWLS=2;

export async function handleCrawl(req:NextRequest,kind:'sitemap'|'links'){
  if(!validOrigin(req))return failJson('Invalid origin.',403);
  let body:Record<string,unknown>;
  try{body=await readJson(req,4096)}catch(error){return error instanceof BodyError?failJson(error.message,error.status):unexpected(error)}
  const limit=kind==='sitemap'?SITEMAP_MAX_PAGES:LINK_MAX_PAGES;
  const maxPages=Number(body.maxPages);
  if(!Number.isInteger(maxPages)||maxPages<1||maxPages>limit)return failJson(`Choose between 1 and ${limit} pages.`);
  let start:URL;
  try{start=parseUserUrl(typeof body.url==='string'?body.url:'')}
  catch(error){return NextResponse.json({error:error instanceof UrlRejected?error.message:'Enter a valid web address.',blocked:error instanceof UrlRejected&&error.blocked},{status:400,headers:noStore})}
  if(throttle('crawl-'+kind+':'+clientIp(req),PER_IP,WINDOW_MS))return failJson('You have run several checks in a short time. Wait a few minutes and try again.',429);
  const release=acquireSlot('crawl',MAX_CONCURRENT_CRAWLS);
  if(!release)return failJson('The crawler is busy with other checks. Try again in a minute.',429);
  try{
    const fetch=createSafeFetch();
    try{await fetch.preflight!(start)}
    catch(error){
      if(error instanceof FetchFailure)return NextResponse.json({error:error.kind==='blocked'?'This address points to a private, local or reserved network, so it cannot be crawled.':error.message,blocked:error.kind==='blocked'},{status:400,headers:noStore});
      throw error;
    }
    const signal=AbortSignal.any([req.signal,AbortSignal.timeout(CRAWL_MS+10_000)]);
    const options={start,fetch,maxPages,deadline:Date.now()+CRAWL_MS,signal,stripTracking:body.stripTracking!==false};
    const result=kind==='sitemap'?await crawlForSitemap(options):await crawlForLinks({...options,maxLinks:LINK_MAX_LINKS});
    return NextResponse.json(result,{headers:noStore});
  }catch(error){
    return unexpected(error);
  }finally{release()}
}
