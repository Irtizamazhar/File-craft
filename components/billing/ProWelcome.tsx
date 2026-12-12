'use client';
import {useEffect,useRef} from 'react';
import Link from 'next/link';
import {Check,Crown,X} from 'lucide-react';
import {priceLine,proPlan,type ProPlanId} from '@/lib/pro-plans';
import css from './pro-welcome.module.css';

const SEEN='editgoo:pro-welcome:';
export const welcomeSeen=(id:string)=>{try{return localStorage.getItem(SEEN+id)==='1'}catch{return false}};
const markSeen=(id:string)=>{try{localStorage.setItem(SEEN+id,'1')}catch{/* storage blocked */}};

/**
 * "PRO ACTIVATED!" dialog. Shown only with an activation the server confirmed (plan Pro + its real expiry date),
 * once per activation id. Native <dialog>: Esc closes it and the page behind it is inert while it is open.
 */
export default function ProWelcome({activation,onClose}:{activation:{id:string;expiresAt:string;planId?:ProPlanId};onClose:()=>void}){
  const plan=proPlan(activation.planId);
  const dialog=useRef<HTMLDialogElement>(null),primary=useRef<HTMLAnchorElement>(null);
  useEffect(()=>{
    const d=dialog.current;if(!d)return;
    markSeen(activation.id);
    if(!d.open)d.showModal();
    primary.current?.focus();
    const cancel=()=>onClose();
    d.addEventListener('close',cancel);
    return ()=>d.removeEventListener('close',cancel);
  },[activation.id,onClose]);
  const until=new Date(activation.expiresAt).toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric'});
  return <dialog ref={dialog} className={css.dialog} aria-labelledby="pro-welcome-title" aria-describedby="pro-welcome-text">
    <button type="button" className={css.close} aria-label="Close" onClick={()=>dialog.current?.close()}><X size={20} aria-hidden="true"/></button>
    <div className={css.icon} aria-hidden="true"><Crown size={34}/></div>
    <span className={css.badge}>PRO ACTIVATED!</span>
    <h2 id="pro-welcome-title" className={css.title}>Thank You for Upgrading!</h2>
    <ul id="pro-welcome-text" className={css.list}>
      <li><Check size={18} aria-hidden="true"/>Your {plan.months}-month Pro membership is now active.</li>
      <li><Check size={18} aria-hidden="true"/>Enjoy all Pro features across Editgoo.</li>
    </ul>
    <div className={css.info}>
      <span>Plan: <b>Pro</b> · {priceLine(plan)}</span>
      <span>Valid until <b><time dateTime={activation.expiresAt}>{until}</time></b></span>
    </div>
    <Link ref={primary} href="/tools" className={'btn btn-primary '+css.cta} onClick={()=>dialog.current?.close()}>Explore Pro Features</Link>
  </dialog>;
}
