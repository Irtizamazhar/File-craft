'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Download,Loader2,Square,Unlink} from 'lucide-react';
import {beginToolAnalytics} from '@/lib/analytics';
import {LINK_MAX_LINKS,LINK_PAGE_OPTIONS,OUTCOME_LABELS,buildLinkCsv,type LinkOutcome,type LinkResult} from '@/lib/new-tools/broken-link-checker';
import {downloadBlob} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import local from '@/components/new-tools/web-crawl/web-crawl.module.css';
import {formatSeconds,isAbort,postJson,useElapsed} from '@/components/new-tools/web-crawl/client';

const ENDPOINT='/api/tools/broken-link-checker';
type Filter='problems'|'broken'|'redirect'|'all';
const FILTERS:[Filter,string][]=[['problems','Problems'],['broken','Broken only'],['redirect','Redirects'],['all','All links']];
const matches=(filter:Filter,outcome:LinkOutcome)=>filter==='all'||(filter==='problems'?outcome==='broken'||outcome==='warning':outcome===filter);

function precheck(value:string){
  const text=value.trim();
  if(!text)return 'Enter the address of the page or website.';
  const withScheme=/^[a-z][a-z0-9+.-]*:\/\//i.test(text)?text:'https://'+text;
  try{const url=new URL(withScheme);if(url.protocol!=='http:'&&url.protocol!=='https:')return 'Only http:// and https:// addresses can be checked.'}
  catch{return 'Enter a complete web address, such as https://example.com.'}
  return '';
}

