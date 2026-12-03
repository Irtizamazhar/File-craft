'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {beginToolAnalytics} from '@/lib/analytics';
import {frameRegion} from '@/lib/new-tools/qr-code-scanner';
import {createQrDecoder} from './decode';

const reloadKey='editgoo.qr-scanner.camera-reload';
type CameraStatus='off'|'starting'|'on';
type Capabilities=MediaTrackCapabilities&{torch?:boolean;zoom?:{min:number;max:number;step?:number};focusMode?:string[]};
type CameraSettings=MediaTrackSettings&{zoom?:number};
type CameraOptions=MediaTrackConstraintSet&{torch?:boolean;zoom?:number;focusMode?:string};
type Policy=Document&{permissionsPolicy?:{allowsFeature(feature:string):boolean};featurePolicy?:{allowsFeature(feature:string):boolean}};

function policyAllowsCamera(){
  const doc=document as Policy;
  try{return (doc.permissionsPolicy??doc.featurePolicy)?.allowsFeature('camera')!==false}catch{return true}
}

function cameraError(error:unknown){
  const name=(error as {name?:string})?.name;
  if(name==='NotAllowedError'||name==='SecurityError')return 'Camera access was blocked. Allow it in browser settings or choose Upload Image.';
  if(name==='NotFoundError'||name==='OverconstrainedError')return 'No usable camera was found. Try uploading an image.';
  if(name==='NotReadableError'||name==='AbortError')return 'The camera is busy or could not start. Close other apps using it and try again.';
  return 'The camera or scanner could not start. Try again or upload an image.';
}

function stopTracks(stream:MediaStream|null){stream?.getTracks().forEach(track=>track.stop())}

