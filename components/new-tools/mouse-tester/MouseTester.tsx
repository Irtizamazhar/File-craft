'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {MousePointerClick,RotateCcw} from 'lucide-react';
import {CHATTER_MS,MOUSE_BUTTONS,buttonName,clicksPerSecond,nearestPollingRate,pressGap,reportRate,wheelMode} from '@/lib/new-tools/mouse-tester';
import {beginToolAnalytics} from '@/lib/analytics';
import styles from '@/components/everyday-tools/tools.module.css';
import css from './mouse.module.css';

type Counts=[number,number,number,number,number];
const zero=():Counts=>[0,0,0,0,0];
type Wheel={up:number;down:number;left:number;right:number;last:string};
const emptyWheel:Wheel={up:0,down:0,left:0,right:0,last:'—'};
type Cps={state:'idle'|'ready'|'running'|'done';result:number|null;clicks:number};
const CPS_MS=5000;

export default function MouseTester(){
  const pad=useRef<HTMLDivElement>(null);
  const canvas=useRef<HTMLCanvasElement>(null);
  const [pressed,setPressed]=useState<number[]>([]);
  const [counts,setCounts]=useState<Counts>(zero);
  const [chatter,setChatter]=useState<Counts>(zero);
  const [intervals,setIntervals]=useState<(number|null)[]>([null,null,null,null,null]);
  const [wheel,setWheel]=useState<Wheel>(emptyWheel);
  const [wheelFlash,setWheelFlash]=useState<'up'|'down'|''>('');
  const [log,setLog]=useState<{id:number;text:string;warn?:boolean}[]>([]);
  const [rate,setRate]=useState<{now:number|null;max:number|null}>({now:null,max:null});
  const [rateSource,setRateSource]=useState('');
  const [touchNotice,setTouchNotice]=useState(false);
  const [doubleClick,setDoubleClick]=useState('');
  const [cps,setCps]=useState<Cps>({state:'idle',result:null,clicks:0});

  const lastDown=useRef<(number|undefined)[]>([]);
  const lastTouch=useRef(-Infinity);
  const samples=useRef<number[]>([]);
  const lastMove=useRef(0);
  const trail=useRef<{x:number;y:number;t:number}[]>([]);
  const frame=useRef(0);
  const cpsRef=useRef<{state:Cps['state'];clicks:number;timer?:ReturnType<typeof setTimeout>}>({state:'idle',clicks:0});
  const logId=useRef(0);
  const analytics=useRef(false);
  const flashTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  // The double-click message reads the latest left-button interval without re-binding the listeners.
  const intervalsRef=useRef<number|null>(null);
  intervalsRef.current=intervals[0];

  const addLog=useCallback((text:string,warn=false)=>{
    setLog(list=>[{id:++logId.current,text,warn},...list].slice(0,12));
  },[]);

  const drawTrail=useCallback(()=>{
    frame.current=0;
    const c=canvas.current;if(!c)return;
    const ctx=c.getContext('2d');if(!ctx)return;
    const dpr=window.devicePixelRatio||1;
    const w=Math.round(c.clientWidth*dpr),h=Math.round(c.clientHeight*dpr);
    if(c.width!==w||c.height!==h){c.width=w;c.height=h}
    ctx.clearRect(0,0,w,h);
    const now=performance.now();
    trail.current=trail.current.filter(p=>now-p.t<700);
    const points=trail.current;
    ctx.lineCap='round';ctx.lineJoin='round';
    for(let i=1;i<points.length;i++){
      const age=(now-points[i].t)/700;
      ctx.strokeStyle=`rgba(224,55,76,${(1-age).toFixed(3)})`;
      ctx.lineWidth=3*dpr;
      ctx.beginPath();ctx.moveTo(points[i-1].x*dpr,points[i-1].y*dpr);ctx.lineTo(points[i].x*dpr,points[i].y*dpr);ctx.stroke();
    }
    if(points.length)frame.current=requestAnimationFrame(drawTrail);
  },[]);

  useEffect(()=>{
    const el=pad.current;if(!el)return;
    const isTouchEcho=()=>performance.now()-lastTouch.current<1000;
    const markStarted=()=>{if(!analytics.current){analytics.current=true;beginToolAnalytics('mouse-tester')('completed')}};

    const onDown=(e:MouseEvent)=>{
      if(isTouchEcho())return;
      e.preventDefault();el.focus({preventScroll:true});markStarted();
      const b=e.button;
      if(b<0||b>4)return;
      const gap=pressGap(lastDown.current[b],e.timeStamp);
      lastDown.current[b]=e.timeStamp;
      setPressed(list=>list.includes(b)?list:[...list,b]);
      setCounts(c=>{const next=[...c] as Counts;next[b]++;return next});
      setIntervals(list=>{const next=[...list];next[b]=gap.interval;return next});
      if(gap.chatter){
        setChatter(c=>{const next=[...c] as Counts;next[b]++;return next});
        addLog(`${buttonName(b)}: second press after ${Math.round(gap.interval!)} ms — possible unintended double-click`,true);
      }else addLog(`${buttonName(b)} down${gap.interval!==null&&gap.interval<1000?` (${Math.round(gap.interval)} ms after the last press)`:''}`);
      if(b===0){
        const state=cpsRef.current;
        if(state.state==='ready'){
          state.state='running';state.clicks=1;
          setCps({state:'running',result:null,clicks:1});
          state.timer=setTimeout(()=>{
            state.state='done';
            setCps({state:'done',clicks:state.clicks,result:clicksPerSecond(state.clicks,CPS_MS)});
          },CPS_MS);
        }else if(state.state==='running'){state.clicks++;setCps(s=>({...s,clicks:state.clicks}))}
      }
    };
    const onUp=(e:MouseEvent)=>{
      if(isTouchEcho())return;
      // Back/forward buttons: stop the browser from navigating where it allows this.
      if(e.button===3||e.button===4)e.preventDefault();
      setPressed(list=>list.filter(b=>b!==e.button));
      if(e.button>=0&&e.button<=4&&el.contains(e.target as Node))addLog(`${buttonName(e.button)} up`);
    };
    const onWindowUp=(e:MouseEvent)=>{if(!el.contains(e.target as Node))setPressed(list=>list.filter(b=>b!==e.button))};
    const prevent=(e:Event)=>e.preventDefault();
    const onDbl=(e:MouseEvent)=>{
      if(e.button!==0)return;
      const ms=intervalsRef.current;
      setDoubleClick(`Your system registered a double-click${ms!==null?` (${Math.round(ms)} ms between the clicks)`:''}.`);
    };
    const onWheel=(e:WheelEvent)=>{
      e.preventDefault();markStarted();
      const unit=wheelMode(e.deltaMode);
      const parts:string[]=[];
      setWheel(w=>{
        const next={...w};
        if(e.deltaY<0)next.up++;else if(e.deltaY>0)next.down++;
        if(e.deltaX<0)next.left++;else if(e.deltaX>0)next.right++;
        next.last=[e.deltaY?`${e.deltaY>0?'down':'up'} ${Math.abs(Math.round(e.deltaY*100)/100)}`:'',e.deltaX?`${e.deltaX>0?'right':'left'} ${Math.abs(Math.round(e.deltaX*100)/100)}`:''].filter(Boolean).join(', ')+' '+unit;
        return next;
      });
      if(e.deltaY)parts.push(e.deltaY<0?'up':'down');
      if(e.deltaX)parts.push(e.deltaX<0?'left':'right');
      if(e.deltaY){setWheelFlash(e.deltaY<0?'up':'down');clearTimeout(flashTimer.current);flashTimer.current=setTimeout(()=>setWheelFlash(''),180)}
      if(parts.length)addLog('Wheel '+parts.join(' and '));
    };
    const onPointerDown=(e:PointerEvent)=>{if(e.pointerType!=='mouse'){lastTouch.current=performance.now();setTouchNotice(true)}};
    const onMove=(e:PointerEvent)=>{
      if(e.pointerType!=='mouse')return;
      const rect=el.getBoundingClientRect();
      trail.current.push({x:e.clientX-rect.left,y:e.clientY-rect.top,t:performance.now()});
      if(trail.current.length>400)trail.current.splice(0,trail.current.length-400);
      if(!frame.current)frame.current=requestAnimationFrame(drawTrail);
      if(!raw){
        const events=typeof e.getCoalescedEvents==='function'?e.getCoalescedEvents():[];
        if(events.length)for(const ev of events)samples.current.push(ev.timeStamp);
        else samples.current.push(e.timeStamp);
      }
      lastMove.current=performance.now();
      // Keep pressed buttons in step with the hardware state (a release outside the window is otherwise missed).
      setPressed(list=>{const live=list.filter(b=>e.buttons&[1,4,2,8,16][b]);return live.length===list.length?list:live});
    };
    const onRaw=(e:Event)=>{const p=e as PointerEvent;if(p.pointerType==='mouse'){samples.current.push(p.timeStamp);lastMove.current=performance.now()}};
    const raw='onpointerrawupdate' in window;
    setRateSource(raw?'raw pointer updates':typeof PointerEvent!=='undefined'&&'getCoalescedEvents' in PointerEvent.prototype?'coalesced pointer events':'pointer events (limited to the screen refresh rate)');

    el.addEventListener('mousedown',onDown);
    el.addEventListener('mouseup',onUp);
    el.addEventListener('contextmenu',prevent);
    el.addEventListener('auxclick',prevent);
    el.addEventListener('dblclick',onDbl);
    el.addEventListener('wheel',onWheel,{passive:false});
    el.addEventListener('pointerdown',onPointerDown);
    el.addEventListener('pointermove',onMove);
    if(raw)el.addEventListener('pointerrawupdate',onRaw);
    window.addEventListener('mouseup',onWindowUp);
    const timer=setInterval(()=>{
      const now=performance.now();
      samples.current=samples.current.filter(t=>now-t<1500);
      if(now-lastMove.current>600){setRate(r=>r.now===null?r:{...r,now:null});return}
      const hz=reportRate(samples.current,now);
      if(hz!==null)setRate(r=>({now:hz,max:Math.max(r.max??0,hz)}));
    },250);
    return ()=>{
      el.removeEventListener('mousedown',onDown);el.removeEventListener('mouseup',onUp);el.removeEventListener('contextmenu',prevent);
      el.removeEventListener('auxclick',prevent);el.removeEventListener('dblclick',onDbl);el.removeEventListener('wheel',onWheel);
      el.removeEventListener('pointerdown',onPointerDown);el.removeEventListener('pointermove',onMove);
      if(raw)el.removeEventListener('pointerrawupdate',onRaw);
      window.removeEventListener('mouseup',onWindowUp);
      clearInterval(timer);cancelAnimationFrame(frame.current);frame.current=0;
      clearTimeout(cpsRef.current.timer);clearTimeout(flashTimer.current);
    };
  },[addLog,drawTrail]);

  function reset(){
    clearTimeout(cpsRef.current.timer);cpsRef.current={state:'idle',clicks:0};
    lastDown.current=[];samples.current=[];trail.current=[];
    setPressed([]);setCounts(zero());setChatter(zero());setIntervals([null,null,null,null,null]);setWheel(emptyWheel);
    setLog([]);setRate({now:null,max:null});setDoubleClick('');setCps({state:'idle',result:null,clicks:0});setTouchNotice(false);
  }
  function startCps(){
    clearTimeout(cpsRef.current.timer);
    cpsRef.current={state:'ready',clicks:0};
    setCps({state:'ready',result:null,clicks:0});
    pad.current?.focus({preventScroll:true});
  }

  const tested=counts.map(c=>c>0);
  const totalChatter=chatter.reduce((a,b)=>a+b,0);
  const common=rate.max?nearestPollingRate(rate.max):null;
  const part=(id:number)=>({'data-pressed':pressed.includes(id),'data-tested':tested[id]});

  return <div className={styles.splitWide}>
    <div className={styles.stack}>
      <div ref={pad} className={css.pad} tabIndex={0} role="application" aria-label="Mouse test area. Click, scroll and move your mouse here." aria-describedby="mouse-pad-help"
        data-active={pressed.length>0} data-testid="mouse-pad">
        <canvas ref={canvas} className={css.trail} aria-hidden="true"/>
        <div className={css.padInner}>
          <svg className={css.mouse} viewBox="0 0 120 190" aria-hidden="true">
            <path className={css.body} d="M10 70 Q10 180 60 182 Q110 180 110 70 Z"/>
            <path className={css.part} {...part(0)} d="M10 72 Q8 12 57 8 L57 72 Z"/>
            <path className={css.part} {...part(2)} d="M110 72 Q112 12 63 8 L63 72 Z"/>
            <rect className={css.part} {...part(1)} x="52" y="24" width="16" height="32" rx="8"/>
            <path className={css.wheelArrow} data-active={wheelFlash==='up'} d="M60 12 L66 19 L54 19 Z"/>
            <path className={css.wheelArrow} data-active={wheelFlash==='down'} d="M60 66 L66 59 L54 59 Z"/>
            <rect className={css.part} {...part(4)} x="3" y="88" width="9" height="20" rx="3"/>
            <rect className={css.part} {...part(3)} x="3" y="112" width="9" height="20" rx="3"/>
          </svg>
          <p id="mouse-pad-help">Press each button, roll the wheel and move the pointer inside this box.</p>
          {cps.state==='ready'&&<p><strong>Click the left button as fast as you can. The 5-second timer starts with your first click.</strong></p>}
          {cps.state==='running'&&<p><strong>{cps.clicks} clicks…</strong></p>}
        </div>
      </div>
      {touchNotice&&<p className={styles.notice} role="status">A touch or pen was detected. This tester checks mouse buttons, the scroll wheel and mouse movement; touch gestures are not mouse buttons.</p>}
      <div className={styles.row}>
        <button type="button" className={'btn btn-primary '+styles.button} onClick={startCps} disabled={cps.state==='running'} data-testid="mouse-cps-start"><MousePointerClick size={16} aria-hidden="true"/>{cps.state==='done'?'Run the click test again':'Start 5-second click test'}</button>
        <button type="button" className={'btn btn-outline '+styles.button} onClick={reset}><RotateCcw size={16} aria-hidden="true"/>Reset</button>
      </div>
      {cps.state==='done'&&cps.result!==null&&<div className={styles.result} aria-live="polite" data-testid="mouse-cps-result">
        <span className={styles.resultLabel}>Clicks per second</span>
        <span className={styles.resultValue}>{cps.result}</span>
        <p className={styles.explain}>{cps.clicks} left clicks in 5 seconds.</p>
      </div>}
    </div>

    <div className={styles.stack}>
      <section className={styles.panel+' '+styles.stack} aria-labelledby="mouse-buttons-heading">
        <h2 className={styles.heading} id="mouse-buttons-heading">Buttons</h2>
        <table className={css.table} data-testid="mouse-buttons">
          <thead><tr><th scope="col">Button</th><th scope="col">Presses</th><th scope="col">Last gap</th><th scope="col">Too fast</th></tr></thead>
          <tbody>{MOUSE_BUTTONS.map(b=><tr key={b.id} data-pressed={pressed.includes(b.id)}>
            <td><span className={css.dot} data-on={pressed.includes(b.id)} data-tested={tested[b.id]&&!pressed.includes(b.id)} aria-hidden="true"/>{b.name}{pressed.includes(b.id)?<span className={styles.srOnly}> (pressed)</span>:''}</td>
            <td>{counts[b.id]}</td>
            <td>{intervals[b.id]===null?'—':`${Math.round(intervals[b.id]!)} ms`}</td>
            <td className={chatter[b.id]?css.warn:undefined}>{chatter[b.id]}</td>
          </tr>)}</tbody>
        </table>
        <div aria-live="polite">
          {totalChatter>0?<p className={styles.error}>{totalChatter} press{totalChatter===1?'':'es'} arrived less than {CHATTER_MS} ms after the previous press of the same button. If you clicked once each time, the switch may be wearing out (“double-click” fault).</p>
            :counts.some(Boolean)?<p className={styles.small}>“Too fast” counts presses that came less than {CHATTER_MS} ms after the previous one; people rarely click that fast on purpose.</p>:null}
          {doubleClick&&<p className={styles.success}>{doubleClick}</p>}
        </div>
      </section>
      <section className={styles.panel+' '+styles.stack} aria-labelledby="mouse-wheel-heading">
        <h2 className={styles.heading} id="mouse-wheel-heading">Scroll wheel and movement</h2>
        <dl className={styles.stats} data-testid="mouse-wheel">
          <div className={styles.stat}><dt>Wheel up</dt><dd>{wheel.up}</dd></div>
          <div className={styles.stat}><dt>Wheel down</dt><dd>{wheel.down}</dd></div>
          <div className={styles.stat}><dt>Tilt left / right</dt><dd>{wheel.left} / {wheel.right}</dd></div>
          <div className={styles.stat}><dt>Report rate (estimate)</dt><dd data-testid="mouse-rate">{rate.now??rate.max??'—'}{(rate.now??rate.max)?' Hz':''}</dd></div>
        </dl>
        <p className={styles.small}>Last wheel step: {wheel.last}. Report rate is estimated from {rateSource||'pointer events'}{rate.max?`; highest seen ${rate.max} Hz${common?` (close to a ${common} Hz polling rate)`:''}`:''}. Move the mouse quickly in circles for a stable reading; browsers can cap the rate, so the hardware may be faster.</p>
      </section>
      <section className={styles.panel+' '+styles.stack} aria-labelledby="mouse-log-heading">
        <h2 className={styles.heading} id="mouse-log-heading">Event log</h2>
        {log.length?<ul className={css.log}>{log.map(item=><li key={item.id} data-warn={!!item.warn}>{item.text}</li>)}</ul>:<p className={styles.muted}>Events appear here as you use the mouse in the test area.</p>}
        <p className={styles.small}>The context menu and middle-click scrolling are turned off inside the test area only. Some browsers still go back or forward when you press the side buttons.</p>
      </section>
    </div>
  </div>;
}
