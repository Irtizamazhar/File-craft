'use client';
import {useEffect,useRef,useState} from 'react';
import {Copy,Download,Mic,Music,Square} from 'lucide-react';
import type {WhisperMessage,WhisperRequest} from '@/lib/everyday-tools/whisper.worker';
import {SAMPLE_RATE} from '@/lib/everyday-tools/whisper-features';
import {formatTimestamp} from '@/lib/everyday-tools/media';
import {formatBytes,renameFile} from '@/lib/everyday-tools/image-files';
import {beginToolAnalytics} from '@/lib/analytics';
import {downloadBlob,useCopy,useObjectUrls} from './client-utils';
import FileDrop from './FileDrop';
import styles from './tools.module.css';

const MAX_BYTES=300*1024*1024;
const MAX_SECONDS=60*60;
export const SPEECH_LANGUAGES:readonly [string,string][]=[
  ['auto','Detect automatically'],['en','English'],['ur','Urdu'],['hi','Hindi'],['ar','Arabic'],['bn','Bengali'],['pa','Punjabi'],['fa','Persian'],
  ['es','Spanish'],['fr','French'],['de','German'],['it','Italian'],['pt','Portuguese'],['nl','Dutch'],['ru','Russian'],['uk','Ukrainian'],['pl','Polish'],
  ['tr','Turkish'],['id','Indonesian'],['ms','Malay'],['vi','Vietnamese'],['th','Thai'],['zh','Chinese'],['ja','Japanese'],['ko','Korean'],['sv','Swedish']
];
const languageName=(code:string)=>SPEECH_LANGUAGES.find(([c])=>c===code)?.[1]??code;

/** Decodes any browser-supported audio (or the sound of a video) to 16 kHz mono samples. */
async function decodeTo16k(file:File){
  const bytes=await file.arrayBuffer();
  const Offline=window.OfflineAudioContext;
  if(!Offline)throw Error('Your browser cannot decode audio files.');
  let decoded:AudioBuffer;
  try{decoded=await new Offline(1,1,44100).decodeAudioData(bytes)}catch{throw Error('DECODE')}
  if(decoded.duration>MAX_SECONDS)throw Error('LONG');
  const length=Math.max(1,Math.ceil(decoded.duration*SAMPLE_RATE));
  try{
    // The browser resamples and mixes down to mono when it renders into a 16 kHz, one-channel context.
    const context=new Offline(1,length,SAMPLE_RATE);
    const node=context.createBufferSource();
    node.buffer=decoded;node.connect(context.destination);node.start();
    return {samples:(await context.startRendering()).getChannelData(0),duration:decoded.duration};
  }catch{
    const mono=new Float32Array(decoded.length);
    for(let c=0;c<decoded.numberOfChannels;c++){const data=decoded.getChannelData(c);for(let i=0;i<data.length;i++)mono[i]+=data[i]/decoded.numberOfChannels}
    const samples=new Float32Array(length),ratio=decoded.sampleRate/SAMPLE_RATE;
    for(let i=0;i<length;i++){const p=i*ratio,a=Math.floor(p),f=p-a;samples[i]=(mono[a]??0)*(1-f)+(mono[a+1]??mono[a]??0)*f}
    return {samples,duration:decoded.duration};
  }
}

