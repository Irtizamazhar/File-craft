import type {CrawlSkip,RobotsInfo,SitemapPage,SitemapResult,SkipReason,StopReason} from '../sitemap-generator';
import type {LinkCheck,LinkResult} from '../broken-link-checker';
import {classifyStatus} from '../broken-link-checker';
import {scanHtml} from './html-links';
import {allowAll,disallowAll,isAllowed,parseRobots,policyFor,type RobotsPolicy} from './robots';
import {FetchFailure,isHtml,type SafeFetch} from './safe-fetch';
import {normalizeUrl,siteHosts} from './url-policy';

/**
 * Same-site crawler shared by the Online Sitemap Generator and the Broken Link Checker.
 * Scope: the start URL's host and its www/apex counterpart. robots.txt is read for every crawled origin and respected
 * for "EditgooBot" (falling back to "*"); Crawl-delay is honoured up to 2 seconds. All network access goes through the
 * injected SafeFetch (SSRF-checked in production).
 */
export const PRODUCT_TOKEN='EditgooBot';
const MAX_CRAWL_DELAY_MS=2000;
const PAGE_BYTES=3*1024*1024;
const ROBOTS_BYTES=512*1024;
const MAX_SKIPS=300;

export type CrawlOptions={
  start:URL;fetch:SafeFetch;maxPages:number;deadline:number;signal?:AbortSignal;
  concurrency?:number;stripTracking?:boolean;requestTimeoutMs?:number;
  now?:()=>number;sleep?:(ms:number)=>Promise<void>;
};
type LinkMode={maxLinks:number};

const defaultSleep=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));

function failureDetail(error:unknown){return error instanceof FetchFailure?error.message:'The request failed.'}