export default function BrokenLinkChecker(){
  const [address,setAddress]=useState('');
  const [maxPages,setMaxPages]=useState<number>(10);
  const [result,setResult]=useState<LinkResult|null>(null);
  const [filter,setFilter]=useState<Filter>('problems');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const elapsed=useElapsed(busy);
  const controller=useRef<AbortController|null>(null);
  useEffect(()=>()=>controller.current?.abort(),[]);
  const counts=useMemo(()=>{
    const out:Record<LinkOutcome,number>={broken:0,warning:0,redirect:0,ok:0,skipped:0};
    for(const link of result?.links??[])out[link.outcome]++;
    return out;
  },[result]);
  const shown=useMemo(()=>result?.links.filter(link=>matches(filter,link.outcome))??[],[result,filter]);

  async function check(){
    const problem=precheck(address);
    if(problem){setError(problem);return}
    const measure=beginToolAnalytics('broken-link-checker');
    const abort=new AbortController();controller.current=abort;
    setBusy(true);setError('');setResult(null);
    try{
      const response=await postJson<LinkResult>(ENDPOINT,{url:address.trim(),maxPages},abort.signal);
      setResult(response);
      setFilter(response.links.some(l=>l.outcome==='broken'||l.outcome==='warning')?'problems':'all');
      measure('completed');
    }catch(failure){
      setError(isAbort(failure)?'Check cancelled.':failure instanceof Error?failure.message:'The website could not be checked.');
      measure('failed');
    }finally{setBusy(false);controller.current=null}
  }

  return <div className={styles.stack}>
    <form className={styles.panel+' '+styles.stack} onSubmit={event=>{event.preventDefault();void check()}} noValidate>
      <div className={styles.fields}>
        <label className={styles.field} style={{gridColumn:'1/-1'}}>
          <span>Page or website address</span>
          <input className={styles.input} type="url" inputMode="url" autoComplete="url" placeholder="https://example.com" value={address} disabled={busy}
            aria-invalid={!!error&&!result} onChange={event=>setAddress(event.target.value)}/>
        </label>
        <label className={styles.field}>
          <span>Pages to scan</span>
          <select className={styles.select} value={maxPages} disabled={busy} onChange={event=>setMaxPages(Number(event.target.value))}>
            {LINK_PAGE_OPTIONS.map(n=><option key={n} value={n}>{n===1?'Only this page':`Up to ${n} pages`}</option>)}
          </select>
        </label>
      </div>
      <div className={styles.row}>
        {busy
          ?<button type="button" className={'btn btn-outline '+styles.button} onClick={()=>controller.current?.abort()}><Square size={16} aria-hidden="true"/>Cancel</button>
          :<button type="submit" className={'btn btn-primary '+styles.button}><Unlink size={17} aria-hidden="true"/>Check links</button>}
      </div>
      {busy&&<p className={local.working} role="status"><Loader2 className={local.spin} size={18} aria-hidden="true"/>Checking links… {formatSeconds(elapsed)}. A check stops after about 1 minute.</p>}
      {error&&<p className={styles.error} role="alert" data-testid="crawl-error">{error}</p>}
      <p className={styles.small}>Pages of this site are scanned (following robots.txt); every link found, including links to other sites, is then tested. Up to {LINK_MAX_LINKS} links per check. Private and local network addresses are never contacted.</p>
    </form>

    {result&&<section className={styles.panel+' '+styles.stack} aria-labelledby="links-result" aria-live="polite">
      <div className={styles.row} style={{justifyContent:'space-between'}}>
        <h2 className={styles.heading} id="links-result">Links on {new URL(result.start).hostname}</h2>
        <button type="button" className={'btn btn-outline '+styles.buttonSmall} disabled={!result.links.length} onClick={()=>downloadBlob(new Blob([buildLinkCsv(result.links)],{type:'text/csv;charset=utf-8'}),'link-check.csv')}><Download size={15} aria-hidden="true"/>Export CSV</button>
      </div>
      <dl className={styles.stats}>
        <div className={styles.stat}><dt>Broken</dt><dd data-testid="broken-count">{counts.broken}</dd></div>
        <div className={styles.stat}><dt>Check manually</dt><dd>{counts.warning}</dd></div>
        <div className={styles.stat}><dt>Redirects</dt><dd>{counts.redirect}</dd></div>
        <div className={styles.stat}><dt>OK</dt><dd>{counts.ok}</dd></div>
        <div className={styles.stat}><dt>Not checked</dt><dd>{counts.skipped}</dd></div>
      </dl>
      <p className={styles.info}>{result.pagesChecked} page{result.pagesChecked===1?'':'s'} scanned, {result.links.length} unique links tested in {formatSeconds(Math.round(result.durationMs/1000))}.
        {result.robots.status==='server-error'||result.robots.status==='unreachable'?' robots.txt could not be read, so the site was treated as closed to crawlers.':''}</p>
      {result.stoppedEarly==='time'&&<p className={styles.notice}>The time limit was reached, so some links were not tested (marked &ldquo;Not checked&rdquo;).</p>}
      {result.stoppedEarly==='page-limit'&&<p className={styles.notice}>More pages were found than the scan limit. Choose more pages to scan to test their links too.</p>}
      {result.linksOverLimit>0&&<p className={styles.notice}>{result.linksOverLimit} further links were found but not tested (limit {LINK_MAX_LINKS} links per check).</p>}
      <p className={styles.small}>&ldquo;Check manually&rdquo; means the server refused the automated check (401, 403, 429 or similar): the link may work in a browser.</p>
      <div className={styles.choices} role="radiogroup" aria-label="Show">
        {FILTERS.map(([id,name])=><button key={id} type="button" role="radio" className={styles.choice} aria-checked={filter===id} onClick={()=>setFilter(id)}>{name}</button>)}
      </div>
      {shown.length?<div className={local.tableWrap}>
        <table className={local.table} data-testid="link-table">
          <thead><tr><th scope="col">Link</th><th scope="col">Result</th><th scope="col">Status</th><th scope="col">Found on</th></tr></thead>
          <tbody>{shown.map(link=><tr key={link.url}>
            <td>{link.text&&<div><strong>{link.text}</strong></div>}<a className={local.url} href={link.url} target="_blank" rel="noopener noreferrer nofollow">{link.url}</a>{!link.internal&&<span className={styles.small}> (external)</span>}</td>
            <td><span className={local.pill} data-tone={link.outcome}>{OUTCOME_LABELS[link.outcome]}</span><div className={styles.small}>{link.detail}</div></td>
            <td>{link.status??'–'}</td>
            <td>{link.foundOn.slice(0,2).map(page=><div key={page} className={local.url}>{page}</div>)}{link.foundOn.length>2&&<div className={styles.small}>and {link.foundOn.length-2} more</div>}</td>
          </tr>)}</tbody>
        </table>
      </div>:<p className={styles.success}>{filter==='problems'||filter==='broken'?'No broken links were found.':'No links in this view.'}</p>}
    </section>}
  </div>;
}
