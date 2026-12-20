import 'server-only';
import {randomUUID} from 'node:crypto';
import type {ResultSetHeader,RowDataPacket} from 'mysql2';
import {database} from '@/lib/db';
import {crawlForSitemap} from '@/lib/new-tools/server/crawler';
import {createSafeFetch,FetchFailure,isHtml,type FetchRequest,type SafeFetch} from '@/lib/new-tools/server/safe-fetch';
import {normalizeUrl,parseUserUrl,UrlRejected} from '@/lib/new-tools/server/url-policy';
import {chunkText} from '../rag';
import {htmlToText} from '../web-text';
import {MAX_CHUNKS_PER_BOT,MAX_INDEXED_CHARS} from '../config';
import {MAX_WEBSITE_PAGES,WEBSITE_MINUTES,collectPages,isSameSite,pagesLabel,progressMessage,readingLabel,siteName,websiteNote,type PageText} from '../website-pages';
import {enqueue} from './documents';
import {invalidate} from './chat';

/**
 * "Add a website" for a chatbot. The request only checks the address and creates the document; the website is then
 * read in the background: the same-site crawler of the Sitemap Generator finds the pages by itself (robots.txt
 * respected, private networks refused, up to MAX_WEBSITE_PAGES pages), and each HTML page it downloads is reduced to
 * text on the way, so every page is fetched once. The documents list shows the progress. When the new copy is ready,
 * older copies of the same website in that chatbot are removed. Nothing but the text is kept.
 */
const JOB_MS=WEBSITE_MINUTES*60_000;
/** Websites read at the same time on this server; the others wait for their turn. */
const MAX_RUNNING=2;
/** Websites one account can have waiting or being read. */
const MAX_PER_USER=3;

export class WebsiteError extends Error{constructor(message:string,public status=400){super(message)}}

type Job={botId:string;userId:string;site:string};
const jobs=new Map<string,Job>();
/** True while the website of this document is waiting or being read (the AI index is reported by the document queue). */
export const isReadingWebsite=(docId:string)=>jobs.has(docId);
const waiting:(()=>Promise<void>)[]=[];
let running=0;
function pump(){
  while(running<MAX_RUNNING&&waiting.length){
    const task=waiting.shift()!;
    running++;
    void task().catch(()=>undefined).finally(()=>{running--;pump()});
  }
}

/** Checks the address, creates the website document and starts reading in the background. Returns at once. */
export async function startWebsite(userId:string,botId:string,input:string,maxPages:number=MAX_WEBSITE_PAGES){
  let start:URL;
  try{start=parseUserUrl(input)}catch(e){throw new WebsiteError(e instanceof UrlRejected?e.message:'Enter a valid web address.')}
  const fetch=createSafeFetch();
  try{await fetch.preflight!(start)}
  catch(e){
    if(e instanceof FetchFailure)throw new WebsiteError(e.kind==='blocked'?'This address points to a private, local or reserved network, so it cannot be read.':e.message);
    throw e;
  }
  const site=siteName(start.hostname);
  const current=[...jobs.values()];
  if(current.some(job=>job.botId===botId&&job.site===site))throw new WebsiteError(`${site} is already being read for this chatbot.`,409);
  if(current.filter(job=>job.userId===userId).length>=MAX_PER_USER)throw new WebsiteError('Wait until one of your websites has been read, then add the next one.',429);
  const id=randomUUID();
  await database().execute('INSERT INTO chatbot_documents (id,chatbot_id,file_name,file_type,size_bytes,status,error) VALUES (?,?,?,?,0,?,?)',
    [id,botId,readingLabel(site).slice(0,255),'web','processing',running>=MAX_RUNNING?'Waiting for its turn…':progressMessage(0)]);
  jobs.set(id,{botId,userId,site});
  waiting.push(()=>readJob(id,botId,start,site,fetch,maxPages));
  pump();
  return {id,site,label:readingLabel(site)};
}

/** Wraps the crawler's fetch: every HTML page it downloads is turned into text right away (the HTML is not kept). */
function capturing(base:SafeFetch,texts:Map<string,PageText|null>,onPage:()=>void):SafeFetch{
  const fetch=async(input:string|URL,request?:FetchRequest)=>{
    const res=await base(input,request);
    if((request?.method??'GET')==='GET'&&res.status===200&&res.body&&isHtml(res.contentType)){
      const key=normalizeUrl(res.url,{stripTracking:true});
      if(!texts.has(key)){
        const {title,text}=htmlToText(res.body.toString('utf8'));
        texts.set(key,text?{title,text}:null);
        onPage();
      }
    }
    return res;
  };
  return Object.assign(fetch,{preflight:base.preflight});
}

