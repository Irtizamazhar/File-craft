'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Download,Music,Pause,Play,Scissors} from 'lucide-react';
import type {Conversion} from 'mediabunny';
import {formatTimestamp,parseTimestamp} from '@/lib/everyday-tools/media';
import {formatBytes,renameFile} from '@/lib/everyday-tools/image-files';
import {beginToolAnalytics} from '@/lib/analytics';
import {useObjectUrls} from './client-utils';
import FileDrop from './FileDrop';
import {mediaError,mediabunny} from './media-client';
import styles from './tools.module.css';

const MAX_BYTES=500*1024*1024;
const MAX_SECONDS=3*3600;
const BUCKETS=1000;
const MIN_LENGTH=0.1;
type Native={label:string;ext:string;kind:'mp3'|'mp4'|'wav'|'ogg'|'flac'|'aac'};
type Loaded={file:File;url:string;duration:number;peaks:Float32Array;native:Native|null;codec:string};

function nativeFormat(mime:string):Native|null{
  if(/mpeg|mp3/.test(mime))return {label:'MP3',ext:'mp3',kind:'mp3'};
  if(/mp4|quicktime|m4a/.test(mime))return {label:'M4A',ext:'m4a',kind:'mp4'};
  if(/wav|wave/.test(mime))return {label:'WAV',ext:'wav',kind:'wav'};
  if(/ogg|opus/.test(mime))return {label:'OGG',ext:'ogg',kind:'ogg'};
  if(/flac/.test(mime))return {label:'FLAC',ext:'flac',kind:'flac'};
  if(/aac|adts/.test(mime))return {label:'AAC',ext:'aac',kind:'aac'};
  return null;
}

