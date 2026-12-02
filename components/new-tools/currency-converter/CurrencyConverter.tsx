'use client';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ArrowUpDown,RefreshCw} from 'lucide-react';
import {
  convert,crossRate,currencyName,formatAmount,formatRate,isFresh,isUsable,parseAmount,parseRateTable,type RateTable
} from '@/lib/new-tools/currency-converter';
import {beginToolAnalytics} from '@/lib/analytics';
import styles from '@/components/everyday-tools/tools.module.css';
import ui from './currency-converter.module.css';

const RATES_KEY='editgoo.currency.rates.v2';
const PAIR_KEY='editgoo.currency.pair.v1';
const QUICK=[1,5,10,25,50,100,500,1000,5000,10000];
const POPULAR=['USD','EUR','GBP','PKR','INR','AED','SAR','CAD','AUD','CNY','JPY','TRY'];

function readCache(){try{return parseRateTable(JSON.parse(localStorage.getItem(RATES_KEY)??'null'))}catch{return null}}
function writeCache(key:string,value:unknown){try{localStorage.setItem(key,JSON.stringify(value))}catch{/* storage unavailable */}}

export default function CurrencyConverter(){
  const [table,setTable]=useState<RateTable|null>(null);
  const [status,setStatus]=useState<'loading'|'ready'|'stale'|'error'>('loading');
  const [amount,setAmount]=useState('100');
  const [from,setFrom]=useState('USD');
  const [to,setTo]=useState('PKR');
  const measured=useRef(false);

  const load=useCallback(async(force:boolean)=>{
    const cached=readCache();
    const usable=cached&&isUsable(cached,Date.now())?cached:null;
    if(usable){setTable(usable);if(!force&&isFresh(usable,Date.now())){setStatus('ready');return}}
    setStatus('loading');
    try{
      const response=await fetch('/api/tools/currency-rates',{cache:'no-store',signal:AbortSignal.timeout(15_000)});
      if(!response.ok)throw Error('HTTP '+response.status);
      const fresh=parseRateTable(await response.json());
      if(!fresh)throw Error('bad data');
      // The server's fetch time decides when the browser asks again.
      const stored={...fresh,fetchedAt:Date.now()};
      setTable(stored);writeCache(RATES_KEY,stored);setStatus('ready');
    }catch{setStatus(usable?'stale':'error')}
  },[]);

  useEffect(()=>{
    try{
      const pair=JSON.parse(localStorage.getItem(PAIR_KEY)??'null') as {from?:unknown;to?:unknown}|null;
      if(typeof pair?.from==='string'&&/^[A-Z]{3}$/.test(pair.from))setFrom(pair.from);
      if(typeof pair?.to==='string'&&/^[A-Z]{3}$/.test(pair.to))setTo(pair.to);
    }catch{/* keep defaults */}
    void load(false);
  },[load]);
  useEffect(()=>{writeCache(PAIR_KEY,{from,to})},[from,to]);

  const names=useMemo(()=>{
    const out:Record<string,string>={};
    if(table)for(const code of Object.keys(table.rates))out[code]=currencyName(code);
    return out;
  },[table]);
  const codes=useMemo(()=>{
    if(!table)return [];
    const all=Object.keys(table.rates).sort();
    return [...POPULAR.filter(c=>table.rates[c]),...all.filter(c=>!POPULAR.includes(c))];
  },[table]);
  const value=parseAmount(amount);
  const result=table&&value!==null?convert(table,value,from,to):null;
  const rate=table?crossRate(table,from,to):null;
  const inverse=table?crossRate(table,to,from):null;
  const missing=table&&(!table.rates[from]||!table.rates[to]);

  useEffect(()=>{
    if(result===null||measured.current||amount==='100')return;
    measured.current=true;beginToolAnalytics('currency-converter')('completed');
  },[result,amount]);

  const label=(code:string)=>code+(names[code]?' – '+names[code]:'');
  const updated=table?new Date(table.updatedAt).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):'';
  const options=(selected:string)=>{
    const list=codes.length?codes:[selected];
    const popular=list.filter(c=>POPULAR.includes(c)),rest=list.filter(c=>!POPULAR.includes(c));
    return <>
      {popular.length>0&&<optgroup label="Popular">{popular.map(code=><option key={code} value={code}>{label(code)}</option>)}</optgroup>}
      {rest.length>0&&<optgroup label="All currencies">{rest.map(code=><option key={code} value={code}>{label(code)}</option>)}</optgroup>}
    </>;
  };

  return <div className={styles.stack}>
    {status==='error'&&<p className={styles.error} role="alert">Exchange rates could not be loaded. Check your connection and <button type="button" className={styles.linkButton} onClick={()=>void load(true)}>try again</button>.</p>}
    {status==='stale'&&table&&<p className={styles.notice} role="status">Could not reach the rate service, so saved rates from {updated} are shown. <button type="button" className={styles.linkButton} onClick={()=>void load(true)}>Retry</button></p>}
    {missing&&<p className={styles.notice}>{!table?.rates[from]?from:to} is not in the current rate list. Choose another currency.</p>}

    <div className={styles.splitWide}>
      <div className={styles.panel+' '+styles.stack}>
        <label className={styles.field}><span>Amount</span>
          <input className={styles.input+' '+ui.amount} inputMode="decimal" value={amount} onChange={event=>setAmount(event.target.value)} aria-invalid={amount.trim()!==''&&value===null} data-testid="currency-amount"/>
        </label>
        {amount.trim()!==''&&value===null&&<p className={styles.error}>Enter a number, for example 250 or 1,250.50.</p>}
        <div className={ui.pair}>
          <label className={styles.field}><span>From</span>
            <select className={styles.select} value={from} onChange={event=>setFrom(event.target.value)} disabled={!codes.length} data-testid="currency-from">{options(from)}</select></label>
          <button type="button" className={'btn btn-outline '+styles.buttonSmall+' '+ui.swap} onClick={()=>{setFrom(to);setTo(from)}} aria-label="Swap currencies"><ArrowUpDown size={16} aria-hidden="true"/></button>
          <label className={styles.field}><span>To</span>
            <select className={styles.select} value={to} onChange={event=>setTo(event.target.value)} disabled={!codes.length} data-testid="currency-to">{options(to)}</select></label>
        </div>
      </div>

      <div className={styles.panel+' '+styles.stack} aria-live="polite">
        {status==='loading'&&!table?<p className={styles.info}>Loading the latest exchange rates…</p>:<>
          <div className={styles.result}>
            <span className={styles.resultLabel}>{value!==null?formatAmount(value,from):'—'} =</span>
            <span className={styles.resultValue} data-testid="currency-result">{result!==null?formatAmount(result,to):'—'}</span>
            {rate!==null&&inverse!==null&&<p className={styles.explain}>1 {from} = {formatRate(rate)} {to} · 1 {to} = {formatRate(inverse)} {from}</p>}
          </div>
          <button type="button" className={styles.linkButton} onClick={()=>void load(true)} disabled={status==='loading'}><RefreshCw size={14} aria-hidden="true"/> {status==='loading'?'Updating…':'Update rates'}</button>
        </>}
      </div>
    </div>

    {table&&rate!==null&&inverse!==null&&<div className={styles.panel+' '+styles.stack}>
      <h2 className={styles.heading}>{from} to {to} quick table</h2>
      <div className={ui.tables}>
        {([[from,to,rate],[to,from,inverse]] as const).map(([a,b,r])=><table key={a} className={ui.table}>
          <thead><tr><th scope="col">{a}</th><th scope="col">{b}</th></tr></thead>
          <tbody>{QUICK.map(n=><tr key={n}><td>{formatAmount(n,a)}</td><td>{formatAmount(n*r,b)}</td></tr>)}</tbody>
        </table>)}
      </div>
    </div>}
  </div>;
}
