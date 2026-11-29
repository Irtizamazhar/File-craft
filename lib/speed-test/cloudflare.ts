import {percentile,jitterMs,trimmedThroughput,type Direction,type MeasurementEvent} from './measurement';

// Cloudflare's public speed test endpoints, served from the nearest Cloudflare edge.
// They send CORS and Timing-Allow-Origin headers, so a worker can read detailed resource timing.
const origin='https://speed.cloudflare.com';

// Each direction runs several connections in parallel for a fixed time and reports the trimmed
// average of 20 time slices (see trimmedThroughput), so the result reflects sustained speed.
const testDuration=10000;
const streamCount=6;
const sampleInterval=100;
const noDataTimeout=4000;
const downloadChunk=25e6;
const uploadChunk={initial:128*1024,minimum:64*1024,maximum:16*1024*1024};
const uploadRequestSeconds=0.75;
const latencyBudget=3000;
const latencySamples=20;

type Emit=(event:MeasurementEvent)=>void;

let sequence=0;
let payload=new Uint8Array(0);
const nextUrl=(path:string)=>origin+path+(path.includes('?')?'&':'?')+'r='+Math.random().toString(36).slice(2)+(++sequence);

/** Server processing time reported by Cloudflare, removed from request latency. */
export function serverTime(header:string|null){
  if(!header)return 0;
  const request=header.match(/(?:^|,\s*)cfReq(?:uest)?Dur(?:ation)?;\s*dur=([0-9.]+)/i);
  if(request)return Number(request[1])||0;
  let total=0;
  for(const match of header.matchAll(/(?:^|,\s*)cfSpeed[a-z]*;\s*dur=([0-9.]+)/gi))total+=Number(match[1])||0;
  return total;
}
/** TCP round-trip time (ms) that Cloudflare's edge reports for the connection, when present. */
export function tcpRttMs(header:string|null){
  const match=header?.match(/[?&]rtt=([0-9]+)/);
  const microseconds=match?Number(match[1]):NaN;
  return Number.isFinite(microseconds)&&microseconds>0?microseconds/1000:null;
}

function resourceTiming(url:string){
  try{
    const entries=performance.getEntriesByName(url,'resource') as PerformanceResourceTiming[];
    const entry=entries[entries.length-1];
    return entry&&entry.requestStart>0&&entry.responseStart>=entry.requestStart?entry:undefined;
  }catch{return undefined;}
}

async function probe(signal:AbortSignal){
  const url=nextUrl('/__down?bytes=0');
  const started=performance.now();
  const response=await fetch(url,{cache:'no-store',credentials:'omit',signal});
  const headersAt=performance.now();
  await response.arrayBuffer();
  if(!response.ok)throw new Error('HTTP '+response.status);
  // The browser queues the resource timing entry after the body completes.
  await new Promise(resolve=>setTimeout(resolve));
  const entry=resourceTiming(url);
  const header=response.headers.get('server-timing');
  const firstByte=entry?entry.responseStart-entry.requestStart:headersAt-started;
  return {request:Math.max(0,firstByte-serverTime(header)),tcp:tcpRttMs(header)};
}

async function latency(){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),latencyBudget+2000);
  const requests:number[]=[];
  const tcp:number[]=[];
  try{
    // The first request opens the connection and is not counted. It throws when Cloudflare is unreachable.
    await probe(controller.signal);
    const deadline=performance.now()+latencyBudget;
    while(requests.length<latencySamples&&performance.now()<deadline){
      try{
        const sample=await probe(controller.signal);
        requests.push(sample.request);
        if(sample.tcp!==null)tcp.push(sample.tcp);
      }catch{break;}
    }
  }finally{clearTimeout(timer);}
  // Ping is the network round trip: the TCP RTT from Cloudflare's edge, or request latency less server time.
  return {ping:percentile(tcp.length>=3?tcp:requests,0.5),jitter:jitterMs(requests)};
}

