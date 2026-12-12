'use client';
/* eslint-disable @next/next/no-img-element -- previews show local blob: URLs, which next/image cannot optimise. */
import {useEffect,useRef,useState} from 'react';
import {Download,ImageUp,Sparkles,Square,ZoomIn} from 'lucide-react';
import type {EsrganMessage,EsrganMode,EsrganRequest} from '@/lib/everyday-tools/esrgan.worker';
import {formatBytes,readHeader,renameFile,sniffImage} from '@/lib/everyday-tools/image-files';
import {beginToolAnalytics} from '@/lib/analytics';
import {canvasToBlob,createCanvas,decodeImage,useObjectUrls} from './client-utils';
import FileDrop from './FileDrop';
import {isPaid,useSession} from '@/lib/session-client';
import styles from './tools.module.css';

const MAX_BYTES=25*1024*1024;
/** Input limits keep the work and the output canvas within what browsers handle comfortably. */
const MAX_INPUT={upscale:{2:2_000_000,4:1_000_000},enhance:{1:2_000_000,2:1_000_000}} as const;
/** Pro: twice the input pixels and file size. The image is processed in tiles, so only the time doubles; the largest
 *  result (4x of 2 MP = 32 MP) stays far below browser canvas limits. */
const PRO_MAX_BYTES=50*1024*1024;
const PRO_MAX_INPUT={upscale:{2:4_000_000,4:2_000_000},enhance:{1:4_000_000,2:2_000_000}} as const;
type Variant='upscale'|'enhance';
type Source={file:File;url:string;width:number;height:number;pixels:Uint8ClampedArray;hasAlpha:boolean};

