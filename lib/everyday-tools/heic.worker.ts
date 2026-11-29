/// <reference lib="webworker" />
/**
 * HEIC/HEIF → JPG in a classic Web Worker. libheif (LGPL-3.0) is loaded unmodified from /engines/libheif/
 * (copied from the libheif-js package by scripts/copy-tool-engines.mjs), so it stays a separate, replaceable file.
 * The decoder applies the HEIF rotation and mirroring, and the JPG is encoded with OffscreenCanvas when available;
 * otherwise the RGBA pixels are returned for the page to encode.
 */
import {moduleUrl} from '../module-url';
type HeifImage={get_width():number;get_height():number;is_primary():boolean;has_alpha_channel():boolean;free():void;
  display(target:{data:Uint8ClampedArray;width:number;height:number},done:(result:unknown)=>void):void};
type LibHeif={HeifDecoder:new()=>{decoder:number|null;decode(bytes:Uint8Array):HeifImage[]};heif_context_free(context:number):void};
type Factory=(config:{locateFile:(file:string)=>string;onRuntimeInitialized:()=>void;onAbort:(reason:unknown)=>void})=>LibHeif;
export type HeicRequest={id:number;buffer:ArrayBuffer;quality:number;maxPixels:number};
export type HeicResponse={id:number;ok:true;width:number;height:number;count:number;blob?:Blob;pixels?:Uint8ClampedArray;alpha?:boolean}|{id:number;ok:false;error:string};

const scope=self as unknown as DedicatedWorkerGlobalScope&{libheif?:Factory};
let loading:Promise<LibHeif>|null=null;

function loadLibheif(){
  loading??=(async()=>{
    const base=new URL('/engines/libheif/',scope.location.origin).href;
    // Fetched as data and run from a text/javascript Blob, so hosts that label engine files text/plain still work
    // (see lib/module-url.ts). This build compiles libheif.wasm synchronously from bytes, so its MIME type does not matter.
    const script=await moduleUrl(base+'libheif.js').catch(()=>{throw Error('LOAD')});
    return new Promise<LibHeif>((resolve,reject)=>{
      try{
        scope.importScripts(script);
        if(typeof scope.libheif!=='function')throw Error('LOAD');
        const instance:LibHeif=scope.libheif({
          locateFile:file=>base+file,
          onRuntimeInitialized:()=>queueMicrotask(()=>resolve(instance)),
          onAbort:()=>reject(Error('LOAD'))
        });
      }catch{reject(Error('LOAD'))}
    });
  })();
  loading.catch(()=>{loading=null});
  return loading;
}

scope.onmessage=async(event:MessageEvent<HeicRequest>)=>{
  const {id,buffer,quality,maxPixels}=event.data;
  const reply=(message:HeicResponse,transfer:Transferable[]=[])=>scope.postMessage(message,transfer);
  try{
    const heif=await loadLibheif();
    const decoder=new heif.HeifDecoder();
    let images:HeifImage[]=[];
    try{
      images=decoder.decode(new Uint8Array(buffer));
      if(!images.length)throw Error('NO_IMAGE');
      const image=images.find(item=>item.is_primary())??images[0];
      const width=image.get_width(),height=image.get_height();
      if(!width||!height)throw Error('DECODE');
      if(width*height>maxPixels)throw Error(`TOO_LARGE:${width}x${height}`);
      const data=new Uint8ClampedArray(width*height*4);
      await new Promise<void>((resolve,reject)=>image.display({data,width,height},result=>result?resolve():reject(Error('DECODE'))));
      const alpha=image.has_alpha_channel();
      if(typeof OffscreenCanvas!=='undefined'){
        const canvas=new OffscreenCanvas(width,height);
        const context=canvas.getContext('2d');
        if(context&&typeof canvas.convertToBlob==='function'){
          const pixels=new ImageData(data,width,height);
          if(alpha){
            // JPG has no transparency: put transparent areas on white instead of black.
            const layer=new OffscreenCanvas(width,height);
            layer.getContext('2d')!.putImageData(pixels,0,0);
            context.fillStyle='#ffffff';context.fillRect(0,0,width,height);
            context.drawImage(layer,0,0);
          }else context.putImageData(pixels,0,0);
          const blob=await canvas.convertToBlob({type:'image/jpeg',quality});
          reply({id,ok:true,width,height,count:images.length,blob});
          return;
        }
      }
      reply({id,ok:true,width,height,count:images.length,pixels:data,alpha},[data.buffer]);
    }finally{
      for(const image of images){try{image.free()}catch{/* already released */}}
      if(decoder.decoder){try{heif.heif_context_free(decoder.decoder)}catch{/* already released */}decoder.decoder=null}
    }
  }catch(error){
    reply({id,ok:false,error:error instanceof Error?error.message:'DECODE'});
  }
};
