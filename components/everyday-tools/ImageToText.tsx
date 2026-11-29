'use client';
/* eslint-disable @next/next/no-img-element -- previews show local blob: URLs, which next/image cannot optimise. */
import {useEffect,useRef,useState} from 'react';
import {Copy,Download,ImageUp,ScanText,Square} from 'lucide-react';
import type {Worker as OcrWorker,LoggerMessage} from 'tesseract.js';
import {OCR_LANGUAGES} from '@/lib/everyday-tools/ocr-languages';
import {formatBytes,readHeader,renameFile,sniffImage} from '@/lib/everyday-tools/image-files';
import {beginToolAnalytics} from '@/lib/analytics';
import {createCanvas,decodeImage,downloadBlob,useCopy,useObjectUrls} from './client-utils';
import FileDrop from './FileDrop';
import styles from './tools.module.css';

const MAX_BYTES=20*1024*1024;
const MAX_PIXELS=50_000_000;
/** Recognition works best when text is large enough: small images are enlarged up to 2× and huge ones reduced. */
const TARGET_EDGE=1800;
const WORK_PIXELS=25_000_000;
const ENGINE='/engines/tesseract';
/** Minimal WebAssembly module using a SIMD instruction (the same check wasm-feature-detect uses). */
const SIMD_TEST=new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]);
type Picked={file:File;url:string;width:number;height:number};
type Phase={step:'idle'}|{step:'working';label:string;progress:number|null}|{step:'done';confidence:number}|{step:'error';message:string};

function stepLabel(status:string,language:string){
  if(status.includes('core'))return 'Loading the OCR engine';
  if(status.includes('traineddata'))return `Loading ${language} language data`;
  if(status.includes('initializ'))return 'Starting the OCR engine';
  if(status.includes('recogniz'))return 'Recognising text';
  return 'Working';
}

