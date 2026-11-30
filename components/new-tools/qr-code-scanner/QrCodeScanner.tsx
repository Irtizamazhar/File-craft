'use client';
/* eslint-disable @next/next/no-img-element -- the preview shows a local blob: URL, which next/image cannot optimise. */
import {useCallback,useEffect,useRef,useState} from 'react';
import {Camera,CameraOff,Copy,ExternalLink,Eye,EyeOff,RefreshCw,SwitchCamera} from 'lucide-react';
import {parseQrPayload,scanScales,type ParsedQr} from '@/lib/new-tools/qr-code-scanner';
import {formatBytes,readHeader,sniffImage} from '@/lib/everyday-tools/image-files';
import {beginToolAnalytics} from '@/lib/analytics';
import {decodeImage,useCopy,useObjectUrls} from '@/components/everyday-tools/client-utils';
import FileDrop from '@/components/everyday-tools/FileDrop';
import styles from '@/components/everyday-tools/tools.module.css';
import local from './scanner.module.css';

type JsQr=typeof import('jsqr').default;
type Result={id:number;text:string;parsed:ParsedQr;source:'image'|'camera';at:string};
const MAX_BYTES=20*1024*1024;
const MAX_HISTORY=20;

let decoder:Promise<JsQr>|null=null;
function loadDecoder(){
  decoder??=import('jsqr').then(m=>m.default).catch(error=>{decoder=null;throw error});
  return decoder;
}

function isBmp(bytes:Uint8Array){return bytes.length>=2&&bytes[0]===0x42&&bytes[1]===0x4d}

/** Tries several scales of the image with jsQR (both normal and inverted colours). */
async function scanImage(source:CanvasImageSource,width:number,height:number){
  const jsQR=await loadDecoder();
  const canvas=document.createElement('canvas');
  const context=canvas.getContext('2d',{willReadFrequently:true});
  if(!context)throw Error('Your browser cannot create a drawing canvas.');
  for(const scale of scanScales(width,height)){
    const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));
    canvas.width=w;canvas.height=h;
    context.imageSmoothingEnabled=scale<1;
    context.fillStyle='#fff';context.fillRect(0,0,w,h);
    context.drawImage(source,0,0,w,h);
    const found=jsQR(context.getImageData(0,0,w,h).data,w,h,{inversionAttempts:'attemptBoth'});
    if(found?.data)return found.data;
    await new Promise(r=>setTimeout(r));
  }
  return null;
}

// The site sends Permissions-Policy camera=() on every page except this one (next.config.mjs). Chrome and Edge keep
// the policy of the page that was loaded first, so after an in-app link from /tools the camera is still switched off
// here. In that case the scanner reloads itself once (sessionStorage remembers the request) and then starts the camera.
const RELOAD_FLAG='editgoo.qr-scanner.camera-reload';
type PolicyDocument=Document&{permissionsPolicy?:{allowsFeature(feature:string):boolean};featurePolicy?:{allowsFeature(feature:string):boolean}};
/** true or false where the browser reports the page's camera policy; null where it cannot tell (Firefox, Safari). */
function cameraAllowedByPolicy():boolean|null{
  const policy=(document as PolicyDocument).permissionsPolicy??(document as PolicyDocument).featurePolicy;
  try{return policy?policy.allowsFeature('camera'):null}catch{return null}
}
function takeReloadFlag(){
  try{const pending=sessionStorage.getItem(RELOAD_FLAG)==='1';sessionStorage.removeItem(RELOAD_FLAG);return pending}catch{return false}
}
const POLICY_BLOCKED='The camera is switched off for this page. Reload the page and select Start camera again, or upload a photo of the code instead.';

function cameraError(error:unknown){
  const name=(error as {name?:string})?.name;
  if(name==='NotAllowedError'||name==='SecurityError')return 'Camera access was blocked. Allow the camera for this site in your browser settings (the camera icon in the address bar), then try again, or upload a photo of the code instead.';
  if(name==='NotFoundError'||name==='OverconstrainedError')return 'No camera was found on this device. Upload a photo or screenshot of the QR code instead.';
  if(name==='NotReadableError'||name==='AbortError')return 'The camera is being used by another app or tab, or could not start. Close other apps that use the camera and try again.';
  return 'The camera could not be started. Upload a photo or screenshot of the QR code instead.';
}

