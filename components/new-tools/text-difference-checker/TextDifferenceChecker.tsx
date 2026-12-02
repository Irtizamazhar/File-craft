'use client';
import {useEffect,useRef,useState} from 'react';
import {ArrowLeftRight,Copy,Trash2} from 'lucide-react';
import {MAX_DIFF_TEXT,diffStats,inline,report,sideBySide,unitName,type DiffMode,type Part,type Piece} from '@/lib/new-tools/text-difference-checker';
import {beginToolAnalytics} from '@/lib/analytics';
import {useCopy} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import ui from './text-difference-checker.module.css';

type DiffModule=typeof import('diff');
type View='split'|'inline';
const ORIGINAL='The quick brown fox jumps over the lazy dog.\nEditgoo tools run in your browser.\nThis line stays the same.';
const CHANGED='The quick red fox jumped over the lazy dog!\nEditgoo tools run in your web browser.\nThis line stays the same.\nA new line was added.';

function Pieces({pieces,label}:{pieces:Piece[];label:string}){
  return <div className={ui.output} aria-label={label} role="region" tabIndex={0}>
    {pieces.length===0?<span className={styles.small}>(empty)</span>:pieces.map((piece,i)=>piece.kind==='same'?<span key={i}>{piece.text}</span>:
      piece.kind==='added'?<ins key={i} className={ui.added}>{piece.text}</ins>:<del key={i} className={ui.removed}>{piece.text}</del>)}
  </div>;
}

