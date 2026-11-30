'use client';
/* eslint-disable @next/next/no-img-element -- previews show local blob: URLs, which next/image cannot optimise. */
import {useEffect,useRef,useState} from 'react';
import {Download,ImageUp,PenTool,Square,TriangleAlert} from 'lucide-react';
import {beginToolAnalytics} from '@/lib/analytics';
import {formatBytes,readHeader,renameFile,sniffImage} from '@/lib/everyday-tools/image-files';
import {PRESETS,normalizeSettings,preset,traceSize,embedRasterSvg,type PresetId,type TraceSettings} from '@/lib/new-tools/png-to-svg';
import {createCanvas,decodeImage,downloadBlob,useObjectUrls} from '@/components/everyday-tools/client-utils';
import FileDrop from '@/components/everyday-tools/FileDrop';
import type {TraceRequest,TraceResponse} from './trace.worker';
import base from '@/components/everyday-tools/tools.module.css';
import styles from './png-to-svg.module.css';

const MAX_BYTES=20*1024*1024;
const MAX_PIXELS=50_000_000;
const TIMEOUT_MS=120_000;
const ACCEPT='.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';
type Picked={file:File;url:string;width:number;height:number;mime:'image/png'|'image/jpeg'|'image/webp'};
type Result={svg:string;url:string;bytes:number;paths:number;colors:number;width:number;height:number;ms:number;traced:{width:number;height:number}};
type Phase={step:'idle'}|{step:'working';started:number}|{step:'done'}|{step:'error';message:string};

function Slider({label,value,min,max,step,disabled,hint,format=String,onChange}:{label:string;value:number;min:number;max:number;step:number;disabled?:boolean;hint?:string;format?:(v:number)=>string;onChange:(v:number)=>void}){
  return <label className={base.field}>
    <span className={styles.rangeRow}>
      <span>{label}</span>
      <output>{format(value)}</output>
      {hint&&<span className={base.small+' '+styles.hint} style={{fontWeight:400}}>{hint}</span>}
    </span>
    <input type="range" className={base.range} min={min} max={max} step={step} value={value} disabled={disabled} onChange={event=>onChange(Number(event.target.value))}/>
  </label>;
}

