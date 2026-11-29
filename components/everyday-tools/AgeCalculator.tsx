'use client';
import {useEffect,useState} from 'react';
import {calculateAge,compareDates,formatCalendarDate,parseIsoDate,toIsoDate,type CalendarDate} from '@/lib/everyday-tools/age';
import styles from './tools.module.css';

const number=new Intl.NumberFormat('en-US');
const plural=(count:number,word:string)=>`${number.format(count)} ${word}${count===1?'':'s'}`;
/** Today's date on the visitor's own calendar (not UTC). */
function today():CalendarDate{const now=new Date();return {y:now.getFullYear(),m:now.getMonth()+1,d:now.getDate()}}

export default function AgeCalculator(){
  const [birth,setBirth]=useState('');
  const [on,setOn]=useState('');
  const [now,setNow]=useState<CalendarDate|null>(null);
  // Set after hydration so the server's date and time zone never decide the visitor's "today".
  useEffect(()=>{const t=today();setNow(t);setOn(toIsoDate(t))},[]);

  const birthDate=parseIsoDate(birth),onDate=parseIsoDate(on);
  let error='';
  if(birth&&!birthDate)error='Enter a valid date of birth.';
  else if(on&&!onDate)error='Enter a valid date to calculate the age on.';
  else if(birthDate&&now&&compareDates(birthDate,now)>0)error='Your date of birth can’t be in the future.';
  const result=!error&&birthDate&&onDate?calculateAge(birthDate,onDate):null;
  const isToday=!!(now&&onDate&&compareDates(onDate,now)===0);

  return <div className={styles.split}>
    <div className={styles.panel+' '+styles.stack}>
      <h2 className={styles.heading}>Dates</h2>
      <label className={styles.field}>
        <span>Date of birth</span>
        <input className={styles.input} type="date" value={birth} min="1000-01-01" max={now?toIsoDate(now):undefined} aria-invalid={!!error&&error.includes('birth')} onChange={event=>setBirth(event.target.value)}/>
      </label>
      <label className={styles.field}>
        <span>Calculate age on</span>
        <input className={styles.input} type="date" value={on} min="1000-01-01" onChange={event=>setOn(event.target.value)}/>
      </label>
      <div className={styles.row}>
        {now&&!isToday&&<button type="button" className={styles.linkButton} onClick={()=>setOn(toIsoDate(now))}>Use today’s date</button>}
        <button type="button" className={styles.linkButton} disabled={!birth} onClick={()=>setBirth('')}>Clear date of birth</button>
      </div>
    </div>

    <div className={styles.panel+' '+styles.stack} aria-live="polite">
      <h2 className={styles.heading}>{isToday||!onDate?'Your age today':`Your age on ${formatCalendarDate(onDate)}`}</h2>
      {error?<p className={styles.error}>{error}</p>
        :result&&!result.ok?<p className={styles.error}>{result.error}</p>
        :result?.ok?<>
          <div className={styles.result}>
            <span className={styles.resultLabel}>Exact age</span>
            <span className={styles.resultValue} data-testid="age-exact">{plural(result.years,'year')}</span>
            <strong>{plural(result.months,'month')}, {plural(result.days,'day')}</strong>
            {result.birthdayToday&&<p className={styles.success}>Happy birthday! {isToday?'You turn':'You turned'} {result.turning} {isToday?'today':'on this date'}.</p>}
          </div>
          <dl className={styles.stats}>
            <div className={styles.stat}><dt>Total months</dt><dd data-testid="age-months">{number.format(result.totalMonths)}</dd></div>
            <div className={styles.stat}><dt>Total weeks</dt><dd>{number.format(result.totalWeeks)}</dd></div>
            <div className={styles.stat}><dt>Total days</dt><dd data-testid="age-days">{number.format(result.totalDays)}</dd></div>
            <div className={styles.stat}><dt>Born on a</dt><dd>{result.bornWeekday}</dd></div>
          </dl>
          {!result.birthdayToday&&<div className={styles.result}>
            <span className={styles.resultLabel}>Next birthday</span>
            <strong data-testid="age-next">{plural(result.daysToBirthday,'day')} to go</strong>
            <p className={styles.explain}>You turn {result.turning} on {result.nextWeekday}, {formatCalendarDate(result.nextBirthday)}{result.untilBirthday.months?` (${plural(result.untilBirthday.months,'month')} and ${plural(result.untilBirthday.days,'day')} away)`:''}.</p>
          </div>}
        </>
        :<p className={styles.muted}>Choose your date of birth to see your exact age.</p>}
    </div>
  </div>;
}
