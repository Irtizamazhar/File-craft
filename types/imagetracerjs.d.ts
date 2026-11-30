// Minimal typings for imagetracerjs 1.2.6 (Unlicense), which ships without TypeScript declarations.
// The package is a UMD file whose CommonJS branch exports one ImageTracer instance.
declare module 'imagetracerjs'{
  type RGBA={r:number;g:number;b:number;a:number};
  type Segment={type:'L'|'Q';x1:number;y1:number;x2:number;y2:number;x3?:number;y3?:number};
  type TracedPath={segments:Segment[];holechildren:number[];isholepath:boolean;boundingbox:number[]};
  type TraceData={layers:TracedPath[][];palette:RGBA[];width:number;height:number};
  type ImageDataLike={width:number;height:number;data:Uint8ClampedArray};
  const tracer:{
    versionnumber:string;
    imagedataToTracedata(imgd:ImageDataLike,options?:Record<string,unknown>|string):TraceData;
    imagedataToSVG(imgd:ImageDataLike,options?:Record<string,unknown>|string):string;
    optionpresets:Record<string,Record<string,unknown>>;
  };
  export default tracer;
}
