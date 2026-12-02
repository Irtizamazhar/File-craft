'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Download} from 'lucide-react';
import {calculateLoan,scheduleCsv,validateLoan,yearlySummary} from '@/lib/new-tools/loan-calculator';
import {beginToolAnalytics} from '@/lib/analytics';
import {downloadBlob} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import ui from './loan-calculator.module.css';

const CURRENCIES=['USD','EUR','GBP','PKR','INR','AED','SAR','CAD','AUD','BDT','NGN','ZAR'] as const;

function formatter(currency:string){
  return currency?new Intl.NumberFormat('en-US',{style:'currency',currency,maximumFractionDigits:2}):new Intl.NumberFormat('en-US',{maximumFractionDigits:2,minimumFractionDigits:2});
}
function monthLabel(start:string,offset:number){
  const match=/^(\d{4})-(\d{2})$/.exec(start);
  if(!match)return '';
  const d=new Date(Date.UTC(Number(match[1]),Number(match[2])-1+offset,1));
  return d.toLocaleDateString('en-US',{month:'short',year:'numeric',timeZone:'UTC'});
}
const num=(text:string)=>text.trim()===''?NaN:Number(text.replace(/,/g,''));

export default function LoanCalculator(){
  const [amount,setAmount]=useState('100000');
  const [rate,setRate]=useState('8.5');
  const [term,setTerm]=useState('5');
  const [unit,setUnit]=useState<'years'|'months'>('years');
  const [extra,setExtra]=useState('');
  const [currency,setCurrency]=useState<string>('USD');
  const [start,setStart]=useState('');
  const [view,setView]=useState<'monthly'|'yearly'>('yearly');
  const measured=useRef(false);

  useEffect(()=>{const now=new Date();const next=new Date(now.getFullYear(),now.getMonth()+1,1);setStart(next.getFullYear()+'-'+String(next.getMonth()+1).padStart(2,'0'))},[]);

  const months=unit==='years'?Math.round(num(term)*12):num(term);
  const input={principal:num(amount),annualRate:num(rate),months,extraMonthly:extra.trim()?num(extra):0};
  const error=validateLoan(input);
  const result=useMemo(()=>error?null:calculateLoan(input),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [error,input.principal,input.annualRate,input.months,input.extraMonthly]);
  const years=useMemo(()=>result?yearlySummary(result.rows):[],[result]);
  const fmt=useMemo(()=>formatter(currency),[currency]);

  useEffect(()=>{
    if(!result||measured.current||(amount==='100000'&&rate==='8.5'&&term==='5'))return;
    measured.current=true;beginToolAnalytics('loan-calculator')('completed');
  },[result,amount,rate,term]);

  const interestShare=result?Math.round(result.totalInterest/result.totalPayment*1000)/10:0;

  return <div className={styles.stack}>
    <div className={styles.splitWide}>
      <div className={styles.panel+' '+styles.stack}>
        <div className={styles.fields}>
          <label className={styles.field}><span>Loan amount</span>
            <input className={styles.input} inputMode="decimal" value={amount} onChange={event=>setAmount(event.target.value)} aria-invalid={!!error&&!(num(amount)>0)} data-testid="loan-amount"/></label>
          <label className={styles.field}><span>Interest rate (% per year)</span>
            <input className={styles.input} inputMode="decimal" value={rate} onChange={event=>setRate(event.target.value)} data-testid="loan-rate"/></label>
          <div className={styles.field}><span id="loan-term">Loan term</span>
            <div className={styles.inline}>
              <input className={styles.input} inputMode="numeric" value={term} onChange={event=>setTerm(event.target.value)} aria-labelledby="loan-term" data-testid="loan-term"/>
              <select className={styles.select+' '+ui.unit} value={unit} onChange={event=>setUnit(event.target.value as 'years'|'months')} aria-label="Term unit">
                <option value="years">years</option><option value="months">months</option>
              </select>
            </div>
          </div>
          <label className={styles.field}><span>Currency</span>
            <select className={styles.select} value={currency} onChange={event=>setCurrency(event.target.value)}>
              {CURRENCIES.map(c=><option key={c} value={c}>{c}</option>)}<option value="">No symbol</option>
            </select></label>
          <label className={styles.field}><span>Extra payment each month (optional)</span>
            <input className={styles.input} inputMode="decimal" value={extra} onChange={event=>setExtra(event.target.value)} placeholder="0"/></label>
          <label className={styles.field}><span>First payment month</span>
            <input className={styles.input} type="month" value={start} onChange={event=>setStart(event.target.value)}/></label>
        </div>
        {error&&<p className={styles.error} role="alert">{error}</p>}
      </div>

      <div className={styles.panel+' '+styles.stack} aria-live="polite">
        {result?<>
          <div className={styles.result}>
            <span className={styles.resultLabel}>Monthly payment (EMI)</span>
            <span className={styles.resultValue} data-testid="loan-emi">{fmt.format(result.emi)}</span>
            <p className={styles.explain}>for {result.months} {result.months===1?'month':'months'}{start&&result.months?`, last payment ${monthLabel(start,result.months-1)}`:''}</p>
          </div>
          <dl className={styles.stats}>
            <div className={styles.stat}><dt>Total interest</dt><dd data-testid="loan-interest">{fmt.format(result.totalInterest)}</dd></div>
            <div className={styles.stat}><dt>Total payment</dt><dd data-testid="loan-total">{fmt.format(result.totalPayment)}</dd></div>
          </dl>
          <div className={ui.bar} role="img" aria-label={`Principal ${100-interestShare}% and interest ${interestShare}% of the total payment`}>
            <span className={ui.barPrincipal} style={{width:(100-interestShare)+'%'}}/><span className={ui.barInterest} style={{width:interestShare+'%'}}/>
          </div>
          <p className={ui.legend}><span className={ui.dotPrincipal}/>Principal {(100-interestShare).toFixed(1)}% <span className={ui.dotInterest}/>Interest {interestShare.toFixed(1)}%</p>
          {result.monthsSaved>0&&<p className={styles.success}>The extra payment clears the loan {result.monthsSaved} {result.monthsSaved===1?'month':'months'} early and saves {fmt.format(result.interestSaved)} in interest.</p>}
        </>:<p className={styles.info}>Enter the loan amount, interest rate and term to see the monthly payment.</p>}
      </div>
    </div>

    {result&&<div className={styles.panel+' '+styles.stack}>
      <div className={styles.row+' '+ui.tableHead}>
        <h2 className={styles.heading}>Amortization schedule</h2>
        <div className={styles.choices} role="group" aria-label="Schedule view">
          <button type="button" className={styles.choice} aria-pressed={view==='yearly'} onClick={()=>setView('yearly')}>By year</button>
          <button type="button" className={styles.choice} aria-pressed={view==='monthly'} onClick={()=>setView('monthly')}>By month</button>
        </div>
        <button type="button" className={'btn btn-outline '+styles.buttonSmall} onClick={()=>downloadBlob(new Blob([scheduleCsv(result.rows)],{type:'text/csv;charset=utf-8'}),'loan-schedule.csv')}>
          <Download size={15} aria-hidden="true"/>Download CSV</button>
      </div>
      <div className={ui.tableWrap} tabIndex={0} role="region" aria-label="Amortization schedule table">
        <table className={ui.table} data-testid="loan-schedule">
          <thead><tr>
            <th scope="col">{view==='yearly'?'Year':'Month'}</th><th scope="col">Payment</th><th scope="col">Principal</th><th scope="col">Interest</th><th scope="col">Balance</th>
          </tr></thead>
          <tbody>
            {view==='yearly'?years.map(y=><tr key={y.year}>
              <th scope="row">{y.year}</th><td>{fmt.format(y.payment)}</td><td>{fmt.format(y.principal)}</td><td>{fmt.format(y.interest)}</td><td>{fmt.format(y.balance)}</td>
            </tr>):result.rows.map(row=><tr key={row.month}>
              <th scope="row">{row.month}{start?<small> {monthLabel(start,row.month-1)}</small>:null}</th>
              <td>{fmt.format(row.payment+row.extra)}</td><td>{fmt.format(row.principal+row.extra)}</td><td>{fmt.format(row.interest)}</td><td>{fmt.format(row.balance)}</td>
            </tr>)}
          </tbody>
        </table>
      </div>
    </div>}
  </div>;
}
