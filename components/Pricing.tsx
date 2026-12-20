'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {Check,Info} from 'lucide-react';
import {request} from '@/lib/api';
import {FILE_LIMITS} from '@/lib/plan-limits';
import Faq from './Faq';

const questions=[
  ['What’s included in the Free plan?','The currently supported browser tools, including batch processing, saved settings and every template. Tool-specific page and memory limits also apply.'],
  ['Does contacting Editgoo start a subscription?','No. The contact form sends a message to the Editgoo team. It does not collect payment details or activate a subscription.'],
  ['Are files stored in my workspace?','No. Your account stores profile and activity metadata. Download generated files to your device before closing the tool.'],
];

export default function Pricing({preview=false}:{preview?:boolean}){
  const Heading=preview?'h2':'h1';
  const PlanHeading=preview?'h3':'h2';
  const [isCurrentPlan,setIsCurrentPlan]=useState(false);

  useEffect(()=>{
    request<{currentPlan:string;authenticated:boolean}>('/plans').then(data=>{
      setIsCurrentPlan(data.authenticated&&data.currentPlan==='free');
    }).catch(()=>{});
  },[]);

  const freeFeatures=[
    'All website tools, templates and batch processing',
    'On-device file processing',
    `Up to ${FILE_LIMITS.fileBytes/1048576} MB per file in most tools`,
    `${FILE_LIMITS.totalBytes/1048576} MB per task · ${FILE_LIMITS.files} files`,
  ];

  return <section className={preview?'pricing-page pricing-preview':'pricing-page'}>
    <section className="pricing-intro container">
      <Heading>{preview?'Simple plans for every workflow':'Editgoo Free Beta'}</Heading>
      <p>{preview?'Use the free tools or tell us what you need.':'All available website tools are free during beta.'}</p>
    </section>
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
    <p className="pricing-honest container"><Info size={16} aria-hidden="true"/> The beta has no subscription checkout.</p>
    {preview
      ?<div className="pricing-preview-link"><Link className="inline-link" href="/pricing">View pricing</Link></div>
      :<Faq items={questions}/>}
  </section>;
}
