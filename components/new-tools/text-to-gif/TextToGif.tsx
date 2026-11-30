'use client';
/* eslint-disable @next/next/no-img-element -- the result is a local blob: URL, which next/image cannot optimise. */
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Download,Pause,Play,X} from 'lucide-react';
import {EFFECTS,MAX_FRAMES,SIZE_PRESETS,clampSide,framePlan,frameState,type Effect} from '@/lib/new-tools/text-to-gif';
import {formatBytes} from '@/lib/everyday-tools/image-files';
import {isHexColor} from '@/lib/everyday-tools/qr-payload';
import {beginToolAnalytics} from '@/lib/analytics';
import {downloadBlob,useObjectUrls} from '@/components/everyday-tools/client-utils';
import {GifBuilder} from '@/components/everyday-tools/media-client';
import styles from '@/components/everyday-tools/tools.module.css';
import local from './gif.module.css';

const MAX_TEXT=200;
const MAX_LINES=6;
const FONTS:[string,string][]=[
  ['Arial, Helvetica, sans-serif','Arial / Helvetica'],
  ['Impact, "Arial Black", sans-serif','Impact (bold display)'],
  ['Georgia, "Times New Roman", serif','Georgia (serif)'],
  ['"Courier New", ui-monospace, monospace','Courier (typewriter)'],
  ['"Trebuchet MS", Verdana, sans-serif','Trebuchet'],
  ['"Comic Sans MS", "Comic Neue", cursive, sans-serif','Comic (casual)'],
  ['system-ui, -apple-system, "Segoe UI", sans-serif','System font']
];
type Settings={text:string;font:string;size:number;weight:'400'|'700'|'900';color:string;background:string;effect:Effect;duration:number;fps:number;loop:'forever'|'once';preset:string;width:string;height:string};

/** Draws one frame. The font size shrinks automatically so the longest line fits (except for the marquee). */
function drawFrame(context:CanvasRenderingContext2D,s:Settings,width:number,height:number,t:number){
  const lines=s.text.split('\n').slice(0,MAX_LINES);
  const length=lines.join('').length;
  let size=s.size;
  context.font=`${s.weight} ${size}px ${s.font}`;
  const widest=()=>Math.max(1,...lines.map(line=>context.measureText(line).width));
  if(s.effect==='marquee'){
    if(size*1.25*lines.length>height*0.9)size=Math.max(8,height*0.9/(1.25*lines.length));
  }else{
    const fit=Math.min(width*0.9/widest(),height*0.9/(lines.length*1.25*size));
    if(fit<1)size=Math.max(8,size*fit);
  }
  context.font=`${s.weight} ${size}px ${s.font}`;
  const textWidth=widest();
  const state=frameState(s.effect,t,{length,width,height,textWidth});
  context.setTransform(1,0,0,1,0,0);
  context.globalAlpha=1;
  context.fillStyle=s.background;context.fillRect(0,0,width,height);
  if(!state.visible)return;
  context.globalAlpha=state.alpha;
  context.translate(width/2+state.dx,height/2+state.dy);
  context.scale(state.scale,state.scale);
  context.fillStyle=state.hue===null?s.color:`hsl(${state.hue} 85% 52%)`;
  context.textAlign='center';context.textBaseline='middle';
  const lineHeight=size*1.25;
  let remaining=state.chars??Infinity;
  let cursorPlaced=false;
  lines.forEach((line,i)=>{
    const y=(i-(lines.length-1)/2)*lineHeight;
    if(state.chars===null){context.fillText(line,0,y);return}
    // Typewriter: each line keeps its final position so letters do not shift while typing.
    const shown=line.slice(0,Math.max(0,Math.min(line.length,remaining)));
    const full=context.measureText(line).width;
    context.textAlign='left';
    context.fillText(shown,-full/2,y);
    context.textAlign='center';
    if(!cursorPlaced&&(remaining<=line.length||i===lines.length-1)){
      cursorPlaced=true;
      if(state.cursor)context.fillRect(-full/2+context.measureText(shown).width+2,y-size*0.45,Math.max(2,size*0.08),size*0.9);
    }
    remaining-=line.length;
  });
  context.setTransform(1,0,0,1,0,0);
  context.globalAlpha=1;
}

