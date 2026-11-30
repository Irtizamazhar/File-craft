'use client';
import {useRef,useState} from 'react';
import Link from 'next/link';
import {ArrowLeftRight,Copy} from 'lucide-react';
import {categories,category,checkValue,convert,explain,formatValue,unit} from '@/lib/new-tools/unit-converter';
import {beginToolAnalytics} from '@/lib/analytics';
import {useCopy} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import own from './converter.module.css';

export default function UnitConverter(){
  const [catId,setCatId]=useState('length');
  const [from,setFrom]=useState('km');
  const [to,setTo]=useState('mi');
  const [text,setText]=useState('1');
  const measured=useRef(false);
  const {label:copyLabel,copy}=useCopy('Copy result');

  const cat=category(catId);
  const fromUnit=unit(cat,from),toUnit=unit(cat,to);
  const check=checkValue(text,cat,fromUnit);
  const result=check.ok?convert(check.value,fromUnit,toUnit):null;
  const sentence=check.ok&&result!==null?`${formatValue(check.value)} ${fromUnit.symbol} = ${formatValue(result)} ${toUnit.symbol}`:'';
  const table=check.ok?cat.units.map(x=>({unit:x,value:convert(check.value,fromUnit,x)})):[];

  function note(){if(!measured.current){measured.current=true;beginToolAnalytics('unit-converter')('completed')}}
  function pickCategory(id:string){
    const next=category(id);
    setCatId(id);setFrom(next.defaults[0]);setTo(next.defaults[1]);
  }
  function swap(){setFrom(to);setTo(from)}

  return <div className={styles.stack}>
    <div className={styles.panel+' '+styles.stack}>
      <div className={styles.choices} role="radiogroup" aria-label="Type of unit">
        {categories.map(c=><button type="button" role="radio" aria-checked={c.id===catId} className={styles.choice} key={c.id} onClick={()=>pickCategory(c.id)}>{c.name}</button>)}
      </div>
    </div>
    <div className={styles.splitWide}>
      <div className={styles.panel+' '+styles.stack}>
        <h2 className={styles.heading}>Convert {cat.name.toLowerCase()}</h2>
        <label className={styles.field}>
          <span>Value</span>
          <input className={styles.input} inputMode="decimal" autoComplete="off" value={text} aria-invalid={!check.ok&&!!text.trim()} data-testid="unit-value"
            onChange={event=>{setText(event.target.value.slice(0,40));note()}}/>
        </label>
        <div className={own.pair}>
          <label className={styles.field}>
            <span>From</span>
            <select className={styles.select} value={from} onChange={event=>{setFrom(event.target.value);note()}} data-testid="unit-from">
              {cat.units.map(x=><option key={x.id} value={x.id}>{x.name} ({x.symbol})</option>)}
            </select>
          </label>
          <button type="button" className={own.swap} onClick={swap} aria-label="Swap the from and to units" title="Swap units"><ArrowLeftRight size={20} aria-hidden="true"/></button>
          <label className={styles.field}>
            <span>To</span>
            <select className={styles.select} value={to} onChange={event=>{setTo(event.target.value);note()}} data-testid="unit-to">
              {cat.units.map(x=><option key={x.id} value={x.id}>{x.name} ({x.symbol})</option>)}
            </select>
          </label>
        </div>
        <div className={styles.result} aria-live="polite">
          <span className={styles.resultLabel}>{fromUnit.name} to {toUnit.name.toLowerCase()}</span>
          {check.ok&&result!==null?<>
            <span className={styles.resultValue} data-testid="unit-result">{formatValue(result)} <small style={{fontSize:'.5em',fontWeight:700}}>{toUnit.symbol}</small></span>
            <p className={styles.explain}>{sentence}</p>
            <p className={styles.explain}>{explain(cat,fromUnit,toUnit)}</p>
          </>:<p className={text.trim()?styles.error:styles.muted} data-testid="unit-error">{check.ok?'':check.error}</p>}
        </div>
        <div className={styles.row}>
          <button type="button" className={'btn btn-outline '+styles.button} disabled={!sentence} onClick={()=>void copy(sentence)}><Copy size={16} aria-hidden="true"/>{copyLabel}</button>
        </div>
        {cat.id==='time'&&<p className={styles.small}>Months and years use average lengths (30.44 and 365.2425 days). For calendar dates, use the <Link href="/age-calculator">age calculator</Link>.</p>}
        {cat.id==='data'&&<p className={styles.small}>kB, MB and GB use powers of 1000; KiB, MiB and GiB use powers of 1024, which is how many operating systems report file sizes.</p>}
      </div>
      <div className={styles.panel+' '+styles.stack}>
        <h2 className={styles.heading}>All {cat.name.toLowerCase()} units</h2>
        {table.length?<div className={own.tableWrap}>
          <table className={own.table} data-testid="unit-table">
            <thead><tr><th scope="col">Unit</th><th scope="col">{check.ok?formatValue(check.value)+' '+fromUnit.symbol+' is':'Value'}</th></tr></thead>
            <tbody>{table.map(row=><tr key={row.unit.id} className={row.unit.id===to?own.selected:undefined}>
              <td><button type="button" className={own.rowButton} onClick={()=>setTo(row.unit.id)} aria-label={'Convert to '+row.unit.name}>{row.unit.name}</button><span className={own.symbol}>{row.unit.symbol}</span></td>
              <td>{formatValue(row.value)}</td>
            </tr>)}</tbody>
          </table>
        </div>:<p className={styles.muted}>Enter a valid value to see it in every unit.</p>}
      </div>
    </div>
  </div>;
}
