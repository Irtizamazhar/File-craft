/**
 * Whisper audio front end and token decoding, matching the Hugging Face WhisperFeatureExtractor (80 log-mel bins,
 * 25 ms Hann window, 10 ms hop, 30 s windows) and the GPT-2 byte-level vocabulary. No imports, so it runs in a worker
 * and in unit tests.
 */
export const SAMPLE_RATE=16000;
export const CHUNK_SAMPLES=30*SAMPLE_RATE;
export const N_FFT=400;
export const HOP=160;
export const N_MELS=80;
export const N_FRAMES=3000;
const BINS=N_FFT/2+1;

const hzToMel=(hz:number)=>hz<1000?3*hz/200:15+Math.log(hz/1000)*(27/Math.log(6.4));
const melToHz=(mel:number)=>mel<15?200*mel/3:1000*Math.exp((Math.log(6.4)/27)*(mel-15));

/** Slaney-scale, Slaney-normalised mel filter bank, laid out [mel][bin]. */
export function melFilters():Float64Array{
  const melMax=hzToMel(SAMPLE_RATE/2);
  const points=Array.from({length:N_MELS+2},(_,i)=>melToHz(melMax*i/(N_MELS+1)));
  const filters=new Float64Array(N_MELS*BINS);
  for(let m=0;m<N_MELS;m++){
    const [left,center,right]=[points[m],points[m+1],points[m+2]];
    const norm=2/(right-left);
    for(let b=0;b<BINS;b++){
      const hz=b*(SAMPLE_RATE/2)/(BINS-1);
      const value=Math.max(0,Math.min((hz-left)/(center-left),(right-hz)/(right-center)));
      filters[m*BINS+b]=value*norm;
    }
  }
  return filters;
}

let tables:{cos:Float64Array;sin:Float64Array;window:Float64Array;filters:Float64Array}|null=null;
function getTables(){
  if(!tables){
    const cos=new Float64Array(BINS*N_FFT),sin=new Float64Array(BINS*N_FFT);
    for(let k=0;k<BINS;k++)for(let n=0;n<N_FFT;n++){const angle=2*Math.PI*k*n/N_FFT;cos[k*N_FFT+n]=Math.cos(angle);sin[k*N_FFT+n]=Math.sin(angle)}
    const window=Float64Array.from({length:N_FFT},(_,n)=>0.5-0.5*Math.cos(2*Math.PI*n/N_FFT));
    tables={cos,sin,window,filters:melFilters()};
  }
  return tables;
}

/**
 * Log-mel features [80 × 3000] for up to 30 s of 16 kHz mono audio (zero-padded to 30 s, reflect-padded frames,
 * power spectrum, log10, clamped to 8 below the maximum and scaled as Whisper expects).
 */
export function logMelSpectrogram(audio:Float32Array):Float32Array{
  const {cos,sin,window,filters}=getTables();
  const padded=new Float32Array(CHUNK_SAMPLES+N_FFT);
  const half=N_FFT/2;
  const source=new Float32Array(CHUNK_SAMPLES);
  source.set(audio.subarray(0,CHUNK_SAMPLES));
  padded.set(source,half);
  for(let i=1;i<=half;i++){padded[half-i]=source[i];padded[half+CHUNK_SAMPLES-1+i]=source[CHUNK_SAMPLES-1-i]}
  // Frames that only contain the zero padding have an all-zero spectrum, so their FFT can be skipped.
  const lastAudioFrame=Math.min(N_FRAMES-1,Math.ceil((Math.min(audio.length,CHUNK_SAMPLES)+half)/HOP));
  const mel=new Float32Array(N_MELS*N_FRAMES);
  const frame=new Float64Array(N_FFT),power=new Float64Array(BINS);
  let max=-Infinity;
  for(let f=0;f<N_FRAMES;f++){
    if(f<=lastAudioFrame){
      const start=f*HOP;
      for(let n=0;n<N_FFT;n++)frame[n]=padded[start+n]*window[n];
      for(let k=0;k<BINS;k++){
        let re=0,im=0;const row=k*N_FFT;
        for(let n=0;n<N_FFT;n++){re+=frame[n]*cos[row+n];im-=frame[n]*sin[row+n]}
        power[k]=re*re+im*im;
      }
    }else power.fill(0);
    for(let m=0;m<N_MELS;m++){
      let sum=0;const row=m*BINS;
      for(let k=0;k<BINS;k++)sum+=filters[row+k]*power[k];
      const value=Math.log10(Math.max(sum,1e-10));
      mel[m*N_FRAMES+f]=value;
      if(value>max)max=value;
    }
  }
  const floor=max-8;
  for(let i=0;i<mel.length;i++)mel[i]=(Math.max(mel[i],floor)+4)/4;
  return mel;
}

