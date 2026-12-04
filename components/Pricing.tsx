'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {Check,Info} from 'lucide-react';
import {request} from '@/lib/api';
import Faq from './Faq';

type Plan={id:string;max_file_bytes:number;max_task_bytes:number;max_files:number};
const questions=[
  ['What’s included in the Free plan?','The currently supported browser tools, with limits loaded from the plan configuration. Tool-specific page and memory limits also apply.'],
  ['Does contacting Editgoo start a subscription?','No. The contact form sends a message to the Editgoo team. It does not collect payment details or activate a subscription.'],
  ['Are files stored in my workspace?','No. Your account stores profile and activity metadata. Download generated files to your device before closing the tool.'],
];

export default function Pricing({preview=false}:{preview?:boolean}){
  const Heading=preview?'h2':'h1';
  const PlanHeading=preview?'h3':'h2';
  const [freePlan,setFreePlan]=useState<Plan>();
  const [isCurrentPlan,setIsCurrentPlan]=useState(false);
  const [error,setError]=useState(false);

  useEffect(()=>{
    request<{plans:Plan[];currentPlan:string;authenticated:boolean}>('/plans').then(data=>{
      setFreePlan(data.plans.find(plan=>plan.id==='free'));
      setIsCurrentPlan(data.authenticated&&data.currentPlan==='free');
    }).catch(()=>setError(true));
  },[]);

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
    <div className="container pricing-grid reference-pricing">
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
      <article className="pricing-card">
        <div className="plan-title"><PlanHeading>Let&apos;s Talk</PlanHeading></div>
        <p>Tell us about your workflow or ask a question about using Editgoo in your organization.</p>
        <Link href="/contact" className="btn btn-outline">Contact Us</Link>
      </article>
    </div>
    <p className="pricing-honest container"><Info size={16} aria-hidden="true"/> Free tools are available. Paid checkout is currently unavailable.</p>
    {preview
      ?<div className="pricing-preview-link"><Link className="inline-link" href="/pricing">View pricing</Link></div>
      :<Faq items={questions}/>}
  </section>;
}
