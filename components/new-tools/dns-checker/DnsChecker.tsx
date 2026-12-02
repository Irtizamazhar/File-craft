'use client';
import {useRef,useState} from 'react';
import {LoaderCircle,Search} from 'lucide-react';
import {
  RECORD_TYPES,RESOLVERS,formatTtl,parseDohJson,parseDomain,parseMx,recordKey,splitRecords,type DnsAnswer,type DnsRecord,type RecordType,type Resolver
} from '@/lib/new-tools/dns-checker';
import {beginToolAnalytics} from '@/lib/analytics';
import styles from '@/components/everyday-tools/tools.module.css';
import ui from './dns-checker.module.css';

type Outcome={answer:DnsAnswer|null;error:string|null};
type Results={domain:string;types:RecordType[];data:Record<string,Record<string,Outcome>>};

const DESCRIPTIONS:Record<RecordType,string>={
  A:'IPv4 addresses the domain points to',AAAA:'IPv6 addresses',CNAME:'Alias to another domain name',MX:'Mail servers, lowest priority number first',
  TXT:'Text records such as SPF, DKIM and site verification',NS:'Name servers responsible for the domain'
};

async function query(resolver:Resolver,domain:string,type:RecordType,signal:AbortSignal):Promise<Outcome>{
  // Own timeout + parent signal (AbortSignal.any is missing in older Safari).
  const local=new AbortController();
  const timer=setTimeout(()=>local.abort(),8000);
  const stop=()=>local.abort();
  signal.addEventListener('abort',stop,{once:true});
  try{
    const response=await fetch(resolver.url(domain,type),{headers:resolver.headers,signal:local.signal,cache:'no-store'});
    if(!response.ok)return {answer:null,error:`${resolver.name} answered with HTTP ${response.status}.`};
    const answer=parseDohJson(await response.json());
    return answer?{answer,error:null}:{answer:null,error:`${resolver.name} sent an answer that could not be read.`};
  }catch(error){
    if(signal.aborted)throw error;
    return {answer:null,error:local.signal.aborted?`${resolver.name} did not answer in time.`:`${resolver.name} could not be reached (blocked by a network filter or offline).`};
  }finally{clearTimeout(timer);signal.removeEventListener('abort',stop)}
}

function RecordTable({type,records}:{type:RecordType;records:DnsRecord[]}){
  return <div className={ui.tableWrap}><table className={ui.table}>
    <thead><tr>{type==='MX'&&<th scope="col">Priority</th>}<th scope="col">{type==='MX'?'Mail server':type==='TXT'?'Text':type==='NS'?'Name server':type==='CNAME'?'Points to':'Address'}</th><th scope="col">TTL</th></tr></thead>
    <tbody>{[...records].sort((a,b)=>(parseMx(a.data)?.priority??0)-(parseMx(b.data)?.priority??0)).map((r,i)=>{
      const mx=type==='MX'?parseMx(r.data):null;
      return <tr key={i}>
        {type==='MX'&&<td>{mx?.priority??''}</td>}
        <td className={ui.value}>{mx?mx.host:r.data.replace(/\.$/,'')}</td>
        <td className={ui.ttl}>{formatTtl(r.ttl)}</td>
      </tr>;
    })}</tbody>
  </table></div>;
}

