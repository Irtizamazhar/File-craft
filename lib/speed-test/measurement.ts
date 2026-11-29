export type Direction='download'|'upload';
export type Provider='cloudflare'|'mlab';
export type Results={download:number|null;upload:number|null;ping:number|null;jitter:number|null};
export type MeasurementEvent=
  | {type:'phase';direction:Direction}
  | {type:'live';direction:Direction;mbps:number}
  | {type:'result';direction:Direction;mbps:number;ping:number|null;jitter?:number|null;source?:'client'|'server';provider?:Provider}
  | {type:'finish';date:string;error?:string};
export type State={
  phase:'idle'|'discovering'|'downloading'|'uploading'|'completed'|'failed'|'cancelled';
  live:number|null; results:Results; date:string|null; error?:string; uploadSource?:'client'|'server';
};
export const initial:State={phase:'idle',live:null,results:{download:null,upload:null,ping:null,jitter:null},date:null};
export const active=(state:State)=>['discovering','downloading','uploading'].includes(state.phase);

export function reduce(state:State,event:MeasurementEvent|{type:'start'}|{type:'cancel'}):State {
  if(event.type==='start')return active(state)?state:{...initial,phase:'discovering'};
  if(!active(state))return state;
  if(event.type==='cancel')return {...state,phase:'cancelled',live:null};
  if(event.type==='finish'){
    const missing=(['download','upload'] as const).filter(direction=>state.results[direction]===null);
    const error=event.error??(missing.length===2?'Download and upload tests could not finish.':
      missing.length===1?(missing[0]==='download'?'Download':'Upload')+' test could not finish.':undefined);
    return {...state,phase:error?'failed':'completed',live:null,date:event.date,error};
  }
  if(event.type==='phase')return {...state,phase:event.direction==='download'?'downloading':'uploading',live:null};
  if(state.phase!==(event.direction==='download'?'downloading':'uploading')||!Number.isFinite(event.mbps)||event.mbps<=0)return state;
  if(event.type==='live')return {...state,live:event.mbps};
  if(event.type==='result')return {...state,uploadSource:event.direction==='upload'?event.source:state.uploadSource,
    results:{...state.results,[event.direction]:event.mbps,ping:state.results.ping??event.ping,jitter:state.results.jitter??event.jitter??null}};
  return state;
}

export function mbps(bytes:unknown,seconds:unknown):number|null {
  if(typeof bytes!=='number'||!Number.isSafeInteger(bytes)||bytes<=0||
     typeof seconds!=='number'||!Number.isFinite(seconds)||seconds<=0)return null;
  const speed=bytes/seconds*0.000008;
  return Number.isFinite(speed)&&speed>0?speed:null;
}
export function pingMs(microseconds:unknown){
  return typeof microseconds==='number'&&Number.isFinite(microseconds)&&microseconds>0?microseconds/1000:null;
}
export function format(value:number|null,precision=2,missing='—'){
  if(value===null||!Number.isFinite(value)||value<0)return missing;
  return value>0&&value<10**-precision?'<'+(10**-precision).toFixed(precision):value.toFixed(precision);
}

/** NDT7 SDK client counters use seconds; protocol AppInfo uses microseconds. */
export function sampleMbps(sample:{NumBytes?:number;ElapsedTime?:number}|null|undefined,source:'client'|'server'){
  const elapsed=sample?.ElapsedTime;
  return mbps(sample?.NumBytes,typeof elapsed==='number'?elapsed/(source==='server'?1e6:1):null);
}

/** Linear-interpolated percentile (p between 0 and 1) of finite values. */
export function percentile(values:number[],p:number):number|null {
  const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b);
  if(!sorted.length)return null;
  const index=(sorted.length-1)*Math.min(1,Math.max(0,p));
  const lower=Math.floor(index);
  return sorted[lower]+(sorted[Math.ceil(index)]-sorted[lower])*(index-lower);
}
/**
 * Sustained throughput in Mbps from cumulative byte samples (times in ms, times[0]=start with bytes[0]=0).
 * The run is split into equal slices; the slowest 30% (connection ramp-up, stalls) and the fastest 10%
 * (bursts) are dropped and the remaining slice speeds are averaged.
 */
export function trimmedThroughput(times:number[],bytes:number[],slices=20):number|null {
  const samples=Math.min(times.length,bytes.length)-1;
  if(samples<1)return null;
  const count=Math.min(slices,samples);
  const speeds:number[]=[];
  for(let slice=0;slice<count;slice++){
    const from=Math.floor(slice*samples/count);
    const to=Math.floor((slice+1)*samples/count);
    const seconds=(times[to]-times[from])/1000;
    if(seconds>0)speeds.push(Math.max(0,bytes[to]-bytes[from])*8/seconds/1e6);
  }
  speeds.sort((a,b)=>a-b);
  const kept=speeds.slice(Math.floor(speeds.length*0.3),speeds.length-Math.floor(speeds.length*0.1));
  if(!kept.length)return null;
  const average=kept.reduce((sum,value)=>sum+value,0)/kept.length;
  return Number.isFinite(average)&&average>0?average:null;
}
/** Jitter is the mean distance between consecutive latency samples, in ms. */
export function jitterMs(latencies:number[]):number|null {
  const values=latencies.filter(Number.isFinite);
  if(values.length<2)return null;
  let total=0;
  for(let index=1;index<values.length;index++)total+=Math.abs(values[index]-values[index-1]);
  return total/(values.length-1);
}
