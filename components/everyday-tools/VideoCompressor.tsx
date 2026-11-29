'use client';
import {useEffect,useRef,useState} from 'react';
import {Download,FileVideo,Square,Video} from 'lucide-react';
import type {Conversion,Quality} from 'mediabunny';
import {fitHeight,formatTimestamp,savedPercent} from '@/lib/everyday-tools/media';
import {formatBytes,renameFile} from '@/lib/everyday-tools/image-files';
import {beginToolAnalytics} from '@/lib/analytics';
import {useObjectUrls} from './client-utils';
import FileDrop from './FileDrop';
import {mediaError,mediabunny} from './media-client';
import styles from './tools.module.css';

const MAX_BYTES=2*1024*1024*1024;
const HEIGHTS=[2160,1440,1080,720,480,360];
type Info={duration:number;width:number;height:number;videoCodec:string;audio:boolean;bitrate:number};

export default function VideoCompressor(){
  const [file,setFile]=useState<{file:File;url:string;info:Info}|null>(null);
  const [quality,setQuality]=useState<'high'|'medium'|'low'>('medium');
  const [height,setHeight]=useState(0);
  const [keepAudio,setKeepAudio]=useState(true);
  const [busy,setBusy]=useState<number|null>(null);
  const [result,setResult]=useState<{url:string;blob:Blob;width:number;height:number}|null>(null);
  const [problem,setProblem]=useState('');
  const urls=useObjectUrls();
  const conversion=useRef<Conversion|null>(null);
  useEffect(()=>()=>{void conversion.current?.cancel()},[]);

  async function choose(files:File[]){
    setProblem('');
    const next=files[0];
    if(!next)return;
    if(!next.size)return setProblem('This file is empty.');
    if(next.size>MAX_BYTES)return setProblem('Choose a video up to 2 GB.');
    try{
      const {Input,ALL_FORMATS,BlobSource}=await mediabunny();
      const input=new Input({source:new BlobSource(next),formats:ALL_FORMATS});
      try{
        await input.getFormat().catch(()=>{throw Error('FORMAT')});
        const video=await input.getPrimaryVideoTrack().catch(()=>null);
        if(!video)throw Error('NOVIDEO');
        const audio=await input.getPrimaryAudioTrack().catch(()=>null);
        const duration=await input.computeDuration();
        const info:Info={duration,width:video.displayWidth,height:video.displayHeight,videoCodec:video.codec??'unknown',audio:!!audio,bitrate:duration?next.size*8/duration:0};
        if(file)urls.revoke(file.url);
        if(result){urls.revoke(result.url);setResult(null)}
        setFile({file:next,url:urls.create(next),info});
        setHeight(HEIGHTS.find(h=>h<info.height&&h<=1080)??0);
      }finally{input.dispose()}
    }catch(error){setProblem((error as Error).message==='NOVIDEO'?'This file has no video track. Choose an MP4, MOV, WebM or MKV video.':'This file could not be read as a video. Choose an MP4, MOV, WebM or MKV file.')}
  }

  async function compress(){
    if(!file||busy!==null)return;
    setProblem('');
    const measure=beginToolAnalytics('video-compressor');
    let input:import('mediabunny').Input|null=null;
    try{
      const mb=await mediabunny();
      const {Input,ALL_FORMATS,BlobSource,Output,Mp4OutputFormat,BufferTarget,Conversion,QUALITY_HIGH,QUALITY_MEDIUM,QUALITY_LOW,canEncodeVideo}=mb;
      const target=height?fitHeight(file.info.width,file.info.height,height):fitHeight(file.info.width,file.info.height,file.info.height);
      const bitrate:Quality={high:QUALITY_HIGH,medium:QUALITY_MEDIUM,low:QUALITY_LOW}[quality];
      if(!(await canEncodeVideo('avc',{width:target.width,height:target.height})))throw Error('NOAVC');
      input=new Input({source:new BlobSource(file.file),formats:ALL_FORMATS});
      const output=new Output({format:new Mp4OutputFormat({fastStart:'in-memory'}),target:new BufferTarget()});
      const job=await Conversion.init({input,output,
        video:{codec:'avc',bitrate,width:target.width,height:target.height,fit:'contain',forceTranscode:true},
        audio:keepAudio?{bitrate:128_000}:{discard:true}});
      if(!job.isValid)throw Error(job.discardedTracks.some(t=>t.track.type==='video')?'NOAVC':'The video could not be converted in this browser.');
      conversion.current=job;
      job.onProgress=progress=>setBusy(progress);
      setBusy(0);
      await job.execute();
      const buffer=output.target.buffer;
      if(!buffer)throw Error('No output was produced.');
      const blob=new Blob([buffer],{type:'video/mp4'});
      if(result)urls.revoke(result.url);
      setResult({url:urls.create(blob),blob,...target});
      measure('completed');
    }catch(error){
      const message=(error as Error).message;
      if(!/cancel/i.test(message)){setProblem(message==='NOAVC'?'Your browser cannot encode H.264 (MP4) video. Try the latest Chrome, Edge or Safari.':mediaError(error));measure('failed')}
    }finally{input?.dispose();conversion.current=null;setBusy(null)}
  }

  if(!file)return <div className={styles.stack}>
    <FileDrop accept=".mp4,.mov,.m4v,.webm,.mkv,video/*" title="Choose a video to compress" hint="MP4, MOV, WebM or MKV, up to 2 GB. The video is compressed on your device." button="Choose video" inputLabel="Choose a video to compress" onFiles={files=>void choose(files)}/>
    {problem&&<p className={styles.error} role="alert">{problem}</p>}
  </div>;

  const saved=result?savedPercent(file.file.size,result.blob.size):0;
  return <div className={styles.split}>
    <div className={styles.panel+' '+styles.stack}>
      <h2 className={styles.heading}>Original video</h2>
      <video className={styles.preview} src={file.url} controls playsInline aria-label={'Preview of '+file.file.name}/>
      <p className={styles.small} style={{overflowWrap:'anywhere'}}>{file.file.name} · {file.info.width} × {file.info.height} · {formatTimestamp(file.info.duration)} · {formatBytes(file.file.size)}</p>
      <div className={styles.field}>
        <span className={styles.label} id="vc-quality">Quality</span>
        <div className={styles.choices} role="group" aria-labelledby="vc-quality">
          {([['high','High quality'],['medium','Balanced'],['low','Smallest file']] as const).map(([value,label])=><button type="button" key={value} className={styles.choice} aria-pressed={quality===value} onClick={()=>setQuality(value)}>{label}</button>)}
        </div>
      </div>
      <div className={styles.fields}>
        <label className={styles.field}><span>Resolution</span><select className={styles.select} value={height} onChange={event=>setHeight(Number(event.target.value))}>
          <option value={0}>Original ({file.info.height}p)</option>
          {HEIGHTS.filter(h=>h<file.info.height).map(h=><option key={h} value={h}>{h}p</option>)}
        </select></label>
        {file.info.audio&&<label className={styles.check} style={{alignSelf:'end'}}><input type="checkbox" checked={keepAudio} onChange={event=>setKeepAudio(event.target.checked)}/>Keep the sound</label>}
      </div>
      <div className={styles.row}>
        {busy!==null?<button type="button" className={'btn btn-outline '+styles.button} onClick={()=>void conversion.current?.cancel()}><Square size={16} aria-hidden="true"/>Cancel</button>
          :<button type="button" className={'btn btn-primary '+styles.button} onClick={()=>void compress()}><FileVideo size={17} aria-hidden="true"/>Compress video</button>}
        <button type="button" className={'btn btn-outline '+styles.button} disabled={busy!==null} onClick={()=>{urls.revoke(file.url);if(result)urls.revoke(result.url);setResult(null);setFile(null)}}><Video size={17} aria-hidden="true"/>Choose another video</button>
      </div>
      {problem&&<p className={styles.error} role="alert">{problem}</p>}
    </div>
    <div className={styles.panel+' '+styles.stack} aria-live="polite">
      <h2 className={styles.heading}>Compressed video</h2>
      {busy!==null&&<div className={styles.stack} style={{gap:6}} role="status"><span className={styles.small}>Compressing… {Math.round(busy*100)}%</span><progress className={styles.progress} max={1} value={busy}/></div>}
      {result?<>
        <video className={styles.preview} src={result.url} controls playsInline aria-label="Preview of the compressed video"/>
        <dl className={styles.stats}>
          <div className={styles.stat}><dt>Original</dt><dd>{formatBytes(file.file.size)}</dd></div>
          <div className={styles.stat}><dt>Compressed</dt><dd data-testid="vc-size">{formatBytes(result.blob.size)}</dd></div>
          <div className={styles.stat}><dt>Saved</dt><dd data-testid="vc-saved">{saved>0?saved+'%':'0%'}</dd></div>
        </dl>
        {saved<=0&&<p className={styles.notice}>The compressed file is not smaller: this video is already efficiently compressed. Try “Smallest file” or a lower resolution.</p>}
        <p className={styles.muted}>{result.width} × {result.height} MP4 (H.264)</p>
        <a className={'btn btn-primary '+styles.button} href={result.url} download={renameFile(file.file.name,'mp4','-compressed')}><Download size={17} aria-hidden="true"/>Download MP4</a>
      </>:busy===null&&<p className={styles.muted}>Choose the quality and resolution, then compress.</p>}
    </div>
  </div>;
}
