'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Maximize,Play,Square} from 'lucide-react';
import {EXERCISE_COLORS,PATTERNS,drawPattern,wrapIndex} from '@/lib/new-tools/dead-pixel-test';
import {beginToolAnalytics} from '@/lib/analytics';
import styles from '@/components/everyday-tools/tools.module.css';
import css from './pixel.module.css';

type Mode=null|'test'|'exercise';
const HINT_MS=3000;
const swatchColor=(id:string)=>{const p=PATTERNS.find(x=>x.id===id);return p&&p.kind==='solid'?p.color:id==='gradient'?'linear-gradient(90deg,#000,#fff)':'repeating-conic-gradient(#000 0% 25%,#fff 0% 50%) 50%/6px 6px'};

export default function DeadPixelTest(){
  const overlay=useRef<HTMLDivElement>(null);
  const canvas=useRef<HTMLCanvasElement>(null);
  const square=useRef<HTMLDivElement>(null);
  const startButton=useRef<HTMLButtonElement>(null);
  const [mode,setMode]=useState<Mode>(null);
  const [index,setIndex]=useState(0);
  const [hintVisible,setHintVisible]=useState(true);
  const [showHints,setShowHints]=useState(true);
  const [auto,setAuto]=useState(false);
  const [autoSeconds,setAutoSeconds]=useState(5);
  const [size,setSize]=useState(60);
  const [minutes,setMinutes]=useState(10);
  const [confirmed,setConfirmed]=useState(false);
  const [position,setPosition]=useState<{x:number;y:number}|null>(null);
  const [message,setMessage]=useState('');
  const [reducedMotion,setReducedMotion]=useState(false);
  const measure=useRef<((outcome:'completed'|'failed')=>void)|null>(null);
  const requestedFullscreen=useRef(false);

  useEffect(()=>{
    const query=window.matchMedia?.('(prefers-reduced-motion: reduce)');
    setReducedMotion(!!query?.matches);
  },[]);

  const close=useCallback((note='')=>{
    setMode(null);setMessage(note);
    if(requestedFullscreen.current&&document.fullscreenElement)void document.exitFullscreen().catch(()=>{});
    requestedFullscreen.current=false;
    measure.current?.('completed');measure.current=null;
    requestAnimationFrame(()=>startButton.current?.focus());
  },[]);

  function open(next:Exclude<Mode,null>,start=0){
    setMessage('');
    // requestFullscreen must run inside the click; the overlay then covers the whole full-screen page.
    requestedFullscreen.current=false;
    const root=document.documentElement as HTMLElement&{webkitRequestFullscreen?:()=>void};
    try{
      if(root.requestFullscreen){requestedFullscreen.current=true;void root.requestFullscreen({navigationUI:'hide'}).catch(()=>{requestedFullscreen.current=false})}
      else if(root.webkitRequestFullscreen){root.webkitRequestFullscreen();requestedFullscreen.current=true}
    }catch{requestedFullscreen.current=false}
    measure.current=beginToolAnalytics('dead-pixel-test');
    setIndex(start);setPosition(null);setHintVisible(true);setMode(next);
  }

  // Leaving full screen (Esc or the browser's own control) ends the test.
  useEffect(()=>{
    if(!mode)return;
    const onChange=()=>{if(requestedFullscreen.current&&!document.fullscreenElement){requestedFullscreen.current=false;close()}};
    document.addEventListener('fullscreenchange',onChange);
    return ()=>document.removeEventListener('fullscreenchange',onChange);
  },[mode,close]);

  // Lock page scrolling and move focus into the overlay while it is open.
  useEffect(()=>{
    if(!mode)return;
    const previous=document.body.style.overflow;
    document.body.style.overflow='hidden';
    overlay.current?.focus({preventScroll:true});
    return ()=>{document.body.style.overflow=previous};
  },[mode]);

  const indexRef=useRef(0);
  indexRef.current=index;
  const step=useCallback((delta:number)=>{
    const next=indexRef.current+delta;
    if(next>=PATTERNS.length){close('Test finished. Start again to repeat any screen.');return}
    setIndex(Math.max(0,next));
    setHintVisible(true);
  },[close]);

  // Keyboard controls.
  useEffect(()=>{
    if(!mode)return;
    const onKey=(e:KeyboardEvent)=>{
      if(mode==='exercise'){e.preventDefault();close('Exerciser stopped.');return}
      if(e.key==='Escape'){e.preventDefault();close();return}
      if(['ArrowRight','ArrowDown',' ','Enter','PageDown'].includes(e.key)){e.preventDefault();step(1)}
      else if(['ArrowLeft','ArrowUp','PageUp','Backspace'].includes(e.key)){e.preventDefault();step(-1)}
      else if(e.key==='h'||e.key==='H')setHintVisible(v=>!v);
    };
    window.addEventListener('keydown',onKey);
    return ()=>window.removeEventListener('keydown',onKey);
  },[mode,step,close]);

  // The hint fades out a few seconds after each change.
  useEffect(()=>{
    if(!mode||!hintVisible)return;
    const t=setTimeout(()=>setHintVisible(false),HINT_MS);
    return ()=>clearTimeout(t);
  },[mode,hintVisible,index]);

  // Optional automatic advance.
  useEffect(()=>{
    if(mode!=='test'||!auto)return;
    const t=setTimeout(()=>step(1),autoSeconds*1000);
    return ()=>clearTimeout(t);
  },[mode,auto,autoSeconds,index,step]);

  // Draw the current test screen at device-pixel resolution, again on every resize.
  useEffect(()=>{
    if(mode!=='test')return;
    const draw=()=>{
      const c=canvas.current;if(!c)return;
      const dpr=window.devicePixelRatio||1;
      const w=Math.max(1,Math.round(c.clientWidth*dpr)),h=Math.max(1,Math.round(c.clientHeight*dpr));
      if(c.width!==w||c.height!==h){c.width=w;c.height=h}
      const ctx=c.getContext('2d');
      if(ctx)drawPattern(ctx,PATTERNS[wrapIndex(index,PATTERNS.length)],w,h);
    };
    draw();
    window.addEventListener('resize',draw);
    return ()=>window.removeEventListener('resize',draw);
  },[mode,index]);

  // Stuck-pixel exerciser: changes the square's colour every frame; stops by itself after the chosen time.
  useEffect(()=>{
    if(mode!=='exercise')return;
    let frame=0,count=0;
    const end=performance.now()+minutes*60000;
    const tick=()=>{
      if(performance.now()>end){close('Exerciser finished after '+minutes+' minutes. Check the pixel again with the colour screens.');return}
      if(square.current)square.current.style.background=EXERCISE_COLORS[count++%EXERCISE_COLORS.length];
      frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[mode,minutes,close]);

  function dragSquare(event:React.PointerEvent<HTMLDivElement>){
    const el=event.currentTarget;
    el.setPointerCapture(event.pointerId);
    const startX=event.clientX,startY=event.clientY;
    const rect=el.getBoundingClientRect();
    const move=(e:PointerEvent)=>setPosition({x:Math.min(window.innerWidth-size,Math.max(0,rect.left+e.clientX-startX)),y:Math.min(window.innerHeight-size,Math.max(0,rect.top+e.clientY-startY))});
    const up=()=>{el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',up)};
    el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
  }

  const pattern=PATTERNS[wrapIndex(index,PATTERNS.length)];
  const squareStyle=position?{left:position.x,top:position.y,width:size,height:size}:{left:`calc(50% - ${size/2}px)`,top:`calc(50% - ${size/2}px)`,width:size,height:size};

  return <div className={styles.stack}>
    <div className={styles.splitWide}>
      <section className={styles.panel+' '+styles.stack} aria-labelledby="pixel-start-heading">
        <h2 className={styles.heading} id="pixel-start-heading">Full-screen colour test</h2>
        <p className={styles.muted}>Clean the screen, set brightness to normal and look closely at each colour. Click, tap or press → for the next screen, ← for the previous one and Esc to finish. Tapping the left edge goes back.</p>
        <div className={styles.row}>
          <button ref={startButton} type="button" className={'btn btn-primary '+styles.button} onClick={()=>open('test')} data-testid="pixel-start"><Maximize size={16} aria-hidden="true"/>Start full-screen test</button>
        </div>
        <div className={styles.fields}>
          <label className={styles.check}><input type="checkbox" checked={auto} onChange={e=>setAuto(e.target.checked)}/>Change screens automatically</label>
          <label className={styles.field}><span>Seconds per screen</span>
            <select className={styles.select} value={autoSeconds} disabled={!auto} onChange={e=>setAutoSeconds(+e.target.value)}>{[3,5,10,20].map(s=><option key={s} value={s}>{s} seconds</option>)}</select>
          </label>
          <label className={styles.check}><input type="checkbox" checked={showHints} onChange={e=>setShowHints(e.target.checked)}/>Show a short hint on each screen</label>
        </div>
        <span className={styles.label}>Or start at a screen</span>
        <div className={css.patterns}>
          {PATTERNS.map((p,i)=><button type="button" key={p.id} className={css.swatch} onClick={()=>open('test',i)}><span style={{background:swatchColor(p.id)}} aria-hidden="true"/>{p.name}</button>)}
        </div>
        <p className={styles.small} role="status" aria-live="polite" data-testid="pixel-status">{message}</p>
      </section>
      <section className={styles.panel+' '+styles.stack} aria-labelledby="pixel-legend-heading">
        <h2 className={styles.heading} id="pixel-legend-heading">What you might see</h2>
        <dl className={css.legend}>
          <div><dt>Dead pixel</dt><dd>Always black. Easiest to spot on the white screen.</dd></div>
          <div><dt>Stuck pixel</dt><dd>Stays one colour (often red, green or blue) on screens where it should change.</dd></div>
          <div><dt>Hot pixel</dt><dd>Always lit or white. Easiest to spot on the black screen.</dd></div>
          <div><dt>Dust or a scratch</dt><dd>Moves or looks blurred when you change the viewing angle; a pixel fault stays sharp.</dd></div>
        </dl>
        <p className={styles.small}>On high-resolution screens a single pixel is tiny: look from about 30 cm and use a magnifier if you have one.</p>
      </section>
    </div>

    <section className={styles.panel+' '+styles.stack} aria-labelledby="pixel-exercise-heading">
      <h2 className={styles.heading} id="pixel-exercise-heading">Stuck pixel exerciser (optional)</h2>
      <p className={styles.muted}>A small square flashes red, green, blue, white and black every frame. Drag it over a stuck pixel and leave it running for a few minutes; sometimes this frees a stuck sub-pixel. It cannot fix a dead pixel.</p>
      <p className={styles.error}><strong>Photosensitivity warning:</strong> the square flashes rapidly. Do not use it if you or anyone watching has photosensitive epilepsy or is sensitive to flashing light. Look away while it runs.{reducedMotion?' Your device is set to reduce motion.':''}</p>
      <div className={styles.fields}>
        <label className={styles.field}><span>Square size: {size} px</span><input type="range" className={styles.range} min={20} max={300} step={10} value={size} onChange={e=>setSize(+e.target.value)}/></label>
        <label className={styles.field}><span>Stop automatically after</span>
          <select className={styles.select} value={minutes} onChange={e=>setMinutes(+e.target.value)}>{[1,5,10,20,30].map(m=><option key={m} value={m}>{m} minute{m===1?'':'s'}</option>)}</select>
        </label>
      </div>
      <label className={styles.check}><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)} data-testid="pixel-confirm"/>I have read the warning and want to start the flashing square</label>
      <div><button type="button" className={'btn btn-outline '+styles.button} disabled={!confirmed} onClick={()=>open('exercise')}><Play size={16} aria-hidden="true"/>Start exerciser</button></div>
      <p className={styles.small}>Press any key or the Stop button to stop it.</p>
    </section>

    {mode&&<div ref={overlay} className={css.overlay} tabIndex={-1} role="dialog" aria-modal="true" data-exercise={mode==='exercise'} data-testid="pixel-overlay"
      aria-label={mode==='test'?`Monitor test: ${pattern.name}, screen ${index+1} of ${PATTERNS.length}`:'Stuck pixel exerciser'}
      onClick={event=>{
        if(mode!=='test'||(event.target as HTMLElement).closest('button'))return;
        step(event.clientX<window.innerWidth*.25?-1:1);
      }}
      onContextMenu={event=>{if(mode==='test'){event.preventDefault();step(-1)}}}
      onMouseMove={()=>{if(mode==='test'&&!hintVisible)setHintVisible(true)}}>
      {mode==='test'?<>
        <canvas ref={canvas} className={css.canvas} aria-hidden="true" data-pattern={pattern.id}/>
        <p className={styles.srOnly} aria-live="polite">{pattern.name}. {pattern.hint}</p>
        {showHints&&<div className={css.hint} data-hidden={!hintVisible} aria-hidden="true">
          <strong>{index+1} / {PATTERNS.length} · {pattern.name}</strong>
          {pattern.hint} {index===PATTERNS.length-1?'Next ends the test.':'Click or → for next, ← to go back, Esc to exit.'}
        </div>}
        <button type="button" className={css.close} data-hidden={!hintVisible} onClick={()=>close()}>Exit test</button>
      </>:<>
        <div ref={square} className={css.square} style={squareStyle} onPointerDown={dragSquare} role="img" aria-label="Flashing square, drag to move"/>
        <button type="button" className={css.close} onClick={()=>close('Exerciser stopped.')}><Square size={14} aria-hidden="true"/> Stop</button>
      </>}
    </div>}
  </div>;
}
