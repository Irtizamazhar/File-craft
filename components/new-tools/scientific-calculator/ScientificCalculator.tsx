'use client';
import {useEffect,useMemo,useRef,useState,type PointerEvent} from 'react';
import {Trash2} from 'lucide-react';
import {HISTORY_LIMIT,evaluate,format,parseHistory,type AngleMode,type HistoryEntry} from '@/lib/new-tools/scientific-calculator';
import {beginToolAnalytics} from '@/lib/analytics';
import styles from '@/components/everyday-tools/tools.module.css';
import own from './calculator.module.css';

type Kind='value'|'operator';
type Key={label:string;text?:string;kind?:Kind;action?:'clear'|'back'|'equals';name?:string;className?:string};

const STORAGE_KEY='editgoo.scientific-calculator.v1';

const SCIENTIFIC:Key[]=[
  {label:'sin',text:'sin(',name:'sine'},{label:'cos',text:'cos(',name:'cosine'},{label:'tan',text:'tan(',name:'tangent'},
  {label:'ln',text:'ln(',name:'natural logarithm'},{label:'log',text:'log(',name:'logarithm base 10'},{label:'log₂',text:'log2(',name:'logarithm base 2'},
  {label:'sin⁻¹',text:'asin(',name:'inverse sine'},{label:'cos⁻¹',text:'acos(',name:'inverse cosine'},{label:'tan⁻¹',text:'atan(',name:'inverse tangent'},
  {label:'eˣ',text:'exp(',name:'e to the power of'},{label:'10ˣ',text:'10^(',name:'10 to the power of'},{label:'|x|',text:'abs(',name:'absolute value'},
  {label:'sinh',text:'sinh(',name:'hyperbolic sine'},{label:'cosh',text:'cosh(',name:'hyperbolic cosine'},{label:'tanh',text:'tanh(',name:'hyperbolic tangent'},
  {label:'x²',text:'^2',kind:'operator',name:'square'},{label:'xʸ',text:'^',kind:'operator',name:'power'},{label:'x!',text:'!',kind:'operator',name:'factorial'},
  {label:'√',text:'√(',name:'square root'},{label:'∛',text:'∛(',name:'cube root'},{label:'ⁿ√x',text:'root(',name:'nth root, enter root(x, n)'},
  {label:'1/x',text:'^(-1)',kind:'operator',name:'reciprocal'},{label:'π',text:'π',name:'pi'},{label:'e',text:'e',name:'Euler’s number e'}
];
const PAD:Key[]=[
  {label:'(',text:'(',name:'open bracket'},{label:')',text:')',kind:'operator',name:'close bracket'},{label:'%',text:'%',kind:'operator',name:'percent'},{label:'AC',action:'clear',name:'clear all',className:own.clear},
  {label:'7',text:'7'},{label:'8',text:'8'},{label:'9',text:'9'},{label:'÷',text:'÷',kind:'operator',name:'divide',className:own.op},
  {label:'4',text:'4'},{label:'5',text:'5'},{label:'6',text:'6'},{label:'×',text:'×',kind:'operator',name:'multiply',className:own.op},
  {label:'1',text:'1'},{label:'2',text:'2'},{label:'3',text:'3'},{label:'−',text:'−',kind:'operator',name:'minus',className:own.op},
  {label:'0',text:'0'},{label:'.',text:'.',name:'decimal point'},{label:'⌫',action:'back',name:'backspace'},{label:'+',text:'+',kind:'operator',name:'plus',className:own.op},
  {label:',',text:',',kind:'operator',name:'comma, separates the inputs of root and log'},{label:'Ans',text:'Ans',name:'previous answer'},{label:'=',action:'equals',name:'equals',className:own.equals}
];

