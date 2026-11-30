'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {letterbox} from '@/lib/advanced/matte';
import type {WorkerRequest,WorkerWarmup} from '../../../workers/background.worker';
import {canvasOf} from './image';

/**
 * Subject cutout for the Product Photo Maker and Photo to Sticker Maker. It reuses, unchanged, the on-device
 * segmentation worker of the Remove Background tool (workers/background.worker.ts: BiRefNet Lite 512 with ONNX Runtime
 * Web, edge refinement and colour decontamination), with the same message protocol as components/BackgroundRemover.tsx.
 */
export type Cutout={alpha:Uint8ClampedArray;foreground:Uint8ClampedArray;backend:string;inferenceMs:number};
type WorkerReply={id:number;stage?:string;progress?:number;error?:string;mask?:Uint8ClampedArray;foreground?:Uint8ClampedArray;backend?:string;inferenceMs?:number};

/** Neutral padding colour the model expects (same value as PAD_FILL in lib/advanced/server-engine.ts). */
const PAD_FILL='rgb(124,116,104)';
const MODEL_SIZE=512;
const TIMEOUT=180_000;

function modelInput(source:ImageData){
  const box=letterbox(source.width,source.height,MODEL_SIZE);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=MODEL_SIZE;
  const context=canvas.getContext('2d',{willReadFrequently:true});
  if(!context)throw Error('Your browser could not prepare the image for the AI model.');
  context.fillStyle=PAD_FILL;context.fillRect(0,0,MODEL_SIZE,MODEL_SIZE);
  context.imageSmoothingQuality='high';
  context.drawImage(canvasOf(source),box.x,box.y,box.w,box.h);
  return {pixels:context.getImageData(0,0,MODEL_SIZE,MODEL_SIZE).data,box};
}

export function useSegmentation(){
  const worker=useRef<Worker|null>(null);
  const pending=useRef<{id:number;reject:(error:Error)=>void}|null>(null);
  const [stage,setStage]=useState('');
  const [progress,setProgress]=useState<number|null>(null);

  const stop=useCallback(()=>{worker.current?.terminate();worker.current=null},[]);
  useEffect(()=>()=>{pending.current?.reject(Error('Cancelled.'));pending.current=null;stop()},[stop]);

  const ensure=useCallback(()=>{
    if(!worker.current){
      worker.current=new Worker(new URL('../../../workers/background.worker.ts',import.meta.url),{type:'module'});
    }
    return worker.current;
  },[]);

  /** Starts loading the model in the background (no result message). */
  const warm=useCallback(()=>{
    try{const message:WorkerWarmup={id:0,origin:location.origin,kind:'object',warm:true};ensure().postMessage(message)}catch{/* segment() reports problems */}
  },[ensure]);

  const cancel=useCallback(()=>{
    pending.current?.reject(Error('Cancelled.'));pending.current=null;stop();setStage('');setProgress(null);
  },[stop]);

  const segment=useCallback((source:ImageData)=>new Promise<Cutout>((resolve,reject)=>{
    if(pending.current){reject(Error('Another image is still being processed.'));return}
    const id=Date.now()+Math.floor(Math.random()*1000);
    let timer:ReturnType<typeof setTimeout>|undefined;
    const done=()=>{clearTimeout(timer);pending.current=null;setProgress(null)};
    const fail=(error:Error)=>{done();reject(error)};
    // The watchdog restarts on every worker message, so a slow but progressing model download is not cut off.
    const arm=()=>{clearTimeout(timer);timer=setTimeout(()=>{stop();fail(Error('Processing timed out on this device. Try a smaller image or a device with more memory.'))},TIMEOUT)};
    pending.current={id,reject:error=>{clearTimeout(timer);pending.current=null;setProgress(null);reject(error)}};
    try{
      const current=ensure();
      current.onerror=()=>{stop();fail(Error('The on-device AI worker could not start. Check that your browser supports WebAssembly and has enough memory.'))};
      current.onmessage=(event:MessageEvent<WorkerReply>)=>{
        const data=event.data;
        if(data.id!==id)return;
        arm();
        if(data.stage){setStage(data.stage);setProgress(data.progress??null);return}
        if(data.error){stop();fail(Error(data.error));return}
        if(!data.mask)return;
        let low=255,high=0;for(const a of data.mask){if(a<low)low=a;if(a>high)high=a}
        if(high-low<15){fail(Error('No clear subject was found in this photo. Try a photo where the subject stands out from its surroundings.'));return}
        done();
        resolve({alpha:data.mask,foreground:data.foreground&&data.foreground.length===source.data.length?data.foreground:new Uint8ClampedArray(source.data),backend:data.backend==='webgpu'?'WebGPU':'CPU',inferenceMs:data.inferenceMs??0});
      };
      arm();
      setStage('Preparing the image...');
      const local=modelInput(source);
      const rgba=new Uint8ClampedArray(source.data);
      const request:WorkerRequest={id,origin:location.origin,kind:'object',width:source.width,height:source.height,rgba,local};
      current.postMessage(request,[rgba.buffer,local.pixels.buffer]);
    }catch(error){fail(error instanceof Error?error:Error(String(error)))}
  }),[ensure,stop]);

  return {segment,warm,cancel,stage,progress,setStage};
}
