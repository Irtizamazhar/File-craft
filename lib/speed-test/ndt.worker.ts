import ndt7 from '@m-lab/ndt7';
import {mbps,sampleMbps,pingMs,percentile,jitterMs,type Direction,type MeasurementEvent,type Provider} from './measurement';
import {cloudflareLatency,measureCloudflare} from './cloudflare';

const locate='https://locate.measurementlab.net/v2/nearest/ndt/ndt7';
const metadata={client_name:'editgoo-internet-speed-test',client_version:'1.0.0',client_library_name:'ndt7-js',client_library_version:'0.1.5'};
// NDT7 transfers run for 10 s. A direction that ran at least this long keeps its measurement
// even when the final close arrives late or abnormally.
const fullDownload=8000;
const fullUpload=9000;

function target(url:string|undefined,direction:Direction){
  if(!url)return undefined;
  try{
    const endpoint=new URL(url);
    if(endpoint.protocol!=='wss:'||endpoint.pathname!=='/ndt/v7/'+direction||!endpoint.searchParams.get('access_token'))return undefined;
    for(const [key,value] of Object.entries(metadata))endpoint.searchParams.set(key,value);
    return endpoint.href;
  }catch{return undefined;}
}

/** Round trips (ms) to a server over one reused HTTPS connection; null when it does not answer. */
async function roundTrips(host:string,count=4){
  const samples:number[]=[];
  for(let index=0;index<count;index++){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),3000);
    const started=performance.now();
    try{
      await fetch('https://'+host+'/?r='+Math.random().toString(36).slice(2),{mode:'no-cors',cache:'no-store',credentials:'omit',signal:controller.signal});
      // The first request also pays for DNS, TCP and TLS setup.
      if(index>0)samples.push(performance.now()-started);
    }catch{
      if(index===0)return null;
    }finally{clearTimeout(timer);}
  }
  return samples.length?samples:null;
}

type Server={host:string;download?:string;upload?:string;latency:number|null;jitter:number|null};

async function discover(){
  const response=await fetch(locate+'?'+new URLSearchParams(metadata),{credentials:'omit',cache:'no-store'});
  if(response.status===429)return {limited:true} as const;
  if(!response.ok)throw new Error('Discovery failed');
  const payload=await response.json() as {results?:{urls?:Record<string,string>}[]};
  const results=Array.isArray(payload?.results)?payload.results:[];
  const servers:Server[]=results.flatMap(result=>{
    const download=target(result?.urls?.['wss:///ndt/v7/download'],'download');
    const upload=target(result?.urls?.['wss:///ndt/v7/upload'],'upload');
    const host=download??upload;
    return host?[{host:new URL(host).host,download,upload,latency:null,jitter:null}]:[];
  });
  // Locate orders by geography, which can put a slow cross-border server first. Rank by measured round trip.
  const hosts=[...new Set(servers.map(server=>server.host))];
  const trips=new Map(await Promise.all(hosts.map(async host=>[host,await roundTrips(host)] as const)));
  for(const server of servers){
    const samples=trips.get(server.host);
    server.latency=samples?percentile(samples,0.5):null;
    server.jitter=samples?jitterMs(samples):null;
  }
  const reachable=servers.filter(server=>server.latency!==null);
  const ranked=(reachable.length?reachable:servers).map((server,index)=>({server,index}))
    .sort((a,b)=>(a.server.latency??Infinity)-(b.server.latency??Infinity)||a.index-b.index).map(({server})=>server);
  const endpoints=(direction:Direction)=>[...new Set(ranked.flatMap(server=>server[direction]?[server[direction]!]:[]))].slice(0,2);
  const jitterFor=new Map(ranked.flatMap(server=>[server.download,server.upload].filter(Boolean).map(url=>[url!,server.jitter] as const)));
  // More round trips to the closest server give a steadier ping and jitter.
  const best=ranked[0];
  let latency=best?.latency??null;
  let jitter=best?.jitter??null;
  const more=best&&latency!==null?await roundTrips(best.host,12):null;
  if(best&&more){
    const samples=[...(trips.get(best.host)??[]),...more];
    latency=percentile(samples,0.5);
    jitter=jitterMs(samples);
  }
  return {limited:false,download:endpoints('download'),upload:endpoints('upload'),latency,jitter,jitterFor} as const;
}

const emit=(event:MeasurementEvent)=>self.postMessage(event);
function finish(error?:string){
  emit({type:'finish',date:new Date().toISOString(),error});
}
type Failure='endpoint-unavailable'|'socket-error'|'interrupted'|'sdk-error'|'timed-out'|'not-started'|'missing-summary'|'missing-sample';
const diagnostic=(stage:Direction|'discovery',details:Record<string,boolean|number|string|null>)=>{
  if(process.env.NODE_ENV==='development')console.info('[speed-test]',stage,details);
};
const phaseError=(direction:Direction,failure:Failure)=>{
  const label=direction==='download'?'Download':'Upload';
  return failure==='timed-out'?label+' test timed out. Try again.':
    failure==='endpoint-unavailable'?label+' test endpoint is unavailable. Try again.':
    failure==='socket-error'?label+' connection failed. Try again.':
    failure==='interrupted'?label+' test was interrupted. Try again.':
    label+' test could not finish. Try again.';
};