export default function ScientificCalculator(){
  const [expr,setExpr]=useState('');
  const [error,setError]=useState('');
  const [previous,setPrevious]=useState('');
  const [angle,setAngle]=useState<AngleMode>('deg');
  const [ans,setAns]=useState(0);
  const [memory,setMemory]=useState<number|null>(null);
  const [history,setHistory]=useState<HistoryEntry[]>([]);
  const [justEvaluated,setJustEvaluated]=useState(false);
  const [status,setStatus]=useState('');
  const input=useRef<HTMLInputElement>(null);
  const caret=useRef<number|null>(null);
  const focusAfter=useRef(false);
  const pointer=useRef('mouse');
  const loaded=useRef(false);
  const measured=useRef(false);

  // History and angle mode are remembered on this device only.
  useEffect(()=>{
    try{
      const raw=localStorage.getItem(STORAGE_KEY);
      const data=raw?JSON.parse(raw) as {history?:unknown;angle?:unknown}:{};
      setHistory(parseHistory(JSON.stringify(data.history??[])));
      if(data.angle==='rad'||data.angle==='deg')setAngle(data.angle);
    }catch{/* storage unavailable or corrupt: start empty */}
    loaded.current=true;
  },[]);
  useEffect(()=>{
    if(!loaded.current)return;
    try{localStorage.setItem(STORAGE_KEY,JSON.stringify({history,angle}))}catch{/* private mode or full storage */}
  },[history,angle]);

  // Puts the caret back where text was inserted (and focus, unless the key was tapped on a touch screen).
  useEffect(()=>{
    const field=input.current;
    if(!field||caret.current===null)return;
    if(focusAfter.current)field.focus({preventScroll:true});
    try{field.setSelectionRange(caret.current,caret.current)}catch{/* not focusable */}
    caret.current=null;
  });

  const preview=useMemo(()=>{
    if(!expr.trim()||justEvaluated||!/[-+×÷*/^%!(),−√∛a-zA-Zπ]/.test(expr))return '';
    const result=evaluate(expr,{angle,ans});
    return result.ok?result.text:'';
  },[expr,angle,ans,justEvaluated]);

  function insert(text:string,kind:Kind='value'){
    const field=input.current;
    let base=expr,start=field?.selectionStart??expr.length,end=field?.selectionEnd??expr.length;
    if(justEvaluated){
      // After "=", an operator continues from the answer and anything else starts a new calculation.
      if(kind==='operator'){start=end=base.length}else{base='';start=end=0}
    }
    setExpr(base.slice(0,start)+text+base.slice(end));
    caret.current=start+text.length;
    setJustEvaluated(false);setError('');
  }
  function backspace(){
    const field=input.current;
    const start=field?.selectionStart??expr.length,end=field?.selectionEnd??expr.length;
    if(start!==end){setExpr(expr.slice(0,start)+expr.slice(end));caret.current=start}
    else if(start>0){setExpr(expr.slice(0,start-1)+expr.slice(start));caret.current=start-1}
    setJustEvaluated(false);setError('');
  }
  function clear(){setExpr('');setError('');setJustEvaluated(false);caret.current=0;setStatus('Cleared.')}
  function equals(){
    if(!expr.trim()){setError('Enter a calculation.');return}
    const result=evaluate(expr,{angle,ans});
    if(!result.ok){setError(result.error);setStatus(result.error);return}
    if(!measured.current){measured.current=true;beginToolAnalytics('scientific-calculator')('completed')}
    setPrevious(expr+' =');
    setHistory(list=>[{expression:expr,result:result.text,value:result.value},...list].slice(0,HISTORY_LIMIT));
    setAns(result.value);
    setExpr(result.text);caret.current=result.text.length;
    setJustEvaluated(true);setError('');
    setStatus('Result: '+result.text);
  }
  /** The value for M+ and M−: the answer just shown, or the current calculation worked out. */
  function currentValue(){
    if(!expr.trim())return null;
    const result=evaluate(expr,{angle,ans});
    if(!result.ok){setError(result.error);return null}
    return result.value;
  }
  function memoryAdd(sign:1|-1){
    const value=currentValue();
    if(value===null){if(!expr.trim())setError('Enter or calculate a value first.');return}
    const next=(memory??0)+sign*value;
    setMemory(next);setStatus('Memory: '+format(next));
  }
  function press(key:Key){
    focusAfter.current=pointer.current!=='touch';
    if(key.action==='clear')clear();
    else if(key.action==='back')backspace();
    else if(key.action==='equals')equals();
    else if(key.text)insert(key.text,key.kind);
    if(key.action&&focusAfter.current)caret.current??=input.current?.selectionStart??expr.length;
  }
  const onPointer=(event:PointerEvent)=>{pointer.current=event.pointerType||'mouse'};
  const keyButton=(key:Key,className:string)=><button type="button" key={key.label} className={own.key+' '+className+(key.className?' '+key.className:'')}
    aria-label={key.name} title={key.name} onPointerDown={onPointer} onClick={()=>press(key)}>{key.label}</button>;

  return <div className={styles.splitWide}>
    <div className={styles.panel+' '+styles.stack}>
      <div className={own.status}>
        <div className={styles.choices} role="radiogroup" aria-label="Angle unit">
          {(['deg','rad'] as const).map(mode=><button type="button" key={mode} role="radio" aria-checked={angle===mode} className={styles.choice}
            onClick={()=>{setAngle(mode);setStatus(mode==='deg'?'Angles in degrees.':'Angles in radians.')}}>{mode==='deg'?'Degrees (DEG)':'Radians (RAD)'}</button>)}
        </div>
        <div className={own.flags}>
          {memory!==null&&<span className={own.flag+' '+own.flagOn} title={'Memory: '+format(memory)}>M = {format(memory)}</span>}
        </div>
      </div>
      <div className={own.screen}>
        <div className={own.previous} aria-hidden={!previous}>{previous}</div>
        <input ref={input} className={own.expression+(justEvaluated?' '+own.answer:'')} value={expr} aria-label="Calculation" aria-invalid={!!error}
          autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="0" inputMode="none" data-testid="calc-input"
          onChange={event=>{setExpr(event.target.value.slice(0,500));setJustEvaluated(false);setError('')}}
          onKeyDown={event=>{
            if(event.key==='Enter'||event.key==='='){event.preventDefault();equals()}
            else if(event.key==='Escape'){event.preventDefault();clear()}
          }}/>
        <div className={own.preview} aria-hidden="true">{preview&&'= '+preview}</div>
      </div>
      {error&&<p className={styles.error} role="alert" data-testid="calc-error">{error}</p>}
      <p className={styles.srOnly} role="status" aria-live="polite" data-testid="calc-status">{status}</p>
      <div className={own.memory}>
        {[
          {label:'MC',name:'memory clear',run:()=>{setMemory(null);setStatus('Memory cleared.')},disabled:memory===null},
          {label:'MR',name:'memory recall',run:()=>{if(memory!==null)insert(format(memory))},disabled:memory===null},
          {label:'M+',name:'add to memory',run:()=>memoryAdd(1),disabled:false},
          {label:'M−',name:'subtract from memory',run:()=>memoryAdd(-1),disabled:false}
        ].map(m=><button type="button" key={m.label} className={own.key+' '+own.small} aria-label={m.name} title={m.name} disabled={m.disabled}
          onPointerDown={onPointer} onClick={()=>{focusAfter.current=pointer.current!=='touch';m.run()}}>{m.label}</button>)}
        <button type="button" className={own.key+' '+own.small} aria-label="scientific notation, times ten to the power" title="×10ⁿ: type a number then E and the exponent, e.g. 3E8"
          onPointerDown={onPointer} onClick={()=>{focusAfter.current=pointer.current!=='touch';insert('E','operator')}}>EXP</button>
      </div>
      <div className={own.sci}>{SCIENTIFIC.map(k=>keyButton(k,own.small))}</div>
      <div className={own.pad}>{PAD.map(k=>keyButton(k,/^\d$/.test(k.label)?own.digit:''))}</div>
      <p className={styles.small}>Type with your keyboard too: <strong>Enter</strong> works out the answer, <strong>Esc</strong> clears, and <code>*</code> <code>/</code> <code>^</code> work as ×, ÷ and power. % divides by 100.</p>
    </div>
    <div className={styles.panel+' '+styles.stack}>
      <div className={styles.row} style={{justifyContent:'space-between'}}>
        <h2 className={styles.heading}>History</h2>
        <button type="button" className={styles.linkButton} disabled={!history.length} onClick={()=>{setHistory([]);setStatus('History cleared.')}}><Trash2 size={15} aria-hidden="true"/> Clear history</button>
      </div>
      {history.length?<ul className={own.history} data-testid="calc-history">
        {history.map((entry,i)=><li className={own.entry} key={i+entry.expression}>
          <button type="button" className={own.entryButton} title="Edit this calculation" onClick={()=>{setExpr(entry.expression);setJustEvaluated(false);setError('');caret.current=entry.expression.length;focusAfter.current=true}}>
            <span className={own.entryExpr}>{entry.expression} =</span>
            <span className={own.entryResult}>{entry.result}</span>
          </button>
          <button type="button" className={'btn btn-outline '+styles.buttonSmall} aria-label={'Insert result '+entry.result} onClick={()=>{focusAfter.current=true;insert(entry.result)}}>Use</button>
        </li>)}
      </ul>:<p className={styles.muted}>Your calculations appear here. Select one to edit it again, or use its result in a new calculation. History is saved in this browser only.</p>}
    </div>
  </div>;
}
