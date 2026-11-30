'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Copy,Download,Eraser,Play,Square} from 'lucide-react';
import {MAX_AUDIO_MS,MORSE,PROSIGNS,looksLikeMorse,morseSchedule,morseToText,normaliseMorse,renderWav,textToMorse,type Schedule} from '@/lib/new-tools/morse-code-translator';
import {beginToolAnalytics} from '@/lib/analytics';
import {downloadBlob,useCopy} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import own from './morse.module.css';

type Mode='auto'|'toMorse'|'toText';
const MAX_INPUT=20_000;
const LETTERS=Object.entries(MORSE);

type AudioWindow=Window & {webkitAudioContext?:typeof AudioContext};

export default function MorseTranslator(){
  const [input,setInput]=useState('');
  const [mode,setMode]=useState<Mode>('auto');
  const [speed,setSpeed]=useState(18);
  const [farnsworth,setFarnsworth]=useState(false);
  const [effective,setEffective]=useState(10);
  const [frequency,setFrequency]=useState(600);
  const [playing,setPlaying]=useState(false);
  const [lit,setLit]=useState(false);
  const [letter,setLetter]=useState(0);
  const [error,setError]=useState('');
  const [reducedMotion,setReducedMotion]=useState(false);
  const {label,copy}=useCopy('Copy result');
  const audio=useRef<AudioContext|null>(null);
  const frame=useRef(0);

  const direction:Exclude<Mode,'auto'>=mode==='auto'?(looksLikeMorse(input)?'toText':'toMorse'):mode;
  const translation=useMemo(()=>direction==='toMorse'?textToMorse(input):morseToText(input),[input,direction]);
  const morse=direction==='toMorse'?translation.output:normaliseMorse(input).trim();
  const effectiveSpeed=farnsworth?Math.min(effective,speed):speed;
  const schedule:Schedule=useMemo(()=>morseSchedule(morse,speed,effectiveSpeed),[morse,speed,effectiveSpeed]);
  const tooLong=schedule.total>MAX_AUDIO_MS;
  const letters=useMemo(()=>normaliseMorse(morse).trim().split(/\s*[/|]\s*|\s*\n\s*|\s+/).filter(Boolean),[morse]);

  useEffect(()=>{
    const query=window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(query.matches);
    const change=()=>setReducedMotion(query.matches);
    query.addEventListener('change',change);
    return ()=>query.removeEventListener('change',change);
  },[]);
  useEffect(()=>()=>{cancelAnimationFrame(frame.current);void audio.current?.close().catch(()=>{})},[]);
  // Changing the message or the timing stops playback so sound and light never disagree with the text.
  useEffect(()=>{stop()},[morse,speed,effectiveSpeed,frequency]);// eslint-disable-line react-hooks/exhaustive-deps

  function stop(){
    cancelAnimationFrame(frame.current);
    const context=audio.current;audio.current=null;
    if(context)void context.close().catch(()=>{});
    setPlaying(false);setLit(false);setLetter(0);
  }

  async function play(){
    setError('');
    if(!schedule.tones.length){setError('There is no Morse code to play yet.');return}
    if(tooLong){setError('This message would play for more than 10 minutes. Shorten it to play or download it.');return}
    stop();
    const Context=window.AudioContext??(window as AudioWindow).webkitAudioContext;
    if(!Context){setError('Your browser cannot play generated sound (Web Audio is not available).');return}
    const done=beginToolAnalytics('morse-code-translator');
    try{
      const context=new Context();
      audio.current=context;
      if(context.state==='suspended')await context.resume();
      const gain=context.createGain();
      gain.gain.value=0;
      const oscillator=context.createOscillator();
      oscillator.type='sine';oscillator.frequency.value=frequency;
      oscillator.connect(gain).connect(context.destination);
      const start=context.currentTime+0.08,ramp=0.005;
      for(const tone of schedule.tones){
        const t0=start+tone.start/1000,t1=t0+tone.duration/1000;
        gain.gain.setValueAtTime(0,t0);
        gain.gain.linearRampToValueAtTime(0.5,t0+ramp);
        gain.gain.setValueAtTime(0.5,Math.max(t0+ramp,t1-ramp));
        gain.gain.linearRampToValueAtTime(0,t1);
      }
      const end=start+schedule.total/1000;
      oscillator.start(start);oscillator.stop(end+0.05);
      setPlaying(true);
      let index=0;
      const tick=()=>{
        if(audio.current!==context)return;
        const now=(context.currentTime-start)*1000;
        while(index<schedule.tones.length&&now>schedule.tones[index].start+schedule.tones[index].duration)index++;
        const tone=schedule.tones[index];
        const on=!!tone&&now>=tone.start;
        setLit(on);
        if(tone)setLetter(tone.letter);
        if(now>schedule.total+60){stop();done('completed');return}
        frame.current=requestAnimationFrame(tick);
      };
      frame.current=requestAnimationFrame(tick);
    }catch{
      stop();done('failed');
      setError('The sound could not be started. Check that your browser allows audio on this page.');
    }
  }

  function saveWav(){
    setError('');
    const done=beginToolAnalytics('morse-code-translator');
    try{
      const wav=renderWav(schedule,frequency);
      downloadBlob(new Blob([wav],{type:'audio/wav'}),'morse-code.wav');
      done('completed');
    }catch(e){done('failed');setError(e instanceof Error?e.message:'The audio file could not be created.')}
  }

  const seconds=schedule.total/1000;
  return <div className={styles.stack}>
    <div className={styles.choices} role="group" aria-label="Translation direction">
      {([['auto','Detect automatically'],['toMorse','Text → Morse'],['toText','Morse → Text']] as const).map(([id,name])=>
        <button key={id} type="button" className={styles.choice} aria-pressed={mode===id} onClick={()=>setMode(id)}>{name}</button>)}
    </div>
    <div className={styles.split}>
      <div className={styles.panel+' '+styles.stack}>
        <label className={styles.field}>
          <span>{direction==='toMorse'?'Text':'Morse code'}{mode==='auto'&&<span className={own.detected}> (detected)</span>}</span>
          <textarea className={styles.textarea+' '+own.box+(direction==='toText'?' '+own.mono:'')} value={input} maxLength={MAX_INPUT} spellCheck={direction==='toMorse'}
            placeholder="Type text such as SOS, or paste Morse such as ... --- ..." onChange={event=>setInput(event.target.value)}/>
        </label>
        <div className={styles.row}>
          <button type="button" className={'btn btn-outline '+styles.button} disabled={!input} onClick={()=>setInput('')}><Eraser size={17} aria-hidden="true"/>Clear</button>
          <button type="button" className={styles.linkButton} onClick={()=>{setMode('auto');setInput('Hello world')}}>Text example</button>
          <button type="button" className={styles.linkButton} onClick={()=>{setMode('auto');setInput('.... . .-.. .-.. --- / .-- --- .-. .-.. -..')}}>Morse example</button>
        </div>
        <p className={styles.small}>Morse input: use . and - (• and – also work). Separate letters with a space and words with / or three spaces.</p>
      </div>
      <div className={styles.panel+' '+styles.stack}>
        <label className={styles.field}>
          <span>{direction==='toMorse'?'Morse code':'Text'}</span>
          <textarea className={styles.textarea+' '+own.box+(direction==='toMorse'?' '+own.mono:'')} value={translation.output} readOnly data-testid="morse-output" placeholder="The translation appears here as you type."/>
        </label>
        {translation.unknown.length>0&&<p className={styles.notice} role="status" data-testid="morse-unknown">
          {direction==='toMorse'
            ?`No Morse code for: ${[...new Set(translation.unknown.map(u=>u.char))].map(c=>'“'+c+'”').join(', ')}. ${translation.unknown.length===1?'It was':'They were'} left out of the translation.`
            :`Not recognised: ${translation.unknown.slice(0,8).map(u=>`“${u.char}” (letter ${u.position})`).join(', ')}${translation.unknown.length>8?' and more':''}. Shown as � in the text.`}
        </p>}
        <div className={styles.row}>
          <button type="button" className={'btn btn-primary '+styles.button} disabled={!translation.output} onClick={()=>void copy(translation.output)}><Copy size={17} aria-hidden="true"/>{label}</button>
        </div>
      </div>
    </div>

    <section className={styles.panel+' '+styles.stack} aria-labelledby="morse-sound">
      <h2 className={styles.heading} id="morse-sound">Listen and download</h2>
      <div className={own.player}>
        {/* With reduced motion the light stays on while playing instead of flashing with each tone. */}
        <div className={own.light+(playing&&reducedMotion?' '+own.steady:lit?' '+own.on:'')} aria-hidden="true" data-testid="morse-light"/>
        <div className={styles.stack}>
          <p className={styles.muted} aria-live="polite">
            {playing?`Playing letter ${letter} of ${letters.length}`:schedule.tones.length?`${letters.length} letter${letters.length===1?'':'s'}, about ${seconds<60?seconds.toFixed(1)+' seconds':(seconds/60).toFixed(1)+' minutes'}`:'Enter a message to hear it.'}
          </p>
          {playing&&letters.length>0&&<p className={own.current}><span className={own.mono}>{letters[letter-1]??''}</span></p>}
        </div>
      </div>
      <div className={styles.fields}>
        <label className={styles.field}><span>Speed (words per minute): {speed}</span>
          <input type="range" className={styles.range} min={5} max={40} value={speed} onChange={event=>setSpeed(Number(event.target.value))}/>
        </label>
        <label className={styles.field}><span>Tone: {frequency} Hz</span>
          <input type="range" className={styles.range} min={300} max={1000} step={10} value={frequency} onChange={event=>setFrequency(Number(event.target.value))}/>
        </label>
      </div>
      <label className={styles.check}><input type="checkbox" checked={farnsworth} onChange={event=>setFarnsworth(event.target.checked)}/>Farnsworth spacing (letters at full speed, longer gaps)</label>
      {farnsworth&&<label className={styles.field}><span>Overall speed (words per minute): {effectiveSpeed}</span>
        <input type="range" className={styles.range} min={5} max={speed} value={Math.min(effective,speed)} onChange={event=>setEffective(Number(event.target.value))}/>
      </label>}
      <div className={styles.row}>
        {playing
          ?<button type="button" className={'btn btn-primary '+styles.button} onClick={stop}><Square size={17} aria-hidden="true"/>Stop</button>
          :<button type="button" className={'btn btn-primary '+styles.button} disabled={!schedule.tones.length} onClick={()=>void play()}><Play size={17} aria-hidden="true"/>Play sound</button>}
        <button type="button" className={'btn btn-outline '+styles.button} disabled={!schedule.tones.length||tooLong} onClick={saveWav}><Download size={17} aria-hidden="true"/>Download WAV</button>
      </div>
      {error&&<p className={styles.error} role="alert">{error}</p>}
    </section>

    <details className={styles.panel+' '+own.details}>
      <summary>Morse code chart and prosigns</summary>
      <div className={own.chart}>
        {LETTERS.map(([char,code])=><div key={char} className={own.cell}><strong>{char}</strong><span className={own.mono}>{code}</span></div>)}
      </div>
      <h3 className={styles.heading}>Prosigns</h3>
      <ul className={own.prosigns}>{PROSIGNS.map(p=><li key={p.name}><strong>{p.name}</strong> <span className={own.mono}>{p.code}</span> — {p.meaning}</li>)}</ul>
    </details>
  </div>;
}
