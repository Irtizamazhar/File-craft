'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Copy,RefreshCw} from 'lucide-react';
import {beginToolAnalytics} from '@/lib/analytics';
import {useCopy} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import ui from './what-is-my-ip.module.css';

type Answer={ip:string|null;version?:4|6;isPublic?:boolean};

export default function WhatIsMyIp(){
  const [answer,setAnswer]=useState<Answer|null>(null);
  const [status,setStatus]=useState<'loading'|'ready'|'error'>('loading');
  const {label:copyLabel,copy}=useCopy('Copy IP');
  const measured=useRef(false);

  const load=useCallback(async()=>{
    setStatus('loading');
    const measure=measured.current?()=>{}:beginToolAnalytics('what-is-my-ip');
    measured.current=true;
    try{
      const response=await fetch('/api/tools/what-is-my-ip',{cache:'no-store',signal:AbortSignal.timeout(10_000)});
      if(!response.ok)throw Error('HTTP '+response.status);
      const data=await response.json() as Answer;
      setAnswer({ip:typeof data.ip==='string'?data.ip:null,version:data.version===6?6:data.version===4?4:undefined,isPublic:data.isPublic===true});
      setStatus('ready');measure('completed');
    }catch{setStatus('error');measure('failed')}
  },[]);
  useEffect(()=>{void load()},[load]);

  return <div className={styles.stack}>
    <div className={styles.panel+' '+ui.hero} aria-live="polite">
      <span className={styles.resultLabel}>Your public IP address</span>
      {status==='loading'&&!answer?<p className={ui.ip}>Checking…</p>:
        status==='error'?<p className={styles.error} role="alert">Your IP address could not be checked. Check your connection and try again.</p>:
        answer?.ip?<p className={ui.ip} data-testid="my-ip">{answer.ip}</p>:<p className={styles.notice}>Your IP address could not be read from this connection.</p>}
      {answer?.ip&&status!=='error'&&<div className={styles.row+' '+ui.badges}>
        <span className={ui.badge}>IPv{answer.version}</span>
        <span className={ui.badge}>{answer.isPublic?'Public address':'Private or local address'}</span>
      </div>}
      <div className={styles.row+' '+ui.actions}>
        <button type="button" className={'btn btn-primary '+styles.button} onClick={()=>answer?.ip&&void copy(answer.ip)} disabled={!answer?.ip}><Copy size={16} aria-hidden="true"/>{copyLabel}</button>
        <button type="button" className={'btn btn-outline '+styles.button} onClick={()=>void load()} disabled={status==='loading'}><RefreshCw size={16} aria-hidden="true"/>Check again</button>
      </div>
    </div>
    {answer?.ip&&!answer.isPublic&&<p className={styles.info}>This is a private or local address. You see it when the site runs on your own network or computer; on the public internet the address shown is the one websites see.</p>}
    <div className={styles.panel+' '+styles.stack}>
      <h2 className={styles.heading}>What this means</h2>
      <ul className={ui.list}>
        <li>This is the address websites see when you visit them from this browser.</li>
        <li>Behind a VPN, proxy or Apple Private Relay you see the VPN’s address, not your own.</li>
        <li>Most home and mobile connections get a shared or changing address from the internet provider, so it may be different tomorrow.</li>
        <li>If your connection supports IPv6, you may see an IPv6 address; your device can also have an IPv4 address at the same time.</li>
      </ul>
    </div>
  </div>;
}
