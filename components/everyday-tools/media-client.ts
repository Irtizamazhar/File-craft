'use client';
import type {GifMessage,GifRequest} from '@/lib/everyday-tools/gif.worker';

export class Cancelled extends Error{constructor(){super('Cancelled')}}

/** Loads a video element for seeking and drawing frames. Rejects with a clear message for unplayable files. */
export function loadVideo(url:string,signal?:AbortSignal){
  return new Promise<HTMLVideoElement>((resolve,reject)=>{
    const video=document.createElement('video');
    video.muted=true;video.playsInline=true;video.preload='auto';video.crossOrigin='anonymous';
    const fail=()=>reject(Error('Your browser cannot play this video, so frames cannot be read. Try an MP4 (H.264) or WebM file.'));
    video.onerror=fail;
    video.onloadeddata=()=>{
      if(!video.videoWidth||!video.videoHeight||!Number.isFinite(video.duration))return fail();
      resolve(video);
    };
    signal?.addEventListener('abort',()=>reject(new Cancelled()),{once:true});
    video.src=url;
    video.load();
  });
}

function seek(video:HTMLVideoElement,time:number){
  return new Promise<void>((resolve,reject)=>{
    const timer=setTimeout(()=>{cleanup();resolve()},4000);
    const done=()=>{cleanup();resolve()};
    const error=()=>{cleanup();reject(Error('The video could not be read at '+time.toFixed(2)+' s.'))};
    const cleanup=()=>{clearTimeout(timer);video.removeEventListener('seeked',done);video.removeEventListener('error',error)};
    video.addEventListener('seeked',done);video.addEventListener('error',error);
    video.currentTime=time;
  });
}

/** Draws the video at each time to a width × height canvas and returns the RGBA pixels. */
export async function* videoFrames(video:HTMLVideoElement,times:number[],width:number,height:number,signal?:AbortSignal){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const context=canvas.getContext('2d',{willReadFrequently:true});
  if(!context)throw Error('Your browser cannot create a drawing canvas.');
  context.imageSmoothingQuality='high';
  for(const time of times){
    if(signal?.aborted)throw new Cancelled();
    await seek(video,Math.min(time,Math.max(0,video.duration-0.001)));
    context.drawImage(video,0,0,width,height);
    yield context.getImageData(0,0,width,height).data;
  }
}

/** Streams frames to the GIF worker, waiting when it falls behind so memory stays bounded. */
export class GifBuilder{
  private worker=new Worker(new URL('../../lib/everyday-tools/gif.worker.ts',import.meta.url));
  private sent=0;private encoded=0;private waiters:(()=>void)[]=[];private failure:Error|null=null;
  private finished:((bytes:Uint8Array)=>void)|null=null;private rejectFinish:((error:Error)=>void)|null=null;
  constructor(width:number,height:number,repeat:number,colors:number,private onFrame?:(count:number)=>void){
    this.worker.onmessage=(event:MessageEvent<GifMessage>)=>{
      const message=event.data;
      if(message.type==='frame'){this.encoded=message.count;this.onFrame?.(message.count);this.waiters.splice(0).forEach(w=>w())}
      else if(message.type==='done')this.finished?.(message.bytes);
      else this.fail(Error(message.message));
    };
    this.worker.onerror=event=>{event.preventDefault();this.fail(Error('The GIF encoder stopped, probably because the animation needs more memory than is available. Try fewer frames or a smaller size.'))};
    this.post({type:'start',width,height,repeat,colors});
  }
  private post(message:GifRequest,transfer:Transferable[]=[]){this.worker.postMessage(message,transfer)}
  private fail(error:Error){this.failure=error;this.waiters.splice(0).forEach(w=>w());this.rejectFinish?.(error)}
  async addFrame(pixels:Uint8ClampedArray,delay:number){
    if(this.failure)throw this.failure;
    const copy=new Uint8ClampedArray(pixels);
    this.post({type:'frame',pixels:copy,delay},[copy.buffer]);
    this.sent++;
    while(this.sent-this.encoded>3&&!this.failure)await new Promise<void>(resolve=>this.waiters.push(resolve));
    if(this.failure)throw this.failure;
  }
  finish(){
    return new Promise<Blob>((resolve,reject)=>{
      if(this.failure)return reject(this.failure);
      this.finished=bytes=>{resolve(new Blob([bytes],{type:'image/gif'}));this.terminate()};
      this.rejectFinish=error=>{reject(error);this.terminate()};
      this.post({type:'finish'});
    });
  }
  terminate(){this.worker.terminate()}
}

let mp3Ready:Promise<void>|null=null;
/** Mediabunny, with the LAME-based MP3 encoder registered when the browser has no MP3 encoder of its own. */
export async function mediabunny(withMp3=false){
  const mb=await import('mediabunny');
  if(withMp3){
    mp3Ready??=(async()=>{
      if(!(await mb.canEncodeAudio('mp3'))){const {registerMp3Encoder}=await import('@mediabunny/mp3-encoder');registerMp3Encoder()}
    })();
    await mp3Ready;
  }
  return mb;
}

export function mediaError(error:unknown){
  const text=error instanceof Error?error.message:String(error);
  if(/unsupported|not supported|no encodable|undecodable|unknown/i.test(text))return 'Your browser cannot decode or encode this file’s format. Try another file, or the latest Chrome, Edge or Safari.';
  if(/memory|allocation|RangeError/i.test(text))return 'The file needs more memory than is available in this browser tab. Try a shorter or smaller file.';
  return 'The file could not be processed. It may be damaged or use a format your browser cannot read. ('+text.slice(0,140)+')';
}
