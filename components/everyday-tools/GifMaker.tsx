'use client';
/* eslint-disable @next/next/no-img-element -- previews show local blob: URLs, which next/image cannot optimise. */
import {useEffect,useRef,useState} from 'react';
import {ArrowDown,ArrowUp,Download,Film,ImagePlus,Trash2,Video,X} from 'lucide-react';
import {fitWidth,formatTimestamp,frameTimes,parseTimestamp} from '@/lib/everyday-tools/media';
import {formatBytes,readHeader,sniffImage} from '@/lib/everyday-tools/image-files';
import {beginToolAnalytics} from '@/lib/analytics';
import {createCanvas,decodeImage,useObjectUrls} from './client-utils';
import FileDrop from './FileDrop';
import {Cancelled,GifBuilder,loadVideo,videoFrames} from './media-client';
import styles from './tools.module.css';

const MAX_FRAMES=150;
const MAX_IMAGE_BYTES=25*1024*1024;
type Frame={id:number;name:string;source:CanvasImageSource;width:number;height:number;thumb:string};

export default function GifMaker(){
  const [frames,setFrames]=useState<Frame[]>([]);
  const [delay,setDelay]=useState(500);
  const [loop,setLoop]=useState('0');
  const [width,setWidth]=useState(480);
  const [fit,setFit]=useState<'contain'|'cover'>('contain');
  const [background,setBackground]=useState('#ffffff');
  const [colors,setColors]=useState(256);
  const [busy,setBusy]=useState<null|{label:string;progress:number}>(null);
  const [result,setResult]=useState<{url:string;blob:Blob;width:number;height:number;count:number}|null>(null);
  const [problem,setProblem]=useState('');
  const [clip,setClip]=useState<{file:File;url:string;duration:number;start:string;end:string;fps:number}|null>(null);
  const urls=useObjectUrls();
  const nextId=useRef(1);
  const abort=useRef<AbortController|null>(null);
  const videoInput=useRef<HTMLInputElement>(null);
  useEffect(()=>()=>abort.current?.abort(),[]);

  async function thumbnail(source:CanvasImageSource,w:number,h:number){
    const scale=Math.min(1,160/Math.max(w,h));
    const {canvas,context}=createCanvas(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)));
    context.drawImage(source,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/png');
  }

  async function addImages(files:File[]){
    setProblem('');
    const room=MAX_FRAMES-frames.length,problems:string[]=[],added:Frame[]=[];
    for(const file of files.slice(0,Math.max(0,room))){
      try{
        if(!file.size)throw Error(`${file.name} is empty.`);
        if(file.size>MAX_IMAGE_BYTES)throw Error(`${file.name} is larger than 25 MB.`);
        const kind=sniffImage(await readHeader(file));
        if(kind!=='jpeg'&&kind!=='png'&&kind!=='webp'&&kind!=='gif')throw Error(`${file.name} is not a JPG, PNG, WebP or GIF image.`);
        const image=await decodeImage(file);
        if(image.width*image.height>40_000_000)throw Error(`${file.name} is larger than 40 megapixels.`);
        added.push({id:nextId.current++,name:file.name,source:image.source,width:image.width,height:image.height,thumb:await thumbnail(image.source,image.width,image.height)});
      }catch(error){problems.push((error as Error).message)}
    }
    if(files.length>room)problems.push(`A GIF can have up to ${MAX_FRAMES} frames; ${files.length-Math.max(0,room)} were not added.`);
    if(problems.length)setProblem(problems.join(' '));
    if(added.length){setFrames(list=>[...list,...added]);if(result){urls.revoke(result.url);setResult(null)}}
  }

  async function chooseClip(file:File|undefined){
    setProblem('');
    if(!file)return;
    if(file.size>500*1024*1024)return setProblem('Choose a video up to 500 MB.');
    const url=urls.create(file);
    try{const video=await loadVideo(url);setClip({file,url,duration:video.duration,start:'0',end:String(Math.min(3,Math.floor(video.duration*10)/10)),fps:5})}
    catch(error){urls.revoke(url);setProblem((error as Error).message)}
  }

  async function addClipFrames(){
    if(!clip)return;
    const start=parseTimestamp(clip.start),end=parseTimestamp(clip.end);
    if(start===null||end===null||end<=start||start>=clip.duration)return setProblem('Enter a start and end time inside the video, with the end after the start.');
    const times=frameTimes(start,Math.min(end,clip.duration),clip.fps);
    if(frames.length+times.length>MAX_FRAMES)return setProblem(`That would add ${times.length} frames; a GIF can have up to ${MAX_FRAMES}. Use a shorter clip or fewer frames per second.`);
    const controller=new AbortController();abort.current=controller;
    try{
      setBusy({label:'Reading video frames',progress:0});
      const video=await loadVideo(clip.url,controller.signal);
      const size=fitWidth(video.videoWidth,video.videoHeight,800);
      const added:Frame[]=[];let i=0;
      for await(const pixels of videoFrames(video,times,size.width,size.height,controller.signal)){
        const {canvas,context}=createCanvas(size.width,size.height);
        context.putImageData(new ImageData(new Uint8ClampedArray(pixels),size.width,size.height),0,0);
        added.push({id:nextId.current++,name:`${clip.file.name} @ ${formatTimestamp(times[i])}`,source:canvas,width:size.width,height:size.height,thumb:await thumbnail(canvas,size.width,size.height)});
        setBusy({label:'Reading video frames',progress:++i/times.length});
      }
      setFrames(list=>[...list,...added]);
      urls.revoke(clip.url);setClip(null);
      if(result){urls.revoke(result.url);setResult(null)}
    }catch(error){if(!(error instanceof Cancelled))setProblem((error as Error).message)}
    finally{setBusy(null);abort.current=null}
  }

  const move=(index:number,by:-1|1)=>setFrames(list=>{const next=[...list];const [item]=next.splice(index,1);next.splice(index+by,0,item);return next});
  const first=frames[0];
  const size=first?fitWidth(first.width,first.height,width):null;

  async function generate(){
    if(!size||frames.length<2||busy)return;
    setProblem('');
    const controller=new AbortController();abort.current=controller;
    const measure=beginToolAnalytics('gif-maker');
    const builder=new GifBuilder(size.width,size.height,Number(loop),colors,count=>setBusy({label:'Creating the GIF',progress:count/frames.length}));
    try{
      const {canvas,context}=createCanvas(size.width,size.height);
      context.imageSmoothingQuality='high';
      for(const frame of frames){
        if(controller.signal.aborted)throw new Cancelled();
        context.fillStyle=background;context.fillRect(0,0,size.width,size.height);
        const scale=fit==='contain'?Math.min(size.width/frame.width,size.height/frame.height):Math.max(size.width/frame.width,size.height/frame.height);
        const w=frame.width*scale,h=frame.height*scale;
        context.drawImage(frame.source,(size.width-w)/2,(size.height-h)/2,w,h);
        await builder.addFrame(context.getImageData(0,0,size.width,size.height).data,delay);
      }
      const blob=await builder.finish();
      if(result)urls.revoke(result.url);
      setResult({url:urls.create(blob),blob,width:size.width,height:size.height,count:frames.length});
      measure('completed');
    }catch(error){builder.terminate();if(!(error instanceof Cancelled)){setProblem((error as Error).message);measure('failed')}}
    finally{setBusy(null);abort.current=null}
  }

  return <div className={styles.stack}>
    <FileDrop accept=".jpg,.jpeg,.png,.webp,.gif,image/jpeg,image/png,image/webp,image/gif" multiple disabled={!!busy||frames.length>=MAX_FRAMES} title="Add pictures" hint={`JPG, PNG, WebP or GIF, up to ${MAX_FRAMES} frames. Pictures stay on your device.`} button="Choose pictures" inputLabel="Choose pictures for the GIF" paste onFiles={files=>void addImages(files)}/>
    <div className={styles.row}>
      <button type="button" className={'btn btn-outline '+styles.buttonSmall} disabled={!!busy} onClick={()=>videoInput.current?.click()}><Video size={16} aria-hidden="true"/>Add frames from a video</button>
      <input ref={videoInput} type="file" accept=".mp4,.mov,.m4v,.webm,video/*" hidden aria-label="Choose a video to take frames from" onChange={event=>{void chooseClip(event.target.files?.[0]);event.target.value=''}}/>
    </div>
    {clip&&<div className={styles.panel+' '+styles.stack}>
      <div className={styles.row} style={{justifyContent:'space-between'}}><h2 className={styles.heading}>Frames from {clip.file.name}</h2><button type="button" className={styles.linkButton} onClick={()=>{urls.revoke(clip.url);setClip(null)}} aria-label="Close video frames"><X size={16} aria-hidden="true"/></button></div>
      <div className={styles.fields}>
        <label className={styles.field}><span>Start</span><input className={styles.input} value={clip.start} inputMode="decimal" onChange={event=>setClip({...clip,start:event.target.value})}/></label>
        <label className={styles.field}><span>End (video is {formatTimestamp(clip.duration)})</span><input className={styles.input} value={clip.end} inputMode="decimal" onChange={event=>setClip({...clip,end:event.target.value})}/></label>
        <label className={styles.field}><span>Frames per second</span><select className={styles.select} value={clip.fps} onChange={event=>setClip({...clip,fps:Number(event.target.value)})}>{[1,2,5,10,15].map(v=><option key={v} value={v}>{v}</option>)}</select></label>
      </div>
      <button type="button" className={'btn btn-primary '+styles.button} style={{justifySelf:'start'}} disabled={!!busy} onClick={()=>void addClipFrames()}><ImagePlus size={17} aria-hidden="true"/>Add these frames</button>
    </div>}
    {problem&&<p className={styles.error} role="alert">{problem}</p>}
    {frames.length>0&&<div className={styles.splitWide}>
      <div className={styles.panel+' '+styles.stack}>
        <div className={styles.row} style={{justifyContent:'space-between'}}>
          <h2 className={styles.heading}>Frames ({frames.length})</h2>
          <button type="button" className={styles.linkButton} disabled={!!busy} onClick={()=>{setFrames([]);if(result){urls.revoke(result.url);setResult(null)}}}><Trash2 size={15} aria-hidden="true"/> Remove all</button>
        </div>
        <ol className={styles.files} aria-label="Frames in order">
          {frames.map((frame,index)=><li key={frame.id} className={styles.file}>
            <img className={styles.thumb} src={frame.thumb} alt={`Frame ${index+1}: ${frame.name}`}/>
            <div style={{minWidth:0}}><p className={styles.fileName}>{index+1}. {frame.name}</p><p className={styles.fileMeta}>{frame.width} × {frame.height}</p></div>
            <div className={styles.fileActions}>
              <button type="button" className={styles.linkButton} disabled={index===0||!!busy} onClick={()=>move(index,-1)} aria-label={`Move frame ${index+1} up`}><ArrowUp size={16} aria-hidden="true"/></button>
              <button type="button" className={styles.linkButton} disabled={index===frames.length-1||!!busy} onClick={()=>move(index,1)} aria-label={`Move frame ${index+1} down`}><ArrowDown size={16} aria-hidden="true"/></button>
              <button type="button" className={styles.linkButton} disabled={!!busy} onClick={()=>setFrames(list=>list.filter(f=>f.id!==frame.id))} aria-label={`Remove frame ${index+1}`}><X size={16} aria-hidden="true"/></button>
            </div>
          </li>)}
        </ol>
      </div>
      <div className={styles.panel+' '+styles.stack} aria-live="polite">
        <h2 className={styles.heading}>Settings</h2>
        <label className={styles.field}><span>Time per frame: {(delay/1000).toFixed(2)} s</span><input className={styles.range} type="range" min={50} max={3000} step={50} value={delay} onChange={event=>setDelay(Number(event.target.value))}/></label>
        <div className={styles.fields}>
          <label className={styles.field}><span>Looping</span><select className={styles.select} value={loop} onChange={event=>setLoop(event.target.value)}><option value="0">Loop forever</option><option value="-1">Play once</option><option value="2">Play 3 times</option><option value="4">Play 5 times</option></select></label>
          <label className={styles.field}><span>Width</span><select className={styles.select} value={width} onChange={event=>setWidth(Number(event.target.value))}>{[240,320,480,640,800].map(v=><option key={v} value={v}>{v} px</option>)}</select></label>
          <label className={styles.field}><span>Fit</span><select className={styles.select} value={fit} onChange={event=>setFit(event.target.value as 'contain'|'cover')}><option value="contain">Fit whole picture</option><option value="cover">Fill and crop</option></select></label>
          <label className={styles.field}><span>Quality</span><select className={styles.select} value={colors} onChange={event=>setColors(Number(event.target.value))}><option value={256}>High (256 colours)</option><option value={128}>Medium (128 colours)</option><option value={64}>Small file (64 colours)</option></select></label>
          {fit==='contain'&&<label className={styles.field}><span>Background</span><span className={styles.color}><input type="color" value={background} onChange={event=>setBackground(event.target.value)}/><code>{background.toUpperCase()}</code></span></label>}
        </div>
        {size&&<p className={styles.muted}>Output: {size.width} × {size.height} px, the shape of the first frame.</p>}
        {frames.length<2&&<p className={styles.notice}>Add at least two frames to make an animation.</p>}
        <button type="button" className={'btn btn-primary '+styles.button} disabled={frames.length<2||!!busy} onClick={()=>void generate()}><Film size={17} aria-hidden="true"/>Create GIF</button>
        {busy&&<div className={styles.stack} style={{gap:6}} role="status"><span className={styles.small}>{busy.label}… {Math.round(busy.progress*100)}%</span><progress className={styles.progress} max={1} value={busy.progress}/><button type="button" className={styles.linkButton} style={{justifySelf:'start'}} onClick={()=>abort.current?.abort()}>Cancel</button></div>}
        {result&&<>
          <img className={styles.preview} src={result.url} alt="Animated GIF preview"/>
          <p className={styles.muted} data-testid="gif-result">{result.width} × {result.height} px · {result.count} frames · {formatBytes(result.blob.size)}</p>
          <a className={'btn btn-primary '+styles.button} href={result.url} download="animation.gif"><Download size={17} aria-hidden="true"/>Download GIF</a>
        </>}
      </div>
    </div>}
  </div>;
}