async function crawl(options:CrawlOptions,linkMode:LinkMode|null){
  const now=options.now??Date.now;
  const sleep=options.sleep??defaultSleep;
  const started=now();
  const concurrency=Math.max(1,Math.min(4,options.concurrency??4));
  const hosts=siteHosts(options.start);
  const normalize=(url:string|URL)=>normalizeUrl(url,{stripTracking:options.stripTracking});
  const inSite=(url:URL)=>hosts.has(url.hostname.toLowerCase());
  let stopReason:StopReason=null;
  const stopped=()=>{
    if(stopReason==='time'||stopReason==='aborted')return true;
    if(options.signal?.aborted){stopReason='aborted';return true}
    if(now()>=options.deadline){stopReason='time';return true}
    return false;
  };
  const timeLeft=()=>Math.max(1,Math.min(options.requestTimeoutMs??10_000,options.deadline-now()));

  // ---- robots.txt, one per origin ----
  const robotsCache=new Map<string,Promise<{policy:RobotsPolicy;info:RobotsInfo}>>();
  function robotsFor(origin:string){
    let entry=robotsCache.get(origin);
    if(!entry){
      entry=(async()=>{
        try{
          const response=await options.fetch(origin+'/robots.txt',{method:'GET',maxBytes:ROBOTS_BYTES,timeoutMs:timeLeft(),signal:options.signal,readBody:()=>true});
          if(response.status>=200&&response.status<300){
            const policy=policyFor(parseRobots((response.body??Buffer.alloc(0)).toString('utf8')),PRODUCT_TOKEN);
            return {policy,info:{status:'found' as const,crawlDelay:policy.crawlDelay}};
          }
          // RFC 9309: 4xx means no restrictions; 5xx means the crawler must assume everything is disallowed.
          if(response.status>=400&&response.status<500)return {policy:allowAll,info:{status:'missing' as const,crawlDelay:null}};
          return {policy:disallowAll,info:{status:'server-error' as const,crawlDelay:null}};
        }catch{
          return {policy:disallowAll,info:{status:'unreachable' as const,crawlDelay:null}};
        }
      })();
      robotsCache.set(origin,entry);
    }
    return entry;
  }

  // ---- politeness: at most one request per Crawl-delay per origin ----
  const nextSlot=new Map<string,number>();
  async function waitTurn(origin:string,delaySeconds:number|null){
    const delay=Math.min(MAX_CRAWL_DELAY_MS,Math.max(0,(delaySeconds??0)*1000));
    if(!delay)return;
    const at=Math.max(now(),nextSlot.get(origin)??0);
    nextSlot.set(origin,at+delay);
    const wait=at-now();
    if(wait>0)await sleep(Math.min(wait,Math.max(0,options.deadline-now())));
  }

  // ---- state ----
  const pages:SitemapPage[]=[];
  const skipped:CrawlSkip[]=[];let skippedTotal=0;
  const skip=(url:string,reason:SkipReason,detail:string)=>{skippedTotal++;if(skipped.length<MAX_SKIPS)skipped.push({url,reason,detail})};
  const seen=new Set<string>();
  const queue:string[]=[];
  const maxSeen=options.maxPages*20;
  let fetched=0,dropped=0;
  const enqueue=(url:string)=>{
    const key=normalize(url);
    if(seen.has(key))return;
    if(seen.size>=maxSeen){dropped++;return}
    seen.add(key);queue.push(key);
  };
  const links=new Map<string,LinkCheck>();
  let linksOverLimit=0;
  const recordLink=(url:string,internal:boolean,page:string,text:string)=>{
    if(!linkMode)return;
    const key=normalize(url);
    let link=links.get(key);
    if(!link){
      if(links.size>=linkMode.maxLinks){linksOverLimit++;return}
      link={url:key,internal,status:null,finalUrl:null,outcome:'skipped',detail:'Not checked yet.',foundOn:[],text:''};
      links.set(key,link);
    }
    if(link.foundOn.length<5&&!link.foundOn.includes(page))link.foundOn.push(page);
    if(!link.text&&text)link.text=text;
  };
  const settleLink=(url:string,update:Partial<LinkCheck>)=>{
    const link=links.get(normalize(url));
    if(link)Object.assign(link,update);
  };
  const checked=new Set<string>();

  const startKey=normalize(options.start);
  const startOrigin=options.start.origin;
  const startRobots=await robotsFor(startOrigin);
  enqueue(startKey);
  if(linkMode)recordLink(startKey,true,startKey,'(start page)');

  async function processPage(url:string){
    const target=new URL(url);
    const robots=await robotsFor(target.origin);
    if(!isAllowed(robots.policy,target.pathname+target.search)){
      skip(url,'robots',robots.info.status==='found'?'Disallowed by robots.txt.':'robots.txt could not be read, so the site is treated as closed to crawlers.');
      settleLink(url,{outcome:'skipped',detail:'Not checked: blocked by robots.txt.'});checked.add(url);
      return false;
    }
    if(stopped())return false;
    await waitTurn(target.origin,robots.policy.crawlDelay);
    if(stopped())return false;
    let response;
    try{response=await options.fetch(url,{method:'GET',maxBytes:PAGE_BYTES,timeoutMs:timeLeft(),signal:options.signal,readBody:isHtml})}
    catch(error){
      const blocked=error instanceof FetchFailure&&error.kind==='blocked';
      skip(url,blocked?'blocked':'error',failureDetail(error));
      settleLink(url,{outcome:blocked?'skipped':'broken',detail:failureDetail(error)});checked.add(url);
      return true;
    }
    const final=new URL(response.url);
    const finalKey=normalize(final);
    const redirected=response.redirects.length>0;
    settleLink(url,{status:response.status,finalUrl:redirected?response.url:null,outcome:classifyStatus(response.status,redirected),
      detail:redirected?'Redirects to '+response.url:'HTTP '+response.status});checked.add(url);
    if(redirected){
      if(!inSite(final)){skip(url,'off-site','Redirects to '+response.url);return true}
      if(finalKey!==url){
        if(seen.has(finalKey)){skip(url,'duplicate','Redirects to '+finalKey+', which is already listed.');return true}
        seen.add(finalKey);
      }
    }
    if(response.status!==200){skip(finalKey,'status','HTTP '+response.status);return true}
    if(!isHtml(response.contentType)){skip(finalKey,'not-html',response.contentType?'Content type '+response.contentType.split(';')[0]:'No content type');return true}
    const scan=scanHtml((response.body??Buffer.alloc(0)).toString('utf8'),response.url);
    if(scan.noindex)skip(finalKey,'noindex','The page has a robots noindex meta tag.');
    else if(scan.canonical&&normalize(scan.canonical)!==finalKey){
      const canonical=new URL(scan.canonical);
      skip(finalKey,'canonical','Canonical URL is '+scan.canonical);
      if(inSite(canonical))enqueue(canonical.href);
    }else pages.push({url:finalKey,lastModified:response.lastModified});
    if(scan.nofollow)return true;
    for(const link of scan.links){
      const linkUrl=new URL(link.url);
      const internal=inSite(linkUrl);
      recordLink(link.url,internal,finalKey,link.text);
      if(internal&&!link.nofollow)enqueue(link.url);
    }
    return true;
  }

  // ---- crawl pages with a small worker pool ----
  await new Promise<void>(done=>{
    let active=0;
    const pump=()=>{
      if(stopped()){if(active===0)done();return}
      while(active<concurrency&&queue.length&&fetched+active<options.maxPages){
        const url=queue.shift()!;
        active++;
        processPage(url).then(didFetch=>{if(didFetch)fetched++}).catch(()=>{/* recorded inside */}).finally(()=>{active--;pump()});
      }
      if(active===0&&(!queue.length||fetched>=options.maxPages))done();
    };
    pump();
  });
  if(!stopReason&&(queue.length||dropped))stopReason='page-limit';
  const unvisited=queue.length+dropped;

  // ---- link checker: check the links that were not crawled as pages ----
  if(linkMode){
    const pending=[...links.values()].filter(link=>!checked.has(link.url));
    await new Promise<void>(done=>{
      let active=0;
      const pump=()=>{
        if(stopped()){if(active===0)done();return}
        while(active<concurrency&&pending.length){
          const link=pending.shift()!;
          active++;
          checkLink(link).finally(()=>{active--;pump()});
        }
        if(active===0&&!pending.length)done();
      };
      pump();
    });
    for(const link of links.values())if(link.detail==='Not checked yet.'){link.outcome='skipped';link.detail='Not checked: the time limit was reached.'}
  }

  async function checkLink(link:LinkCheck){
    const target=new URL(link.url);
    let delay:number|null=null;
    if(link.internal){
      const robots=await robotsFor(target.origin);
      if(!isAllowed(robots.policy,target.pathname+target.search)){link.outcome='skipped';link.detail='Not checked: blocked by robots.txt.';return}
      delay=robots.policy.crawlDelay;
    }
    await waitTurn(target.origin,delay);
    if(stopped())return;
    try{
      let response=await options.fetch(link.url,{method:'HEAD',timeoutMs:timeLeft(),signal:options.signal});
      // Some servers do not support HEAD or answer it differently: confirm errors with a GET (body not downloaded).
      if(response.status>=400&&response.status!==404&&response.status!==410&&!stopped())
        response=await options.fetch(link.url,{method:'GET',timeoutMs:timeLeft(),signal:options.signal});
      const redirected=response.redirects.length>0;
      link.status=response.status;link.finalUrl=redirected?response.url:null;
      link.outcome=classifyStatus(response.status,redirected);
      link.detail=redirected?'Redirects to '+response.url:'HTTP '+response.status;
    }catch(error){
      const kind=error instanceof FetchFailure?error.kind:'network';
      if(kind==='aborted')return;
      link.outcome=kind==='blocked'||kind==='invalid'?'skipped':'broken';
      link.detail=failureDetail(error);
    }
  }

  return {
    hosts:[...hosts],pages,skipped,skippedTotal,fetched,unvisited,robots:startRobots.info,stoppedEarly:stopReason,
    durationMs:now()-started,links:[...links.values()],linksOverLimit
  };
}

export async function crawlForSitemap(options:CrawlOptions):Promise<SitemapResult>{
  const result=await crawl(options,null);
  return {start:normalizeUrl(options.start),hosts:result.hosts,pages:result.pages,skipped:result.skipped,skippedTotal:result.skippedTotal,
    fetched:result.fetched,unvisited:result.unvisited,robots:result.robots,stoppedEarly:result.stoppedEarly,durationMs:result.durationMs};
}

export async function crawlForLinks(options:CrawlOptions&{maxLinks:number}):Promise<LinkResult>{
  const result=await crawl(options,{maxLinks:options.maxLinks});
  const order={broken:0,warning:1,redirect:2,skipped:3,ok:4};
  return {start:normalizeUrl(options.start),hosts:result.hosts,pagesChecked:result.fetched,
    links:result.links.sort((a,b)=>order[a.outcome]-order[b.outcome]),linksOverLimit:result.linksOverLimit,
    robots:result.robots,stoppedEarly:result.stoppedEarly,durationMs:result.durationMs};
}
