/// <reference lib="webworker" />
/**
 * AI Object Remover worker: runs the MI-GAN inpainting model with ONNX Runtime Web (WebAssembly) on the device.
 * Same runtime files as the background remover (/engines/ort-wasm-simd-threaded.*). The model is downloaded once,
 * checked against its SHA-256 hash and kept in the Cache API; images never leave the browser.
 */
import type * as Ort from 'onnxruntime-web/wasm';
import {moduleUrl} from '../../module-url';
import {INPAINT_MODEL,type InpaintMessage,type InpaintRequest,type InpaintWarmup} from './model';
import {compositeResult,modelMask,toPlanarRgb} from './geometry';

type OrtModule=typeof Ort;
const scope=self as unknown as DedicatedWorkerGlobalScope;
let ort:OrtModule|undefined;
let session:Ort.InferenceSession|undefined;
let loading:Promise<void>|undefined;
let listener=0;
const post=(message:InpaintMessage,transfer:Transferable[]=[])=>scope.postMessage(message,transfer);
const progress=(stage:string,value?:number)=>post({id:listener,stage,...(value===undefined?{}:{progress:value})});

async function runtime(origin:string){
  if(ort)return ort;
  const engine=await import('onnxruntime-web/wasm') as unknown as OrtModule;
  engine.env.wasm.numThreads=self.crossOriginIsolated?Math.max(1,Math.min(4,(navigator.hardwareConcurrency||2)-1)):1;
  engine.env.wasm.wasmPaths={mjs:await moduleUrl(`${origin}/engines/ort-wasm-simd-threaded.mjs`),wasm:`${origin}/engines/ort-wasm-simd-threaded.wasm`};
  ort=engine;
  return engine;
}

async function modelBytes(origin:string){
  const url=origin+INPAINT_MODEL.path+'?v='+INPAINT_MODEL.sha256.slice(0,12);
  let cache:Cache|undefined;
  try{
    cache=await caches.open('editgoo-inpaint-v1');
    const stored=await cache.match(url);
    if(stored){progress('Loading the cached AI model...',100);return new Uint8Array(await stored.arrayBuffer())}
  }catch{/* Storage disabled or full: the model still works, it is just downloaded again next time. */}
  const response=await fetch(url);
  if(response.status===404)throw Error('The AI inpainting model is not installed on this server. The site operator needs to run "npm run setup:inpaint-model".');
  if(!response.ok)throw Error('The AI model could not be downloaded (HTTP '+response.status+'). Check your connection and try again.');
  const reader=response.body?.getReader();
  if(!reader)throw Error('This browser cannot stream the AI model download. Try a current version of Chrome, Edge, Firefox or Safari.');
  const total=Number(response.headers.get('Content-Length'))||INPAINT_MODEL.bytes;
  const chunks:Uint8Array[]=[];let loaded=0,last=-1;
  for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    chunks.push(value);loaded+=value.length;
    const percent=Math.min(99,Math.round(loaded/total*100));
    if(percent!==last){last=percent;progress(`Downloading the AI model (${INPAINT_MODEL.sizeLabel}, first use only)...`,percent)}
  }
  const bytes=new Uint8Array(loaded);let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}
  if(bytes.length!==INPAINT_MODEL.bytes)throw Error('The AI model download was incomplete. Try again.');
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(v=>v.toString(16).padStart(2,'0')).join('');
  if(hash!==INPAINT_MODEL.sha256)throw Error('The AI model file failed its integrity check and was not used.');
  try{await cache?.put(url,new Response(bytes,{headers:{'Content-Type':'application/octet-stream'}}))}catch{/* quota: not cached */}
  return bytes;
}

async function ensureSession(origin:string,id:number){
  listener=id;
  if(session)return;
  if(!loading){
    loading=(async()=>{
      const engine=await runtime(origin);
      const bytes=await modelBytes(origin);
      progress('Starting the AI model...',100);
      session=await engine.InferenceSession.create(bytes,{executionProviders:['wasm'],graphOptimizationLevel:'all'});
    })();
    loading.catch(()=>{loading=undefined});
  }
  await loading;
}

scope.onmessage=async(event:MessageEvent<InpaintRequest|InpaintWarmup>)=>{
  if('warm' in event.data){
    try{await ensureSession(event.data.origin,0)}catch{/* the real request reports errors */}
    return;
  }
  const {id,origin,width,height,rgba,hole}=event.data;
  let image:Ort.Tensor|undefined,mask:Ort.Tensor|undefined,outputs:Record<string,Ort.Tensor>|undefined;
  try{
    if(rgba.length!==width*height*4||hole.length!==width*height)throw Error('The image and selection sizes do not match.');
    await ensureSession(origin,id);
    const engine=ort!;
    post({id,stage:'Filling the selected area with AI...'});
    image=new engine.Tensor('uint8',toPlanarRgb(rgba,width,height),[1,3,height,width]);
    mask=new engine.Tensor('uint8',modelMask(hole),[1,1,height,width]);
    const started=performance.now();
    outputs=await session!.run({image,mask});
    const output=outputs.result??outputs[session!.outputNames[0]];
    if(output.type!=='uint8'||output.dims.join()!==[1,3,height,width].join())throw Error('The AI model returned an unexpected result.');
    const result=compositeResult(rgba,await output.getData() as Uint8Array,hole,width,height);
    post({id,result,inferenceMs:Math.round(performance.now()-started)},[result.buffer]);
  }catch(error){
    const message=error instanceof Error?error.message:String(error);
    post({id,error:/memory|allocation|RangeError/i.test(message)?'This device ran out of memory for an image this large. Try a smaller image.':message});
  }finally{
    image?.dispose();mask?.dispose();
    if(outputs)for(const tensor of Object.values(outputs))tensor.dispose();
  }
};