export default function TextDifferenceChecker(){
  const [original,setOriginal]=useState(ORIGINAL);
  const [changed,setChanged]=useState(CHANGED);
  const [mode,setMode]=useState<DiffMode>('words');
  const [view,setView]=useState<View>('split');
  const [ignoreCase,setIgnoreCase]=useState(false);
  const [ignoreWhitespace,setIgnoreWhitespace]=useState(false);
  const [parts,setParts]=useState<Part[]|null>(null);
  const [error,setError]=useState('');
  const lib=useRef<DiffModule|null>(null);
  const measured=useRef(false);
  const {label:copyLabel,copy}=useCopy('Copy report');

  useEffect(()=>{
    let cancelled=false;
    const timer=setTimeout(async()=>{
      try{
        lib.current??=await import('diff');
        if(cancelled)return;
        const d=lib.current;
        // timeout: jsdiff gives up (returns undefined) instead of blocking the page on very different long texts.
        const result=mode==='words'?d.diffWords(original,changed,{ignoreCase,timeout:3000}):
          mode==='chars'?d.diffChars(original,changed,{ignoreCase,timeout:3000}):
          d.diffLines(original,changed,{ignoreWhitespace,stripTrailingCr:true,timeout:3000});
        if(!result){setParts(null);setError('These texts are too long and too different to compare in this mode. Try comparing by line, or compare smaller parts.');return}
        setParts(result);setError('');
        if(!measured.current&&(original!==ORIGINAL||changed!==CHANGED)){measured.current=true;beginToolAnalytics('text-difference-checker')('completed')}
      }catch{if(!cancelled){setParts(null);setError('The comparison could not be loaded. Check your connection and reload the page.')}}
    },250);
    return ()=>{cancelled=true;clearTimeout(timer)};
  },[original,changed,mode,ignoreCase,ignoreWhitespace]);

  const stats=parts?diffStats(parts,mode):null;
  const split=parts?sideBySide(parts):null;

  return <div className={styles.stack}>
    <div className={styles.split}>
      <label className={styles.field+' '+styles.panel}>
        <span>Original text</span>
        <textarea className={styles.textarea+' '+ui.input} value={original} maxLength={MAX_DIFF_TEXT} spellCheck={false} onChange={event=>setOriginal(event.target.value)} data-testid="diff-original"/>
      </label>
      <label className={styles.field+' '+styles.panel}>
        <span>Changed text</span>
        <textarea className={styles.textarea+' '+ui.input} value={changed} maxLength={MAX_DIFF_TEXT} spellCheck={false} onChange={event=>setChanged(event.target.value)} data-testid="diff-changed"/>
      </label>
    </div>

    <div className={styles.panel+' '+styles.stack}>
      <div className={styles.row}>
        <div className={styles.choices} role="group" aria-label="Compare by">
          {([['words','Words'],['chars','Characters'],['lines','Lines']] as const).map(([value,label])=>
            <button key={value} type="button" className={styles.choice} aria-pressed={mode===value} onClick={()=>setMode(value)}>{label}</button>)}
        </div>
        <div className={styles.choices} role="group" aria-label="View">
          <button type="button" className={styles.choice} aria-pressed={view==='split'} onClick={()=>setView('split')}>Side by side</button>
          <button type="button" className={styles.choice} aria-pressed={view==='inline'} onClick={()=>setView('inline')}>Inline</button>
        </div>
      </div>
      <div className={styles.row}>
        {mode!=='lines'&&<label className={styles.check}><input type="checkbox" checked={ignoreCase} onChange={event=>setIgnoreCase(event.target.checked)}/>Ignore upper/lower case</label>}
        {mode==='lines'&&<label className={styles.check}><input type="checkbox" checked={ignoreWhitespace} onChange={event=>setIgnoreWhitespace(event.target.checked)}/>Ignore spaces at line ends</label>}
      </div>
      <div className={styles.row}>
        <button type="button" className={'btn btn-outline '+styles.buttonSmall} onClick={()=>{setOriginal(changed);setChanged(original)}}><ArrowLeftRight size={15} aria-hidden="true"/>Swap texts</button>
        <button type="button" className={'btn btn-outline '+styles.buttonSmall} onClick={()=>{setOriginal('');setChanged('')}}><Trash2 size={15} aria-hidden="true"/>Clear both</button>
        {mode==='lines'&&parts&&<button type="button" className={'btn btn-outline '+styles.buttonSmall} onClick={()=>void copy(report(parts))}><Copy size={15} aria-hidden="true"/>{copyLabel}</button>}
      </div>
    </div>

    <div className={styles.panel+' '+styles.stack} aria-live="polite">
      <h2 className={styles.heading}>Differences</h2>
      {error&&<p className={styles.error} role="alert">{error}</p>}
      {stats&&<>
        {stats.identical?<p className={styles.success} data-testid="diff-summary">The texts are identical{ignoreCase&&mode!=='lines'?' (ignoring case)':ignoreWhitespace&&mode==='lines'?' (ignoring spaces at line ends)':''}.</p>:
          <dl className={styles.stats} data-testid="diff-summary">
            <div className={styles.stat}><dt>Added</dt><dd className={ui.addedText}>+{stats.added.toLocaleString()} <small>{unitName(mode,stats.added)}</small></dd></div>
            <div className={styles.stat}><dt>Deleted</dt><dd className={ui.removedText}>−{stats.removed.toLocaleString()} <small>{unitName(mode,stats.removed)}</small></dd></div>
            <div className={styles.stat}><dt>Unchanged</dt><dd>{stats.unchanged.toLocaleString()} <small>{unitName(mode,stats.unchanged)}</small></dd></div>
            <div className={styles.stat}><dt>Similarity</dt><dd>{stats.similarity}%</dd></div>
          </dl>}
        <p className={ui.legend}><ins className={ui.added}>added text</ins> <del className={ui.removed}>deleted text</del></p>
        {view==='split'&&split?<div className={styles.split}>
          <div className={styles.stack}><p className={styles.label}>Original</p><Pieces pieces={split.left} label="Original text with deletions highlighted"/></div>
          <div className={styles.stack}><p className={styles.label}>Changed</p><Pieces pieces={split.right} label="Changed text with additions highlighted"/></div>
        </div>:parts&&<Pieces pieces={inline(parts)} label="Both texts with additions and deletions highlighted"/>}
      </>}
    </div>
  </div>;
}