export default function TextToGif(){
  const [s,setS]=useState<Settings>({text:'Hello!\nThanks for watching',font:FONTS[1][0],size:54,weight:'700',color:'#ffffff',background:'#d52e43',effect:'typewriter',duration:3,fps:15,loop:'forever',preset:'wide',width:'480',height:'270'});
  const [playing,setPlaying]=useState(true);
  const [busy,setBusy]=useState<number|null>(null);
  const [error,setError]=useState('');
  const [result,setResult]=useState<{url:string;blob:Blob;frames:number;width:number;height:number}|null>(null);
  const preview=useRef<HTMLCanvasElement>(null);
  const cancel=useRef(false);
  const builder=useRef<GifBuilder|null>(null);
  const urls=useObjectUrls();
  const width=clampSide(s.width),height=clampSide(s.height);
  const text=s.text.trim();
  const lineCount=s.text.split('\n').length;
  const colorsOk=isHexColor(s.color)&&isHexColor(s.background);
  const plan=useMemo(()=>framePlan(s.duration,s.fps),[s.duration,s.fps]);
  const valid=!!text&&s.text.length<=MAX_TEXT&&lineCount<=MAX_LINES&&width!==null&&height!==null&&colorsOk;
  const problem=!text?'Type the text to animate.':s.text.length>MAX_TEXT?`Keep the text to ${MAX_TEXT} characters.`:lineCount>MAX_LINES?`Use at most ${MAX_LINES} lines.`:width===null||height===null?'Enter the width and height in pixels.':!colorsOk?'Enter colours as six-digit hex codes, for example #ffffff.':'';
  const set=<K extends keyof Settings>(key:K,value:Settings[K])=>{setS(v=>({...v,[key]:value}));setError('');if(result){urls.revoke(result.url);setResult(null)}};

  useEffect(()=>{if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)setPlaying(false)},[]);
  useEffect(()=>()=>{cancel.current=true;builder.current?.terminate()},[]);

  const paint=useCallback((t:number)=>{
    const canvas=preview.current;
    if(!canvas||!valid||width===null||height===null)return;
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
    const context=canvas.getContext('2d');
    if(context)drawFrame(context,s,width,height,t);
  },[s,valid,width,height]);

  useEffect(()=>{
    if(!valid)return;
    if(!playing){paint(s.effect==='typewriter'?0.8:0.5);return}
    let frame=0;const start=performance.now();
    const loop=(now:number)=>{paint(((now-start)%plan.totalMs)/plan.totalMs);frame=requestAnimationFrame(loop)};
    frame=requestAnimationFrame(loop);
    return ()=>cancelAnimationFrame(frame);
  },[paint,playing,plan.totalMs,valid,s.effect]);

  async function create(){
    if(!valid||width===null||height===null||busy!==null)return;
    const measure=beginToolAnalytics('text-to-gif');
    cancel.current=false;setError('');setBusy(0);
    if(result){urls.revoke(result.url);setResult(null)}
    try{
      const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
      const context=canvas.getContext('2d',{willReadFrequently:true});
      if(!context)throw Error('Your browser cannot create a drawing canvas.');
      const gif=new GifBuilder(width,height,s.loop==='forever'?0:-1,256,count=>setBusy(count));
      builder.current=gif;
      for(let i=0;i<plan.count;i++){
        if(cancel.current){gif.terminate();setBusy(null);measure('failed');return}
        drawFrame(context,s,width,height,i/plan.count);
        await gif.addFrame(context.getImageData(0,0,width,height).data,plan.delays[i]);
      }
      const blob=await gif.finish();
      builder.current=null;
      setResult({url:urls.create(blob),blob,frames:plan.count,width,height});
      measure('completed');
    }catch(e){measure('failed');setError((e as Error).message||'The GIF could not be created.')}
    finally{setBusy(null)}
  }

  const color=(key:'color'|'background',label:string)=><label className={styles.field}>
    <span>{label}</span>
    <span className={styles.color}><input type="color" value={isHexColor(s[key])?s[key]:'#000000'} onChange={e=>set(key,e.target.value)} aria-label={label+' picker'}/>
      <input className={styles.input} style={{border:0,minHeight:34,padding:'4px 6px'}} value={s[key]} maxLength={7} aria-invalid={!isHexColor(s[key])} aria-label={label+' hex code'} onChange={e=>set(key,e.target.value.trim())}/></span>
  </label>;

  return <div className={styles.split}>
    <div className={styles.panel+' '+styles.stack}>
      <label className={styles.field}><span>Text (up to {MAX_LINES} lines)</span>
        <textarea className={styles.textarea} value={s.text} rows={3} maxLength={MAX_TEXT+50} aria-invalid={!!problem&&!text} onChange={e=>set('text',e.target.value)}/></label>
      <div className={styles.field}>
        <span className={styles.label} id="gif-effect">Animation</span>
        <div className={styles.choices} role="group" aria-labelledby="gif-effect">
          {EFFECTS.map(e=><button type="button" key={e.id} className={styles.choice} aria-pressed={s.effect===e.id} onClick={()=>set('effect',e.id)}>{e.label}</button>)}
        </div>
      </div>
      <div className={styles.fields}>
        <label className={styles.field}><span>Font</span><select className={styles.select} value={s.font} onChange={e=>set('font',e.target.value)}>{FONTS.map(([v,l])=><option key={l} value={v}>{l}</option>)}</select></label>
        <label className={styles.field}><span>Weight</span><select className={styles.select} value={s.weight} onChange={e=>set('weight',e.target.value as Settings['weight'])}><option value="400">Regular</option><option value="700">Bold</option><option value="900">Black</option></select></label>
        <label className={styles.field}><span>Text size: {s.size} px</span><input className={styles.range} type="range" min={12} max={160} value={s.size} onChange={e=>set('size',Number(e.target.value))}/></label>
        {color('color','Text colour')}
        {color('background','Background colour')}
        <label className={styles.field}><span>Size</span><select className={styles.select} value={s.preset} onChange={e=>{const p=SIZE_PRESETS.find(x=>x.id===e.target.value);setS(v=>({...v,preset:e.target.value,...(p?{width:String(p.width),height:String(p.height)}:{})}));if(result){urls.revoke(result.url);setResult(null)}}}>
          {SIZE_PRESETS.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}<option value="custom">Custom size</option></select></label>
        {s.preset==='custom'&&<>
          <label className={styles.field}><span>Width (50–800 px)</span><input className={styles.input} inputMode="numeric" value={s.width} aria-invalid={width===null} onChange={e=>set('width',e.target.value)} onBlur={()=>width!==null&&set('width',String(width))}/></label>
          <label className={styles.field}><span>Height (50–800 px)</span><input className={styles.input} inputMode="numeric" value={s.height} aria-invalid={height===null} onChange={e=>set('height',e.target.value)} onBlur={()=>height!==null&&set('height',String(height))}/></label>
        </>}
        <label className={styles.field}><span>Length: {s.duration} s</span><input className={styles.range} type="range" min={1} max={10} step={0.5} value={s.duration} onChange={e=>set('duration',Number(e.target.value))}/></label>
        <label className={styles.field}><span>Frames per second: {s.fps}</span><input className={styles.range} type="range" min={5} max={25} value={s.fps} onChange={e=>set('fps',Number(e.target.value))}/></label>
        <label className={styles.field}><span>Loop</span><select className={styles.select} value={s.loop} onChange={e=>set('loop',e.target.value as Settings['loop'])}><option value="forever">Loop forever</option><option value="once">Play once</option></select></label>
      </div>
      <p className={styles.small}>{plan.count} frames{plan.capped?` (capped at ${MAX_FRAMES}; lower the frame rate or length for smoother timing)`:''}. GIF backgrounds are solid, so pick the colour of the page where you will use it.</p>
      {problem&&<p className={styles.error} role="alert">{problem}</p>}
    </div>

    <div className={styles.panel+' '+styles.stack}>
      <div className={styles.row} style={{justifyContent:'space-between'}}>
        <h2 className={styles.heading}>Preview</h2>
        <button type="button" className={styles.linkButton} onClick={()=>setPlaying(p=>!p)} aria-pressed={playing}>{playing?<Pause size={15} aria-hidden="true"/>:<Play size={15} aria-hidden="true"/>} {playing?'Pause preview':'Play preview'}</button>
      </div>
      <div className={local.stage}>{valid?<canvas ref={preview} role="img" aria-label={`Animated preview of “${text.slice(0,60)}”`}/>:<p className={styles.muted}>Your animation appears here.</p>}</div>
      <div className={styles.row}>
        <button type="button" className={'btn btn-primary '+styles.button} disabled={!valid||busy!==null} onClick={()=>void create()}>{busy!==null?`Encoding frame ${Math.min(busy+1,plan.count)} of ${plan.count}…`:'Create GIF'}</button>
        {busy!==null&&<button type="button" className={styles.linkButton} onClick={()=>{cancel.current=true;builder.current?.terminate();builder.current=null}}><X size={15} aria-hidden="true"/> Cancel</button>}
      </div>
      {busy!==null&&<progress className={styles.progress} max={plan.count} value={busy} aria-label="GIF encoding progress"/>}
      {error&&<p className={styles.error} role="alert">{error}</p>}
      {result&&<div className={styles.stack} aria-live="polite">
        <p className={styles.success} role="status">Your GIF is ready: {result.width} × {result.height} px, {result.frames} frames, {formatBytes(result.blob.size)}.</p>
        <div className={local.stage}><img src={result.url} alt={`Animated GIF of “${text.slice(0,60)}”`} width={result.width} height={result.height}/></div>
        <div><button type="button" className={'btn btn-primary '+styles.button} onClick={()=>downloadBlob(result.blob,'animated-text.gif')}><Download size={17} aria-hidden="true"/>Download GIF</button></div>
      </div>}
    </div>
  </div>;
}