export default function QrCodeScanner(){
  const [result,setResult]=useState<Result|null>(null);
  const [history,setHistory]=useState<Result[]>([]);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [preview,setPreview]=useState<{url:string;name:string;size:number}|null>(null);
  const [camera,setCamera]=useState<'off'|'starting'|'on'>('off');
  const [devices,setDevices]=useState<MediaDeviceInfo[]>([]);
  const [deviceIndex,setDeviceIndex]=useState(0);
  const [showSecret,setShowSecret]=useState(false);
  const [confirmOpen,setConfirmOpen]=useState(false);
  const video=useRef<HTMLVideoElement>(null);
  const stream=useRef<MediaStream|null>(null);
  const frame=useRef(0);
  const nextId=useRef(1);
  const urls=useObjectUrls();
  const raw=useCopy('Copy text');
  const secret=useCopy('Copy password');

  const accept=useCallback((text:string,source:'image'|'camera')=>{
    const entry:Result={id:nextId.current++,text,parsed:parseQrPayload(text),source,at:new Date().toLocaleTimeString()};
    setResult(entry);setShowSecret(false);setConfirmOpen(false);setError('');
    setHistory(list=>[entry,...list.filter(item=>item.text!==text)].slice(0,MAX_HISTORY));
  },[]);

  const stopCamera=useCallback(()=>{
    cancelAnimationFrame(frame.current);
    stream.current?.getTracks().forEach(track=>track.stop());
    stream.current=null;
    if(video.current)video.current.srcObject=null;
    setCamera('off');
  },[]);

  // After the one-time reload requested by startCamera: start the camera, or explain if it is still switched off.
  const reloadedForCamera=useRef(false);
  const startLatest=useRef<()=>Promise<void>>(async()=>{});
  useEffect(()=>{
    if(!takeReloadFlag())return;
    reloadedForCamera.current=true;
    if(cameraAllowedByPolicy()===false){setError(POLICY_BLOCKED);return}
    void startLatest.current();
  },[]);

  useEffect(()=>{
    const hidden=()=>{if(document.visibilityState==='hidden')stopCamera()};
    document.addEventListener('visibilitychange',hidden);
    return ()=>{document.removeEventListener('visibilitychange',hidden);cancelAnimationFrame(frame.current);stream.current?.getTracks().forEach(track=>track.stop())};
  },[stopCamera]);

  async function onFiles(files:File[]){
    const file=files[0];
    if(!file||busy)return;
    stopCamera();
    setError('');setBusy(true);
    const measure=beginToolAnalytics('qr-code-scanner');
    try{
      if(!file.size)throw Error('This file is empty.');
      if(file.size>MAX_BYTES)throw Error(`This image is ${formatBytes(file.size)}. Choose an image up to 20 MB.`);
      const header=await readHeader(file);
      const kind=sniffImage(header);
      if(!(kind==='jpeg'||kind==='png'||kind==='webp'||kind==='gif'||isBmp(header)))throw Error('Choose a JPG, PNG, WebP, GIF or BMP image.');
      if(preview)urls.revoke(preview.url);
      setPreview({url:urls.create(file),name:file.name,size:file.size});
      const image=await decodeImage(file);
      try{
        if(image.width*image.height>60_000_000)throw Error('This image is larger than 60 megapixels. Crop it around the QR code first.');
        const text=await scanImage(image.source,image.width,image.height);
        if(text===null){measure('failed');setResult(null);setError('No QR code found in this image. Make sure the whole code is visible, sharp and not too small, with a light border around it. Crop the image closer to the code and try again.');return}
        accept(text,'image');measure('completed');
      }finally{image.close()}
    }catch(e){measure('failed');setError((e as Error).message||'The image could not be read.')}
    finally{setBusy(false)}
  }

  async function startCamera(index=deviceIndex){
    setError('');
    if(!navigator.mediaDevices?.getUserMedia){setError(window.isSecureContext?'This browser cannot use the camera. Upload a photo of the code instead.':'Camera scanning needs a secure (https) connection. Upload a photo of the code instead.');return}
    if(cameraAllowedByPolicy()===false){
      // Already reloaded once and still switched off: say so instead of reloading again.
      if(reloadedForCamera.current){setError(POLICY_BLOCKED);return}
      // Load this page itself so its camera=(self) policy applies, then start the camera (see RELOAD_FLAG).
      try{sessionStorage.setItem(RELOAD_FLAG,'1')}catch{/* storage off: the user selects Start camera again after the reload */}
      setCamera('starting');
      window.location.reload();
      return;
    }
    stopCamera();
    setCamera('starting');
    const measure=beginToolAnalytics('qr-code-scanner');
    try{
      const chosen=devices[index]?.deviceId;
      const media=await navigator.mediaDevices.getUserMedia({audio:false,video:chosen?{deviceId:{exact:chosen}}:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}});
      stream.current=media;
      const element=video.current;
      if(!element){media.getTracks().forEach(t=>t.stop());return}
      element.srcObject=media;
      await element.play();
      setCamera('on');
      try{
        const list=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput');
        setDevices(list);
        const active=media.getVideoTracks()[0]?.getSettings().deviceId;
        const at=list.findIndex(d=>d.deviceId===active);
        if(at>=0)setDeviceIndex(at);
      }catch{/* the switch button stays hidden */}
      const jsQR=await loadDecoder();
      const canvas=document.createElement('canvas');
      const context=canvas.getContext('2d',{willReadFrequently:true});
      let tick=0;
      const loop=()=>{
        if(!stream.current||!context)return;
        const v=video.current;
        if(v&&v.readyState>=2&&v.videoWidth){
          const scale=Math.min(1,720/Math.max(v.videoWidth,v.videoHeight));
          const w=Math.round(v.videoWidth*scale),h=Math.round(v.videoHeight*scale);
          if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
          context.drawImage(v,0,0,w,h);
          // Every few frames also try inverted colours (light code on a dark background).
          const found=jsQR(context.getImageData(0,0,w,h).data,w,h,{inversionAttempts:tick++%4===3?'onlyInvert':'dontInvert'});
          if(found?.data){accept(found.data,'camera');measure('completed');stopCamera();return}
        }
        frame.current=requestAnimationFrame(loop);
      };
      frame.current=requestAnimationFrame(loop);
    }catch(e){
      measure('failed');stopCamera();setError(cameraError(e));
    }
  }

  startLatest.current=()=>startCamera(0);

  function switchCamera(){
    if(devices.length<2)return;
    const next=(deviceIndex+1)%devices.length;
    setDeviceIndex(next);
    void startCamera(next);
  }

  function openLink(url:string){window.open(url,'_blank','noopener,noreferrer');setConfirmOpen(false)}

  const parsed=result?.parsed;
  return <div className={styles.split}>
    <div className={styles.stack}>
      <div className={styles.panel+' '+styles.stack}>
        <h2 className={styles.heading}>Scan an image</h2>
        <FileDrop accept=".jpg,.jpeg,.png,.webp,.gif,.bmp,image/*" disabled={busy} title="Choose an image with a QR code" hint="JPG, PNG, WebP, GIF or BMP up to 20 MB. A photo or a screenshot both work." button={busy?'Scanning…':'Choose image'} onFiles={files=>void onFiles(files)} paste inputLabel="Image with a QR code"/>
        {preview&&<figure className={styles.stack} style={{margin:0,gap:6}}>
          <img className={local.thumb} src={preview.url} alt="The image you chose"/>
          <figcaption className={styles.small}>{preview.name} · {formatBytes(preview.size)}</figcaption>
        </figure>}
        {busy&&<p className={styles.info} role="status">Looking for a QR code…</p>}
      </div>
      <div className={styles.panel+' '+styles.stack}>
        <h2 className={styles.heading}>Scan with your camera</h2>
        <div className={local.camera}>
          <video ref={video} muted playsInline aria-label="Camera preview" hidden={camera==='off'}/>
          {camera==='on'&&<span className={local.frame} aria-hidden="true"/>}
          {camera==='off'&&<p className={local.cameraIdle}>The camera starts only when you select Start camera. The video stays on your device.</p>}
        </div>
        <div className={styles.row}>
          {camera==='off'
            ?<button type="button" className={'btn btn-primary '+styles.button} onClick={()=>void startCamera()}><Camera size={17} aria-hidden="true"/>Start camera</button>
            :<button type="button" className={'btn btn-outline '+styles.button} onClick={stopCamera}><CameraOff size={17} aria-hidden="true"/>{camera==='starting'?'Starting…':'Stop camera'}</button>}
          {camera==='on'&&devices.length>1&&<button type="button" className={'btn btn-outline '+styles.button} onClick={switchCamera}><SwitchCamera size={17} aria-hidden="true"/>Switch camera</button>}
        </div>
        {camera==='on'&&<p className={styles.small} role="status">Point the camera at a QR code and hold it steady inside the frame.</p>}
      </div>
    </div>

    <div className={styles.panel+' '+styles.stack} aria-live="polite">
      <h2 className={styles.heading}>Result</h2>
      {error&&<p className={styles.error} role="alert">{error}</p>}
      {!result&&!error&&<p className={styles.muted}>Scan an image or use your camera. The content of the QR code appears here. Links are never opened automatically.</p>}
      {result&&parsed&&<>
        <div className={styles.row} style={{justifyContent:'space-between'}}>
          <span className={local.kind} data-testid="qr-kind">{parsed.label}</span>
          <span className={styles.small}>Scanned from {result.source==='camera'?'the camera':'an image'} at {result.at}</span>
        </div>
        {parsed.fields.length>0&&<dl className={local.fields}>{parsed.fields.map(([k,v],i)=><div key={i} style={{display:'contents'}}><dt>{k}</dt><dd>{v||'—'}</dd></div>)}</dl>}
        {parsed.kind==='wifi'&&parsed.secret&&<div className={styles.stack} style={{gap:8}}>
          <p className={styles.small}>Password: <span className={local.raw} style={{display:'inline',padding:'2px 6px'}} data-testid="wifi-password">{showSecret?parsed.secret:'•'.repeat(Math.min(12,parsed.secret.length))}</span></p>
          <div className={styles.row}>
            <button type="button" className={styles.linkButton} onClick={()=>setShowSecret(s=>!s)}>{showSecret?<EyeOff size={15} aria-hidden="true"/>:<Eye size={15} aria-hidden="true"/>} {showSecret?'Hide password':'Show password'}</button>
            <button type="button" className={styles.linkButton} onClick={()=>void secret.copy(parsed.secret!)}><Copy size={15} aria-hidden="true"/> {secret.label}</button>
          </div>
        </div>}
        <div className={styles.field}>
          <span className={styles.label}>Raw content</span>
          <pre className={local.raw} data-testid="qr-text">{parsed.kind==='wifi'&&parsed.secret&&!showSecret?result.text.replace(/(P:)((?:\\.|[^;])*)/i,'$1••••••'):result.text}</pre>
        </div>
        <div className={styles.row}>
          <button type="button" className={'btn btn-outline '+styles.button} onClick={()=>void raw.copy(result.text)}><Copy size={17} aria-hidden="true"/>{raw.label}</button>
          {parsed.url&&!confirmOpen&&<button type="button" className={'btn btn-primary '+styles.button} onClick={()=>setConfirmOpen(true)}><ExternalLink size={17} aria-hidden="true"/>Open link</button>}
          <button type="button" className={styles.linkButton} onClick={()=>{setResult(null);setError('')}}><RefreshCw size={15} aria-hidden="true"/> Scan another</button>
        </div>
        {parsed.url&&confirmOpen&&<div className={styles.notice+' '+styles.stack} style={{gap:8}}>
          <span>Check the address before you continue. QR codes can point to fake sites that copy real ones.<br/><strong style={{overflowWrap:'anywhere'}}>{new URL(parsed.url).hostname}</strong></span>
          <div className={styles.row}>
            <button type="button" className={'btn btn-primary '+styles.buttonSmall} onClick={()=>openLink(parsed.url!)}>Open in a new tab</button>
            <button type="button" className={styles.linkButton} onClick={()=>setConfirmOpen(false)}>Cancel</button>
          </div>
        </div>}
      </>}
      {history.length>1&&<div className={styles.stack} style={{gap:8}}>
        <h3 className={styles.heading} style={{fontSize:15}}>Earlier scans in this session</h3>
        <ul className={local.history}>{history.filter(h=>h.id!==result?.id).map(h=><li key={h.id}><button type="button" onClick={()=>{setResult(h);setShowSecret(false);setConfirmOpen(false);setError('')}}>{h.parsed.label}: {h.parsed.kind==='wifi'?h.parsed.fields[0]?.[1]:h.text.slice(0,80)}</button></li>)}</ul>
        <p className={styles.small}>This list is kept only in this tab and disappears when you close it.</p>
      </div>}
    </div>
  </div>;
}