function measureDownload(endpoint:string,jitter:number|null):Promise<Failure|null>{
  return new Promise(resolve=>{
    let socket:WebSocket;
    try{
      socket=new WebSocket(endpoint,'net.measurementlab.ndt.v7');
    }catch{
      diagnostic('download',{outcome:'socket-error',opened:false,sampled:false,completed:false});
      resolve('socket-error');
      return;
    }
    socket.binaryType='arraybuffer';
    let started:number|null=null;
    let bytes=0;
    let elapsed=0;
    let published=0;
    let ping:number|null=null;
    let timer=setTimeout(()=>settle('timed-out'),9500);

    function settle(failure:Failure|null,completed=false){
      clearTimeout(timer);
      socket.onopen=socket.onmessage=socket.onerror=socket.onclose=null;
      if(socket.readyState<WebSocket.CLOSING)socket.close();
      const value=mbps(bytes,elapsed/1000);
      // A transfer that ran for the full test keeps its result when the final close is late or abnormal.
      const full=failure!==null&&failure!=='socket-error'&&elapsed>=fullDownload&&value!==null;
      const outcome=full?null:failure??(value===null?'missing-sample':null);
      diagnostic('download',{outcome:outcome??(full?'full-duration:'+failure:'client-sample'),opened:started!==null,transferred:bytes>0,sampled:value!==null,completed});
      if(!outcome&&value!==null)emit({type:'result',direction:'download',mbps:value,ping,jitter,source:'client',provider:'mlab'});
      resolve(outcome);
    }

    socket.onopen=()=>{
      started=performance.now();
      clearTimeout(timer);
      timer=setTimeout(()=>settle('timed-out'),11500);
      emit({type:'phase',direction:'download'});
    };
    socket.onmessage=({data})=>{
      if(started===null)return;
      if(typeof data==='string'){
        try{
          const rtt=pingMs(JSON.parse(data)?.TCPInfo?.MinRTT);
          if(rtt!==null)ping=Math.min(ping??Infinity,rtt);
        }catch{/* Ignore unusable optional control messages. */}
        return;
      }
      if(!(data instanceof ArrayBuffer)||data.byteLength===0)return;
      bytes+=data.byteLength;
      elapsed=performance.now()-started;
      if(elapsed-published<250)return;
      published=elapsed;
      const value=mbps(bytes,elapsed/1000);
      if(value!==null)emit({type:'live',direction:'download',mbps:value});
    };
    socket.onerror=()=>settle(started===null?'socket-error':'interrupted');
    socket.onclose=event=>{
      const completed=started!==null&&event.wasClean&&(event.code===1000||event.code===1005);
      settle(completed?null:started===null?'socket-error':'interrupted',completed);
    };
  });
}

/** Server-received upload throughput: AppInfo when sent, otherwise the server's TCPInfo byte counter (some servers omit AppInfo). */
function serverUploadMbps(data:import('@m-lab/ndt7').Summary['LastServerMeasurement']){
  const tcp=data?.TCPInfo;
  return sampleMbps(data?.AppInfo,'server')??sampleMbps(tcp&&{NumBytes:tcp.BytesReceived,ElapsedTime:tcp.ElapsedTime},'server');
}