export default function AudioCutter(){
  const [audio,setAudio]=useState<Loaded|null>(null);
  const [loading,setLoading]=useState<number|null>(null);
  const [range,setRange]=useState<[number,number]>([0,0]);
  const [texts,setTexts]=useState<[string,string]>(['','']);
  const [format,setFormat]=useState<'native'|'mp3'|'wav'>('native');
  const [bitrate,setBitrate]=useState(192);
  const [playing,setPlaying]=useState(false);
  const [position,setPosition]=useState(0);
  const [busy,setBusy]=useState<number|null>(null);
  const [result,setResult]=useState<{url:string;blob:Blob;name:string;length:number}|null>(null);
  const [problem,setProblem]=useState('');
  const urls=useObjectUrls();
  const player=useRef<HTMLAudioElement>(null);
  const canvas=useRef<HTMLCanvasElement>(null);
  const track=useRef<HTMLDivElement>(null);
  const stopAt=useRef<number|null>(null);
  const conversion=useRef<Conversion|null>(null);
  useEffect(()=>()=>{void conversion.current?.cancel()},[]);

  const setBoth=useCallback((next:[number,number])=>{
    setRange(next);setTexts([formatTimestamp(next[0],2),formatTimestamp(next[1],2)]);
  },[]);

  async function choose(files:File[]){
    setProblem('');
    const file=files[0];
    if(!file)return;
    if(!file.size)return setProblem('This file is empty.');
    if(file.size>MAX_BYTES)return setProblem('Choose an audio file up to 500 MB.');
    setLoading(0);
    try{
      const {Input,ALL_FORMATS,BlobSource,AudioSampleSink}=await mediabunny();
      const input=new Input({source:new BlobSource(file),formats:ALL_FORMATS});
      try{
        const track=await input.getPrimaryAudioTrack().catch(()=>null);
        if(!track)throw Error('NOAUDIO');
        if(!(await track.canDecode()))throw Error('DECODE');
        const duration=await input.computeDuration();
        if(!(duration>0))throw Error('NOAUDIO');
        if(duration>MAX_SECONDS)throw Error('LONG');
        const peaks=new Float32Array(BUCKETS*2).fill(0);
        let lastProgress=0;
        for await(const sample of new AudioSampleSink(track).samples()){
          const frames=sample.numberOfFrames,data=new Float32Array(frames);
          sample.copyTo(data,{planeIndex:0,format:'f32-planar'});
          const rate=sample.sampleRate;
          for(let i=0;i<frames;i+=4){
            const bucket=Math.min(BUCKETS-1,Math.max(0,Math.floor((sample.timestamp+i/rate)/duration*BUCKETS)));
            const v=data[i];
            if(v<peaks[bucket*2])peaks[bucket*2]=v;
            if(v>peaks[bucket*2+1])peaks[bucket*2+1]=v;
          }
          const progress=Math.min(1,(sample.timestamp+sample.duration)/duration);
          if(progress-lastProgress>0.02){lastProgress=progress;setLoading(progress)}
          sample.close();
        }
        const format=await input.getFormat();
        if(audio)urls.revoke(audio.url);
        if(result){urls.revoke(result.url);setResult(null)}
        const native=nativeFormat(format.mimeType);
        setAudio({file,url:urls.create(file),duration,peaks,native,codec:track.codec??'audio'});
        setFormat(native?'native':'mp3');
        setBoth([0,Math.round(duration*100)/100]);
        setPosition(0);
      }finally{input.dispose()}
    }catch(error){
      const code=(error as Error).message;
      setProblem(code==='NOAUDIO'?'No audio was found in this file.':code==='DECODE'?'Your browser cannot decode this audio format. Try MP3, WAV, M4A or OGG.':code==='LONG'?'Choose audio up to 3 hours long.':'This file could not be read as audio. Choose an MP3, WAV, M4A, OGG or FLAC file.');
    }finally{setLoading(null)}
  }

  // Waveform drawing, redrawn when the size, selection or play position changes.
  useEffect(()=>{
    const element=canvas.current;
    if(!audio||!element)return;
    const draw=()=>{
      const ratio=window.devicePixelRatio||1,width=element.clientWidth,height=element.clientHeight;
      element.width=Math.round(width*ratio);element.height=Math.round(height*ratio);
      const context=element.getContext('2d')!;
      context.setTransform(ratio,0,0,ratio,0,0);
      context.clearRect(0,0,width,height);
      const [start,end]=range,x=(t:number)=>t/audio.duration*width;
      context.fillStyle='#fde7ec';context.fillRect(x(start),0,x(end)-x(start),height);
      const mid=height/2;
      for(let px=0;px<width;px++){
        const b0=Math.floor(px/width*BUCKETS),b1=Math.max(b0+1,Math.floor((px+1)/width*BUCKETS));
        let min=0,max=0;
        for(let b=b0;b<b1&&b<BUCKETS;b++){min=Math.min(min,audio.peaks[b*2]);max=Math.max(max,audio.peaks[b*2+1])}
        const t=px/width*audio.duration;
        context.fillStyle=t>=start&&t<=end?'#d52e43':'#b8bdc9';
        context.fillRect(px,mid+min*mid*0.95,1,Math.max(1,(max-min)*mid*0.95));
      }
      context.fillStyle='#151d30';context.fillRect(x(position)-0.5,0,1.5,height);
    };
    draw();
    const observer=new ResizeObserver(draw);observer.observe(element);
    return ()=>observer.disconnect();
  },[audio,range,position]);

  // Keep the play position in sync and stop at the end of the selection.
  useEffect(()=>{
    if(!playing)return;
    let frame=0;
    const tick=()=>{
      const element=player.current;
      if(!element)return;
      setPosition(element.currentTime);
      if(stopAt.current!==null&&element.currentTime>=stopAt.current){element.pause();stopAt.current=null}
      frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[playing]);

  function playSelection(){
    const element=player.current;
    if(!element||!audio)return;
    if(playing){element.pause();return}
    element.currentTime=range[0];stopAt.current=range[1];
    void element.play();
  }

  function dragHandle(which:0|1,event:React.PointerEvent){
    if(!audio||!track.current)return;
    event.preventDefault();
    const box=track.current.getBoundingClientRect();
    const move=(clientX:number)=>{
      const t=Math.min(audio.duration,Math.max(0,(clientX-box.left)/box.width*audio.duration));
      setRange(current=>{
        const next:[number,number]=which===0?[Math.min(t,current[1]-MIN_LENGTH),current[1]]:[current[0],Math.max(t,current[0]+MIN_LENGTH)];
        next[0]=Math.max(0,Math.round(next[0]*100)/100);next[1]=Math.min(audio.duration,Math.round(next[1]*100)/100);
        setTexts([formatTimestamp(next[0],2),formatTimestamp(next[1],2)]);
        return next;
      });
    };
    const onMove=(e:PointerEvent)=>move(e.clientX);
    const onUp=()=>{window.removeEventListener('pointermove',onMove);window.removeEventListener('pointerup',onUp)};
    window.addEventListener('pointermove',onMove);window.addEventListener('pointerup',onUp);
    move(event.clientX);
  }

  function nudge(which:0|1,event:React.KeyboardEvent){
    if(!audio)return;
    const step=event.shiftKey?1:0.1;
    const delta=event.key==='ArrowLeft'||event.key==='ArrowDown'?-step:event.key==='ArrowRight'||event.key==='ArrowUp'?step:0;
    if(!delta&&event.key!=='Home'&&event.key!=='End')return;
    event.preventDefault();
    const [start,end]=range;
    if(which===0){const v=event.key==='Home'?0:event.key==='End'?end-MIN_LENGTH:start+delta;setBoth([Math.max(0,Math.min(end-MIN_LENGTH,Math.round(v*100)/100)),end])}
    else{const v=event.key==='Home'?start+MIN_LENGTH:event.key==='End'?audio.duration:end+delta;setBoth([start,Math.min(audio.duration,Math.max(start+MIN_LENGTH,Math.round(v*100)/100))])}
  }

  function typeTime(which:0|1,text:string){
    const next:[string,string]=[...texts] as [string,string];next[which]=text;setTexts(next);
    const value=parseTimestamp(text);
    if(value!==null&&audio){const r:[number,number]=[...range] as [number,number];r[which]=value;setRange(r)}
  }

  let rangeError='';
  if(audio){
    const [start,end]=range,a=parseTimestamp(texts[0]),b=parseTimestamp(texts[1]);
    if(a===null||b===null)rangeError='Enter times as seconds (12.5) or minutes:seconds (1:05.25).';
    else if(start<0||end>audio.duration+0.005)rangeError=`Times must be between 0 and ${formatTimestamp(audio.duration,2)}.`;
    else if(end-start<MIN_LENGTH)rangeError='The selection must be at least 0.1 seconds long, with the end after the start.';
  }

  async function cut(){
    if(!audio||rangeError||busy!==null)return;
    setProblem('');
    const measure=beginToolAnalytics('audio-cutter');
    let input:import('mediabunny').Input|null=null;
    try{
      const mb=await mediabunny(format==='mp3');
      const {Input,ALL_FORMATS,BlobSource,Output,BufferTarget,Conversion}=mb;
      const kind=format==='native'?audio.native!.kind:format;
      const outputFormat=kind==='mp3'?new mb.Mp3OutputFormat():kind==='wav'?new mb.WavOutputFormat():kind==='mp4'?new mb.Mp4OutputFormat({fastStart:'in-memory'}):kind==='ogg'?new mb.OggOutputFormat():kind==='flac'?new mb.FlacOutputFormat():new mb.AdtsOutputFormat();
      input=new Input({source:new BlobSource(audio.file),formats:ALL_FORMATS});
      const output=new Output({format:outputFormat,target:new BufferTarget()});
      const audioOptions=format==='mp3'?{codec:'mp3' as const,bitrate:bitrate*1000,forceTranscode:true}:format==='wav'?{codec:'pcm-s16' as const,forceTranscode:true}:{};
      const job=await Conversion.init({input,output,video:{discard:true},audio:audioOptions,trim:{start:range[0],end:range[1]},
        copy:format==='native'?{mode:'forced',shiftTolerance:1,boundaryPolicy:'shrink'}:false});
      // Packets are copied from inside the selection (at most one audio frame shorter), shifting the timeline slightly; the sound is unchanged.
      if(!job.isValid)throw Error(format==='native'?'COPY':'unsupported: this audio cannot be written in the chosen format');
      conversion.current=job;
      job.onProgress=progress=>setBusy(progress);
      setBusy(0);
      await job.execute();
      const buffer=output.target.buffer;
      if(!buffer)throw Error('No output was produced.');
      const ext=format==='native'?audio.native!.ext:format;
      const mime={mp3:'audio/mpeg',wav:'audio/wav',m4a:'audio/mp4',ogg:'audio/ogg',flac:'audio/flac',aac:'audio/aac'}[ext]??'application/octet-stream';
      const blob=new Blob([buffer],{type:mime});
      if(result)urls.revoke(result.url);
      setResult({url:urls.create(blob),blob,name:renameFile(audio.file.name,ext,'-cut'),length:range[1]-range[0]});
      measure('completed');
    }catch(error){const message=(error as Error).message;if(!/cancel/i.test(message)){setProblem(message==='COPY'?'This file cannot be cut without re-encoding. Choose MP3 or WAV instead.':mediaError(error));measure('failed')}}
    finally{input?.dispose();conversion.current=null;setBusy(null)}
  }

  if(!audio)return <div className={styles.stack}>
    <FileDrop accept=".mp3,.wav,.m4a,.aac,.ogg,.oga,.opus,.flac,audio/*" disabled={loading!==null} title="Choose an audio file" hint="MP3, WAV, M4A, AAC, OGG or FLAC, up to 500 MB. Audio is cut on your device." button="Choose audio" inputLabel="Choose an audio file" onFiles={files=>void choose(files)}/>
    {loading!==null&&<div className={styles.stack} style={{gap:6}} role="status"><span className={styles.small}>Reading the audio… {Math.round(loading*100)}%</span><progress className={styles.progress} max={1} value={loading}/></div>}
    {problem&&<p className={styles.error} role="alert">{problem}</p>}
  </div>;

  const pct=(t:number)=>t/audio.duration*100;
  return <div className={styles.stack}>
    <div className={styles.panel+' '+styles.stack}>
      <div className={styles.row} style={{justifyContent:'space-between'}}>
        <h2 className={styles.heading} style={{overflowWrap:'anywhere'}}>{audio.file.name}</h2>
        <span className={styles.small}>{formatTimestamp(audio.duration,2)} · {audio.codec.toUpperCase()} · {formatBytes(audio.file.size)}</span>
      </div>
      <div ref={track} style={{position:'relative',height:140,touchAction:'none'}}>
        <canvas ref={canvas} style={{width:'100%',height:'100%',display:'block',borderRadius:12,background:'#f7f8fb',cursor:'pointer'}} aria-hidden="true"
          onClick={event=>{const box=event.currentTarget.getBoundingClientRect();const t=(event.clientX-box.left)/box.width*audio.duration;if(player.current){player.current.currentTime=t;setPosition(t)}}}/>
        {([0,1] as const).map(which=><div key={which} role="slider" tabIndex={0} aria-label={which===0?'Selection start':'Selection end'} aria-valuemin={0} aria-valuemax={Math.round(audio.duration*100)/100} aria-valuenow={range[which]} aria-valuetext={formatTimestamp(range[which],2)}
          onPointerDown={event=>dragHandle(which,event)} onKeyDown={event=>nudge(which,event)} data-testid={which===0?'handle-start':'handle-end'}
          style={{position:'absolute',top:0,bottom:0,left:`calc(${pct(range[which])}% - 11px)`,width:22,cursor:'ew-resize',display:'grid',placeItems:'center',touchAction:'none'}}>
          <span style={{width:4,height:'100%',background:'#a3203a',borderRadius:2}}/>
          <span style={{position:'absolute',top:'50%',transform:'translateY(-50%)',width:18,height:34,borderRadius:6,background:'#fff',border:'2px solid #a3203a'}}/>
        </div>)}
      </div>
      <audio ref={player} src={audio.url} controls style={{width:'100%'}} aria-label="Play the audio" onPlay={()=>setPlaying(true)} onPause={()=>{setPlaying(false);setPosition(player.current?.currentTime??0)}} onEnded={()=>setPlaying(false)}/>
      <div className={styles.fields}>
        <label className={styles.field}><span>Start</span><input className={styles.input} value={texts[0]} inputMode="decimal" aria-invalid={!!rangeError} onChange={event=>typeTime(0,event.target.value)}/></label>
        <label className={styles.field}><span>End</span><input className={styles.input} value={texts[1]} inputMode="decimal" aria-invalid={!!rangeError} onChange={event=>typeTime(1,event.target.value)}/></label>
        <div className={styles.field}><span className={styles.label}>Selection</span><p className={styles.muted} style={{minHeight:46,display:'flex',alignItems:'center'}} data-testid="selection-length">{rangeError?'—':formatTimestamp(range[1]-range[0],2)}</p></div>
      </div>
      {rangeError&&<p className={styles.error}>{rangeError}</p>}
      <div className={styles.row}>
        <button type="button" className={'btn btn-outline '+styles.button} disabled={!!rangeError} onClick={playSelection}>{playing?<Pause size={17} aria-hidden="true"/>:<Play size={17} aria-hidden="true"/>}{playing?'Pause':'Play selection'}</button>
        <button type="button" className={'btn btn-outline '+styles.button} disabled={busy!==null} onClick={()=>{player.current?.pause();urls.revoke(audio.url);if(result)urls.revoke(result.url);setResult(null);setAudio(null)}}><Music size={17} aria-hidden="true"/>Choose another file</button>
      </div>
    </div>
    <div className={styles.panel+' '+styles.stack} aria-live="polite">
      <h2 className={styles.heading}>Save the cut</h2>
      <div className={styles.field}>
        <span className={styles.label} id="cut-format">Format</span>
        <div className={styles.choices} role="group" aria-labelledby="cut-format">
          {audio.native&&<button type="button" className={styles.choice} aria-pressed={format==='native'} onClick={()=>setFormat('native')}>{audio.native.label} (no quality loss)</button>}
          <button type="button" className={styles.choice} aria-pressed={format==='mp3'} onClick={()=>setFormat('mp3')}>MP3</button>
          <button type="button" className={styles.choice} aria-pressed={format==='wav'} onClick={()=>setFormat('wav')}>WAV (uncompressed)</button>
        </div>
      </div>
      {format==='mp3'&&<label className={styles.field}><span>MP3 quality</span><select className={styles.select} value={bitrate} onChange={event=>setBitrate(Number(event.target.value))}>{[128,192,256,320].map(b=><option key={b} value={b}>{b} kbps</option>)}</select></label>}
      <div className={styles.row}>
        <button type="button" className={'btn btn-primary '+styles.button} disabled={!!rangeError||busy!==null} onClick={()=>void cut()}><Scissors size={17} aria-hidden="true"/>Cut audio</button>
        {busy!==null&&<button type="button" className={styles.linkButton} onClick={()=>void conversion.current?.cancel()}>Cancel</button>}
      </div>
      {busy!==null&&<progress className={styles.progress} max={1} value={busy} aria-label="Cutting progress"/>}
      {problem&&<p className={styles.error} role="alert">{problem}</p>}
      {result&&<>
        <audio src={result.url} controls style={{width:'100%'}} aria-label="Play the cut audio"/>
        <p className={styles.muted} data-testid="cut-result">{result.name} · {formatTimestamp(result.length,2)} · {formatBytes(result.blob.size)}</p>
        <a className={'btn btn-primary '+styles.button} href={result.url} download={result.name}><Download size={17} aria-hidden="true"/>Download</a>
      </>}
      {format==='mp3'&&<p className={styles.small}>MP3 encoding uses <a href="https://lame.sourceforge.io/" rel="noopener" target="_blank">LAME</a>.</p>}
    </div>
  </div>;
}