/**
 * Splits audio into pieces of at most 30 s, cutting at the quietest 100 ms within the last 5 s of each window so words
 * are not split mid-way. Returns [start, end) sample offsets.
 */
export function chunkRanges(samples:Float32Array):[number,number][]{
  const ranges:[number,number][]=[];
  const step=SAMPLE_RATE/10;
  let start=0;
  while(start<samples.length){
    if(samples.length-start<=CHUNK_SAMPLES){ranges.push([start,samples.length]);break}
    let best=start+CHUNK_SAMPLES,quietest=Infinity;
    for(let at=start+CHUNK_SAMPLES-5*SAMPLE_RATE;at+step<=start+CHUNK_SAMPLES;at+=step){
      let energy=0;
      for(let i=at;i<at+step;i++)energy+=samples[i]*samples[i];
      if(energy<quietest){quietest=energy;best=at+step/2}
    }
    ranges.push([start,best]);
    start=best;
  }
  return ranges;
}

export function rms(samples:Float32Array){let sum=0;for(const s of samples)sum+=s*s;return samples.length?Math.sqrt(sum/samples.length):0}

let byteDecoder:Map<string,number>|null=null;
/** GPT-2 byte-level decoding: vocabulary strings use printable stand-ins for raw bytes. */
export function decodeTokens(ids:number[],vocabulary:Map<number,string>):string{
  if(!byteDecoder){
    const bytes:number[]=[];
    for(let b=33;b<=126;b++)bytes.push(b);
    for(let b=161;b<=172;b++)bytes.push(b);
    for(let b=174;b<=255;b++)bytes.push(b);
    const chars=[...bytes];
    let extra=0;
    for(let b=0;b<256;b++)if(!bytes.includes(b)){bytes.push(b);chars.push(256+extra++)}
    byteDecoder=new Map(chars.map((c,i)=>[String.fromCharCode(c),bytes[i]]));
  }
  const out:number[]=[];
  for(const id of ids){
    const token=vocabulary.get(id);
    if(token===undefined)continue;
    for(const ch of token){const b=byteDecoder.get(ch);if(b!==undefined)out.push(b)}
  }
  return new TextDecoder().decode(new Uint8Array(out));
}

/** True when the last tokens loop (the same token many times, or the same run of tokens twice in a row). */
export function isRepeating(tokens:number[]){
  const n=tokens.length;
  if(n>=10&&tokens.slice(-10).every(t=>t===tokens[n-1]))return true;
  for(const size of [4,6,8,12]){
    if(n<size*3)continue;
    const a=tokens.slice(n-size).join(),b=tokens.slice(n-2*size,n-size).join(),c=tokens.slice(n-3*size,n-2*size).join();
    if(a===b&&b===c)return true;
  }
  return false;
}

export function formatClock(seconds:number){
  const s=Math.max(0,Math.floor(seconds));
  const h=Math.floor(s/3600),m=Math.floor((s%3600)/60),r=s%60;
  return (h?h+':'+String(m).padStart(2,'0'):String(m))+':'+String(r).padStart(2,'0');
}
