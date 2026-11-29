'use client';
import {useEffect,useRef,useState} from 'react';
import {Download,Music,Square,Video} from 'lucide-react';
import type {Conversion} from 'mediabunny';
import {formatTimestamp} from '@/lib/everyday-tools/media';
import {formatBytes,renameFile} from '@/lib/everyday-tools/image-files';
import {beginToolAnalytics} from '@/lib/analytics';
import {useObjectUrls} from './client-utils';
import FileDrop from './FileDrop';
import {mediaError,mediabunny} from './media-client';
import styles from './tools.module.css';

const MAX_BYTES=2*1024*1024*1024;
const BITRATES=[128,192,256,320];
type AudioInfo={duration:number;codec:string;sampleRate:number;channels:number;hasVideo:boolean};

export default function Mp4ToMp3(){
  const [file,setFile]=useState<{file:File;url:string;info:AudioInfo}|null>(null);
  const [bitrate,setBitrate]=useState(192);
  const [busy,setBusy]=useState<number|null>(null);
  const [result,setResult]=useState<{url:string;blob:Blob}|null>(null);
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
        const audio=await input.getPrimaryAudioTrack().catch(()=>null);
        if(!audio)throw Error('NOAUDIO');
        const video=await input.getPrimaryVideoTrack().catch(()=>null);
        const info:AudioInfo={duration:await input.computeDuration(),codec:audio.codec??'unknown',sampleRate:audio.sampleRate,channels:audio.numberOfChannels,hasVideo:!!video};
        if(file)urls.revoke(file.url);
        if(result){urls.revoke(result.url);setResult(null)}
        setFile({file:next,url:urls.create(next),info});
      }finally{input.dispose()}
    }catch(error){setProblem((error as Error).message==='NOAUDIO'?'This video has no sound track, so there is no audio to convert.':'This file could not be read. Choose an MP4, MOV or WebM video.')}
  }

  async function convert(){
    if(!file||busy!==null)return;
    setProblem('');
    const measure=beginToolAnalytics('mp4-to-mp3');
    let input:import('mediabunny').Input|null=null;
    try{
      const {Input,ALL_FORMATS,BlobSource,Output,Mp3OutputFormat,BufferTarget,Conversion}=await mediabunny(true);
      input=new Input({source:new BlobSource(file.file),formats:ALL_FORMATS});
      const output=new Output({format:new Mp3OutputFormat(),target:new BufferTarget()});
      const job=await Conversion.init({input,output,video:{discard:true},audio:{codec:'mp3',bitrate:bitrate*1000,forceTranscode:true}});
      if(!job.isValid)throw Error('unsupported: the sound track cannot be decoded');
      conversion.current=job;
      job.onProgress=progress=>setBusy(progress);
      setBusy(0);
      await job.execute();
      const buffer=output.target.buffer;
      if(!buffer)throw Error('No output was produced.');
      const blob=new Blob([buffer],{type:'audio/mpeg'});
      if(result)urls.revoke(result.url);
      setResult({url:urls.create(blob),blob});
      measure('completed');
    }catch(error){if(!/cancel/i.test((error as Error).message)){setProblem(mediaError(error));measure('failed')}}
    finally{input?.dispose();conversion.current=null;setBusy(null)}
  }

  if(!file)return <div className={styles.stack}>
    <FileDrop accept=".mp4,.m4v,.mov,.webm,video/mp4,video/quicktime,video/webm" title="Choose an MP4 video" hint="MP4, MOV or WebM, up to 2 GB. The sound is extracted on your device." button="Choose video" inputLabel="Choose an MP4 video" onFiles={files=>void choose(files)}/>
    {problem&&<p className={styles.error} role="alert">{problem}</p>}
  </div>;

  return <div className={styles.split}>
    <div className={styles.panel+' '+styles.stack}>
      <h2 className={styles.heading}>Video</h2>
      {file.info.hasVideo?<video className={styles.preview} src={file.url} controls playsInline aria-label={'Preview of '+file.file.name}/>:<audio src={file.url} controls style={{width:'100%'}} aria-label={'Preview of '+file.file.name}/>}
      <dl className={styles.stats}>
        <div className={styles.stat}><dt>Duration</dt><dd>{formatTimestamp(file.info.duration,0)}</dd></div>
        <div className={styles.stat}><dt>Audio</dt><dd data-testid="audio-codec">{file.info.codec.toUpperCase()}</dd></div>
        <div className={styles.stat}><dt>Sample rate</dt><dd>{(file.info.sampleRate/1000).toFixed(1)} kHz</dd></div>
        <div className={styles.stat}><dt>Channels</dt><dd>{file.info.channels===1?'Mono':file.info.channels===2?'Stereo':file.info.channels}</dd></div>
      </dl>
      <label className={styles.field}><span>MP3 quality</span><select className={styles.select} value={bitrate} onChange={event=>setBitrate(Number(event.target.value))}>{BITRATES.map(b=><option key={b} value={b}>{b} kbps{b===192?' (recommended)':b===320?' (highest)':''}</option>)}</select></label>
      <div className={styles.row}>
        {busy!==null?<button type="button" className={'btn btn-outline '+styles.button} onClick={()=>void conversion.current?.cancel()}><Square size={16} aria-hidden="true"/>Cancel</button>
          :<button type="button" className={'btn btn-primary '+styles.button} onClick={()=>void convert()}><Music size={17} aria-hidden="true"/>Convert to MP3</button>}
        <button type="button" className={'btn btn-outline '+styles.button} disabled={busy!==null} onClick={()=>{urls.revoke(file.url);if(result)urls.revoke(result.url);setResult(null);setFile(null)}}><Video size={17} aria-hidden="true"/>Choose another video</button>
      </div>
      {problem&&<p className={styles.error} role="alert">{problem}</p>}
    </div>
    <div className={styles.panel+' '+styles.stack} aria-live="polite">
      <h2 className={styles.heading}>MP3</h2>
      {busy!==null&&<div className={styles.stack} style={{gap:6}} role="status"><span className={styles.small}>Converting… {Math.round(busy*100)}%</span><progress className={styles.progress} max={1} value={busy}/></div>}
      {result?<>
        <audio src={result.url} controls style={{width:'100%'}} aria-label="Play the MP3"/>
        <p className={styles.muted} data-testid="mp3-result">MP3, {bitrate} kbps · {formatBytes(result.blob.size)}</p>
        <a className={'btn btn-primary '+styles.button} href={result.url} download={renameFile(file.file.name,'mp3')}><Download size={17} aria-hidden="true"/>Download MP3</a>
      </>:busy===null&&<p className={styles.muted}>Choose the MP3 quality, then convert.</p>}
      <p className={styles.small}>MP3 encoding uses <a href="https://lame.sourceforge.io/" rel="noopener" target="_blank">LAME</a>.</p>
    </div>
  </div>;
}
