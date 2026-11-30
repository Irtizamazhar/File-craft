/// <reference lib="webworker" />
/** Vectorises RGBA pixels with imagetracerjs (Unlicense) off the main thread and returns an SVG made of paths only. */
import ImageTracer from 'imagetracerjs';
import {buildSvg,preprocessPixels,tracerOptions,type TraceSettings,type TraceData} from '../../../lib/new-tools/png-to-svg';

/** outputScale: drawing scale of the SVG (user scale × original size ÷ traced size). */
export type TraceRequest={width:number;height:number;pixels:Uint8ClampedArray;settings:TraceSettings;outputScale:number};
export type TraceResponse=
  |{type:'done';svg:string;paths:number;colors:number;width:number;height:number;ms:number}
  |{type:'error';message:string};

const scope=self as unknown as DedicatedWorkerGlobalScope;
scope.onmessage=(event:MessageEvent<TraceRequest>)=>{
  const started=performance.now();
  try{
    const {width,height,pixels,settings,outputScale}=event.data;
    if(pixels.length!==width*height*4)throw Error('The image data has the wrong size.');
    preprocessPixels(pixels,settings);
    const trace=ImageTracer.imagedataToTracedata({width,height,data:pixels},tracerOptions(settings)) as TraceData;
    const result=buildSvg(trace,settings,settings.preset==='detailed'?2:1,outputScale);
    if(!result.paths)throw Error('No shapes were found. Try more colours, a lower speck size or turn off "Leave white areas transparent".');
    scope.postMessage({type:'done',...result,ms:Math.round(performance.now()-started)} satisfies TraceResponse);
  }catch(error){
    scope.postMessage({type:'error',message:error instanceof Error?error.message:String(error)} satisfies TraceResponse);
  }
};
