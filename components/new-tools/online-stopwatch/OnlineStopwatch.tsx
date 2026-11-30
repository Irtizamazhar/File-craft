'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Copy,Download,Flag,Pause,Play,RotateCcw} from 'lucide-react';
import {formatElapsed,lapExtremes,lapsFromSplits,lapsToCsv,lapsToText} from '@/lib/new-tools/online-stopwatch';
import {beginToolAnalytics} from '@/lib/analytics';
import {downloadBlob,useCopy} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import own from './stopwatch.module.css';

const MAX_LAPS=999;

export default function OnlineStopwatch(){
  const [running,setRunning]=useState(false);
  const [elapsed,setElapsed]=useState(0);
  const [splits,setSplits]=useState<number[]>([]);
  const [status,setStatus]=useState('');
  const startedAt=useRef(0);
  const before=useRef(0);
  const frame=useRef(0);
  const measured=useRef(false);
  const {label:copyLabel,copy}=useCopy('Copy laps');

  /** Time on the clock: what was banked before the current run, plus the run so far (performance.now is monotonic). */
  const now=useCallback(()=>before.current+(running?performance.now()-startedAt.current:0),[running]);

  useEffect(()=>{
    if(!running)return;
    const loop=()=>{setElapsed(before.current+performance.now()-startedAt.current);frame.current=requestAnimationFrame(loop)};
    frame.current=requestAnimationFrame(loop);
    return ()=>cancelAnimationFrame(frame.current);
  },[running]);

  function start(){
    startedAt.current=performance.now();
    setRunning(true);
    setStatus(before.current?'Stopwatch resumed.':'Stopwatch started.');
    if(!measured.current){measured.current=true;beginToolAnalytics('online-stopwatch')('completed')}
  }
  function pause(){
    before.current+=performance.now()-startedAt.current;
    setElapsed(before.current);
    setRunning(false);
    setStatus('Paused at '+formatElapsed(before.current)+'.');
  }
  function lap(){
    if(!running)return;
    if(splits.length>=MAX_LAPS){setStatus('The lap list is full ('+MAX_LAPS+' laps). Reset to start a new list.');return}
    const total=now();
    setSplits([...splits,total]);
    setStatus('Lap '+(splits.length+1)+': '+formatElapsed(total-(splits[splits.length-1]??0))+'.');
  }
  function reset(){
    if(running)return;
    before.current=0;
    setElapsed(0);setSplits([]);
    setStatus('Stopwatch reset.');
  }

  const actions=useRef({start,pause,lap,reset,running});
  actions.current={start,pause,lap,reset,running};
  useEffect(()=>{
    function onKey(event:KeyboardEvent){
      if(event.repeat||event.ctrlKey||event.metaKey||event.altKey)return;
      const target=event.target as HTMLElement|null;
      if(target?.closest('input,textarea,select,[contenteditable="true"]'))return;
      const a=actions.current;
      if(event.code==='Space'){
        // A focused button already reacts to Space by itself.
        if(target?.closest('button,a'))return;
        event.preventDefault();
        if(a.running)a.pause();else a.start();
      }else if(event.key==='l'||event.key==='L'){event.preventDefault();a.lap()}
      else if(event.key==='r'||event.key==='R'){event.preventDefault();a.reset()}
    }
    document.addEventListener('keydown',onKey);
    return ()=>document.removeEventListener('keydown',onKey);
  },[]);

  const laps=lapsFromSplits(splits);
  const extremes=lapExtremes(laps);
  const currentLap=elapsed-(splits[splits.length-1]??0);

  return <div className={styles.splitWide}>
    <div className={styles.panel+' '+styles.stack}>
      <div className={own.display}>
        <span className={own.digits} role="timer" aria-label="Elapsed time" data-testid="stopwatch-display">{formatElapsed(elapsed)}</span>
        <span className={own.lapNow}>{splits.length?`Lap ${splits.length+1}: ${formatElapsed(currentLap)}`:running||elapsed?'No laps yet':'Hours : minutes : seconds . milliseconds'}</span>
      </div>
      <p className={styles.srOnly} role="status" aria-live="polite">{status}</p>
      <div className={own.controls}>
        {running
          ?<button type="button" className={'btn btn-primary '+styles.button} onClick={pause}><Pause size={17} aria-hidden="true"/>Pause</button>
          :<button type="button" className={'btn btn-primary '+styles.button} onClick={start}><Play size={17} aria-hidden="true"/>{elapsed?'Resume':'Start'}</button>}
        <button type="button" className={'btn btn-outline '+styles.button} onClick={lap} disabled={!running}><Flag size={17} aria-hidden="true"/>Lap</button>
        <button type="button" className={'btn btn-outline '+styles.button} onClick={reset} disabled={running||(!elapsed&&!splits.length)}><RotateCcw size={17} aria-hidden="true"/>Reset</button>
      </div>
      <ul className={own.keys} aria-label="Keyboard shortcuts">
        <li><kbd className={own.kbd}>Space</kbd> start / pause</li>
        <li><kbd className={own.kbd}>L</kbd> lap</li>
        <li><kbd className={own.kbd}>R</kbd> reset (when paused)</li>
      </ul>
    </div>
    <div className={styles.panel+' '+styles.stack}>
      <div className={styles.row} style={{justifyContent:'space-between'}}>
        <h2 className={styles.heading}>Laps{laps.length?` (${laps.length})`:''}</h2>
        <div className={styles.row}>
          <button type="button" className={'btn btn-outline '+styles.buttonSmall} disabled={!laps.length} onClick={()=>void copy(lapsToText(laps))}><Copy size={15} aria-hidden="true"/>{copyLabel}</button>
          <button type="button" className={'btn btn-outline '+styles.buttonSmall} disabled={!laps.length} onClick={()=>downloadBlob(new Blob([lapsToCsv(laps)],{type:'text/csv;charset=utf-8'}),'stopwatch-laps.csv')}><Download size={15} aria-hidden="true"/>CSV</button>
        </div>
      </div>
      {laps.length?<div className={own.tableWrap}>
        <table className={own.table} data-testid="lap-table">
          <thead><tr><th scope="col">Lap</th><th scope="col">Lap time</th><th scope="col">Total</th></tr></thead>
          <tbody>
            {[...laps].reverse().map(l=>{
              const index=l.number-1;
              const kind=extremes?.fastest===index?'fast':extremes?.slowest===index?'slow':'';
              return <tr key={l.number} className={kind?own[kind]:undefined}>
                <td>{l.number}{kind&&<span className={own.badge}>{kind==='fast'?'Fastest':'Slowest'}</span>}</td>
                <td>{formatElapsed(l.lap)}</td>
                <td>{formatElapsed(l.total)}</td>
              </tr>;
            })}
          </tbody>
        </table>
      </div>:<p className={styles.muted}>Press <strong>Lap</strong> (or the L key) while the stopwatch runs to record split times. The fastest and slowest laps are highlighted.</p>}
    </div>
  </div>;
}
