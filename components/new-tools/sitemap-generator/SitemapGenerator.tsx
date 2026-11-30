'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Copy,Download,Loader2,Network,Square} from 'lucide-react';
import {beginToolAnalytics} from '@/lib/analytics';
import {SITEMAP_PAGE_OPTIONS,SKIP_LABELS,buildSitemapXml,buildUrlList,type SitemapResult,type SkipReason} from '@/lib/new-tools/sitemap-generator';
import {downloadBlob,useCopy} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import local from '@/components/new-tools/web-crawl/web-crawl.module.css';
import {formatSeconds,isAbort,postJson,useElapsed} from '@/components/new-tools/web-crawl/client';

const ENDPOINT='/api/tools/sitemap-generator';
const ROBOTS_TEXT={found:'robots.txt found and respected.',missing:'No robots.txt found, so all pages were allowed.',
  unreachable:'robots.txt could not be read, so the site was treated as closed to crawlers.',
  'server-error':'robots.txt returned a server error, so the site was treated as closed to crawlers (as the robots.txt standard requires).'};

/** A quick check in the page before anything is sent; the server repeats every check. */
function precheck(value:string){
  const text=value.trim();
  if(!text)return 'Enter the address of the website.';
  const withScheme=/^https?:\/\//i.test(text)?text:/^[a-z][a-z0-9+.-]*:\/\//i.test(text)?text:'https://'+text;
  let url:URL;
  try{url=new URL(withScheme)}catch{return 'Enter a complete web address, such as https://example.com.'}
  if(url.protocol!=='http:'&&url.protocol!=='https:')return 'Only http:// and https:// addresses can be crawled.';
  return '';
}

