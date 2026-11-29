'use client';
import {useState} from 'react';
import {Eraser} from 'lucide-react';
import {formatNumber,parseNumber,percentDecrease,percentDifference,percentIncrease,percentOf,percentOfWhole,type Calculation} from '@/lib/everyday-tools/percentage';
import styles from './tools.module.css';

type Mode={id:string;title:string;labels:[string,string];placeholders:[string,string];suffix:string;calculate:(a:number,b:number)=>Calculation;sentence:(a:string,b:string)=>string};

const modes:Mode[]=[
  {id:'of',title:'What is X% of a number?',labels:['Percentage (%)','Number'],placeholders:['15','200'],suffix:'',calculate:percentOf,sentence:(a,b)=>`What is ${a||'X'}% of ${b||'Y'}?`},
  {id:'whole',title:'X is what percent of Y?',labels:['Value (X)','Total (Y)'],placeholders:['30','200'],suffix:'%',calculate:percentOfWhole,sentence:(a,b)=>`${a||'X'} is what percent of ${b||'Y'}?`},
  {id:'increase',title:'Percentage increase',labels:['Original value','New value'],placeholders:['80','100'],suffix:'%',calculate:percentIncrease,sentence:(a,b)=>`Increase from ${a||'X'} to ${b||'Y'}`},
  {id:'decrease',title:'Percentage decrease',labels:['Original value','New value'],placeholders:['100','80'],suffix:'%',calculate:percentDecrease,sentence:(a,b)=>`Decrease from ${a||'X'} to ${b||'Y'}`},
  {id:'difference',title:'Percentage difference',labels:['First value','Second value'],placeholders:['90','110'],suffix:'%',calculate:percentDifference,sentence:(a,b)=>`Difference between ${a||'X'} and ${b||'Y'}`}
];

function Calculator({mode}:{mode:Mode}){
  const [values,setValues]=useState<[string,string]>(['','']);
  const parsed=values.map(parseNumber);
  const invalid=values.map((v,i)=>v.trim()!==''&&parsed[i]===null);
  const ready=parsed[0]!==null&&parsed[1]!==null;
  const result=ready?mode.calculate(parsed[0]!,parsed[1]!):null;
  const titleId='pct-'+mode.id;
  return <section className={styles.panel+' '+styles.stack} aria-labelledby={titleId}>
    <div className={styles.row} style={{justifyContent:'space-between'}}>
      <h2 className={styles.heading} id={titleId}>{mode.title}</h2>
      <button type="button" className={styles.linkButton} disabled={!values[0]&&!values[1]} onClick={()=>setValues(['',''])}><Eraser size={15} aria-hidden="true"/> Clear</button>
    </div>
    <div className={styles.fields}>
      {mode.labels.map((label,i)=><label className={styles.field} key={label}>
        <span>{label}</span>
        <input className={styles.input} inputMode="decimal" autoComplete="off" placeholder={mode.placeholders[i]} value={values[i]} aria-invalid={invalid[i]}
          onChange={event=>{const next=[...values] as [string,string];next[i]=event.target.value;setValues(next)}}/>
      </label>)}
    </div>
    <div className={styles.result} aria-live="polite">
      <span className={styles.resultLabel}>{mode.sentence(values[0].trim(),values[1].trim())}</span>
      {invalid.some(Boolean)?<p className={styles.error}>Enter numbers only, using a dot for decimals (for example 12.5 or 1,250).</p>
        :!result?<p className={styles.muted}>Enter both values to see the answer.</p>
        :result.ok?<>
          <span className={styles.resultValue} data-testid={'result-'+mode.id}>{formatNumber(result.value)}{mode.suffix}</span>
          <p className={styles.explain}>{result.explanation}</p>
          {result.note&&<p className={styles.explain}><strong>{result.note}</strong></p>}
        </>:<p className={styles.error}>{result.error}</p>}
    </div>
  </section>;
}

export default function PercentageCalculator(){
  const [reset,setReset]=useState(0);
  return <div className={styles.stack}>
    <div className={styles.split} key={reset}>{modes.map(mode=><Calculator key={mode.id} mode={mode}/>)}</div>
    <div><button type="button" className={'btn btn-outline '+styles.button} onClick={()=>setReset(n=>n+1)}>Clear all calculators</button></div>
  </div>;
}
