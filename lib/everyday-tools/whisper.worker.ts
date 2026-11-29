/// <reference lib="webworker" />
/**
 * Speech recognition with OpenAI Whisper (base, MIT licence; ONNX export from onnx-community/whisper-base) on the
 * ONNX Runtime the site already ships. Audio arrives as 16 kHz mono samples; it is split into ≤30 s pieces, turned
 * into log-mel features (whisper-features.ts), encoded once per piece and decoded greedily with a key/value cache.
 */
import type * as Ort from 'onnxruntime-web/wasm';
import {moduleUrl} from '../module-url';
import {chunkRanges,decodeTokens,isRepeating,logMelSpectrogram,rms,SAMPLE_RATE,N_FRAMES,N_MELS} from './whisper-features';

export const WHISPER_DIR='/models/whisper-base/';
export const WHISPER_MODELS={encoder:{file:'encoder_model_quantized.onnx',bytes:23201314},decoder:{file:'decoder_model_merged_quantized.onnx',bytes:53693315}} as const;
export type WhisperRequest={type:'transcribe';audio:Float32Array;language:string};
export type WhisperMessage=
  |{type:'status';stage:'download'|'load'|'transcribe';progress:number;message:string}
  |{type:'segment';index:number;total:number;text:string;start:number;end:number}
  |{type:'done';text:string;language:string;skipped:number}
  |{type:'error';message:string};

type OrtModule=typeof Ort;
type Model={ort:OrtModule;encoder:Ort.InferenceSession;decoder:Ort.InferenceSession;vocabulary:Map<number,string>;
  layers:number;heads:number;headSize:number;sot:number;eot:number;transcribe:number;noTimestamps:number;noSpeech:number;
  languages:Map<string,number>;suppress:number[];beginSuppress:number[]};

const scope=self as unknown as DedicatedWorkerGlobalScope;
const post=(message:WhisperMessage)=>scope.postMessage(message);
let loading:Promise<Model>|null=null;

async function fetchBytes(url:string,expected:number,label:string,from:number,share:number){
  const cacheKey=url+'?v=whisper-base-27a07b4';
  let cache:Cache|undefined;
  try{
    cache=await caches.open('editgoo-speech-v1');
    const stored=await cache.match(cacheKey);
    if(stored){const bytes=new Uint8Array(await stored.arrayBuffer());if(bytes.length===expected)return bytes}
  }catch{/* Storage unavailable: download every time. */}
  const response=await fetch(url);
  if(!response.ok)throw Error(`MODEL:${response.status}`);
  const reader=response.body?.getReader();
  const chunks:Uint8Array[]=[];let loaded=0;
  if(reader){
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      chunks.push(value);loaded+=value.length;
      post({type:'status',stage:'download',progress:from+share*Math.min(1,loaded/expected),message:label});
    }
  }else{const whole=new Uint8Array(await response.arrayBuffer());chunks.push(whole);loaded=whole.length}
  if(loaded!==expected)throw Error('MODEL:incomplete');
  const bytes=new Uint8Array(loaded);let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}
  try{await cache?.put(cacheKey,new Response(bytes))}catch{/* Quota exceeded: still usable this time. */}
  return bytes;
}

async function json<T>(origin:string,file:string):Promise<T>{
  const response=await fetch(origin+WHISPER_DIR+file);
  if(!response.ok)throw Error(`MODEL:${response.status}`);
  return response.json() as Promise<T>;
}

function loadModel(origin:string){
  loading??=(async()=>{
    post({type:'status',stage:'download',progress:0,message:'Downloading the speech model'});
    const [config,generation,added,vocab]=await Promise.all([
      json<{d_model:number;decoder_layers:number;decoder_attention_heads:number}>(origin,'config.json'),
      json<{decoder_start_token_id:number;eos_token_id:number;no_timestamps_token_id:number;task_to_id:Record<string,number>;lang_to_id:Record<string,number>;suppress_tokens:number[];begin_suppress_tokens:number[]}>(origin,'generation_config.json'),
      json<Record<string,number>>(origin,'added_tokens.json'),
      json<Record<string,number>>(origin,'vocab.json')
    ]);
    const encoderBytes=await fetchBytes(origin+WHISPER_DIR+WHISPER_MODELS.encoder.file,WHISPER_MODELS.encoder.bytes,'Downloading the speech model',0,0.3);
    const decoderBytes=await fetchBytes(origin+WHISPER_DIR+WHISPER_MODELS.decoder.file,WHISPER_MODELS.decoder.bytes,'Downloading the speech model',0.3,0.7);
    post({type:'status',stage:'load',progress:0,message:'Starting the speech model'});
    const ort=await import('onnxruntime-web/wasm');
    ort.env.wasm.numThreads=scope.crossOriginIsolated?Math.max(1,Math.min(4,(navigator.hardwareConcurrency||2)-1)):1;
    ort.env.wasm.wasmPaths={mjs:await moduleUrl(`${origin}/engines/ort-wasm-simd-threaded.mjs`),wasm:`${origin}/engines/ort-wasm-simd-threaded.wasm`};
    const options:Ort.InferenceSession.SessionOptions={executionProviders:['wasm'],graphOptimizationLevel:'all'};
    const encoder=await ort.InferenceSession.create(encoderBytes,options);
    const decoder=await ort.InferenceSession.create(decoderBytes,options);
    const languages=new Map(Object.entries(generation.lang_to_id).map(([token,id])=>[token.slice(2,-2),id]));
    return {
      ort,encoder,decoder,vocabulary:new Map(Object.entries(vocab).map(([token,id])=>[id,token])),
      layers:config.decoder_layers,heads:config.decoder_attention_heads,headSize:config.d_model/config.decoder_attention_heads,
      sot:generation.decoder_start_token_id,eot:generation.eos_token_id,transcribe:generation.task_to_id.transcribe,
      noTimestamps:generation.no_timestamps_token_id,noSpeech:added['<|nospeech|>']??added['<|nocaptions|>']??-1,
      languages,suppress:generation.suppress_tokens,beginSuppress:generation.begin_suppress_tokens
    };
  })();
  loading.catch(()=>{loading=null});
  return loading;
}