export default function AudioToText(){
  const [file,setFile]=useState<{file:File;url:string}|null>(null);
  const [language,setLanguage]=useState('auto');
  const [phase,setPhase]=useState<{step:'idle'}|{step:'working';message:string;progress:number}|{step:'done';language:string;skipped:number}|{step:'error';message:string}>({step:'idle'});
  const [text,setText]=useState('');
  const [duration,setDuration]=useState(0);
  const urls=useObjectUrls();
  const worker=useRef<Worker|null>(null);
  const {label:copyLabel,copy}=useCopy('Copy text');
  useEffect(()=>()=>worker.current?.terminate(),[]);

  function choose(files:File[]){
    const next=files[0];
    if(!next)return;
    if(!next.size)return setPhase({step:'error',message:'This file is empty.'});
    if(next.size>MAX_BYTES)return setPhase({step:'error',message:'Choose an audio file up to 300 MB.'});
    if(!/^(audio|video)\//.test(next.type)&&!/\.(mp3|wav|m4a|aac|ogg|oga|opus|flac|webm|mp4)$/i.test(next.name))return setPhase({step:'error',message:'Choose an audio file such as MP3, WAV, M4A, OGG or FLAC.'});
    if(file)urls.revoke(file.url);
    setFile({file:next,url:urls.create(next)});setText('');setPhase({step:'idle'});setDuration(0);
  }

  async function transcribe(){
    if(!file||phase.step==='working')return;
    const measure=beginToolAnalytics('audio-to-text');
    setText('');
    setPhase({step:'working',message:'Reading the audio',progress:0});
    let samples:Float32Array;
    try{
      const decoded=await decodeTo16k(file.file);
      samples=decoded.samples;setDuration(decoded.duration);
    }catch(error){
      const code=(error as Error).message;
      setPhase({step:'error',message:code==='LONG'?'Choose audio up to 60 minutes long.':code==='DECODE'?'Your browser cannot decode this audio format. Try MP3, WAV, M4A or OGG.':code});
      measure('failed');return;
    }
    worker.current?.terminate();
    const instance=new Worker(new URL('../../lib/everyday-tools/whisper.worker.ts',import.meta.url),{type:'module'});
    worker.current=instance;
    const parts:string[]=[];
    instance.onerror=event=>{event.preventDefault();instance.terminate();worker.current=null;setPhase({step:'error',message:'Speech recognition stopped, probably because this device ran out of memory. Close other tabs or try a shorter file.'});measure('failed')};
    instance.onmessage=(event:MessageEvent<WhisperMessage>)=>{
      const message=event.data;
      if(message.type==='status'){
        const label=message.stage==='download'?`Downloading the speech model (77 MB, first time only) — ${Math.round(message.progress*100)}%`:message.stage==='load'?'Starting the speech model':'Transcribing';
        setPhase({step:'working',message:label,progress:message.progress});
      }else if(message.type==='segment'){
        if(message.text){parts.push(message.text);setText(parts.join(' '))}
        setPhase({step:'working',message:`Transcribing ${formatTimestamp(message.end,0)} of ${formatTimestamp(samples.length/SAMPLE_RATE,0)}`,progress:(message.index+1)/message.total});
      }else if(message.type==='done'){
        instance.terminate();worker.current=null;
        setText(message.text);setPhase({step:'done',language:message.language,skipped:message.skipped});measure('completed');
      }else{
        instance.terminate();worker.current=null;
        setPhase({step:'error',message:message.message.startsWith('MODEL')?'The speech model is not available on this server yet, or could not be downloaded. Please try again later.':message.message==='LANGUAGE'?'This language is not supported.':'Transcription failed. ('+message.message.slice(0,140)+')'});
        measure('failed');
      }
    };
    const request:WhisperRequest={type:'transcribe',audio:samples,language};
    instance.postMessage(request,[samples.buffer]);
  }

  function cancel(){worker.current?.terminate();worker.current=null;setPhase({step:'idle'})}

  const working=phase.step==='working';
  if(!file)return <div className={styles.stack}>
    <FileDrop accept=".mp3,.wav,.m4a,.aac,.ogg,.oga,.opus,.flac,.webm,.mp4,audio/*" title="Choose an audio file" hint="MP3, WAV, M4A, OGG, FLAC or the sound of an MP4, up to 60 minutes. The audio is transcribed on your device." button="Choose audio" inputLabel="Choose an audio file" onFiles={choose}/>
    {phase.step==='error'&&<p className={styles.error} role="alert">{phase.message}</p>}
  </div>;

  return <div className={styles.split}>
    <div className={styles.panel+' '+styles.stack}>
      <h2 className={styles.heading}>Audio</h2>
      <audio src={file.url} controls style={{width:'100%'}} aria-label={'Play '+file.file.name}/>
      <p className={styles.small} style={{overflowWrap:'anywhere'}}>{file.file.name} · {formatBytes(file.file.size)}{duration?` · ${formatTimestamp(duration,0)}`:''}</p>
      <label className={styles.field}>
        <span>Spoken language</span>
        <select className={styles.select} value={language} disabled={working} onChange={event=>setLanguage(event.target.value)}>{SPEECH_LANGUAGES.map(([code,name])=><option key={code} value={code}>{name}</option>)}</select>
      </label>
      <div className={styles.row}>
        {working?<button type="button" className={'btn btn-outline '+styles.button} onClick={cancel}><Square size={16} aria-hidden="true"/>Cancel</button>
          :<button type="button" className={'btn btn-primary '+styles.button} onClick={()=>void transcribe()}><Mic size={17} aria-hidden="true"/>{phase.step==='done'?'Transcribe again':'Transcribe'}</button>}
        <button type="button" className={'btn btn-outline '+styles.button} disabled={working} onClick={()=>{urls.revoke(file.url);setFile(null);setText('');setPhase({step:'idle'})}}><Music size={17} aria-hidden="true"/>Choose another file</button>
      </div>
    </div>
    <div className={styles.panel+' '+styles.stack}>
      <h2 className={styles.heading}>Transcript</h2>
      <div aria-live="polite" className={styles.stack} style={{gap:8}}>
        {working&&<div className={styles.stack} style={{gap:6}} role="status"><span className={styles.small}>{phase.message}…</span><progress className={styles.progress} max={1} value={phase.progress}/></div>}
        {phase.step==='error'&&<p className={styles.error}>{phase.message}</p>}
        {phase.step==='done'&&!text&&<p className={styles.notice}>No speech was recognised. The recording may be silent, music only, or in a different language than selected.</p>}
        {phase.step==='done'&&text&&<p className={styles.success}>Transcribed{phase.language?` (${languageName(phase.language)})`:''}. You can edit the text below.</p>}
      </div>
      <label className={styles.field}>
        <span className={styles.srOnly}>Transcript</span>
        <textarea className={styles.textarea+' '+styles.bigTextarea} value={text} onChange={event=>setText(event.target.value)} dir="auto" data-testid="transcript" placeholder="The transcript will appear here as it is recognised."/>
      </label>
      <div className={styles.row}>
        <button type="button" className={'btn btn-outline '+styles.button} disabled={!text} onClick={()=>void copy(text)}><Copy size={17} aria-hidden="true"/>{copyLabel}</button>
        <button type="button" className={'btn btn-outline '+styles.button} disabled={!text} onClick={()=>downloadBlob(new Blob([text],{type:'text/plain;charset=utf-8'}),renameFile(file.file.name,'txt'))}><Download size={17} aria-hidden="true"/>Download TXT</button>
      </div>
    </div>
  </div>;
}
