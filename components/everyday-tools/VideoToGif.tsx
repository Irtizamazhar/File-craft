'use client';
/* eslint-disable @next/next/no-img-element -- previews show local blob: URLs, which next/image cannot optimise. */
import {useEffect,useRef,useState} from 'react';
import {Download,Film,Square,Video} from 'lucide-react';
import {fitWidth,formatTimestamp,frameTimes,parseTimestamp} from '@/lib/everyday-tools/media';
import {formatBytes,renameFile} from '@/lib/everyday-tools/image-files';
import {beginToolAnalytics} from '@/lib/analytics';
import {useObjectUrls} from './client-utils';
import FileDrop from './FileDrop';
import {Cancelled,GifBuilder,loadVideo,videoFrames} from './media-client';
import styles from './tools.module.css';

const MAX_BYTES=500*1024*1024;
const MAX_SECONDS=30;
const MAX_FRAMES=300;
const VIDEO_TYPES='.mp4,.mov,.m4v,.webm,video/mp4,video/quicktime,video/webm';

export default function VideoToGif(){
  const [file,setFile]=useState<{file:File;url:string;duration:number;width:number;height:number}|null>(null);
  const [start,setStart]=useState('0');
  const [end,setEnd]=useState('5');
  const [fps,setFps]=useState(10);
  const [width,setWidth]=useState(480);
  const [colors,setColors]=useState(256);
  const [loop,setLoop]=useState(true);
  const [busy,setBusy]=useState<null|{label:string;progress:number}>(null);
  const [result,setResult]=useState<{url:string;blob:Blob;width:number;height:number;frames:number}|null>(null);
  const [problem,setProblem]=useState('');
  const urls=useObjectUrls();
  const abort=useRef<AbortController|null>(null);
  const preview=useRef<HTMLVideoElement>(null);
  useEffect(()=>()=>abort.current?.abort(),[]);

  async function choose(files:File[]){
    setProblem('');
    const next=files[0];
    if(!next)return;
    if(!next.size)return setProblem('This file is empty.');
    if(next.size>MAX_BYTES)return setProblem('Choose a video up to 500 MB.');
    if(!/^video\//.test(next.type)&&!/\.(mp4|mov|m4v|webm)$/i.test(next.name))return setProblem('Choose an MP4, MOV or WebM video.');
    const url=urls.create(next);
    try{
      const video=await loadVideo(url);
      if(file)urls.revoke(file.url);
      if(result){urls.revoke(result.url);setResult(null)}
      setFile({file:next,url,duration:video.duration,width:video.videoWidth,height:video.videoHeight});
      setStart('0');setEnd(String(Math.min(5,Math.floor(video.duration*10)/10)));
      setWidth(Math.min(480,video.videoWidth-video.videoWidth%2));
    }catch(error){urls.revoke(url);setProblem((error as Error).message)}
  }

  const startTime=parseTimestamp(start),endTime=parseTimestamp(end);
  let rangeError='';
  if(file){
    if(startTime===null||endTime===null)rangeError='Enter times as seconds (12.5) or minutes:seconds (1:05.5).';
    else if(startTime>=file.duration)rangeError=`The start must be before the end of the video (${formatTimestamp(file.duration)}).`;
    else if(endTime<=startTime)rangeError='The end must be after the start.';
    else if(Math.min(endTime,file.duration)-startTime>MAX_SECONDS)rangeError=`A GIF can be up to ${MAX_SECONDS} seconds long.`;
  }
  const times=file&&!rangeError?frameTimes(startTime!,Math.min(endTime!,file.duration),fps):[];
  const size=file?fitWidth(file.width,file.height,width):null;

  async function generate(){
    if(!file||!size||rangeError||busy)return;
    if(times.length>MAX_FRAMES)return setProblem(`That would be ${times.length} frames. Use a shorter clip or a lower frame rate (up to ${MAX_FRAMES} frames).`);
    setProblem('');
    const controller=new AbortController();abort.current=controller;
    const measure=beginToolAnalytics('video-to-gif');
    const builder=new GifBuilder(size.width,size.height,loop?0:-1,colors,count=>setBusy({label:'Creating the GIF',progress:count/times.length}));
    try{
      setBusy({label:'Reading frames',progress:0});
      const video=await loadVideo(file.url,controller.signal);
      for await(const pixels of videoFrames(video,times,size.width,size.height,controller.signal))await builder.addFrame(pixels,1000/fps);
      setBusy({label:'Finishing the GIF',progress:1});
      const blob=await builder.finish();
      if(result)urls.revoke(result.url);
      setResult({url:urls.create(blob),blob,width:size.width,height:size.height,frames:times.length});
      measure('completed');
    }catch(error){
      builder.terminate();
      if(!(error instanceof Cancelled)){setProblem((error as Error).message);measure('failed')}
    }finally{setBusy(null);abort.current=null}
  }

  if(!file)return <div className={styles.stack}>
    <FileDrop accept={VIDEO_TYPES} title="Choose a video" hint="MP4, MOV or WebM, up to 500 MB. The video is read on your device." button="Choose video" inputLabel="Choose a video" onFiles={files=>void choose(files)}/>
    {problem&&<p className={styles.error} role="alert">{problem}</p>}
  </div>;

  return <div className={styles.split}>
    <div className={styles.panel+' '+styles.stack}>
      <h2 className={styles.heading}>Video</h2>
      <video ref={preview} className={styles.preview} src={file.url} controls playsInline aria-label={'Preview of '+file.file.name}/>
      <p className={styles.small} style={{overflowWrap:'anywhere'}}>{file.file.name} · {file.width} × {file.height} · {formatTimestamp(file.duration)} · {formatBytes(file.file.size)}</p>
      <div className={styles.fields}>
        <label className={styles.field}><span>Start (seconds or m:ss)</span><div className={styles.inline}><input className={styles.input} value={start} inputMode="decimal" onChange={event=>setStart(event.target.value)} aria-invalid={!!rangeError}/><button type="button" className={styles.linkButton} onClick={()=>preview.current&&setStart(preview.current.currentTime.toFixed(1))}>Use current</button></div></label>
        <label className={styles.field}><span>End (seconds or m:ss)</span><div className={styles.inline}><input className={styles.input} value={end} inputMode="decimal" onChange={event=>setEnd(event.target.value)} aria-invalid={!!rangeError}/><button type="button" className={styles.linkButton} onClick={()=>preview.current&&setEnd(preview.current.currentTime.toFixed(1))}>Use current</button></div></label>
        <label className={styles.field}><span>Frame rate</span><select className={styles.select} value={fps} onChange={event=>setFps(Number(event.target.value))}>{[5,8,10,12,15,20].map(v=><option key={v} value={v}>{v} frames per second</option>)}</select></label>
        <label className={styles.field}><span>Width</span><select className={styles.select} value={width} onChange={event=>setWidth(Number(event.target.value))}>{[...new Set([240,320,480,640,800,file.width-file.width%2].filter(v=>v<=file.width&&v<=800))].sort((a,b)=>a-b).map(v=><option key={v} value={v}>{v} px{v===file.width-file.width%2?' (original)':''}</option>)}</select></label>
        <label className={styles.field}><span>Quality</span><select className={styles.select} value={colors} onChange={event=>setColors(Number(event.target.value))}><option value={256}>High (256 colours)</option><option value={128}>Medium (128 colours)</option><option value={64}>Small file (64 colours)</option></select></label>
        <label className={styles.check} style={{alignSelf:'end'}}><input type="checkbox" checked={loop} onChange={event=>setLoop(event.target.checked)}/>Loop forever</label>
      </div>
      {rangeError?<p className={styles.error}>{rangeError}</p>:size&&<p className={styles.muted} data-testid="gif-plan">{times.length} frames at {size.width} × {size.height} px</p>}
      <div className={styles.row}>
        {busy?<button type="button" className={'btn btn-outline '+styles.button} onClick={()=>abort.current?.abort()}><Square size={16} aria-hidden="true"/>Cancel</button>
          :<button type="button" className={'btn btn-primary '+styles.button} disabled={!!rangeError} onClick={()=>void generate()}><Film size={17} aria-hidden="true"/>Create GIF</button>}
        <button type="button" className={'btn btn-outline '+styles.button} disabled={!!busy} onClick={()=>{urls.revoke(file.url);if(result)urls.revoke(result.url);setResult(null);setFile(null)}}><Video size={17} aria-hidden="true"/>Choose another video</button>
      </div>
      {problem&&<p className={styles.error} role="alert">{problem}</p>}
    </div>
    <div className={styles.panel+' '+styles.stack} aria-live="polite">
      <h2 className={styles.heading}>GIF</h2>
      {busy&&<div className={styles.stack} style={{gap:6}} role="status"><span className={styles.small}>{busy.label}… {Math.round(busy.progress*100)}%</span><progress className={styles.progress} max={1} value={busy.progress}/></div>}
      {result?<>
        <img className={styles.preview} src={result.url} alt="Animated GIF preview"/>
        <p className={styles.muted} data-testid="gif-result">{result.width} × {result.height} px · {result.frames} frames · {formatBytes(result.blob.size)}</p>
        <a className={'btn btn-primary '+styles.button} href={result.url} download={renameFile(file.file.name,'gif')}><Download size={17} aria-hidden="true"/>Download GIF</a>
      </>:!busy&&<p className={styles.muted}>Choose the part of the video to animate, then create the GIF.</p>}
    </div>
  </div>;
}
