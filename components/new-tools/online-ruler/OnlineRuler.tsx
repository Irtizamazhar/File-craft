'use client';
import {useEffect,useRef,useState,type KeyboardEvent,type PointerEvent} from 'react';
import {CreditCard,Minus,Plus,RotateCcw,Save} from 'lucide-react';
import {
  CARD_HEIGHT_MM,CARD_WIDTH_MM,DEFAULT_PX_PER_MM,MAX_PX_PER_MM,MIN_PX_PER_MM,clampPxPerMm,describeLength,pxPerMmFromDiagonal,restoreCalibration,ticks
} from '@/lib/new-tools/online-ruler';
import {beginToolAnalytics} from '@/lib/analytics';
import styles from '@/components/everyday-tools/tools.module.css';
import ui from './online-ruler.module.css';

const STORAGE='editgoo.online-ruler.calibration.v1';
const HEIGHT=150;
const TICK={major:34,mid:24,minor:16,tiny:10};

export default function OnlineRuler(){
  const [pxPerMm,setPxPerMm]=useState(DEFAULT_PX_PER_MM);
  const [calibrated,setCalibrated]=useState<null|'card'|'diagonal'>(null);
  const [rescaled,setRescaled]=useState(false);
  const [width,setWidth]=useState(0);
  const [marker,setMarker]=useState<number|null>(null);
  const [calibrating,setCalibrating]=useState(false);
  const [draft,setDraft]=useState(DEFAULT_PX_PER_MM);
  const [diagonal,setDiagonal]=useState('');
  const [message,setMessage]=useState('');
  const wrap=useRef<HTMLDivElement>(null);
  const dragging=useRef(false);

  useEffect(()=>{
    try{
      const restored=restoreCalibration(localStorage.getItem(STORAGE),window.devicePixelRatio||1);
      if(restored){setPxPerMm(restored.pxPerMm);setDraft(restored.pxPerMm);setCalibrated(restored.method);setRescaled(restored.rescaled)}
      else setCalibrating(true);
    }catch{setCalibrating(true)}
    const element=wrap.current;
    if(!element)return;
    const observer=new ResizeObserver(entries=>setWidth(Math.floor(entries[0].contentRect.width)));
    observer.observe(element);
    return ()=>observer.disconnect();
  },[]);

  function save(value:number,method:'card'|'diagonal'){
    const v=clampPxPerMm(value);
    setPxPerMm(v);setDraft(v);setCalibrated(method);setRescaled(false);setCalibrating(false);
    setMessage('Calibration saved on this device. The ruler now shows real size.');
    try{localStorage.setItem(STORAGE,JSON.stringify({pxPerMm:v,dpr:window.devicePixelRatio||1,method}))}catch{/* storage unavailable */}
    beginToolAnalytics('online-ruler')('completed');
  }
  function reset(){
    try{localStorage.removeItem(STORAGE)}catch{/* storage unavailable */}
    setPxPerMm(DEFAULT_PX_PER_MM);setDraft(DEFAULT_PX_PER_MM);setCalibrated(null);setRescaled(false);setCalibrating(true);setMessage('');
  }
  function applyDiagonal(){
    const value=pxPerMmFromDiagonal(Number(diagonal),window.screen.width,window.screen.height);
    if(!value){setMessage('Enter the screen diagonal in inches, for example 15.6 or 24.');return}
    save(value,'diagonal');
  }

  const cm=ticks(width,pxPerMm,'cm');
  const inch=ticks(width,pxPerMm,'in');
  const reading=marker!==null?describeLength(marker,pxPerMm):null;
  const lengthMm=width/pxPerMm;

  function place(event:PointerEvent<SVGSVGElement>){
    const box=event.currentTarget.getBoundingClientRect();
    setMarker(Math.max(0,Math.min(width,event.clientX-box.left)));
  }
  function key(event:KeyboardEvent<SVGSVGElement>){
    const step=(event.shiftKey?10:1)*pxPerMm;
    const current=marker??0;
    if(event.key==='ArrowRight'||event.key==='ArrowUp'){event.preventDefault();setMarker(Math.min(width,current+step))}
    else if(event.key==='ArrowLeft'||event.key==='ArrowDown'){event.preventDefault();setMarker(Math.max(0,current-step))}
    else if(event.key==='Home'){event.preventDefault();setMarker(0)}
    else if(event.key==='End'){event.preventDefault();setMarker(width)}
  }

  return <div className={styles.stack}>
    {!calibrated&&!calibrating&&<p className={styles.notice}>This ruler is not calibrated yet, so it may not be real size. <button type="button" className={styles.linkButton} onClick={()=>setCalibrating(true)}>Calibrate with a card</button></p>}
    {rescaled&&<p className={styles.info}>Your browser zoom changed since you calibrated, so the ruler was adjusted. Recalibrate if it looks off.</p>}
    {message&&<p className={styles.success} role="status">{message}</p>}

    {calibrating&&<div className={styles.panel+' '+styles.stack} data-testid="ruler-calibration">
      <h2 className={styles.heading}><CreditCard size={18} aria-hidden="true"/> Calibrate to real size</h2>
      <p className={styles.muted}>Hold a bank card, ID card or store card ({CARD_WIDTH_MM} × {CARD_HEIGHT_MM} mm) flat against the screen in the box. Make the box exactly the same size as the card, then save.</p>
      <div className={ui.cardArea}>
        <div className={ui.card} style={{width:draft*CARD_WIDTH_MM,height:draft*CARD_HEIGHT_MM}} data-testid="ruler-card">
          <span>Line up your card here</span>
        </div>
      </div>
      <div className={styles.inline}>
        <button type="button" className={'btn btn-outline '+styles.buttonSmall} onClick={()=>setDraft(v=>clampPxPerMm(v-0.01))} aria-label="Make the box smaller"><Minus size={15} aria-hidden="true"/></button>
        <input type="range" className={styles.range} min={MIN_PX_PER_MM} max={MAX_PX_PER_MM} step={0.001} value={draft}
          onChange={event=>setDraft(Number(event.target.value))} aria-label="Card box size" aria-valuetext={`${Math.round(draft*CARD_WIDTH_MM)} pixels wide`}/>
        <button type="button" className={'btn btn-outline '+styles.buttonSmall} onClick={()=>setDraft(v=>clampPxPerMm(v+0.01))} aria-label="Make the box larger"><Plus size={15} aria-hidden="true"/></button>
      </div>
      <div className={styles.row}>
        <button type="button" className={'btn btn-primary '+styles.button} onClick={()=>save(draft,'card')} data-testid="ruler-save"><Save size={16} aria-hidden="true"/>Save calibration</button>
        <button type="button" className={'btn btn-outline '+styles.button} onClick={()=>{setCalibrating(false);setDraft(pxPerMm)}}>Cancel</button>
      </div>
      <details>
        <summary className={styles.label}>No card? Use your screen size instead</summary>
        <form className={styles.inline+' '+ui.diagonal} onSubmit={event=>{event.preventDefault();applyDiagonal()}}>
          <input className={styles.input} inputMode="decimal" value={diagonal} onChange={event=>setDiagonal(event.target.value)} placeholder="Screen diagonal, e.g. 15.6" aria-label="Screen diagonal in inches"/>
          <span className={styles.unit}>inches</span>
          <button type="submit" className={'btn btn-outline '+styles.button}>Use</button>
        </form>
      </details>
    </div>}

    <div className={styles.panel+' '+styles.stack}>
      <div className={styles.row+' '+ui.head}>
        <p className={styles.muted}>{calibrated?'Calibrated ('+(calibrated==='card'?'card':'screen size')+')':'Not calibrated'} · this ruler is {(lengthMm/10).toFixed(1)} cm / {(lengthMm/25.4).toFixed(2)} in long</p>
        <div className={styles.row}>
          {!calibrating&&<button type="button" className={'btn btn-outline '+styles.buttonSmall} onClick={()=>setCalibrating(true)}><CreditCard size={15} aria-hidden="true"/>Calibrate</button>}
          {calibrated&&<button type="button" className={styles.linkButton} onClick={reset}><RotateCcw size={14} aria-hidden="true"/> Reset</button>}
        </div>
      </div>
      <div ref={wrap} className={ui.rulerWrap}>
        {width>0&&<svg width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} className={ui.ruler} role="slider" tabIndex={0}
          aria-label="Ruler. Click or use the arrow keys to measure from the left edge" aria-valuemin={0} aria-valuemax={Math.round(lengthMm)}
          aria-valuenow={reading?Math.round(reading.mm):0} aria-valuetext={reading?reading.text:'No measurement yet'}
          onPointerDown={event=>{dragging.current=true;event.currentTarget.setPointerCapture(event.pointerId);place(event)}}
          onPointerMove={event=>{if(dragging.current)place(event)}} onPointerUp={()=>{dragging.current=false}} onPointerCancel={()=>{dragging.current=false}}
          onKeyDown={key} data-testid="ruler-svg">
          <rect x={0} y={0} width={width} height={HEIGHT} className={ui.body}/>
          {cm.map((t,i)=><g key={'c'+i}>
            <line x1={t.x+0.5} x2={t.x+0.5} y1={0} y2={TICK[t.size]} className={ui.tick}/>
            {t.label&&t.x<width-44&&<text x={t.x+3} y={TICK.major+14} className={ui.label}>{t.label}</text>}
          </g>)}
          {inch.map((t,i)=><g key={'i'+i}>
            <line x1={t.x+0.5} x2={t.x+0.5} y1={HEIGHT} y2={HEIGHT-TICK[t.size]} className={ui.tick}/>
            {t.label&&t.x<width-70&&<text x={t.x+3} y={HEIGHT-TICK.major-5} className={ui.label}>{t.label}</text>}
          </g>)}
          <text x={width-8} y={TICK.major+14} textAnchor="end" className={ui.unitLabel}>cm</text>
          <text x={width-8} y={HEIGHT-TICK.major-5} textAnchor="end" className={ui.unitLabel}>inches</text>
          {marker!==null&&<>
            <rect x={0} y={0} width={marker} height={HEIGHT} className={ui.measured}/>
            <line x1={marker} x2={marker} y1={0} y2={HEIGHT} className={ui.marker}/>
          </>}
        </svg>}
      </div>
      <p className={styles.resultValue+' '+ui.reading} aria-live="polite" data-testid="ruler-reading">{reading?reading.text:'Click the ruler to measure'}</p>
      <p className={styles.small}>Line the object up with the left edge (0). Drag along the ruler, or focus it and use the arrow keys (Shift = 1 cm steps).</p>
    </div>
  </div>;
}
