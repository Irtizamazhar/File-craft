'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import Image from 'next/image';
import type {Extension} from '@/lib/extension-marketplace';
import css from './extension-marketplace.module.css';

type Account={authenticated:boolean;active:string[]};

export default function ExtensionMarketplace({entries}:{entries:Extension[]}){
  const [query,setQuery]=useState('');
  const [category,setCategory]=useState('');
  const [wanted,setWanted]=useState<string|null>(null);
  const [account,setAccount]=useState<Account>();
  const [busy,setBusy]=useState('');
  const [error,setError]=useState('');

  useEffect(()=>{
    // An installed extension opens this page with ?activate=<slug>.
    setWanted(new URLSearchParams(location.search).get('activate'));
    const abort=new AbortController();
    fetch('/api/extensions',{cache:'no-store',signal:abort.signal}).then(async response=>{
      if(!response.ok)throw Error();
      setAccount(await response.json());
    }).catch(()=>{if(!abort.signal.aborted)setError('Account activation is temporarily unavailable.')});
    return ()=>abort.abort();
  },[]);

  async function toggle(slug:string){
    if(!account?.authenticated||busy)return;
    const activate=!account.active.includes(slug);
    setBusy(slug);setError('');
    try{
      const response=await fetch('/api/extensions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({slug,activate})});
      if(response.status===401){setAccount({authenticated:false,active:[]});return}
      const data=await response.json();
      if(!response.ok)throw Error(data.error);
      setAccount(current=>current&&{...current,active:activate?[...current.active,slug]:current.active.filter(id=>id!==slug)});
    }catch(failure){setError(failure instanceof Error?failure.message:'Activation failed.')}
    finally{setBusy('')}
  }

  function activation(item:Extension){
    if(!account)return null;
    if(!account.authenticated)return <Link className="btn btn-primary" href={'/login?next='+encodeURIComponent('/extensions?activate='+item.slug)}>Sign in to activate</Link>;
    const on=account.active.includes(item.slug);
    return <button type="button" className={'btn '+(on?'btn-outline':'btn-primary')} disabled={!!busy} aria-label={(on?'Deactivate ':'Activate ')+item.short} onClick={()=>void toggle(item.slug)}>{on?'Deactivate':'Activate'}</button>;
  }

  const requested=entries.find(item=>item.slug===wanted);
  const words=query.trim().toLowerCase();
  const results=entries.filter(item=>(!category||item.category===category)&&(item.name+' '+item.short+' '+item.description).toLowerCase().includes(words));
  return <section className="simple-section"><div className={'container '+css.market}>
    {requested&&<div className={css.card} id="activate">
      <h2>Activate {requested.short}</h2>
      <p>{account?.authenticated?account.active.includes(requested.slug)?'Active for your account. Return to the extension and open it again.':'Turn this extension on for your account. It is free.':'Sign in to your free Editgoo account to use this extension.'}</p>
      {activation(requested)}
    </div>}
    {error&&<p className={css.error} role="alert">{error}</p>}
    <div className={css.filters}>
      <div><label htmlFor="extension-search">Search extensions</label><input id="extension-search" type="search" value={query} onChange={event=>setQuery(event.target.value)}/></div>
      <div><label htmlFor="extension-category">Category</label><select id="extension-category" value={category} onChange={event=>setCategory(event.target.value)}><option value="">All categories</option>
        {[...new Set(entries.map(item=>item.category))].sort().map(value=><option key={value}>{value}</option>)}
      </select></div>
    </div>
    <p role="status">{results.length} {results.length===1?'extension':'extensions'}</p>
    <div className={css.grid}>{results.map(item=><article className={css.card} key={item.slug}>
      <Image src={'/extension-icons/'+item.slug+'.png'} width={48} height={48} alt="" unoptimized/>
      <h2><Link href={'/extensions/'+item.slug}>{item.short}</Link></h2>
      <p className={css.meta}>{item.category} · Free</p>
      <p>{item.description}</p>
      <p className={css.meta}>Permissions: {item.permissions.join(', ')}</p>
      {item.storeUrl
        ?<><a className="btn btn-primary" href={item.storeUrl} target="_blank" rel="noopener noreferrer">Add to Chrome</a>{activation(item)}</>
        :<span className={css.soon}>Coming soon</span>}
    </article>)}</div>
  </div></section>;
}