export default function AiImageTool({variant}:{variant:Variant}){
  const session=useSession(),pro=session.status==='user'&&isPaid(session.user);
  const maxBytes=pro?PRO_MAX_BYTES:MAX_BYTES;
  const upscale=variant==='upscale';
  const [source,setSource]=useState<Source|null>(null);
  const [scale,setScale]=useState<1|2|4>(upscale?2:1);
  const [mode,setMode]=useState<EsrganMode>(upscale?'strong':'balanced');
  const [strength,setStrength]=useState(100);
  const [busy,setBusy]=useState<null|{message:string;progress:number}>(null);
  const [result,setResult]=useState<{url:string;blob:Blob;width:number;height:number;backend:string}|null>(null);
  const [split,setSplit]=useState(50);
  const [problem,setProblem]=useState('');
  const urls=useObjectUrls();
  const worker=useRef<Worker|null>(null);
  const another=useRef<HTMLInputElement>(null);
  useEffect(()=>()=>worker.current?.terminate(),[]);

  const limit=((pro?PRO_MAX_INPUT:MAX_INPUT)[variant] as Record<number,number>)[scale];
  const tooLarge=!!source&&source.width*source.height>limit;

  async function choose(files:File[]){
    setProblem('');
    const file=files[0];
    if(!file)return;
    try{
      if(!file.size)throw Error('This file is empty.');
      if(file.size>maxBytes)throw Error(`Choose an image up to ${maxBytes/1048576} MB.`);
      const kind=sniffImage(await readHeader(file));
      if(kind!=='jpeg'&&kind!=='png'&&kind!=='webp')throw Error('Choose a JPG, PNG or WebP image.');
      const image=await decodeImage(file);
      try{
        if(image.width<8||image.height<8)throw Error('This image is too small to process.');
        if(image.width*image.height>8_000_000)throw Error(`This image is ${image.width} × ${image.height} pixels. Choose an image up to 8 megapixels; for upscaling, smaller images give the best results.`);
        const {context}=createCanvas(image.width,image.height);
        context.drawImage(image.source,0,0);
        const pixels=context.getImageData(0,0,image.width,image.height).data;
        let hasAlpha=false;for(let i=3;i<pixels.length;i+=4)if(pixels[i]<255){hasAlpha=true;break}
        if(source)urls.revoke(source.url);
        if(result){urls.revoke(result.url);setResult(null)}
        setSource({file,url:urls.create(file),width:image.width,height:image.height,pixels,hasAlpha});
      }finally{image.close()}
    }catch(error){setProblem((error as Error).message)}
  }

  function run(){
    if(!source||busy||tooLarge)return;
    setProblem('');
    const measure=beginToolAnalytics(upscale?'ai-image-upscaler':'ai-photo-enhancer');
    worker.current?.terminate();
    const instance=new Worker(new URL('../../lib/everyday-tools/esrgan.worker.ts',import.meta.url),{type:'module'});
    worker.current=instance;
    setBusy({message:'Loading the AI model',progress:0});
    instance.onerror=event=>{event.preventDefault();instance.terminate();worker.current=null;setBusy(null);setProblem('The AI model stopped, probably because this image needs more memory than is available. Try a smaller image.');measure('failed')};
    instance.onmessage=async(event:MessageEvent<EsrganMessage>)=>{
      const message=event.data;
      if(message.type==='status'){setBusy({message:message.message,progress:message.progress});return}
      instance.terminate();worker.current=null;
      if(message.type==='error'){
        setBusy(null);
        setProblem(message.message==='MODEL'?'The AI model could not be loaded. Check your connection and try again.':'The image could not be processed. ('+message.message.slice(0,120)+')');
        measure('failed');return;
      }
      try{
        const {canvas,context}=createCanvas(message.width,message.height);
        context.putImageData(new ImageData(new Uint8ClampedArray(message.pixels),message.width,message.height),0,0);
        if(strength<100){
          // Blend with the original, resized smoothly, so the effect can be toned down.
          const original=createCanvas(source.width,source.height);
          original.context.putImageData(new ImageData(new Uint8ClampedArray(source.pixels),source.width,source.height),0,0);
          context.globalAlpha=1-strength/100;context.imageSmoothingQuality='high';
          context.drawImage(original.canvas,0,0,message.width,message.height);
          context.globalAlpha=1;
        }
        const png=source.hasAlpha||source.file.type==='image/png'||/\.png$/i.test(source.file.name);
        const blob=await canvasToBlob(canvas,png?'image/png':'image/jpeg',png?undefined:0.95);
        if(result)urls.revoke(result.url);
        setResult({url:urls.create(blob),blob,width:message.width,height:message.height,backend:message.backend==='webgpu'?'graphics card':'processor'});
        measure('completed');
      }catch(error){setProblem((error as Error).message);measure('failed')}
      finally{setBusy(null)}
    };
    const request:EsrganRequest={id:1,mode,scale,width:source.width,height:source.height,pixels:new Uint8ClampedArray(source.pixels)};
    instance.postMessage(request,[request.pixels.buffer]);
  }

  function cancel(){worker.current?.terminate();worker.current=null;setBusy(null)}

  if(!source)return <div className={styles.stack}>
    <FileDrop accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" title={upscale?'Choose an image to upscale':'Choose a photo to enhance'} hint={`JPG, PNG or WebP, up to ${maxBytes/1048576} MB. The AI runs on your device; the image is never uploaded.`} button="Choose image" inputLabel={upscale?'Choose an image to upscale':'Choose a photo to enhance'} paste onFiles={files=>void choose(files)}/>
    {problem&&<p className={styles.error} role="alert">{problem}</p>}
  </div>;

  const ext=source.hasAlpha||/\.png$/i.test(source.file.name)?'png':'jpg';
  return <div className={styles.splitWide}>
    <div className={styles.panel+' '+styles.stack}>
      <h2 className={styles.heading}>{result?'Before and after':'Original'}</h2>
      {result?<div style={{position:'relative',overflow:'hidden',borderRadius:12,border:'1px solid #ece4ea',background:'repeating-conic-gradient(#eceef3 0% 25%,#fff 0% 50%) 50%/18px 18px'}}>
        <img src={result.url} alt="Enhanced result" style={{display:'block',width:'100%',height:'auto'}}/>
        <img src={source.url} alt="Original" style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'fill',clipPath:`inset(0 ${100-split}% 0 0)`,imageRendering:'auto'}}/>
        <span aria-hidden="true" style={{position:'absolute',top:0,bottom:0,left:`calc(${split}% - 1px)`,width:2,background:'#fff',boxShadow:'0 0 0 1px #0004'}}/>
        <span className={styles.small} style={{position:'absolute',left:8,top:8,background:'#fffd',padding:'2px 8px',borderRadius:6}}>Before</span>
        <span className={styles.small} style={{position:'absolute',right:8,top:8,background:'#fffd',padding:'2px 8px',borderRadius:6}}>After</span>
      </div>:<img className={styles.preview} src={source.url} alt={'Selected image: '+source.file.name}/>}
      {result&&<label className={styles.field}><span>Compare: drag to reveal the original</span><input className={styles.range} type="range" min={0} max={100} value={split} onChange={event=>setSplit(Number(event.target.value))}/></label>}
      <p className={styles.small} style={{overflowWrap:'anywhere'}}>{source.file.name} · {source.width} × {source.height} px · {formatBytes(source.file.size)}</p>
    </div>
    <div className={styles.panel+' '+styles.stack} aria-live="polite">
      <h2 className={styles.heading}>Settings</h2>
      <div className={styles.field}>
        <span className={styles.label} id="ai-scale">{upscale?'Upscale by':'Output size'}</span>
        <div className={styles.choices} role="group" aria-labelledby="ai-scale">
          {(upscale?[2,4]:[1,2]).map(value=><button type="button" key={value} className={styles.choice} aria-pressed={scale===value} disabled={!!busy} onClick={()=>setScale(value as 1|2|4)}>{value===1?'Same as original':value+'×'}</button>)}
        </div>
      </div>
      {!upscale&&<div className={styles.field}>
        <span className={styles.label} id="ai-noise">Noise reduction</span>
        <div className={styles.choices} role="group" aria-labelledby="ai-noise">
          {([['light','Light'],['balanced','Balanced'],['strong','Strong']] as const).map(([value,label])=><button type="button" key={value} className={styles.choice} aria-pressed={mode===value} disabled={!!busy} onClick={()=>setMode(value)}>{label}</button>)}
        </div>
      </div>}
      {!upscale&&<label className={styles.field}><span>Enhancement strength: {strength}%</span><input className={styles.range} type="range" min={30} max={100} step={5} value={strength} disabled={!!busy} onChange={event=>setStrength(Number(event.target.value))}/></label>}
      <p className={styles.muted}>Result: {source.width*scale} × {source.height*scale} px</p>
      {tooLarge&&<p className={styles.notice}>This image is too large for {upscale?`${scale}× upscaling`:scale===1?'enhancement':'enhancement at 2×'} in the browser (limit {(limit/1e6).toFixed(0)} megapixels). Choose a smaller setting or crop the image first.</p>}
      <div className={styles.row}>
        {busy?<button type="button" className={'btn btn-outline '+styles.button} onClick={cancel}><Square size={16} aria-hidden="true"/>Cancel</button>
          :<button type="button" className={'btn btn-primary '+styles.button} disabled={tooLarge} onClick={run}>{upscale?<ZoomIn size={17} aria-hidden="true"/>:<Sparkles size={17} aria-hidden="true"/>}{upscale?'Upscale image':'Enhance photo'}</button>}
        <button type="button" className={'btn btn-outline '+styles.button} disabled={!!busy} onClick={()=>another.current?.click()}><ImageUp size={17} aria-hidden="true"/>Choose another image</button>
        <input ref={another} type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" hidden aria-label="Choose another image" onChange={event=>{const files=Array.from(event.target.files??[]);event.target.value='';void choose(files)}}/>
      </div>
      {busy&&<div className={styles.stack} style={{gap:6}} role="status"><span className={styles.small}>{busy.message}… {Math.round(busy.progress*100)}%</span><progress className={styles.progress} max={1} value={busy.progress}/></div>}
      {problem&&<p className={styles.error} role="alert">{problem}</p>}
      {result&&<>
        <p className={styles.success} data-testid="ai-result">Done: {result.width} × {result.height} px · {formatBytes(result.blob.size)} (processed on your {result.backend})</p>
        <a className={'btn btn-primary '+styles.button} href={result.url} download={renameFile(source.file.name,ext,upscale?`-${scale}x`:'-enhanced')}><Download size={17} aria-hidden="true"/>Download {ext.toUpperCase()}</a>
      </>}
    </div>
  </div>;
}