async function measureUpload(endpoint:string,accepted:boolean):Promise<Failure|null>{
  let client:number|null=null;
  let server:number|null=null;
  let opened=false;
  let openedAt=0;
  let completed=false;
  let callbackFailure:Failure|null=null;
  let status:number|'timed-out'|null=null;
  let full=false;
  const direction='upload';
  let timer:ReturnType<typeof setTimeout>|undefined;
  let timeout!:()=>void;
  const limit=new Promise<'timed-out'>(resolve=>{timeout=()=>resolve('timed-out')});
  // The SDK resolves its connection and transfer watchdogs with code zero.
  // Stop earlier so a watchdog with stale samples cannot look like success.
  timer=setTimeout(timeout,9500);
  const onStart=()=>{
    opened=true;
    openedAt=performance.now();
    clearTimeout(timer);
    timer=setTimeout(timeout,11500);
    emit({type:'phase',direction});
  };
  const adapterAsset=new URL('./upload-socket.worker.js',import.meta.url);
  const adapter=new URL(adapterAsset.href,self.location.href);
  const sdkWorker=new URL('@m-lab/ndt7/src/ndt7-upload-worker.js',import.meta.url);
  adapter.searchParams.set('sdk',sdkWorker.pathname);
  const options={userAcceptedDataPolicy:accepted,uploadworkerfile:adapter.href};
  const onMeasurement=(sample:import('@m-lab/ndt7').Sample)=>{
    if(sample.Source==='client')client=sampleMbps(sample.Data,'client')??client;
    else server=serverUploadMbps(sample.Data)??server;
    const value=server??client;
    if(value!==null)emit({type:'live',direction,mbps:value});
  };
  const onComplete=(summary:import('@m-lab/ndt7').Summary)=>{
    completed=true;
    client=sampleMbps(summary.LastClientMeasurement,'client')??client;
    server=serverUploadMbps(summary.LastServerMeasurement)??server;
  };
  const onError=(error:unknown)=>{
    callbackFailure=error==='error'||error==='abnormal-close'?(opened?'interrupted':'socket-error'):'sdk-error';
  };
  try{
    const urls=Promise.resolve({['///ndt/v7/'+direction]:endpoint});
    const job=ndt7.uploadTest(options,{uploadStart:onStart,uploadMeasurement:onMeasurement,uploadComplete:onComplete,error:onError},urls);
    status=await Promise.race([job,limit]);
    // An upload that ran for the full test with server-confirmed throughput keeps that result
    // when the close arrives late or abnormally.
    full=opened&&server!==null&&performance.now()-openedAt>=fullUpload&&(status==='timed-out'||callbackFailure==='interrupted');
    if(!full){
      if(status==='timed-out')return status;
      if(callbackFailure)return callbackFailure;
      if(status!==0)return 'sdk-error';
      if(!opened)return 'not-started';
      if(!completed)return 'missing-summary';
    }
    const value=full?server:server??client;
    if(value===null)return 'missing-sample';
    emit({type:'result',direction,mbps:value,ping:null,source:server===null?'client':'server',provider:'mlab'});
    return null;
  }catch{return 'sdk-error';}
  finally{
    clearTimeout(timer);
    diagnostic(direction,{opened,transferred:client!==null||server!==null,sampled:client!==null||server!==null,
      completed,status,error:callbackFailure??'none',timedOut:status==='timed-out',full});
  }
}

const unreachable='Could not connect to a test server. Check your connection and try again.';
const limited='The test servers are limiting tests from this connection. Try again later.';

self.onmessage=async(event:MessageEvent<{consent:boolean}>)=>{
  if(event.data.consent!==true)return;
  self.onmessage=null;
  const errors=new Set<string>();
  try{
    // Measure Cloudflare's latency and rank M-Lab servers together. Locate is called once per run.
    const [cloudflare,located]=await Promise.all([
      cloudflareLatency(),
      discover().catch(()=>null)
    ]);
    const mlab=located&&!located.limited&&located.latency!==null?{ping:located.latency,jitter:located.jitter}:null;
    // Cloudflare's anycast edge can be far away (for example Europe at peak hours), so ping and jitter
    // describe the closest server found. Throughput runs on Cloudflare, which has the capacity to measure
    // consistently; M-Lab measures any direction Cloudflare cannot finish.
    const closest=mlab&&mlab.ping<(cloudflare?.ping??Infinity)?mlab:cloudflare;
    diagnostic('discovery',!located?{outcome:'failed'}:located.limited?{outcome:'rate-limited'}:
      {outcome:'located',downloadEndpoints:located.download.length,uploadEndpoints:located.upload.length,
        mlabLatency:located.latency,cloudflareLatency:cloudflare?.ping??null,pingFrom:closest===mlab?'mlab':'cloudflare'});
    const order:Provider[]=['cloudflare','mlab'];
    for(const direction of ['download','upload'] as const){
      let message:string|null=null;
      let measured=false;
      for(const provider of [...order]){
        if(provider==='cloudflare'){
          if(!cloudflare)continue;
          measured=await measureCloudflare(direction,emit,closest,details=>diagnostic(direction,details));
          if(!measured)message=phaseError(direction,'missing-sample');
        }else{
          if(!located){message=unreachable;continue;}
          if(located.limited){message=limited;continue;}
          let failure:Failure|null='endpoint-unavailable';
          for(const endpoint of located[direction]){
            failure=direction==='download'?await measureDownload(endpoint,located.jitterFor.get(endpoint)??null):
              await measureUpload(endpoint,event.data.consent);
            if(failure!=='socket-error')break;
          }
          measured=failure===null;
          if(failure)message=phaseError(direction,failure);
        }
        if(measured)break;
        // Try the provider that failed last for the remaining direction.
        order.push(...order.splice(order.indexOf(provider),1));
      }
      if(!measured)errors.add(message??unreachable);
    }
  }catch{errors.add(unreachable);}
  finish([...errors].join(' ')||undefined);
};