async function readJob(id:string,botId:string,start:URL,site:string,base:SafeFetch,maxPages:number){
  const db=database();
  const stop=new AbortController();
  const signal=AbortSignal.any([stop.signal,AbortSignal.timeout(JOB_MS+60_000)]);
  const texts=new Map<string,PageText|null>();
  // Progress for the documents list, at most every 2 seconds. Reading stops if the document was deleted meanwhile.
  let shown=-1,last=0,writing=false,finished=false,lastWrite:Promise<void>=Promise.resolve();
  function progress(force=false){
    const pages=[...texts.values()].filter(Boolean).length;
    if(finished||writing||pages===shown||(!force&&Date.now()-last<2000))return;
    writing=true;shown=pages;last=Date.now();
    lastWrite=(async()=>{
      try{
        const [res]=await db.execute<ResultSetHeader>("UPDATE chatbot_documents SET error=? WHERE id=? AND status='processing'",[progressMessage(pages),id]);
        if(!res.affectedRows){
          const [rows]=await db.execute<RowDataPacket[]>('SELECT 1 FROM chatbot_documents WHERE id=?',[id]);
          if(!rows.length)stop.abort();
        }
      }catch{/* progress only */}finally{writing=false}
    })();
  }
  // No progress write may land after the final name, note or error.
  const settle=async()=>{finished=true;await lastWrite};
  try{
    progress(true);
    const crawl=await crawlForSitemap({start,fetch:capturing(base,texts,()=>progress()),maxPages,
      deadline:Date.now()+JOB_MS,signal,stripTracking:true,requestTimeoutMs:15_000});
    await settle();
    if(stop.signal.aborted)return; // the document was deleted
    const order=crawl.pages.map(page=>page.url);
    const {pages,cut}=collectPages(order,texts,MAX_INDEXED_CHARS);
    if(!pages.length){
      const robots=crawl.robots.status;
      throw new WebsiteError(order.length?'The pages of this website have no readable text. Add a PDF, DOCX or TXT file instead.'
        :robots==='server-error'||robots==='unreachable'?'The website could not be read: its robots.txt did not answer, so Editgoo does not read the site. Add it again later.'
        :'No pages could be read from this website. Check the address, or whether robots.txt allows EditgooBot, then add it again.');
    }
    let note=websiteNote(crawl.stoppedEarly,pages.length,cut);
    const [[used]]=await db.execute<RowDataPacket[]>('SELECT COUNT(*) AS n FROM chatbot_chunks WHERE chatbot_id=?',[botId]);
    const room=MAX_CHUNKS_PER_BOT-Number(used.n);
    if(room<=0)throw new WebsiteError('This chatbot already holds the most text it can search. Delete a document first.');
    // Each passage names its page, so answers can come from the right page.
    let chunks=pages.flatMap(page=>chunkText(page.text).map(c=>`From ${page.title?page.title+' — ':''}${page.url}\n${c}`));
    if(chunks.length>room){chunks=chunks.slice(0,room);note='Only part of this website was added: the chatbot reached its text limit.'}
    const size=pages.reduce((n,page)=>n+Buffer.byteLength(page.text),0);
    const conn=await db.getConnection();
    try{
      await conn.beginTransaction();
      const [doc]=await conn.execute<ResultSetHeader>("UPDATE chatbot_documents SET file_name=?,size_bytes=?,chunk_count=?,error=? WHERE id=? AND status='processing'",
        [pagesLabel(site,pages.length).slice(0,255),size,chunks.length,note,id]);
      if(!doc.affectedRows){await conn.rollback();return} // deleted meanwhile
      for(let i=0;i<chunks.length;i+=200){
        const slice=chunks.slice(i,i+200);
        await conn.query('INSERT INTO chatbot_chunks (document_id,chatbot_id,position,content) VALUES ?',[slice.map((c,j)=>[id,botId,i+j,c])]);
      }
      await conn.commit();
    }catch(e){await conn.rollback();throw e}finally{conn.release()}
    // The AI index is built by the shared document queue; this job's slot is free for the next website meanwhile.
    const indexed=enqueue(id);
    jobs.delete(id);
    void indexed.then(()=>replaceOlderCopies(botId,id,site)).catch(()=>undefined);
  }catch(e){
    await settle();
    const message=e instanceof WebsiteError?e.message:'The website could not be read. Add it again.';
    await db.execute("UPDATE chatbot_documents SET status='failed',error=? WHERE id=? AND status='processing'",[message.slice(0,255),id]).catch(()=>undefined);
  }finally{
    jobs.delete(id);
  }
}

/** Once the new copy of a website is ready, older copies of the same website in that chatbot are removed. */
async function replaceOlderCopies(botId:string,keepId:string,site:string){
  const db=database();
  const [[doc]]=await db.execute<RowDataPacket[]>('SELECT status FROM chatbot_documents WHERE id=?',[keepId]);
  if(doc?.status!=='ready')return;
  const [rows]=await db.execute<RowDataPacket[]>("SELECT id,file_name FROM chatbot_documents WHERE chatbot_id=? AND file_type='web' AND id<>?",[botId,keepId]);
  const old=rows.filter(row=>isSameSite(String(row.file_name),site)&&!jobs.has(String(row.id))).map(row=>String(row.id));
  if(!old.length)return;
  await db.query('DELETE FROM chatbot_documents WHERE id IN (?)',[old]);
  invalidate(botId);
}
