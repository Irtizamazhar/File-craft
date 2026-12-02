'use client';
import {useRef,useState} from 'react';
import {Activity,LoaderCircle} from 'lucide-react';
import {speedLabel,verdict,type CheckResult} from '@/lib/new-tools/website-outage-checker';
import {ApiError,isAbort,postJson} from '@/components/new-tools/web-crawl/client';
import {beginToolAnalytics} from '@/lib/analytics';
import styles from '@/components/everyday-tools/tools.module.css';
import ui from './website-outage-checker.module.css';

const time=(iso:string)=>new Date(iso).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'});

export default function WebsiteOutageChecker(){
  const [url,setUrl]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [result,setResult]=useState<CheckResult|null>(null);
  const [history,setHistory]=useState<CheckResult[]>([]);
  const controller=useRef<AbortController|null>(null);

  async function check(target=url){
    if(!target.trim()){setError('Enter the address of the website, for example example.com.');return}
    controller.current?.abort();
    const abort=new AbortController();controller.current=abort;
    const measure=beginToolAnalytics('website-outage-checker');
    setBusy(true);setError('');
    try{
      const data=await postJson<CheckResult>('/api/tools/website-outage-checker',{url:target.trim()},abort.signal);
      setResult(data);setHistory(list=>[data,...list].slice(0,10));
      measure('completed');
    }catch(err){
      if(isAbort(err))return;
      setResult(null);setError(err instanceof ApiError?err.message:'The check could not be completed. Try again.');
      measure('failed');
    }finally{if(controller.current===abort)setBusy(false)}
  }

  const v=result?verdict(result):null;

  return <div className={styles.stack}>
    <form className={styles.panel+' '+styles.stack} onSubmit={event=>{event.preventDefault();void check()}}>
      <label className={styles.field}>
        <span>Website address</span>
        <div className={styles.inline}>
          <input className={styles.input} value={url} onChange={event=>setUrl(event.target.value)} placeholder="example.com or https://example.com/page"
            inputMode="url" autoComplete="url" spellCheck={false} aria-invalid={!!error} aria-describedby={error?'outage-error':undefined} data-testid="outage-url"/>
          <button type="submit" className={'btn btn-primary '+styles.button} disabled={busy} data-testid="outage-check">
            {busy?<LoaderCircle size={16} aria-hidden="true" className={ui.spin}/>:<Activity size={16} aria-hidden="true"/>}{busy?'Checking…':'Check'}
          </button>
        </div>
      </label>
      {error&&<p id="outage-error" className={styles.error} role="alert">{error}</p>}
    </form>

    {result&&v&&<div className={styles.panel+' '+styles.stack} aria-live="polite" data-testid="outage-result" data-state={result.state}>
      <div className={ui.verdict} data-state={result.state}>
        <span className={ui.dot} aria-hidden="true"/>
        <div>
          <p className={ui.title}>{v.title}</p>
          <p className={styles.muted}>{v.detail}</p>
        </div>
      </div>
      <dl className={styles.stats}>
        <div className={styles.stat}><dt>Status code</dt><dd data-testid="outage-status">{result.status??'No answer'}{result.status&&<small className={ui.small}> {result.statusText}</small>}</dd></div>
        <div className={styles.stat}><dt>Response time</dt><dd>{result.responseMs!==null?<>{result.responseMs.toLocaleString()} ms<small className={ui.small}> {result.status?speedLabel(result.responseMs):'timed out'}</small></>:'—'}</dd></div>
        <div className={styles.stat}><dt>Checked at</dt><dd>{time(result.checkedAt)}</dd></div>
      </dl>
      {result.problem&&<p className={styles.error}>{result.problem}</p>}
      <p className={styles.explain}>Checked: {result.url}{result.finalUrl&&result.finalUrl!==result.url?<> → ended at {result.finalUrl} after {result.redirects.length} {result.redirects.length===1?'redirect':'redirects'}</>:null}</p>
      <button type="button" className={'btn btn-outline '+styles.buttonSmall+' '+ui.again} onClick={()=>void check(result.url)} disabled={busy}>Check again</button>
    </div>}

    {history.length>1&&<div className={styles.panel+' '+styles.stack}>
      <h2 className={styles.heading}>Recent checks</h2>
      <ul className={ui.history}>
        {history.map((h,i)=><li key={i} data-state={h.state}>
          <span className={ui.dot} aria-hidden="true"/><span className={ui.historyUrl}>{h.url}</span>
          <span>{h.status??'—'}</span><span>{h.responseMs!==null?h.responseMs+' ms':''}</span><span className={styles.small}>{time(h.checkedAt)}</span>
        </li>)}
      </ul>
    </div>}
  </div>;
}
