/// <reference lib="webworker" />
/**
 * Real-ESRGAN general v3 (SRVGGNetCompact, BSD-3-Clause, exported from the official xinntao/Real-ESRGAN weights) on the
 * ONNX Runtime the site already ships. The image is processed in fixed-size tiles with overlap; each 4× tile is reduced
 * with a box filter when the requested output is 2× or 1× (enhancement at the original size).
 * Models: 'strong' = realesr-general-x4v3 (more noise removal), 'light' = realesr-general-wdn-x4v3 (keeps more texture),
 * 'balanced' = the average of both outputs.
 */
import type * as Ort from 'onnxruntime-web/wasm';
import {moduleUrl} from '../module-url';

export const ESRGAN_MODELS={strong:{file:'realesr-general-x4v3.onnx',bytes:4866420},light:{file:'realesr-general-wdn-x4v3.onnx',bytes:4866420}} as const;
export type EsrganMode='strong'|'light'|'balanced';
export type EsrganRequest={id:number;mode:EsrganMode;scale:1|2|4;width:number;height:number;pixels:Uint8ClampedArray};
export type EsrganMessage=
  |{id:number;type:'status';message:string;progress:number}
  |{id:number;type:'done';width:number;height:number;pixels:Uint8ClampedArray;backend:'webgpu'|'wasm'}
  |{id:number;type:'error';message:string};

const TILE=128,PAD=10,SIZE=TILE+PAD*2,FACTOR=4;
type OrtModule=typeof Ort;
type GpuNavigator={gpu?:{requestAdapter():Promise<{isFallbackAdapter?:boolean;info?:{isFallbackAdapter?:boolean;vendor?:string;architecture?:string}}|null>}};
const scope=self as unknown as DedicatedWorkerGlobalScope;
const sessions=new Map<string,Promise<Ort.InferenceSession>>();
let runtime:Promise<{ort:OrtModule;backend:'webgpu'|'wasm'}>|null=null;

function loadRuntime(origin:string){
  runtime??=(async()=>{
    let webgpu=false;
    try{
      const adapter=await (navigator as GpuNavigator).gpu?.requestAdapter();
      const info=adapter?.info;
      // Same rule as the background remover: software adapters and older Intel integrated GPUs run faster on the CPU.
      webgpu=!!adapter&&!(info?.isFallbackAdapter??adapter?.isFallbackAdapter)&&!(info?.vendor==='intel'&&/^gen-\d$/.test(info.architecture??''));
    }catch{webgpu=false}
    let ort:OrtModule;
    if(webgpu){try{ort=await import('onnxruntime-web/webgpu') as unknown as OrtModule}catch{webgpu=false;ort=await import('onnxruntime-web/wasm')}}
    else ort=await import('onnxruntime-web/wasm');
    ort.env.wasm.numThreads=scope.crossOriginIsolated?Math.max(1,Math.min(4,(navigator.hardwareConcurrency||2)-1)):1;
    const build=webgpu?'ort-wasm-simd-threaded.asyncify':'ort-wasm-simd-threaded';
    ort.env.wasm.wasmPaths={mjs:await moduleUrl(`${origin}/engines/${build}.mjs`),wasm:`${origin}/engines/${build}.wasm`};
    return {ort,backend:webgpu?'webgpu':'wasm'};
  })();
  runtime.catch(()=>{runtime=null});
  return runtime;
}

async function modelBytes(origin:string,file:string,bytes:number){
  const url=`${origin}/models/${file}?v=esrgan-v3`;
  let cache:Cache|undefined;
  try{cache=await caches.open('editgoo-esrgan-v1');const stored=await cache.match(url);if(stored)return new Uint8Array(await stored.arrayBuffer())}catch{/* no cache */}
  const response=await fetch(url);
  if(!response.ok)throw Error('MODEL');
  const data=new Uint8Array(await response.arrayBuffer());
  if(data.length!==bytes)throw Error('MODEL');
  try{await cache?.put(url,new Response(data))}catch{/* quota */}
  return data;
}

async function session(origin:string,which:'strong'|'light'){
  let pending=sessions.get(which);
  if(!pending){
    pending=(async()=>{
      const {ort,backend}=await loadRuntime(origin);
      const model=ESRGAN_MODELS[which];
      const data=await modelBytes(origin,model.file,model.bytes);
      try{return await ort.InferenceSession.create(data,{executionProviders:[backend],graphOptimizationLevel:'all'})}
      catch(error){if(backend==='webgpu')return ort.InferenceSession.create(data,{executionProviders:['wasm'],graphOptimizationLevel:'all'});throw error}
    })();
    pending.catch(()=>sessions.delete(which));
    sessions.set(which,pending);
  }
  return pending;
}