export default function ImageToText(){
  const [picked,setPicked]=useState<Picked|null>(null);
  const [language,setLanguage]=useState('eng');
  const [text,setText]=useState('');
  const [phase,setPhase]=useState<Phase>({step:'idle'});
  const [problem,setProblem]=useState('');
  const urls=useObjectUrls();
  const worker=useRef<{instance:OcrWorker;language:string}|null>(null);
  const job=useRef(0);
  const another=useRef<HTMLInputElement>(null);
  const progress=useRef<(message:LoggerMessage)=>void>(()=>{});
  const {label:copyLabel,copy}=useCopy('Copy text');
  const languageName=OCR_LANGUAGES.find(l=>l.code===language)?.label??language;

  useEffect(()=>()=>{void worker.current?.instance.terminate();worker.current=null},[]);

  async function choose(files:File[]){
    setProblem('');
    const file=files[0];
    if(!file)return;
    if(files.length>1)setProblem('One image at a time: the first file was used.');
    try{
      if(!file.size)throw Error('This file is empty.');
      if(file.size>MAX_BYTES)throw Error('Choose an image up to 20 MB.');
      const kind=sniffImage(await readHeader(file));
      if(kind!=='jpeg'&&kind!=='png'&&kind!=='webp')throw Error(kind==='heic'||kind==='heif'?'HEIC photos are not supported here. Convert the photo to JPG first with the HEIC to JPG tool.':'Choose a JPG, PNG or WebP image.');
      const decoded=await decodeImage(file);
      const {width,height}=decoded;
      decoded.close();
      if(width<10||height<10)throw Error('This image is too small to contain readable text.');
      if(width*height>MAX_PIXELS)throw Error(`This image is ${width} × ${height} pixels. Choose an image up to 50 megapixels.`);
      if(picked)urls.revoke(picked.url);
      setPicked({file,url:urls.create(file),width,height});
      setText('');setPhase({step:'idle'});
    }catch(error){setProblem((error as Error).message)}
  }

  async function engine(code:string){
    const [{createWorker,OEM},{moduleUrl}]=await Promise.all([import('tesseract.js'),import('@/lib/module-url')]);
    const origin=window.location.origin;
    if(!worker.current){
      // Scripts are fetched as data and run from text/javascript Blobs, so hosts that label engine files text/plain
      // still work (see lib/module-url.ts). Choosing the core here means Tesseract loads exactly that file; the
      // "#….js" suffix tells it the path is a file, not a folder.
      const core=WebAssembly.validate(SIMD_TEST)?'tesseract-core-simd-lstm.wasm.js':'tesseract-core-lstm.wasm.js';
      const [workerPath,coreUrl]=await Promise.all([moduleUrl(origin+ENGINE+'/worker.min.js'),moduleUrl(origin+ENGINE+'/core/'+core)]);
      const instance=await createWorker(code,OEM.LSTM_ONLY,{
        workerPath,corePath:coreUrl+'#'+core,langPath:origin+ENGINE+'/lang',
        workerBlobURL:false,cacheMethod:'write',logger:message=>progress.current(message)
      });
      worker.current={instance,language:code};
    }else if(worker.current.language!==code){
      await worker.current.instance.reinitialize(code,OEM.LSTM_ONLY);
      worker.current.language=code;
    }
    return worker.current.instance;
  }

  /** Draws the image upright (EXIF orientation applied) at a size that suits recognition. */
  async function prepare(file:File){
    const decoded=await decodeImage(file);
    try{
      const longest=Math.max(decoded.width,decoded.height);
      let scale=longest<TARGET_EDGE?Math.min(2,TARGET_EDGE/longest):1;
      if(decoded.width*decoded.height*scale*scale>WORK_PIXELS)scale=Math.sqrt(WORK_PIXELS/(decoded.width*decoded.height));
      const width=Math.max(1,Math.round(decoded.width*scale)),height=Math.max(1,Math.round(decoded.height*scale));
      const {canvas,context}=createCanvas(width,height);
      context.fillStyle='#ffffff';context.fillRect(0,0,width,height);
      context.imageSmoothingQuality='high';
      context.drawImage(decoded.source,0,0,width,height);
      return canvas;
    }finally{decoded.close()}
  }

  async function extract(){
    if(!picked||phase.step==='working')return;
    const id=++job.current;
    const measure=beginToolAnalytics('image-to-text');
    setProblem('');setText('');
    setPhase({step:'working',label:'Preparing the image',progress:null});
    progress.current=message=>{if(job.current===id)setPhase({step:'working',label:stepLabel(message.status,languageName),progress:typeof message.progress==='number'?message.progress:null})};
    try{
      const canvas=await prepare(picked.file);
      const instance=await engine(language);
      const {data}=await instance.recognize(canvas);
      if(job.current!==id)return;
      const result=data.text.replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
      setText(result);
      setPhase({step:'done',confidence:Math.round(data.confidence)});
      measure('completed');
    }catch(error){
      if(job.current!==id)return;
      const reason=error instanceof Error?error.message:String(error);
      setPhase({step:'error',message:/fetch|network|load|traineddata|importScripts|NetworkError/i.test(reason)?'The OCR engine or language data could not be loaded. Check your connection and try again.':'Text recognition failed. Try a different image. ('+reason.slice(0,120)+')'});
      void worker.current?.instance.terminate();worker.current=null;
      measure('failed');
    }finally{progress.current=()=>{}}
  }

  function cancel(){
    job.current++;
    void worker.current?.instance.terminate();worker.current=null;
    setPhase({step:'idle'});
  }

  const working=phase.step==='working';
  return <div className={styles.stack}>
    {!picked&&<FileDrop accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" title="Choose an image with text" hint="JPG, PNG or WebP, up to 20 MB. The image is read on your device and never uploaded." button="Choose image" inputLabel="Choose an image" paste onFiles={files=>void choose(files)}/>}
    {problem&&<p className={styles.error} role="alert">{problem}</p>}
    {picked&&<div className={styles.split}>
      <div className={styles.panel+' '+styles.stack}>
        <h2 className={styles.heading}>Image</h2>
        <img className={styles.preview} src={picked.url} alt={'Selected image: '+picked.file.name}/>
        <p className={styles.small} style={{overflowWrap:'anywhere'}}>{picked.file.name} · {picked.width} × {picked.height} px · {formatBytes(picked.file.size)}</p>
        <label className={styles.field}>
          <span>Language of the text</span>
          <select className={styles.select} value={language} disabled={working} onChange={event=>setLanguage(event.target.value)}>
            {OCR_LANGUAGES.map(l=><option key={l.code} value={l.code}>{l.label}</option>)}
          </select>
        </label>
        <div className={styles.row}>
          {working
            ?<button type="button" className={'btn btn-outline '+styles.button} onClick={cancel}><Square size={16} aria-hidden="true"/>Cancel</button>
            :<button type="button" className={'btn btn-primary '+styles.button} onClick={()=>void extract()}><ScanText size={17} aria-hidden="true"/>{phase.step==='done'?'Extract again':'Extract text'}</button>}
          <button type="button" className={'btn btn-outline '+styles.button} disabled={working} onClick={()=>another.current?.click()}><ImageUp size={17} aria-hidden="true"/>Choose another image</button>
          <input ref={another} type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" hidden aria-label="Choose another image" onChange={event=>{const files=Array.from(event.target.files??[]);event.target.value='';void choose(files)}}/>
        </div>
      </div>
      <div className={styles.panel+' '+styles.stack}>
        <h2 className={styles.heading}>Extracted text</h2>
        <div aria-live="polite" className={styles.stack} style={{gap:8}}>
          {working&&<div className={styles.stack} style={{gap:6}} role="status">
            <span className={styles.small}>{phase.label}{phase.progress!==null?` (${Math.round(phase.progress*100)}%)`:''}…</span>
            <progress className={styles.progress} max={1} value={phase.progress??undefined}/>
          </div>}
          {phase.step==='error'&&<p className={styles.error}>{phase.message}</p>}
          {phase.step==='done'&&!text&&<p className={styles.notice}>No text was found in this image. Try a sharper, well-lit image, crop it to the text, or choose the language the text is written in.</p>}
          {phase.step==='done'&&text&&phase.confidence<60&&<p className={styles.notice}>Recognition confidence is low ({phase.confidence}%). Check the text carefully against the image.</p>}
          {phase.step==='done'&&text&&phase.confidence>=60&&<p className={styles.success}>Text extracted (confidence {phase.confidence}%). You can edit it below.</p>}
        </div>
        <label className={styles.field}>
          <span className={styles.srOnly}>Extracted text</span>
          <textarea className={styles.textarea+' '+styles.bigTextarea} value={text} onChange={event=>setText(event.target.value)} placeholder={phase.step==='done'?'':'The recognised text will appear here. You can edit it before copying or downloading.'} data-testid="ocr-text" dir="auto"/>
        </label>
        <div className={styles.row}>
          <button type="button" className={'btn btn-outline '+styles.button} disabled={!text} onClick={()=>void copy(text)}><Copy size={17} aria-hidden="true"/>{copyLabel}</button>
          <button type="button" className={'btn btn-outline '+styles.button} disabled={!text} onClick={()=>downloadBlob(new Blob([text],{type:'text/plain;charset=utf-8'}),renameFile(picked.file.name,'txt'))}><Download size={17} aria-hidden="true"/>Download TXT</button>
        </div>
      </div>
    </div>}
  </div>;
}
