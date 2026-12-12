'use client';
/** Upgrade prompt of the Presentation Generator: says what the locked feature needs and links to the pricing page. */
import {useEffect,useRef} from 'react';
import Link from 'next/link';
import {Crown,X} from 'lucide-react';
import type {Session} from '@/lib/session-client';
import {PRO_PLANS,priceLine} from '@/lib/pro-plans';
import css from './presentation-generator.module.css';

export type ProReason='template'|'slides'|'generations'|'undo'|'layout'|'add';
const REASONS:Record<ProReason,{title:string;text:string}>={
  template:{title:'This template is part of Pro',text:'Free presentations use the Clean, Slate and Classic templates. Pro unlocks all ten.'},
  slides:{title:'More than 10 slides is part of Pro',text:'Free presentations have up to 10 slides. Pro makes and edits presentations of up to 20 slides.'},
  generations:{title:'You have used today’s 3 free generations',text:'Free accounts get 3 Smart Generate runs a day, and the count starts again tomorrow. You can keep editing and exporting this presentation. Pro has no daily limit.'},
  undo:{title:'Undo and redo are part of Pro',text:'Pro keeps a history of your edits, so you can step back and forward through every change.'},
  layout:{title:'Slide layouts are part of Pro',text:'Free presentations add Title and bullets slides. Pro adds two-column, title, section header and closing slides, and changes the layout of any slide.'},
  add:{title:'More than 10 slides is part of Pro',text:'Free presentations have up to 10 slides. Pro presentations have up to 20.'}
};

export default function ProDialog({reason,session,onClose}:{reason:ProReason|null;session:Session;onClose:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog=ref.current;
    if(!dialog)return;
    if(reason&&!dialog.open){try{dialog.showModal();}catch{dialog.setAttribute('open','');}}
    if(!reason&&dialog.open)dialog.close();
  },[reason]);
  const info=reason?REASONS[reason]:null;
  const signedIn=session.status==='user';
  return <dialog ref={ref} className={css.dialog} aria-labelledby="pg-pro-title" aria-describedby="pg-pro-text" onClose={onClose} onCancel={onClose}
    onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
    {info&&<div className={css.dialogBody}>
      <button type="button" className={css.dialogClose} onClick={onClose} aria-label="Close"><X size={18} aria-hidden="true"/></button>
      <span className="directory-pro-badge"><Crown size={12} aria-hidden="true"/>Pro</span>
      <h2 id="pg-pro-title">{info.title}</h2>
      <p id="pg-pro-text">{info.text}</p>
      <ul className={css.dialogList}>
        <li>All 10 templates</li>
        <li>Presentations of up to 20 slides</li>
        <li>Unlimited Smart Generate runs</li>
        <li>Undo and redo, and every slide layout</li>
      </ul>
      <p className={css.dialogPrice}>Editgoo Pro is {priceLine(PRO_PLANS.pro)}, and it also unlocks the other Pro tools.</p>
      <div className={css.dialogActions}>
        <Link className="btn btn-primary" href="/pricing">See Pro plans</Link>
        {!signedIn&&<Link className="btn btn-outline" href="/login">Sign in</Link>}
        <button type="button" className="btn btn-outline" onClick={onClose}>Not now</button>
      </div>
    </div>}
  </dialog>;
}