/** Copies a SIZE×SIZE window starting at (x, y) into planar RGB floats, repeating edge pixels outside the image. */
function tileInput(pixels:Uint8ClampedArray,width:number,height:number,x:number,y:number){
  const plane=SIZE*SIZE,data=new Float32Array(plane*3);
  for(let ty=0;ty<SIZE;ty++){
    const sy=Math.min(height-1,Math.max(0,y+ty));
    for(let tx=0;tx<SIZE;tx++){
      const sx=Math.min(width-1,Math.max(0,x+tx));
      const i=(sy*width+sx)*4,o=ty*SIZE+tx;
      data[o]=pixels[i]/255;data[o+plane]=pixels[i+1]/255;data[o+plane*2]=pixels[i+2]/255;
    }
  }
  return data;
}

scope.onmessage=async(event:MessageEvent<EsrganRequest>)=>{
  const {id,mode,scale,width,height,pixels}=event.data;
  const status=(message:string,progress:number)=>scope.postMessage({id,type:'status',message,progress} satisfies EsrganMessage);
  try{
    const origin=scope.location.origin;
    status('Loading the AI model',0);
    const {ort,backend}=await loadRuntime(origin);
    const models=mode==='balanced'?[await session(origin,'strong'),await session(origin,'light')]:[await session(origin,mode)];
    const outWidth=width*scale,outHeight=height*scale,shrink=FACTOR/scale;
    const out=new Uint8ClampedArray(outWidth*outHeight*4);
    const cols=Math.ceil(width/TILE),rows=Math.ceil(height/TILE),total=cols*rows;
    const big=SIZE*FACTOR,plane=big*big;
    let done=0;
    for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
      const x0=col*TILE,y0=row*TILE,tw=Math.min(TILE,width-x0),th=Math.min(TILE,height-y0);
      const input=new ort.Tensor('float32',tileInput(pixels,width,height,x0-PAD,y0-PAD),[1,3,SIZE,SIZE]);
      const outputs:Float32Array[]=[];
      for(const model of models){const result=await model.run({input});outputs.push(await result.output.getData() as Float32Array)}
      const rgb=outputs.length===1?outputs[0]:outputs[0].map((v,i)=>(v+outputs[1][i])/2);
      // Keep the centre of the 4× tile (dropping the padding) and reduce it to the requested scale with a box filter.
      for(let oy=0;oy<th*scale;oy++)for(let ox=0;ox<tw*scale;ox++){
        let r=0,g=0,b=0;
        for(let dy=0;dy<shrink;dy++)for(let dx=0;dx<shrink;dx++){
          const by=PAD*FACTOR+oy*shrink+dy,bx=PAD*FACTOR+ox*shrink+dx,k=by*big+bx;
          r+=rgb[k];g+=rgb[k+plane];b+=rgb[k+plane*2];
        }
        const n=shrink*shrink,o=((y0*scale+oy)*outWidth+x0*scale+ox)*4;
        out[o]=Math.round(Math.min(1,Math.max(0,r/n))*255);out[o+1]=Math.round(Math.min(1,Math.max(0,g/n))*255);out[o+2]=Math.round(Math.min(1,Math.max(0,b/n))*255);
        // Transparency is scaled with bilinear interpolation (the model only handles colour).
        const sx=Math.min(width-1,Math.max(0,(x0*scale+ox+0.5)/scale-0.5)),sy=Math.min(height-1,Math.max(0,(y0*scale+oy+0.5)/scale-0.5));
        const ax=Math.floor(sx),ay=Math.floor(sy),fx=sx-ax,fy=sy-ay,bx2=Math.min(width-1,ax+1),by2=Math.min(height-1,ay+1);
        const a=(p:number,q:number)=>pixels[(q*width+p)*4+3];
        out[o+3]=Math.round(a(ax,ay)*(1-fx)*(1-fy)+a(bx2,ay)*fx*(1-fy)+a(ax,by2)*(1-fx)*fy+a(bx2,by2)*fx*fy);
      }
      done++;
      status(backend==='webgpu'?'Enhancing with your graphics card':'Enhancing on your processor',done/total);
    }
    scope.postMessage({id,type:'done',width:outWidth,height:outHeight,pixels:out,backend} satisfies EsrganMessage,[out.buffer]);
  }catch(error){
    scope.postMessage({id,type:'error',message:error instanceof Error?error.message:String(error)} satisfies EsrganMessage);
  }
};
