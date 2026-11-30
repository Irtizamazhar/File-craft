'use client';
import {useCallback,useEffect,useRef,useState,type ChangeEvent} from 'react';
import {BellRing,Pause,Play,Plus,RotateCcw,Square,Volume2} from 'lucide-react';
import {addTime,describeDuration,formatRemaining,parseDuration} from '@/lib/new-tools/online-timer';
import {beginToolAnalytics} from '@/lib/analytics';
import styles from '@/components/everyday-tools/tools.module.css';
import own from './timer.module.css';

type Phase='idle'|'running'|'paused'|'done';
type Fields={hours:string;minutes:string;seconds:string};
const PRESETS=[1,5,10,15,25,30,60];
const RING=2*Math.PI*54;
/** The alarm stops by itself after five minutes if nobody is there to stop it. */
const ALARM_LIMIT_MS=5*60_000;

type AudioWindow=Window & {webkitAudioContext?:typeof AudioContext};

export default function OnlineTimer(){
  const [fields,setFields]=useState<Fields>({hours:'0',minutes:'5',seconds:'0'});
  const [phase,setPhase]=useState<Phase>('idle');
  const [total,setTotal]=useState(0);
  const [remaining,setRemaining]=useState(0);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [sound,setSound]=useState(true);
  const [volume,setVolume]=useState(70);
  const [notify,setNotify]=useState(false);
  const [ringing,setRinging]=useState(false);
  const [status,setStatus]=useState('');

  const endAt=useRef(0);
  const left=useRef(0);
  const finishTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const audio=useRef<AudioContext|null>(null);
  const alarmLoop=useRef<ReturnType<typeof setInterval>|undefined>(undefined);
  const alarmStop=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const measure=useRef<((outcome:'completed'|'failed')=>void)|null>(null);
  const title=useRef('');
  const totalRef=useRef(0);
  totalRef.current=total;
  const settings=useRef({sound,volume,notify});
  settings.current={sound,volume,notify};

  /** Creates or resumes the audio context. Browsers only allow this from a click or key press. */
  const ensureAudio=useCallback(()=>{
    try{
      if(!audio.current){
        const Context=window.AudioContext??(window as AudioWindow).webkitAudioContext;
        if(Context)audio.current=new Context();
      }
      void audio.current?.resume().catch(()=>{});
    }catch{audio.current=null}
  },[]);

  /** Three short beeps at the chosen volume. */
  const beep=useCallback(()=>{
    const context=audio.current;
    if(!context)return;
    try{
      const start=context.currentTime+0.02;
      const level=Math.max(0.0001,settings.current.volume/100*0.35);
      for(let i=0;i<3;i++){
        const at=start+i*0.22;
        const oscillator=context.createOscillator(),gain=context.createGain();
        oscillator.type='square';oscillator.frequency.value=880;
        gain.gain.setValueAtTime(0.0001,at);
        gain.gain.exponentialRampToValueAtTime(level,at+0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001,at+0.16);
        oscillator.connect(gain).connect(context.destination);
        oscillator.start(at);oscillator.stop(at+0.18);
      }
    }catch{/* audio output unavailable: the visual alert remains */}
  },[]);

  const stopAlarm=useCallback(()=>{
    clearInterval(alarmLoop.current);clearTimeout(alarmStop.current);
    alarmLoop.current=undefined;
    setRinging(false);
  },[]);

  const startAlarm=useCallback(()=>{
    stopAlarm();
    setRinging(true);
    if(settings.current.sound&&audio.current){
      beep();
      alarmLoop.current=setInterval(beep,1200);
    }
    alarmStop.current=setTimeout(()=>{clearInterval(alarmLoop.current);alarmLoop.current=undefined;setRinging(false)},ALARM_LIMIT_MS);
  },[beep,stopAlarm]);

  const finish=useCallback(()=>{
    clearTimeout(finishTimer.current);
    left.current=0;
    setRemaining(0);
    setPhase('done');
    setStatus('Time is up!');
    startAlarm();
    measure.current?.('completed');measure.current=null;
    if(settings.current.notify&&'Notification' in window&&Notification.permission==='granted'){
      try{new Notification('Time is up',{body:'Your '+describeDuration(totalRef.current)+' timer has finished.',tag:'editgoo-timer'})}catch{/* some mobile browsers only allow service-worker notifications */}
    }
  },[startAlarm]);

  /** One timeout at the exact end time (not a counting interval), so the alarm is on time in background tabs. */
  const schedule=useCallback((ms:number)=>{
    clearTimeout(finishTimer.current);
    endAt.current=Date.now()+ms;
    finishTimer.current=setTimeout(function check(){
      const rest=endAt.current-Date.now();
      if(rest<=0)finish();
      else finishTimer.current=setTimeout(check,rest);
    },ms);
  },[finish]);

  // Display refresh while running. The remaining time is always worked out from the end time.
  useEffect(()=>{
    if(phase!=='running')return;
    const tick=()=>{const rest=endAt.current-Date.now();if(rest<=0)finish();else setRemaining(rest)};
    tick();
    const id=setInterval(tick,200);
    document.addEventListener('visibilitychange',tick);
    return ()=>{clearInterval(id);document.removeEventListener('visibilitychange',tick)};
  },[phase,finish]);

  // Remaining time in the tab title while a timer is set; the page title comes back afterwards.
  useEffect(()=>{if(!title.current)title.current=document.title},[]);
  useEffect(()=>{
    if(!title.current)return;
    if(phase==='running')document.title=formatRemaining(remaining)+' · Online Timer';
    else if(phase==='paused')document.title=formatRemaining(remaining)+' (paused) · Online Timer';
    else if(phase==='done')document.title='Time is up! · Online Timer';
    else document.title=title.current;
  },[phase,remaining]);
  useEffect(()=>()=>{
    clearTimeout(finishTimer.current);clearInterval(alarmLoop.current);clearTimeout(alarmStop.current);
    if(title.current)document.title=title.current;
    void audio.current?.close().catch(()=>{});
  },[]);

  function start(ms:number){
    ensureAudio();
    stopAlarm();
    setError('');
    setTotal(ms);setRemaining(ms);left.current=ms;
    schedule(ms);
    setPhase('running');
    setStatus('Timer started for '+describeDuration(ms)+'.');
    measure.current=beginToolAnalytics('online-timer');
  }
  function startFromFields(next=fields){
    const check=parseDuration(next.hours,next.minutes,next.seconds);
    if(!check.ok){setError(check.error);return}
    start(check.ms);
  }
  function pause(){
    clearTimeout(finishTimer.current);
    left.current=Math.max(0,endAt.current-Date.now());
    setRemaining(left.current);
    setPhase('paused');
    setStatus('Paused with '+describeDuration(left.current)+' left.');
  }
  function resume(){
    ensureAudio();
    schedule(left.current);
    setPhase('running');
    setStatus('Timer resumed.');
  }
  function addMinute(){
    const current=phase==='running'?Math.max(0,endAt.current-Date.now()):left.current;
    const next=addTime(current,60_000);
    left.current=next;
    setTotal(t=>Math.max(t+(next-current),next));
    setRemaining(next);
    if(phase==='running')schedule(next);
    setStatus('One minute added.');
  }
  function reset(){
    clearTimeout(finishTimer.current);
    stopAlarm();
    setPhase('idle');setRemaining(0);setTotal(0);left.current=0;
    setStatus('Timer reset.');
    measure.current=null;
  }
  function preset(minutes:number){
    const next={hours:String(Math.floor(minutes/60)),minutes:String(minutes%60),seconds:'0'};
    setFields(next);
    startFromFields(next);
  }
  async function toggleNotify(checked:boolean){
    setNotice('');
    if(!checked){setNotify(false);return}
    if(!('Notification' in window)){setNotice('This browser does not support notifications. The sound and the on-page alert still work.');return}
    if(Notification.permission==='granted'){setNotify(true);return}
    if(Notification.permission==='denied'){setNotice('Notifications are blocked for this site. Allow them in your browser’s site settings to use this option.');return}
    try{
      const permission=await Notification.requestPermission();
      if(permission==='granted')setNotify(true);
      else setNotice('Notifications were not allowed, so the timer will use the sound and on-page alert only.');
    }catch{setNotice('This browser could not turn on notifications.')}
  }

  // Space starts, pauses or resumes, and stops the alarm, unless focus is on a form field or button.
  const keyAction=useRef<()=>void>(()=>{});
  keyAction.current=()=>{
    if(ringing){stopAlarm();return}
    if(phase==='running')pause();
    else if(phase==='paused')resume();
    else startFromFields();
  };
  useEffect(()=>{
    function onKey(event:KeyboardEvent){
      if(event.code!=='Space'||event.repeat||event.ctrlKey||event.metaKey||event.altKey)return;
      const target=event.target as HTMLElement|null;
      if(target?.closest('input,textarea,select,button,a,[contenteditable="true"]'))return;
      event.preventDefault();
      keyAction.current();
    }
    document.addEventListener('keydown',onKey);
    return ()=>document.removeEventListener('keydown',onKey);
  },[]);

  const shown=phase==='idle'?(()=>{const c=parseDuration(fields.hours,fields.minutes,fields.seconds);return c.ok?c.ms:0})():remaining;
  const fraction=phase==='idle'?1:total>0?Math.max(0,Math.min(1,remaining/total)):0;
  const editing=phase==='idle';
  const setField=(key:keyof Fields)=>(event:ChangeEvent<HTMLInputElement>)=>{setFields(f=>({...f,[key]:event.target.value.replace(/[^\d]/g,'').slice(0,3)}));setError('')};

  return <div className={styles.splitWide}>
    <div className={styles.panel+' '+styles.stack+(phase==='done'?' '+own.done:'')}>
      <div className={own.clock}>
        <div className={own.ring+(ringing?' '+own.alarm:'')}>
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle className={own.track} cx="60" cy="60" r="54"/>
            <circle className={own.progress} cx="60" cy="60" r="54" strokeDasharray={RING} strokeDashoffset={RING*(1-fraction)}/>
          </svg>
          <div className={own.time}>
            <span className={own.digits} role="timer" aria-label={'Time remaining: '+describeDuration(Math.ceil(shown/1000)*1000)} data-testid="timer-display">{formatRemaining(shown)}</span>
            <span className={own.state}>{phase==='running'?'Running':phase==='paused'?'Paused':phase==='done'?'Time is up':'Ready'}</span>
          </div>
        </div>
      </div>
      <p className={styles.srOnly} role="status" aria-live="polite">{status}</p>
      {phase==='done'&&<p className={styles.success} role="alert">Time is up! Your {describeDuration(total)} timer has finished.{ringing&&sound?' The alarm is sounding.':''}</p>}
      <div className={own.controls}>
        {phase==='idle'&&<button type="button" className={'btn btn-primary '+styles.button} onClick={()=>startFromFields()}><Play size={17} aria-hidden="true"/>Start</button>}
        {phase==='running'&&<button type="button" className={'btn btn-primary '+styles.button} onClick={pause}><Pause size={17} aria-hidden="true"/>Pause</button>}
        {phase==='paused'&&<button type="button" className={'btn btn-primary '+styles.button} onClick={resume}><Play size={17} aria-hidden="true"/>Resume</button>}
        {ringing&&<button type="button" className={'btn btn-primary '+styles.button} onClick={stopAlarm}><Square size={16} aria-hidden="true"/>Stop alarm</button>}
        {phase==='done'&&<button type="button" className={'btn btn-outline '+styles.button} onClick={()=>start(total)}><RotateCcw size={17} aria-hidden="true"/>Restart {describeDuration(total)}</button>}
        {(phase==='running'||phase==='paused')&&<button type="button" className={'btn btn-outline '+styles.button} onClick={addMinute} aria-label="Add one minute"><Plus size={17} aria-hidden="true"/>1 min</button>}
        {phase!=='idle'&&<button type="button" className={'btn btn-outline '+styles.button} onClick={reset}><RotateCcw size={17} aria-hidden="true"/>Reset</button>}
      </div>
      <p className={styles.small} style={{textAlign:'center'}}>Press <kbd className={own.kbd}>Space</kbd> to start, pause or resume, and to stop the alarm.</p>
    </div>
    <div className={styles.panel+' '+styles.stack}>
      <h2 className={styles.heading}>Set the timer</h2>
      <fieldset className={styles.stack} style={{border:0,padding:0,margin:0}} disabled={!editing}>
        <legend className={styles.srOnly}>Timer length</legend>
        <div className={own.inputs}>
          {(['hours','minutes','seconds'] as const).map(key=><label className={styles.field} key={key}>
            <span>{key[0].toUpperCase()+key.slice(1)}</span>
            <input className={styles.input} inputMode="numeric" autoComplete="off" value={fields[key]} aria-invalid={!!error} onChange={setField(key)}
              onKeyDown={event=>{if(event.key==='Enter')startFromFields()}} data-testid={'timer-'+key}/>
          </label>)}
        </div>
      </fieldset>
      {error&&<p className={styles.error} role="alert">{error}</p>}
      {!editing&&<p className={styles.small}>Reset the timer to change its length.</p>}
      <div className={styles.stack} style={{gap:8}}>
        <span className={styles.label}>Quick start</span>
        <div className={own.presets}>
          {PRESETS.map(m=><button type="button" className={styles.choice} key={m} onClick={()=>preset(m)} disabled={phase==='running'||phase==='paused'}>{m<60?m+' min':m/60+' hour'}</button>)}
        </div>
      </div>
      <h2 className={styles.heading}>Alarm</h2>
      <label className={styles.check}><input type="checkbox" checked={sound} onChange={event=>{setSound(event.target.checked);if(!event.target.checked)stopAlarm()}}/>Play a sound when time is up</label>
      <label className={styles.field}>
        <span><Volume2 size={15} aria-hidden="true"/> Volume: {volume}%</span>
        <div className={styles.inline}>
          <input type="range" className={styles.range} min={5} max={100} step={5} value={volume} disabled={!sound} onChange={event=>setVolume(Number(event.target.value))}/>
          <button type="button" className={'btn btn-outline '+styles.buttonSmall} disabled={!sound||ringing} onClick={()=>{ensureAudio();setTimeout(beep,60)}}>Test</button>
        </div>
      </label>
      <label className={styles.check}><input type="checkbox" checked={notify} onChange={event=>void toggleNotify(event.target.checked)}/><BellRing size={16} aria-hidden="true"/>Also show a browser notification</label>
      {notice&&<p className={styles.notice} role="status">{notice}</p>}
      <p className={styles.small}>Keep this tab open: closing it stops the timer. The alarm repeats until you stop it, for up to five minutes.</p>
    </div>
  </div>;
}