async function downloadOnce(signal:AbortSignal,add:(bytes:number)=>void){
  const response=await fetch(nextUrl('/__down?bytes='+downloadChunk),{cache:'no-store',credentials:'omit',signal});
  if(!response.ok||!response.body){
    await response.body?.cancel().catch(()=>undefined);
    throw new Error('HTTP '+response.status);
  }
  const reader=response.body.getReader();
  for(;;){
    const {done,value}=await reader.read();
    if(done)return;
    add(value.byteLength);
  }
}

async function uploadOnce(signal:AbortSignal,add:(bytes:number)=>void,bytes:number){
  if(payload.length<bytes)payload=new Uint8Array(bytes);
  const response=await fetch(nextUrl('/__up'),{method:'POST',body:payload.subarray(0,bytes),cache:'no-store',credentials:'omit',signal});
  await response.body?.cancel().catch(()=>undefined);
  if(!response.ok)throw new Error('HTTP '+response.status);
  // Cloudflare responds after it has received the whole body, so count the bytes only now.
  add(bytes);
}

/** Size uploads so each connection completes a request about every uploadRequestSeconds. */
function uploadSize(total:number,elapsed:number){
  if(total<=0||elapsed<=0)return uploadChunk.initial;
  const perStream=total/(elapsed/1000)/streamCount*uploadRequestSeconds;
  return Math.round(Math.min(uploadChunk.maximum,Math.max(uploadChunk.minimum,perStream)));
}

async function throughput(direction:Direction,emit:Emit){
  const controller=new AbortController();
  const start=performance.now();
  const elapsed=()=>performance.now()-start;
  const times=[0];
  const totals=[0];
  let total=0;
  let errors=0;
  const add=(bytes:number)=>{total+=bytes;};
  const stream=async()=>{
    while(!controller.signal.aborted){
      try{
        if(direction==='download')await downloadOnce(controller.signal,add);
        else await uploadOnce(controller.signal,add,uploadSize(total,elapsed()));
      }catch{
        if(controller.signal.aborted)break;
        // Before any data, one failure per connection means Cloudflare is unreachable.
        if(++errors>=streamCount*(total>0?2:1))break;
      }
    }
  };
  const ticker=setInterval(()=>{
    const now=elapsed();
    times.push(now);
    totals.push(total);
    // The gauge shows the rate over the last second.
    const from=Math.max(0,times.length-1-1000/sampleInterval);
    const seconds=(now-times[from])/1000;
    const live=seconds>0?(total-totals[from])*8/seconds/1e6:0;
    if(live>0)emit({type:'live',direction,mbps:live});
    if(now>=testDuration||(total===0&&now>=noDataTimeout))controller.abort();
  },sampleInterval);
  try{
    await Promise.all(Array.from({length:streamCount},stream));
  }finally{
    clearInterval(ticker);
    controller.abort();
  }
  if(total<=0)return null;
  if(times[times.length-1]<elapsed()&&times[times.length-1]<testDuration){
    times.push(Math.min(elapsed(),testDuration));
    totals.push(total);
  }
  return trimmedThroughput(times,totals);
}

export type Latency={ping:number|null;jitter:number|null};

/** Cloudflare ping and jitter, or null when Cloudflare cannot be reached. Runs while the page shows "Connecting...". */
export async function cloudflareLatency():Promise<Latency|null>{
  try{
    if(typeof performance.clearResourceTimings==='function')performance.clearResourceTimings();
    return await latency();
  }catch{return null;}
}

/** Runs one direction against Cloudflare. Returns false when it produced no result, so the caller can fall back. */
export async function measureCloudflare(direction:Direction,emit:Emit,latency:Latency|null,diagnostic:(details:Record<string,boolean|number|string|null>)=>void){
  const ping=latency?.ping??null;
  const jitter=latency?.jitter??null;
  try{
    emit({type:'phase',direction});
    const value=await throughput(direction,emit);
    diagnostic({provider:'cloudflare',outcome:value===null?'missing-sample':'sample',ping:ping!==null});
    if(value===null)return false;
    const download=direction==='download';
    emit({type:'result',direction,mbps:value,ping:download?ping:null,jitter:download?jitter:null,provider:'cloudflare'});
    return true;
  }catch{
    diagnostic({provider:'cloudflare',outcome:'unavailable'});
    return false;
  }
}