export default function PngToSvg(){
  const [picked,setPicked]=useState<Picked|null>(null);
  const [settings,setSettings]=useState<TraceSettings>(preset('logo').settings);
  const [maxEdge,setMaxEdge]=useState(1600);
  const [phase,setPhase]=useState<Phase>({step:'idle'});
  const [result,setResult]=useState<Result|null>(null);
  const [stale,setStale]=useState(false);
  const [problem,setProblem]=useState('');
  const [elapsed,setElapsed]=useState(0);
  const urls=useObjectUrls();
  const worker=useRef<Worker|null>(null);
  const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const another=useRef<HTMLInputElement>(null);

  useEffect(()=>()=>{worker.current?.terminate();clearTimeout(timer.current)},[]);
  useEffect(()=>{
    if(phase.step!=='working')return;
    const tick=setInterval(()=>setElapsed(Math.round((performance.now()-phase.started)/1000)),500);
    return ()=>clearInterval(tick);
  },[phase]);

  function update(next:Partial<TraceSettings>){setSettings(s=>normalizeSettings({...s,...next}));if(result)setStale(true)}
  function choosePreset(id:PresetId){setSettings({...preset(id).settings,scale:settings.scale});if(result)setStale(true)}

  async function choose(files:File[]){
    setProblem('');
    const file=files[0];
    if(!file)return;
    if(files.length>1)setProblem('One image at a time: the first file was used.');
    try{
      if(!file.size)throw Error('This file is empty.');
      if(file.size>MAX_BYTES)throw Error('Choose an image up to 20 MB.');
      const kind=sniffImage(await readHeader(file));
      if(kind!=='jpeg'&&kind!=='png'&&kind!=='webp')throw Error(kind==='heic'||kind==='heif'?'HEIC photos are not supported here. Convert the photo to JPG first with the HEIC to JPG tool.':'Choose a PNG, JPG or WebP image. SVG files are already vector graphics.');
      const decoded=await decodeImage(file);
      const {width,height}=decoded;decoded.close();
      if(width<2||height<2)throw Error('This image is too small to trace.');
      if(width*height>MAX_PIXELS)throw Error(`This image is ${width} × ${height} pixels. Choose an image up to 50 megapixels.`);
      cancel();
      if(picked)urls.revoke(picked.url);
      if(result)urls.revoke(result.url);
      setResult(null);setStale(false);setPhase({step:'idle'});
      setPicked({file,url:urls.create(file),width,height,mime:kind==='jpeg'?'image/jpeg':kind==='png'?'image/png':'image/webp'});
    }catch(error){setProblem((error as Error).message)}
  }

  function cancel(){
    worker.current?.terminate();worker.current=null;clearTimeout(timer.current);
    setPhase(p=>p.step==='working'?{step:'idle'}:p);
  }

  async function convert(){
    if(!picked||phase.step==='working')return;
    const measure=beginToolAnalytics('png-to-svg');
    setProblem('');setElapsed(0);
    setPhase({step:'working',started:performance.now()});
    try{
      const size=traceSize(picked.width,picked.height,maxEdge);
      const decoded=await decodeImage(picked.file);
      let pixels:Uint8ClampedArray;
      try{
        const {context}=createCanvas(size.width,size.height);
        context.imageSmoothingQuality='high';
        context.drawImage(decoded.source,0,0,size.width,size.height);
        pixels=context.getImageData(0,0,size.width,size.height).data;
      }finally{decoded.close()}
      const s=normalizeSettings(settings);
      // The SVG keeps the original dimensions: the trace is scaled back up by the same factor.
      const outScale=s.scale*(picked.width/size.width);
      const response=await new Promise<TraceResponse>((resolve,reject)=>{
        worker.current?.terminate();
        const w=new Worker(new URL('./trace.worker.ts',import.meta.url),{type:'module'});
        worker.current=w;
        w.onmessage=event=>resolve(event.data as TraceResponse);
        w.onerror=event=>{event.preventDefault();reject(Error('The vectoriser could not start in this browser.'))};
        timer.current=setTimeout(()=>reject(Error('Tracing took longer than 2 minutes. Try fewer colours, the faster size or a larger speck size.')),TIMEOUT_MS);
        const request:TraceRequest={width:size.width,height:size.height,pixels,settings:s,outputScale:outScale};
        w.postMessage(request,[pixels.buffer]);
      });
      clearTimeout(timer.current);worker.current?.terminate();worker.current=null;
      if(response.type==='error')throw Error(response.message);
      if(result)urls.revoke(result.url);
      const blob=new Blob([response.svg],{type:'image/svg+xml'});
      setResult({svg:response.svg,url:urls.create(blob),bytes:blob.size,paths:response.paths,colors:response.colors,width:response.width,height:response.height,ms:response.ms,traced:{width:size.width,height:size.height}});
      setStale(false);setPhase({step:'done'});
      measure('completed');
    }catch(error){
      clearTimeout(timer.current);worker.current?.terminate();worker.current=null;
      setPhase({step:'error',message:(error as Error).message||'Tracing failed.'});
      measure('failed');
    }
  }

  async function downloadRaster(){
    if(!picked)return;
    try{
      const base64=await new Promise<string>((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(String(reader.result).split(',')[1]??'');
        reader.onerror=()=>reject(Error('The image could not be read.'));
        reader.readAsDataURL(picked.file);
      });
      const text=embedRasterSvg(base64,picked.mime,picked.width,picked.height);
      downloadBlob(new Blob([text],{type:'image/svg+xml'}),renameFile(picked.file.name,'svg','-embedded-not-vector'));
    }catch(error){setProblem((error as Error).message)}
  }

  const working=phase.step==='working';
  const s=normalizeSettings(settings);
  const size=picked?traceSize(picked.width,picked.height,maxEdge):null;
  return <div className={base.stack}>
    {!picked&&<FileDrop accept={ACCEPT} title="Choose a PNG or JPG to vectorise" hint="PNG, JPG or WebP, up to 20 MB. Tracing runs on your device; the image is never uploaded." button="Choose image" inputLabel="Choose an image to convert to SVG" paste onFiles={files=>void choose(files)}/>}
    {problem&&<p className={base.error} role="alert">{problem}</p>}
    {picked&&size&&<div className={base.splitWide}>
      <div className={base.panel+' '+base.stack}>
        <div className={styles.compare}>
          <div className={styles.pane}>
            <h3>Original ({picked.width} × {picked.height} px)</h3>
            <div className={styles.box}><img src={picked.url} alt={'Original image: '+picked.file.name}/></div>
          </div>
          <div className={styles.pane}>
            <h3>SVG vector{result?` (${result.paths} paths)`:''}</h3>
            <div className={styles.box} data-testid="svg-preview">
              {result?<img src={result.url} alt="Vectorised SVG preview"/>:<p className={styles.placeholder}>{working?'Tracing…':'Choose a style and select “Convert to SVG”.'}</p>}
            </div>
          </div>
        </div>
        <p className={base.small} style={{overflowWrap:'anywhere'}}>{picked.file.name} · {formatBytes(picked.file.size)}</p>
        <div aria-live="polite" className={base.stack} style={{gap:8}}>
          {working&&<div role="status" className={base.stack} style={{gap:6}}>
            <span className={base.small}>Tracing shapes and colours… {elapsed}s</span>
            <progress className={base.progress}/>
          </div>}
          {phase.step==='error'&&<p className={base.error}>{phase.message}</p>}
          {phase.step==='done'&&result&&!stale&&<p className={base.success}>Vectorised: {result.paths.toLocaleString('en-US')} paths in {result.colors} colour{result.colors===1?'':'s'}. The SVG contains only vector paths, no pixels.</p>}
          {stale&&!working&&<p className={base.notice}>Settings changed. Select “Convert to SVG” again to update the result.</p>}
        </div>
        {result&&<dl className={base.stats}>
          <div className={base.stat}><dt>SVG size</dt><dd>{formatBytes(result.bytes)}</dd></div>
          <div className={base.stat}><dt>Paths</dt><dd>{result.paths.toLocaleString('en-US')}</dd></div>
          <div className={base.stat}><dt>Colours</dt><dd>{result.colors}</dd></div>
          <div className={base.stat}><dt>Time</dt><dd>{(result.ms/1000).toFixed(1)} s</dd></div>
        </dl>}
        <div className={base.row}>
          {working
            ?<button type="button" className={'btn btn-outline '+base.button} onClick={cancel}><Square size={16} aria-hidden="true"/>Cancel</button>
            :<button type="button" className={'btn btn-primary '+base.button} onClick={()=>void convert()}><PenTool size={17} aria-hidden="true"/>{result?'Convert again':'Convert to SVG'}</button>}
          <button type="button" className={'btn btn-outline '+base.button} disabled={!result||working} onClick={()=>result&&downloadBlob(new Blob([result.svg],{type:'image/svg+xml'}),renameFile(picked.file.name,'svg'))}><Download size={17} aria-hidden="true"/>Download SVG</button>
          <button type="button" className={'btn btn-outline '+base.button} disabled={working} onClick={()=>another.current?.click()}><ImageUp size={17} aria-hidden="true"/>Choose another image</button>
          <input ref={another} type="file" accept={ACCEPT} hidden aria-label="Choose another image" onChange={event=>{const files=Array.from(event.target.files??[]);event.target.value='';void choose(files)}}/>
        </div>
        <div className={styles.raster}>
          <p className={base.small}><TriangleAlert size={14} aria-hidden="true"/> <strong>Not vectorised:</strong> this alternative only wraps your original pixels in an SVG file. It looks blurry or blocky when enlarged and cannot be edited as shapes. Use it only when a system insists on an .svg file but you need the photo unchanged.</p>
          <div><button type="button" className={'btn btn-outline '+base.buttonSmall} disabled={working} onClick={()=>void downloadRaster()}>Embed original as SVG (not vectorised)</button></div>
        </div>
      </div>
      <div className={base.panel+' '+base.stack}>
        <h2 className={base.heading}>Style</h2>
        <div className={styles.presetGrid} role="group" aria-label="Tracing style">
          {PRESETS.map(p=><button key={p.id} type="button" className={styles.preset} aria-pressed={s.preset===p.id} disabled={working} onClick={()=>choosePreset(p.id)} title={p.hint}><strong>{p.label}</strong></button>)}
        </div>
        <p className={base.small}>{preset(s.preset).hint}</p>
        {s.preset==='lineart'
          ?<Slider label="Darkness cut-off" value={s.threshold} min={20} max={235} step={1} disabled={working} hint="Pixels darker than this become black." onChange={v=>update({threshold:v})}/>
          :<Slider label="Colours" value={s.colors} min={2} max={64} step={1} disabled={working} hint="More colours keep more detail but make bigger files and take longer." onChange={v=>update({colors:v})}/>}
        <Slider label="Ignore specks smaller than" value={s.pathomit} min={0} max={64} step={1} disabled={working} format={v=>v+' px'} hint="Removes tiny shapes caused by noise or JPG artefacts." onChange={v=>update({pathomit:v})}/>
        <Slider label="Curve precision" value={s.smoothing} min={.1} max={10} step={.1} disabled={working} format={v=>v.toFixed(1)} hint="Lower values follow the pixels closely; higher values give simpler, smoother outlines." onChange={v=>update({smoothing:v})}/>
        <Slider label="Blur before tracing" value={s.blur} min={0} max={5} step={1} disabled={working} hint="Softens noise and gradients in photos." onChange={v=>update({blur:v})}/>
        <h2 className={base.heading}>Output</h2>
        <div className={base.choices} role="radiogroup" aria-label="Shape style">
          {(['fill','outline'] as const).map(mode=><button key={mode} type="button" role="radio" aria-checked={s.mode===mode} className={base.choice} disabled={working} onClick={()=>update({mode})}>{mode==='fill'?'Filled shapes':'Outlines only'}</button>)}
        </div>
        {s.mode==='outline'&&<Slider label="Line width" value={s.strokeWidth} min={.25} max={10} step={.25} disabled={working} format={v=>v+' px'} onChange={v=>update({strokeWidth:v})}/>}
        <Slider label="Output size" value={s.scale} min={.25} max={4} step={.25} disabled={working} format={v=>v+'×'} hint={`The SVG will be ${Math.round(picked.width*s.scale)} × ${Math.round(picked.height*s.scale)} units; as a vector it stays sharp at any size.`} onChange={v=>update({scale:v})}/>
        <label className={base.check}><input type="checkbox" checked={s.dropWhite} disabled={working} onChange={event=>update({dropWhite:event.target.checked})}/>Leave white areas transparent</label>
        <label className={base.field}>
          <span>Tracing detail</span>
          <select className={base.select} value={maxEdge} disabled={working} onChange={event=>{setMaxEdge(Number(event.target.value));if(result)setStale(true)}}>
            <option value={1600}>Up to 1,600 px (sharper)</option>
            <option value={800}>Up to 800 px (faster)</option>
          </select>
        </label>
        <p className={base.small}>{size.scaled?`Your image is traced at ${size.width} × ${size.height} px (reduced from ${picked.width} × ${picked.height}) to keep your browser responsive. The SVG is drawn back at the original size.`:`Your image is traced at its full size, ${picked.width} × ${picked.height} px.`}</p>
      </div>
    </div>}
  </div>;
}
