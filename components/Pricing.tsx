'use client';
import {useCallback,useEffect,useState} from 'react';
import Link from 'next/link';
import {Check,Info,Loader2,Sparkles,TriangleAlert} from 'lucide-react';
import {request} from '@/lib/api';
import {announceSession} from '@/lib/session-client';
import Faq from './Faq';
import {MAX_CHATBOTS} from '@/lib/chatbot/config';
import {PRO_PLANS,proPlan,savingPercent,type ProPlanId} from '@/lib/pro-plans';
import {PRO_LIMITS} from '@/lib/plan-limits';
import ProWelcome,{welcomeSeen} from './billing/ProWelcome';

type Plan={id:string;max_file_bytes:number;max_task_bytes:number;max_files:number};
const questions=[
  ['What’s included in the Free plan?','The currently supported browser tools, with limits loaded from the plan configuration. Tool-specific page and memory limits also apply.'],
  ['Does contacting Editgoo start a subscription?','No. The contact form sends a message to the Editgoo team. It does not collect payment details or activate a subscription.'],
  ['Are files stored in my workspace?','No. Your account stores profile and activity metadata. Download generated files to your device before closing the tool. The one exception is the Pro AI Chatbot Builder: it keeps the text of the documents and website pages you add to a chatbot so the chatbot can answer from them, until you delete the document or the chatbot. Pro saved settings store only the tool settings, never files.'],
  ['What does Pro include, and does it renew?','Pro costs $3.99 for one month, or $9.99 for three months where offered. It raises the file limits of the tools, adds batch processing (the same settings on many files at once) and saved settings, doubles the image size of the AI Upscaler and Photo Enhancer, and unlocks Chat with PDF, the PDF Summarizer and the AI Chatbot Builder. It is one payment and does not renew by itself: buy again before or after it ends, and an early purchase is added to the remaining time.'],
];

const MB=1048576;
const proFeatures=[
  'One Pro membership for every tool',
  `Batch processing: up to ${PRO_LIMITS.files} files at once`,
  `Files up to ${PRO_LIMITS.fileBytes/MB} MB each (${PRO_LIMITS.totalBytes/MB} MB per task)`,
  'Saved settings for each tool',
  'Chat with PDF and PDF Summarizer',
  'AI Upscaler and Photo Enhancer: 2× larger images',
  'AI Chatbot Builder: up to '+MAX_CHATBOTS+' chatbots',
  'Train chatbots on files up to 500 MB or your website',
  'Branding, test mode and embed script',
  'Chat history, analytics and CSV export',
];