type Past=Record<string,Ort.Tensor>;
function emptyPast(model:Model):Past{
  const past:Past={};
  for(let layer=0;layer<model.layers;layer++)for(const part of ['decoder','encoder'])for(const kind of ['key','value'])
    past[`past_key_values.${layer}.${part}.${kind}`]=new model.ort.Tensor('float32',new Float32Array(0),[1,model.heads,0,model.headSize]);
  return past;
}

async function decoderStep(model:Model,ids:number[],hidden:Ort.Tensor,past:Past,cached:boolean){
  const feeds:Record<string,Ort.Tensor>={
    input_ids:new model.ort.Tensor('int64',BigInt64Array.from(ids.map(BigInt)),[1,ids.length]),
    encoder_hidden_states:hidden,
    use_cache_branch:new model.ort.Tensor('bool',[cached],[1]),
    ...past
  };
  return model.decoder.run(feeds);
}

function logSoftmaxAt(row:Float32Array,index:number){
  let max=-Infinity;for(const v of row)if(v>max)max=v;
  let sum=0;for(const v of row)sum+=Math.exp(v-max);
  return row[index]-max-Math.log(sum);
}

async function transcribePiece(model:Model,audio:Float32Array,languageId:number|null){
  const features=logMelSpectrogram(audio);
  const encoded=await model.encoder.run({input_features:new model.ort.Tensor('float32',features,[1,N_MELS,N_FRAMES])});
  const hidden=encoded.last_hidden_state;
  let language=languageId;
  if(language===null){
    // Language detection: the most likely language token right after <|startoftranscript|>.
    const out=await decoderStep(model,[model.sot],hidden,emptyPast(model),false);
    const logits=out.logits.data as Float32Array;
    let best=-Infinity;
    for(const id of model.languages.values())if(logits[id]>best){best=logits[id];language=id}
  }
  const prompt=[model.sot,language!,model.transcribe,model.noTimestamps];
  let past=emptyPast(model),input=prompt,noSpeech=0,logprob=0;
  const tokens:number[]=[];
  for(let step=0;step<224;step++){
    const out=await decoderStep(model,input,hidden,past,step>0);
    const all=out.logits.data as Float32Array;
    const size=out.logits.dims[2];
    const row=all.slice((input.length-1)*size,input.length*size);
    if(step===0&&model.noSpeech>=0)noSpeech=Math.exp(logSoftmaxAt(all.slice(0,size),model.noSpeech));
    for(const id of model.suppress)row[id]=-Infinity;
    for(let id=model.eot+1;id<size;id++)row[id]=-Infinity; // special, language and timestamp tokens
    if(step===0)for(const id of model.beginSuppress)row[id]=-Infinity;
    let next=0,best=-Infinity;
    for(let id=0;id<size;id++)if(row[id]>best){best=row[id];next=id}
    if(next===model.eot)break;
    logprob+=logSoftmaxAt(row,next);
    tokens.push(next);
    if(isRepeating(tokens))break;
    const nextPast:Past={};
    for(const name of Object.keys(past)){
      const present=name.replace('past_key_values','present');
      nextPast[name]=name.includes('.encoder.')&&step>0?past[name]:out[present];
    }
    past=nextPast;
    input=[next];
  }
  const average=tokens.length?logprob/tokens.length:0;
  const silent=!tokens.length||(noSpeech>0.6&&average<-1);
  return {text:silent?'':decodeTokens(tokens,model.vocabulary).trim(),language:language!,silent};
}

scope.onmessage=async(event:MessageEvent<WhisperRequest>)=>{
  try{
    const {audio,language}=event.data;
    const model=await loadModel(scope.location.origin);
    const forced=language==='auto'?null:model.languages.get(language)??null;
    if(language!=='auto'&&forced===null)throw Error('LANGUAGE');
    const ranges=chunkRanges(audio);
    const parts:string[]=[];
    let detected=forced,skipped=0;
    post({type:'status',stage:'transcribe',progress:0,message:'Transcribing'});
    for(let i=0;i<ranges.length;i++){
      const [start,end]=ranges[i];
      const piece=audio.subarray(start,end);
      let text='';
      if(rms(piece)<0.0015)skipped++;
      else{
        const result=await transcribePiece(model,piece,detected);
        detected??=result.language;
        if(result.silent)skipped++;else text=result.text;
      }
      if(text)parts.push(text);
      post({type:'segment',index:i,total:ranges.length,text,start:start/SAMPLE_RATE,end:end/SAMPLE_RATE});
      post({type:'status',stage:'transcribe',progress:(i+1)/ranges.length,message:'Transcribing'});
    }
    const code=[...model.languages].find(([,id])=>id===detected)?.[0]??'';
    post({type:'done',text:parts.join(' ').replace(/\s+/g,' ').trim(),language:code,skipped});
  }catch(error){
    post({type:'error',message:error instanceof Error?error.message:String(error)});
  }
};