function TypeResult({type,outcomes}:{type:RecordType;outcomes:Record<string,Outcome>}){
  const answers=RESOLVERS.map(r=>({resolver:r,outcome:outcomes[r.id]}));
  const ok=answers.filter(a=>a.outcome?.answer);
  const keys=ok.map(a=>recordKey(splitRecords(a.outcome.answer!,type).matching)+'|'+a.outcome.answer!.status);
  const agree=ok.length===RESOLVERS.length&&keys.every(k=>k===keys[0]);
  const show=agree?[ok[0]]:answers;
  return <section className={ui.typeCard} data-testid="dns-type" data-type={type}>
    <div className={ui.typeHead}>
      <h3 className={ui.typeName}>{type}</h3>
      <p className={styles.small}>{DESCRIPTIONS[type]}</p>
      {agree&&<span className={ui.agree}>Both resolvers agree</span>}
      {!agree&&ok.length===RESOLVERS.length&&<span className={ui.differ}>Resolvers differ (changes may still be spreading)</span>}
    </div>
    {show.map(({resolver,outcome})=>{
      const answer=outcome?.answer;
      const parts=answer?splitRecords(answer,type):null;
      return <div key={resolver.id} className={styles.stack}>
        {!agree&&<p className={styles.label}>{resolver.name}</p>}
        {outcome?.error&&<p className={styles.error}>{outcome.error}</p>}
        {answer&&answer.status!==0&&<p className={styles.notice}>{answer.statusText}</p>}
        {answer&&answer.status===0&&parts&&(parts.matching.length?<RecordTable type={type} records={parts.matching}/>:<p className={styles.info}>No {type} records.</p>)}
        {parts&&parts.chain.length>0&&<p className={styles.small}>Followed: {parts.chain.map(r=>`${r.name} → ${r.data.replace(/\.$/,'')} (${r.type})`).join(', ')}</p>}
      </div>;
    })}
  </section>;
}

export default function DnsChecker(){
  const [input,setInput]=useState('');
  const [types,setTypes]=useState<RecordType[]>([...RECORD_TYPES]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [results,setResults]=useState<Results|null>(null);
  const controller=useRef<AbortController|null>(null);

  async function lookup(){
    const parsed=parseDomain(input);
    if('error' in parsed){setError(parsed.error);return}
    if(!types.length){setError('Choose at least one record type.');return}
    controller.current?.abort();
    const abort=new AbortController();controller.current=abort;
    const measure=beginToolAnalytics('dns-checker');
    setBusy(true);setError('');
    try{
      const chosen=RECORD_TYPES.filter(t=>types.includes(t));
      const entries=await Promise.all(chosen.map(async type=>[type,Object.fromEntries(await Promise.all(RESOLVERS.map(async r=>[r.id,await query(r,parsed.domain,type,abort.signal)] as const)))] as const));
      setResults({domain:parsed.domain,types:chosen,data:Object.fromEntries(entries)});
      const anyAnswer=entries.some(([,o])=>Object.values(o).some(x=>x.answer));
      if(!anyAnswer)setError('No DNS resolver could be reached. Your network may block DNS-over-HTTPS; try another network.');
      measure(anyAnswer?'completed':'failed');
    }catch{/* replaced by a newer lookup */}
    finally{if(controller.current===abort)setBusy(false)}
  }
  const toggle=(type:RecordType)=>setTypes(list=>list.includes(type)?list.filter(t=>t!==type):[...list,type]);

  return <div className={styles.stack}>
    <form className={styles.panel+' '+styles.stack} onSubmit={event=>{event.preventDefault();void lookup()}}>
      <label className={styles.field}>
        <span>Domain name</span>
        <div className={styles.inline}>
          <input className={styles.input} value={input} onChange={event=>setInput(event.target.value)} placeholder="example.com" inputMode="url" autoComplete="off"
            spellCheck={false} aria-invalid={!!error} aria-describedby={error?'dns-error':undefined} data-testid="dns-domain"/>
          <button type="submit" className={'btn btn-primary '+styles.button} disabled={busy} data-testid="dns-lookup">
            {busy?<LoaderCircle size={16} aria-hidden="true" className={ui.spin}/>:<Search size={16} aria-hidden="true"/>}{busy?'Looking up…':'Look up'}
          </button>
        </div>
      </label>
      <fieldset className={ui.types}>
        <legend className={styles.label}>Record types</legend>
        <div className={styles.choices}>
          {RECORD_TYPES.map(type=><button key={type} type="button" className={styles.choice} aria-pressed={types.includes(type)} onClick={()=>toggle(type)}>{type}</button>)}
        </div>
      </fieldset>
      {error&&<p id="dns-error" className={styles.error} role="alert">{error}</p>}
    </form>

    {results&&<div className={styles.stack} aria-live="polite">
      <h2 className={styles.heading}>DNS records for {results.domain}</h2>
      {results.types.map(type=><TypeResult key={type} type={type} outcomes={results.data[type]}/>)}
    </div>}
  </div>;
}
