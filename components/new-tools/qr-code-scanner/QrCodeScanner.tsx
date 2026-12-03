'use client';
/* eslint-disable @next/next/no-img-element -- the image preview is a local object URL. */
import {useCallback,useEffect,useRef,useState} from 'react';
import {Camera,CheckCircle2,Copy,Download,ExternalLink,Flashlight,ImagePlus,ScanLine,SwitchCamera} from 'lucide-react';
import {parseQrPayload} from '@/lib/new-tools/qr-code-scanner';
import {readHeader,sniffImage} from '@/lib/everyday-tools/image-files';
import {beginToolAnalytics} from '@/lib/analytics';
import {decodeImage,useCopy,useObjectUrls} from '@/components/everyday-tools/client-utils';
import FileDrop from '@/components/everyday-tools/FileDrop';
import styles from '@/components/everyday-tools/tools.module.css';
import {createQrDecoder} from './decode';
import {useCamera} from './use-camera';
import local from './scanner.module.css';

const MAX_BYTES=20*1024*1024;
type Mode='camera'|'image';

export default function QrCodeScanner(){
  const [mode,setMode]=useState<Mode>('camera');
  const [results,setResults]=useState<string[]>([]);
  const [selected,setSelected]=useState(0);
  const [showSecret,setShowSecret]=useState(false);
  const [confirmOpen,setConfirmOpen]=useState(false);
  const [preview,setPreview]=useState<{url:string;name:string}|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const operation=useRef(0),imageBusy=useRef(false),resultPanel=useRef<HTMLElement>(null);
  const urls=useObjectUrls();
  const copy=useCopy('Copy Result');
  const accept=useCallback((values:string[])=>{
    setResults(values);setSelected(0);setShowSecret(false);setConfirmOpen(false);setError('');
  },[]);
  const onCameraResult=useCallback((value:string)=>accept([value]),[accept]);
  const camera=useCamera(onCameraResult,setError);
  useEffect(()=>()=>{operation.current++},[]);
  useEffect(()=>{if(results.length)resultPanel.current?.focus()},[results]);

  function changeMode(next:Mode){
    if(next===mode)return;
    camera.stop();
    operation.current++;
    setError('');setMode(next);accept([]);
    if(preview)urls.revoke(preview.url);
    setPreview(null);
  }

  async function onFiles(files:File[]){
    const file=files[0];
    if(!file||imageBusy.current)return;
    camera.stop();accept([]);
    if(preview)urls.revoke(preview.url);
    setPreview(null);
    const id=++operation.current,current=()=>operation.current===id;
    imageBusy.current=true;setBusy(true);
    const measure=beginToolAnalytics('qr-code-scanner');
    try{
      if(!file.size)throw Error('This file is empty.');
      if(file.size>MAX_BYTES)throw Error('Choose an image up to 20 MB.');
      const header=await readHeader(file);
      const kind=sniffImage(header);
      if(!(kind==='jpeg'||kind==='png'||kind==='webp'||kind==='gif'||(header[0]===0x42&&header[1]===0x4d)))throw Error('Choose a JPG, PNG, WebP, GIF or BMP image.');
      if(!current())return;
      setPreview({url:urls.create(file),name:file.name});
      const image=await decodeImage(file);
      try{
        if(!current())return;
        if(image.width*image.height>60_000_000)throw Error('This image exceeds 60 megapixels. Crop around the whole code and try again.');
        await camera.decodeTask.current?.catch(()=>null);
        if(!current())return;
        const values=await createQrDecoder().image(image.source,image.width,image.height,current);
        if(!current())return;
        if(!values.length)throw Error('No readable QR code found. Try a sharper image with the whole code and its surrounding border visible.');
        accept(values);measure('completed');
      }finally{image.close()}
    }catch(error){
      if(current()){measure('failed');setError((error as Error).message||'The image could not be read.')}
    }finally{imageBusy.current=false;setBusy(false)}
  }

  function scanAgain(){
    accept([]);
    if(mode==='camera')void camera.start();
    else {
      if(preview)urls.revoke(preview.url);
      setPreview(null);
    }
  }

  const result=results[selected];
  const parsed=result?parseQrPayload(result):null;
  const reveal=parsed?.kind==='wifi'&&!!parsed.secret&&!showSecret;
  function download(){
    const url=URL.createObjectURL(new Blob([result],{type:'text/plain;charset=utf-8'}));
    const link=document.createElement('a');
    link.href=url;link.download='qr-result.txt';document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  return <div className={local.layout}>
    <section className={styles.panel+' '+local.capture} aria-label="QR scanner">
      <div className={local.modes} role="group" aria-label="Scan source">
        <button type="button" aria-pressed={mode==='camera'} onClick={()=>changeMode('camera')}><Camera size={18} aria-hidden="true"/>Live Camera</button>
        <button type="button" aria-pressed={mode==='image'} onClick={()=>changeMode('image')}><ImagePlus size={18} aria-hidden="true"/>Upload Image</button>
      </div>
      {mode==='camera'?<>
        <div className={local.camera} data-testid="qr-camera">
          <video ref={camera.video} muted playsInline aria-label="Camera preview" data-active={camera.status==='on'}/>
          {camera.status==='on'?<div className={local.frame} ref={camera.overlay} aria-hidden="true">
            <i/><i/><i/><i/><span/>
          </div>:<div className={local.idle}><ScanLine size={42} aria-hidden="true"/><p>Camera video stays on this device.</p></div>}
          <span className={local.status} role="status" data-active={camera.status==='on'}>
            {camera.status==='on'?'Scanning':camera.status==='starting'?'Starting camera':'Camera off'}
          </span>
        </div>
        <div className={local.controls}>
          {camera.status==='off'&&!parsed&&<button type="button" className="btn btn-primary" disabled={busy} onClick={()=>void camera.start()}>Start Camera</button>}
          {camera.status!=='off'&&<button type="button" className="btn btn-outline" onClick={camera.stop}>Stop Camera</button>}
          {camera.status==='on'&&camera.canSwitch&&<button type="button" className="btn btn-outline" onClick={camera.switchCamera}><SwitchCamera size={17} aria-hidden="true"/>Switch Camera</button>}
          {camera.status==='on'&&camera.capabilities.torch&&<button type="button" className="btn btn-outline" aria-pressed={camera.torch} disabled={camera.adjusting} onClick={()=>void camera.adjust({torch:!camera.torch})}><Flashlight size={17} aria-hidden="true"/>Flashlight</button>}
        </div>
        {camera.status==='on'&&camera.capabilities.zoom&&<label className={local.zoom}>Camera zoom
          <input type="range" min={camera.capabilities.zoom.min} max={camera.capabilities.zoom.max} step={camera.capabilities.zoom.step||0.1} value={camera.zoom} disabled={camera.adjusting} onChange={event=>void camera.adjust({zoom:Number(event.target.value)})}/>
          <span>{camera.zoom.toFixed(1)}x</span>
        </label>}
        <p className={local.tip}>Keep the entire code and its border inside the square. Use even light, hold steady and move back a little if the camera cannot focus.</p>
      </>:<>
        <FileDrop accept=".jpg,.jpeg,.png,.webp,.gif,.bmp,image/*" disabled={busy} title="Choose an image with a QR code" hint="JPG, PNG, WebP, GIF or BMP up to 20 MB. Drop an image here or paste a screenshot." button={busy?'Scanning…':'Choose image'} onFiles={files=>void onFiles(files)} paste inputLabel="Image with a QR code"/>
        {preview&&<img className={local.thumb} src={preview.url} alt={'Selected QR image: '+preview.name}/>}
        {busy&&<p role="status">Looking for QR codes…</p>}
      </>}
      {error&&<p className={styles.error} role="alert">{error}</p>}
    </section>
    <section className={styles.panel+' '+local.result} aria-label="Scan result" ref={resultPanel} tabIndex={-1}>
      {parsed?<><div className={local.success} role="status"><CheckCircle2 size={22} aria-hidden="true"/>QR Code Detected Successfully</div>
        {results.length>1&&<label>Detected codes <select value={selected} onChange={event=>{setSelected(Number(event.target.value));setShowSecret(false);setConfirmOpen(false)}}>
          {results.map((_,index)=><option value={index} key={index}>Code {index+1} of {results.length}</option>)}
        </select></label>}
        <strong data-testid="qr-kind">{parsed.label}</strong>
        {parsed.paymentStatus&&<p className={styles.notice}>{parsed.paymentStatus}</p>}
        {!!parsed.fields.length&&<dl className={local.fields}>{parsed.fields.map(([label,value],index)=><div key={index}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
        {parsed.secret&&<button type="button" className={styles.linkButton} aria-expanded={showSecret} onClick={()=>setShowSecret(value=>!value)}>{showSecret?'Hide Wi-Fi password and payload':'Show Wi-Fi password and full payload'}</button>}
        {showSecret&&parsed.secret&&<p>Password: <span data-testid="wifi-password">{parsed.secret}</span></p>}
        <h3 className={styles.heading}>Original payload</h3>
        {reveal?<p className={local.tip}>Hidden because the payload contains a Wi-Fi password.</p>:<pre className={local.raw} tabIndex={0} data-testid="qr-text">{result}</pre>}
        <div className={local.controls}>
          <button type="button" className="btn btn-outline" onClick={()=>void copy.copy(result)}><Copy size={16} aria-hidden="true"/>{copy.label}</button>
          <button type="button" className="btn btn-outline" onClick={download}><Download size={16} aria-hidden="true"/>Download as TXT</button>
          <button type="button" className="btn btn-primary" onClick={scanAgain}>Scan Again</button>
          {parsed.url&&!confirmOpen&&<button type="button" className="btn btn-outline" onClick={()=>setConfirmOpen(true)}><ExternalLink size={16} aria-hidden="true"/>Open Link</button>}
        </div>
        {parsed.url&&confirmOpen&&<div className={styles.notice}>
          <p>Check the destination before continuing: <strong className={local.destination}>{parsed.url}</strong></p>
          <div className={local.controls}>
            <a className="btn btn-primary" href={parsed.url} target="_blank" rel="noopener noreferrer" onClick={()=>setConfirmOpen(false)}>Open in a new tab</a>
            <button type="button" className="btn btn-outline" onClick={()=>setConfirmOpen(false)}>Cancel</button>
          </div>
        </div>}
      </>:<><h2 className={styles.heading}>Scan result</h2><p className={local.tip}>Your result appears here. Links only open when you choose to continue.</p></>}
    </section>
  </div>;
}