export default function Pricing({preview=false}:{preview?:boolean}){
  const Heading=preview?'h2':'h1';
  const PlanHeading=preview?'h3':'h2';
  const [freePlan,setFreePlan]=useState<Plan>();
  const [isCurrentPlan,setIsCurrentPlan]=useState(false);
  const [error,setError]=useState(false);
  const [plan,setPlan]=useState<{current:string;authenticated:boolean;purchases:boolean;instant:boolean}>();
  const [checkout,setCheckout]=useState<{busy:boolean;error?:string}>({busy:false});
  const [proUntil,setProUntil]=useState<string|null>(null);
  const [waiting,setWaiting]=useState<'processing'|'slow'|'failed'|null>(null);
  const [activation,setActivation]=useState<{id:string;expiresAt:string;planId?:ProPlanId}|null>(null);
  const [choice,setChoice]=useState<ProPlanId>('pro');
  const [offered,setOffered]=useState<ProPlanId[]>(['pro']);
  const closeWelcome=useCallback(()=>setActivation(null),[]);

  useEffect(()=>{
    request<{plans:Plan[];currentPlan:string;authenticated:boolean;purchasesEnabled:boolean;instantUpgrade?:boolean;proExpiresAt?:string|null;proPlans?:ProPlanId[]}>('/plans').then(data=>{
      setProUntil(data.proExpiresAt??null);
      if(data.proPlans?.length)setOffered(data.proPlans.filter(id=>id in PRO_PLANS));
      setFreePlan(data.plans.find(plan=>plan.id==='free'));
      setIsCurrentPlan(data.authenticated&&data.currentPlan==='free');
      setPlan({current:data.currentPlan,authenticated:data.authenticated,purchases:!!data.purchasesEnabled,instant:!!data.instantUpgrade});
    }).catch(()=>setError(true));
  },[]);

  // Back from checkout: ask the server until it confirms the payment (never trust the redirect itself).
  useEffect(()=>{
    if(preview||new URLSearchParams(location.search).get('checkout')!=='done')return;
    let started=0;try{started=Number(sessionStorage.getItem('editgoo:checkout-started'))||0}catch{/* blocked */}
    let tries=0,stop=false;
    setWaiting('processing');
    const check=async()=>{
      if(stop)return;
      try{
        const res=await fetch('/api/billing/status',{credentials:'same-origin',cache:'no-store'});
        if(res.status===401){setWaiting(null);return}
        const data=await res.json() as {plan:string;proExpiresAt:string|null;payment:{id:string;planId:ProPlanId;status:string;granted:boolean;createdAt:string}|null};
        const payment=data.payment&&new Date(data.payment.createdAt).getTime()>=started-300000?data.payment:null;
        if(payment?.status==='failed'){setWaiting('failed');history.replaceState(null,'',location.pathname);return}
        if(payment?.status==='paid'&&payment.granted&&data.plan==='pro'&&data.proExpiresAt){
          setWaiting(null);setProUntil(data.proExpiresAt);setPlan(p=>p&&{...p,current:'pro'});setIsCurrentPlan(false);
          history.replaceState(null,'',location.pathname);
          try{sessionStorage.removeItem('editgoo:checkout-started')}catch{/* blocked */}
          announceSession({preserveUser:true});
          if(!welcomeSeen(payment.id))setActivation({id:payment.id,expiresAt:data.proExpiresAt,planId:payment.planId});
          return;
        }
      }catch{/* network: try again */}
      if(++tries>=30){setWaiting('slow');return}
      setTimeout(check,3000);
    };
    void check();
    return ()=>{stop=true};
  },[preview]);

  async function upgrade(){
    setCheckout({busy:true});
    try{
      if(plan?.instant){
        const done=await request<{proExpiresAt:string;activationId:string;planId:ProPlanId}>('/billing/instant-upgrade',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({plan:choice})});
        setPlan(p=>p&&{...p,current:'pro'});setIsCurrentPlan(false);setCheckout({busy:false});setProUntil(done.proExpiresAt);
        announceSession({preserveUser:true});
        if(!welcomeSeen(done.activationId))setActivation({id:done.activationId,expiresAt:done.proExpiresAt,planId:done.planId});
        return;
      }
      try{sessionStorage.setItem('editgoo:checkout-started',String(Date.now()))}catch{/* blocked */}
      const {url}=await request<{url:string}>('/billing/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({plan:choice})});
      location.assign(url);
    }catch(e){setCheckout({busy:false,error:e instanceof Error?e.message:'Checkout could not start.'})}
  }
  const hasPro=!!plan?.authenticated&&plan.current!=='free';
  const selected=proPlan(offered.includes(choice)?choice:'pro');
  const canUpgrade=!!plan&&(plan.purchases||plan.instant);

  const freeFeatures=[
    'Core supported document tools',
    'On-device file processing',
    freePlan?Math.round(freePlan.max_file_bytes/1048576)+' MB per file':error?'Configured limits unavailable':'Loading configured limits…',
    freePlan?Math.round(freePlan.max_task_bytes/1048576)+' MB per task · '+freePlan.max_files+' files':'Limits shown when configuration loads',
  ];

  return <section className={preview?'pricing-page pricing-preview':'pricing-page'}>
    <section className="pricing-intro container">
      <Heading>Simple plans for every workflow</Heading>
      <p>Use the free tools or tell us what you need.</p>
    </section>
    {error&&<p className="container error-box" role="alert">Plan configuration is temporarily unavailable. You can still use guest tools.</p>}
    <div className="container pricing-grid reference-pricing has-pro">
      <article className="pricing-card featured">
        <div className="plan-title">
          <PlanHeading>Free</PlanHeading>
          {isCurrentPlan&&<span className="plan-badge">Current plan</span>}
        </div>
        <p>Free tools for everyday PDF, image and document tasks.</p>
        <div className="plan-price">$0</div>
        <ul>{freeFeatures.map(feature=><li key={feature}><Check size={20} aria-hidden="true"/>{feature}</li>)}</ul>
        <Link href="/tools" className="btn btn-primary">Start for free</Link>
      </article>
      <article className="pricing-card pro-card">
        <span className="popular-badge"><Sparkles size={15} aria-hidden="true"/>Most Popular</span>
        <div className="plan-title">
          <PlanHeading>Pro</PlanHeading>
          {hasPro&&<span className="plan-badge">Current plan</span>}
        </div>
        <p>Unlock more power with premium features.</p>
        {!hasPro&&offered.length>1&&<fieldset className="pro-plan-switch">
          <legend>Choose how long</legend>
          {offered.map(id=>{const option=PRO_PLANS[id],saving=savingPercent(option);return <label key={id} className={choice===id?'active':''}>
            <input type="radio" name="pro-plan" value={id} checked={choice===id} onChange={()=>setChoice(id)}/>
            <span>{option.label}</span><b>${option.price}</b>{saving>0&&<small>Save {saving}%</small>}
          </label>})}
        </fieldset>}
        <div className="plan-price">${selected.price} <small>/ {selected.months===1?'month':selected.months+' months'}</small></div>
        <p className="pro-terms">{hasPro&&proUntil?'Your Pro is active until '+new Date(proUntil).toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric'})+'.':`One payment for ${selected.label}. No automatic renewal.`}</p>
        <ul>{proFeatures.map(feature=><li key={feature}><Check size={20} aria-hidden="true"/>{feature}</li>)}</ul>
        {checkout.error&&<p className="pro-error" role="alert">{checkout.error}</p>}
        {hasPro
          ?<span className="btn btn-pro btn-pro-done"><Check size={19} aria-hidden="true"/>Upgraded</span>
          :plan&&!plan.authenticated&&canUpgrade
            ?<Link href="/login" className="btn btn-pro">Sign in to upgrade</Link>
            :<button type="button" className="btn btn-pro" onClick={upgrade} disabled={!canUpgrade||checkout.busy||waiting==='processing'}>{checkout.busy?(plan?.instant?'Upgrading…':'Opening checkout…'):'Upgrade to Pro'}</button>}
      </article>
      <article className="pricing-card">
        <div className="plan-title"><PlanHeading>Let&apos;s Talk</PlanHeading></div>
        <p>Tell us about your workflow or ask a question about using Editgoo in your organization.</p>
        <Link href="/contact" className="btn btn-outline">Contact Us</Link>
      </article>
    </div>
    {waiting==='processing'&&<p className="pricing-status container" role="status"><Loader2 size={17} className="spin" aria-hidden="true"/> Payment processing… Pro is activated as soon as the payment provider confirms your payment.</p>}
    {waiting==='slow'&&<p className="pricing-status container" role="status"><Info size={17} aria-hidden="true"/> Your payment is not confirmed yet. Pro is activated automatically once it is; refresh this page in a few minutes.</p>}
    {waiting==='failed'&&<p className="pricing-status pricing-status-error container" role="alert"><TriangleAlert size={17} aria-hidden="true"/> The payment did not go through, so Pro was not activated. You can try again with another card or method.</p>}
    {activation&&<ProWelcome activation={activation} onClose={closeWelcome}/>}
    {plan&&!canUpgrade&&<p className="pricing-honest container"><Info size={16} aria-hidden="true"/> Free tools are available. Paid checkout is currently unavailable.</p>}
    {plan?.instant&&<p className="pricing-honest container"><Info size={16} aria-hidden="true"/> For now, Upgrade to Pro activates Pro right away. No payment is taken.</p>}
    {plan?.purchases&&!plan.instant&&<p className="pricing-honest container"><Info size={16} aria-hidden="true"/> Pro is ${PRO_PLANS.pro.price} for one month{offered.includes('pro-3m')&&<> or ${PRO_PLANS['pro-3m'].price} for three months</>}, paid once through our payment provider. Pro is activated once the payment is confirmed.</p>}
    {preview
      ?<div className="pricing-preview-link"><Link className="inline-link" href="/pricing">View pricing</Link></div>
      :<Faq items={questions}/>}
  </section>;
}
