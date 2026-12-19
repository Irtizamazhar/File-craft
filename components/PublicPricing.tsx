'use client';
import Link from 'next/link';
import {useState} from 'react';
import {publicPricing} from '@/lib/public-pricing';
import styles from './public-pricing.module.css';

export default function PublicPricing(){
  const [quarterly,setQuarterly]=useState(false);
  return <section className="pricing-page">
    <div className="container pricing-intro">
      <h1>Choose your Editgoo plan</h1>
      <p>Use the free tools today or compare upcoming subscription prices in USD.</p>
    </div>
    <fieldset className={`container ${styles.period}`}>
      <legend>Billing period</legend>
      <label><input type="radio" name="billing-period" checked={!quarterly} onChange={()=>setQuarterly(false)}/> Monthly</label>
      <label><input type="radio" name="billing-period" checked={quarterly} onChange={()=>setQuarterly(true)}/> 3 Months</label>
    </fieldset>
    <div className={`container pricing-grid reference-pricing ${styles.comparison}`}>
      {publicPricing.plans.map(plan=>{
        const free=plan.threeMonths===null;
        const amount=quarterly?(plan.threeMonths??0):plan.monthly;
        return <article className="pricing-card" key={plan.name}>
          <h2>{plan.name}</h2>
          <div className="plan-price">${amount.toFixed(free?0:2)}</div>
          {free
            ?<><p>Use the existing free website tools.</p><Link className="btn btn-primary" href="/tools">Explore free tools</Link></>
            :<><p>{quarterly?'Billed every three months':'Billed monthly'} when available.</p><p>Upcoming plan. Features and checkout are unavailable.</p></>}
        </article>;
      })}
    </div>
    <nav className={`container ${styles.legal}`} aria-label="Pricing policies">
      <Link href="/terms">Terms and Conditions</Link>
      <Link href="/privacy">Privacy Policy</Link>
      <Link href="/refund-policy">Refund Policy</Link>
      <Link href="/contact">Contact</Link>
    </nav>
  </section>;
}
