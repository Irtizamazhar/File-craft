'use client';
import {useEffect,useState,type ReactNode} from 'react';
import Link from 'next/link';
import type {LucideIcon} from 'lucide-react';
import ui from '@/components/everyday-tools/tools.module.css';
import css from '@/components/new-tools/ai-chatbot-builder/builder.module.css';

type Access={access:'loading'}|{access:'guest'}|{access:'free'}|{access:'pro';aiConfigured:boolean}|{access:'error'};

/** Pro gate for the AI PDF tools; the server checks Pro again on every AI request. */
export default function AiPdfGate({icon:Icon,name,children}:{icon:LucideIcon;name:string;children:ReactNode}){
  const [state,setState]=useState<Access>({access:'loading'});
  useEffect(()=>{
    fetch('/api/ai-pdf/status',{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():Promise.reject()).then(setState).catch(()=>setState({access:'error'}));
  },[]);
  if(state.access==='loading')return <div className={ui.panel}><p className={ui.muted}>Loading {name}…</p></div>;
  if(state.access==='error')return <div className={ui.panel}><p className={ui.error} role="alert">{name} could not load. Check your connection and refresh the page.</p></div>;
  if(state.access==='guest')return <div className={ui.panel}><div className={css.gate}>
    <Icon size={34} color="#e0374c" aria-hidden="true"/>
    <h2 className={ui.heading}>Sign in to use {name}</h2>
    <p className={ui.muted}>{name} is part of Editgoo Pro. Sign in, or create a free account and upgrade.</p>
    <div className={ui.row}><Link className="btn btn-primary" href="/login">Sign in</Link><Link className="btn btn-outline" href="/register">Create account</Link></div>
  </div></div>;
  if(state.access==='free')return <div className={ui.panel}><div className={css.gate}>
    <Icon size={34} color="#e0374c" aria-hidden="true"/>
    <h2 className={ui.heading}>Upgrade to Pro to use {name}</h2>
    <p className={ui.muted}>Pro is $3.99 for one month. It unlocks {name}, the other AI tools, bigger files and batch processing.</p>
    <Link className="btn btn-primary" href="/pricing">See Pro on the pricing page</Link>
  </div></div>;
  return <>
    {!state.aiConfigured&&<p className={ui.notice} role="status">The AI server is not configured yet (OLLAMA_URL), so {name} cannot answer right now. You can still open a PDF; the AI steps will fail until it is set up.</p>}
    {children}
  </>;
}