export default function SitemapGenerator(){
  const [address,setAddress]=useState('');
  const [maxPages,setMaxPages]=useState<number>(100);
  const [stripTracking,setStripTracking]=useState(true);
  const [lastmod,setLastmod]=useState(true);
  const [result,setResult]=useState<SitemapResult|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const elapsed=useElapsed(busy);
  const controller=useRef<AbortController|null>(null);
  const {label,copy}=useCopy('Copy XML');
  useEffect(()=>()=>controller.current?.abort(),[]);
  const xml=useMemo(()=>result?buildSitemapXml(result.pages,{lastmod}):'',[result,lastmod]);
  const reasons=useMemo(()=>{
    const counts=new Map<SkipReason,number>();
    for(const skip of result?.skipped??[])counts.set(skip.reason,(counts.get(skip.reason)??0)+1);
    return [...counts];
  },[result]);

  async function generate(){
    const problem=precheck(address);
    if(problem){setError(problem);return}
    const measure=beginToolAnalytics('sitemap-generator');
    const abort=new AbortController();controller.current=abort;
    setBusy(true);setError('');setResult(null);
    try{
      const response=await postJson<SitemapResult>(ENDPOINT,{url:address.trim(),maxPages,stripTracking},abort.signal);
      setResult(response);
      measure(response.pages.length?'completed':'failed');
    }catch(failure){
      setError(isAbort(failure)?'Crawl cancelled.':failure instanceof Error?failure.message:'The website could not be crawled.');
      measure('failed');
    }finally{setBusy(false);controller.current=null}
  }

  const host=result?new URL(result.start).hostname.replace(/^www\./,''):'site';
  return <div className={styles.stack}>
    <form className={styles.panel+' '+styles.stack} onSubmit={event=>{event.preventDefault();void generate()}} noValidate>
      <div className={styles.fields}>
        <label className={styles.field} style={{gridColumn:'1/-1'}}>
          <span>Website address</span>
          <input className={styles.input} type="url" inputMode="url" autoComplete="url" placeholder="https://example.com" value={address} disabled={busy}
            aria-invalid={!!error&&!result} onChange={event=>setAddress(event.target.value)}/>
        </label>
        <label className={styles.field}>
          <span>Pages to crawl (maximum)</span>
          <select className={styles.select} value={maxPages} disabled={busy} onChange={event=>setMaxPages(Number(event.target.value))}>
            {SITEMAP_PAGE_OPTIONS.map(n=><option key={n} value={n}>{n} pages</option>)}
          </select>
        </label>
      </div>
      <label className={styles.check}><input type="checkbox" checked={stripTracking} disabled={busy} onChange={event=>setStripTracking(event.target.checked)}/>Remove tracking parameters (utm_*, gclid, fbclid…) from URLs</label>
      <label className={styles.check}><input type="checkbox" checked={lastmod} onChange={event=>setLastmod(event.target.checked)}/>Add &lt;lastmod&gt; dates when the server sends Last-Modified</label>
      <div className={styles.row}>
        {busy
          ?<button type="button" className={'btn btn-outline '+styles.button} onClick={()=>controller.current?.abort()}><Square size={16} aria-hidden="true"/>Cancel</button>
          :<button type="submit" className={'btn btn-primary '+styles.button}><Network size={17} aria-hidden="true"/>Generate sitemap</button>}
      </div>
      {busy&&<p className={local.working} role="status"><Loader2 className={local.spin} size={18} aria-hidden="true"/>Crawling… {formatSeconds(elapsed)}. A crawl stops after about 1 minute.</p>}
      {error&&<p className={styles.error} role="alert" data-testid="crawl-error">{error}</p>}
      <p className={styles.small}>Only public websites can be crawled. Editgoo identifies itself as EditgooBot, follows robots.txt and visits pages of this site only (including its www or non-www version).</p>
    </form>

    {result&&<section className={styles.panel+' '+styles.stack} aria-labelledby="sitemap-result" aria-live="polite">
      <h2 className={styles.heading} id="sitemap-result">Sitemap for {new URL(result.start).hostname}</h2>
      <dl className={styles.stats}>
        <div className={styles.stat}><dt>URLs in sitemap</dt><dd data-testid="sitemap-count">{result.pages.length}</dd></div>
        <div className={styles.stat}><dt>Pages fetched</dt><dd>{result.fetched}</dd></div>
        <div className={styles.stat}><dt>Skipped</dt><dd>{result.skippedTotal}</dd></div>
        <div className={styles.stat}><dt>Time</dt><dd>{formatSeconds(Math.round(result.durationMs/1000))}</dd></div>
      </dl>
      <p className={styles.info}>{ROBOTS_TEXT[result.robots.status]}{result.robots.crawlDelay?` Crawl-delay of ${result.robots.crawlDelay} s honoured (up to 2 s).`:''}</p>
      {result.stoppedEarly==='page-limit'&&<p className={styles.notice}>The page limit was reached: {result.unvisited} more URLs were found but not visited. Choose a higher limit to include them.</p>}
      {result.stoppedEarly==='time'&&<p className={styles.notice}>The time limit was reached before every page was visited, so the sitemap may be incomplete.</p>}
      {!result.pages.length&&<p className={styles.error}>No pages could be added. See the skipped pages below for the reasons.</p>}
      {result.pages.length>0&&<>
        <div className={styles.row}>
          <button type="button" className={'btn btn-primary '+styles.button} onClick={()=>downloadBlob(new Blob([xml],{type:'application/xml'}),'sitemap.xml')}><Download size={17} aria-hidden="true"/>Download sitemap.xml</button>
          <button type="button" className={'btn btn-outline '+styles.button} onClick={()=>downloadBlob(new Blob([buildUrlList(result.pages)],{type:'text/plain;charset=utf-8'}),host+'-urls.txt')}><Download size={16} aria-hidden="true"/>URL list (.txt)</button>
          <button type="button" className={'btn btn-outline '+styles.button} onClick={()=>void copy(xml)}><Copy size={16} aria-hidden="true"/>{label}</button>
        </div>
        <pre className={local.code} data-testid="sitemap-xml" tabIndex={0} aria-label="sitemap.xml preview">{xml}</pre>
        <p className={styles.small}>Upload the file to the root of your website (for example https://{new URL(result.start).hostname}/sitemap.xml), add a <code>Sitemap:</code> line to robots.txt and submit it in Google Search Console and Bing Webmaster Tools.</p>
      </>}
      {result.skippedTotal>0&&<details className={local.details}>
        <summary>Skipped pages ({result.skippedTotal}{result.skippedTotal>result.skipped.length?`, first ${result.skipped.length} shown`:''}): {reasons.map(([reason,count])=>`${SKIP_LABELS[reason]} ${count}`).join(', ')}</summary>
        <div className={local.tableWrap}>
          <table className={local.table}>
            <thead><tr><th scope="col">URL</th><th scope="col">Reason</th><th scope="col">Details</th></tr></thead>
            <tbody>{result.skipped.map((skip,i)=><tr key={i}><td className={local.url}>{skip.url}</td><td>{SKIP_LABELS[skip.reason]}</td><td>{skip.detail}</td></tr>)}</tbody>
          </table>
        </div>
      </details>}
    </section>}
  </div>;
}