export function useCamera(found:(text:string)=>void,report:(text:string)=>void){
  const video=useRef<HTMLVideoElement>(null),overlay=useRef<HTMLDivElement>(null);
  const stream=useRef<MediaStream|null>(null);
  const epoch=useRef(0),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const pending=useRef(false),resumed=useRef(false),decodeTask=useRef<Promise<string|null>|null>(null);
  const [status,setStatus]=useState<CameraStatus>('off');
  const [devices,setDevices]=useState<MediaDeviceInfo[]>([]);
  const [device,setDevice]=useState('');
  const [capabilities,setCapabilities]=useState<Capabilities>({});
  const [torch,setTorch]=useState(false),[zoom,setZoom]=useState(1);
  const [adjusting,setAdjusting]=useState(false);
  const adjustment=useRef(false);

  const release=useCallback(()=>{
    epoch.current++;
    clearTimeout(timer.current);
    const active=stream.current;
    stream.current=null;
    stopTracks(active);
    if(video.current)video.current.srcObject=null;
  },[]);

  const stop=useCallback(()=>{
    release();setStatus('off');setCapabilities({});setTorch(false);setAdjusting(false);
  },[release]);

  const start=useCallback(async(deviceId?:string)=>{
    if(pending.current){report('Finish the camera permission prompt before trying again.');return}
    if(!navigator.mediaDevices?.getUserMedia){
      report(window.isSecureContext?'Camera access is unavailable in this browser. Use Upload Image.':'Camera access requires HTTPS. Use Upload Image.');
      return;
    }
    if(!policyAllowsCamera()){
      if(resumed.current){report('Camera access is disabled for this page. Use Upload Image.');return}
      try{sessionStorage.setItem(reloadKey,'1')}catch{/* A fresh page can still request the camera manually. */}
      window.location.reload();
      return;
    }

    stop();report('');setStatus('starting');
    const id=epoch.current,current=()=>id===epoch.current;
    pending.current=true;
    const measure=beginToolAnalytics('qr-code-scanner');
    try{
      const selection=deviceId?{deviceId:{exact:deviceId}}:{facingMode:{ideal:'environment'}};
      let media:MediaStream;
      try{
        media=await navigator.mediaDevices.getUserMedia({audio:false,video:{...selection,width:{ideal:1920},height:{ideal:1080},frameRate:{ideal:24}}});
      }catch(error){
        if(!current())return;
        if((error as DOMException).name!=='OverconstrainedError')throw error;
        media=await navigator.mediaDevices.getUserMedia({audio:false,video:deviceId?selection:true});
      }
      const element=video.current;
      if(!current()||!element){stopTracks(media);return}
      stream.current=media;
      const track=media.getVideoTracks()[0];
      if(!track)throw new Error('No video track');
      track.addEventListener('ended',()=>{if(current()){stop();report('The camera stopped. Start it again or upload an image.')}},{once:true});
      const caps=(track.getCapabilities?.()??{}) as Capabilities;
      if(caps.focusMode?.includes('continuous')){
        void track.applyConstraints({advanced:[{focusMode:'continuous'} as CameraOptions]}).catch(()=>{});
      }
      element.srcObject=media;
      await element.play();
      if(!current())return;
      const settings=track.getSettings() as CameraSettings;
      setDevice(settings.deviceId??deviceId??'');setCapabilities(caps);setZoom(settings.zoom??caps.zoom?.min??1);setStatus('on');
      void navigator.mediaDevices.enumerateDevices?.().then(list=>{
        if(current())setDevices(list.filter(item=>item.kind==='videoinput'&&item.deviceId));
      }).catch(()=>{});

      const decoder=createQrDecoder();
      let tick=0,lastFrame=-1;
      const loop=async()=>{
        if(!current())return;
        try{
          const width=element.videoWidth,height=element.videoHeight;
          if(!decodeTask.current&&element.readyState>=2&&width&&height&&element.currentTime!==lastFrame){
            lastFrame=element.currentTime;
            const full={x:0,y:0,width,height};
            const rect=overlay.current?.getBoundingClientRect();
            const roi=rect?frameRegion(width,height,element.getBoundingClientRect(),rect):full;
            const task=decoder.frame(element,full,roi,tick++,current);
            decodeTask.current=task;
            const result=await task.finally(()=>{decodeTask.current=null});
            if(!current())return;
            if(result!==null){measure('completed');stop();found(result);return}
          }
          timer.current=setTimeout(()=>void loop(),150);
        }catch{
          if(current()){measure('failed');stop();report('Live decoding failed. Try restarting the camera or use Upload Image.')}
        }
      };
      void loop();
    }catch(error){
      if(current()){measure('failed');stop();report(cameraError(error))}
    }finally{pending.current=false}
  },[found,report,stop]);

  useEffect(()=>{
    const resume=setTimeout(()=>{
      try{
        if(sessionStorage.getItem(reloadKey)!=='1')return;
        sessionStorage.removeItem(reloadKey);
      }catch{return}
      resumed.current=true;
      void start();
    },0);
    const hidden=()=>{if(document.visibilityState==='hidden')stop()};
    document.addEventListener('visibilitychange',hidden);
    window.addEventListener('pagehide',stop);
    return ()=>{
      clearTimeout(resume);
      document.removeEventListener('visibilitychange',hidden);
      window.removeEventListener('pagehide',stop);
      release();
    };
  },[release,start,stop]);

  async function adjust(options:CameraOptions){
    const track=stream.current?.getVideoTracks()[0],id=epoch.current;
    if(!track||adjustment.current)return;
    adjustment.current=true;setAdjusting(true);
    try{
      await track.applyConstraints({advanced:[options]});
      if(id!==epoch.current)return;
      if(options.torch!==undefined)setTorch(options.torch);
      if(options.zoom!==undefined)setZoom((track.getSettings() as CameraSettings).zoom??options.zoom);
    }catch{
      if(id===epoch.current)report('This camera could not apply that setting.');
    }finally{adjustment.current=false;if(id===epoch.current)setAdjusting(false)}
  }

  function switchCamera(){
    if(devices.length<2)return;
    const index=devices.findIndex(item=>item.deviceId===device);
    void start(devices[(index+1)%devices.length].deviceId);
  }

  return {video,overlay,status,start,stop,switchCamera,canSwitch:devices.length>1,capabilities,torch,zoom,adjust,adjusting,decodeTask};
}

