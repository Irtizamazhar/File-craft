/** International (ITU) Morse code translation, timing and WAV rendering. Pure functions, unit tested. */

export const MORSE:Readonly<Record<string,string>>={
  A:'.-',B:'-...',C:'-.-.',D:'-..',E:'.',F:'..-.',G:'--.',H:'....',I:'..',J:'.---',K:'-.-',L:'.-..',M:'--',
  N:'-.',O:'---',P:'.--.',Q:'--.-',R:'.-.',S:'...',T:'-',U:'..-',V:'...-',W:'.--',X:'-..-',Y:'-.--',Z:'--..',
  '0':'-----','1':'.----','2':'..---','3':'...--','4':'....-','5':'.....','6':'-....','7':'--...','8':'---..','9':'----.',
  '.':'.-.-.-',',':'--..--','?':'..--..',"'":'.----.','!':'-.-.--','/':'-..-.','(':'-.--.',')':'-.--.-','&':'.-...',
  ':':'---...',';':'-.-.-.','=':'-...-','+':'.-.-.','-':'-....-','_':'..--.-','"':'.-..-.','$':'...-..-','@':'.--.-.'
};
const REVERSE:Readonly<Record<string,string>>=Object.fromEntries(Object.entries(MORSE).map(([k,v])=>[v,k]));

/** Procedural signals, shown for information. Several share a code with a punctuation mark. */
export const PROSIGNS:readonly {name:string;code:string;meaning:string}[]=[
  {name:'SOS',code:'...---...',meaning:'Distress signal, sent as one run without letter gaps'},
  {name:'AR',code:'.-.-.',meaning:'End of message (same code as +)'},
  {name:'SK',code:'...-.-',meaning:'End of contact'},
  {name:'BT',code:'-...-',meaning:'New paragraph or pause (same code as =)'},
  {name:'KN',code:'-.--.',meaning:'Invitation for a named station to reply (same code as ( )'},
  {name:'AS',code:'.-...',meaning:'Wait (same code as &)'}
];

/** Typographic smart quotes and similar characters people paste are mapped to their Morse equivalents. */
const TEXT_ALIASES:Readonly<Record<string,string>>={'‘':"'",'’':"'",'“':'"','”':'"','–':'-','—':'-'};

export type Unknown={char:string;position:number};
export type Translation={output:string;unknown:Unknown[]};

/** Text → Morse: letters separated by a space, words by " / ". Characters without a Morse code are listed in `unknown`. */
export function textToMorse(text:string):Translation{
  const unknown:Unknown[]=[];
  const words:string[]=[];
  let current:string[]=[];
  const chars=Array.from(text);
  let position=0;
  for(const raw of chars){
    position++;
    if(/\s/.test(raw)){if(current.length){words.push(current.join(' '));current=[]}continue}
    const char=(TEXT_ALIASES[raw]??raw).toUpperCase();
    const code=MORSE[char];
    if(code)current.push(code);
    else unknown.push({char:raw,position});
  }
  if(current.length)words.push(current.join(' '));
  return {output:words.join(' / '),unknown};
}

/** Accepts . and - plus the look-alikes people paste (•, ·, –, —, −, _). */
export function normaliseMorse(input:string){
  return input.replace(/[•·∙]/g,'.').replace(/[–—−_]/g,'-');
}

/**
 * Morse → text. Letters are separated by one or two spaces; words by "/", "|", a new line or three or more spaces.
 * Codes that are not in the table appear as “�” and are listed in `unknown` (position = letter number).
 */
export function morseToText(input:string):Translation{
  const unknown:Unknown[]=[];
  const normalised=normaliseMorse(input).trim();
  if(!normalised)return {output:'',unknown};
  const words=normalised.split(/\s*[/|]\s*|\s*\n\s*|\s{3,}/).filter(w=>w.trim());
  let letter=0;
  const out=words.map(word=>word.trim().split(/\s+/).map(code=>{
    letter++;
    const found=REVERSE[code];
    if(found)return found;
    unknown.push({char:code,position:letter});
    return '�';
  }).join(''));
  return {output:out.join(' '),unknown};
}

/** True when the input looks like Morse: only dots, dashes, separators and spaces, with at least one dot or dash. */
export function looksLikeMorse(input:string){
  const n=normaliseMorse(input);
  return /[.-]/.test(n)&&/^[.\-/|\s]+$/.test(n);
}

export type Tone={start:number;duration:number;letter:number};
export type Schedule={tones:Tone[];total:number;unit:number};

/**
 * Timing in milliseconds using the PARIS standard: one dot = 1200 / speed ms; dash = 3 units; gaps inside a letter = 1,
 * between letters = 3, between words = 7. With Farnsworth timing (effectiveSpeed < speed), characters are sent at
 * `speed` but the gaps between letters and words are stretched so the overall rate equals `effectiveSpeed`.
 */
export function morseSchedule(morse:string,speed:number,effectiveSpeed=speed):Schedule{
  const c=Math.min(60,Math.max(1,speed));
  const s=Math.min(c,Math.max(1,effectiveSpeed));
  const unit=1200/c;
  let letterGap=3*unit,wordGap=7*unit;
  if(s<c){
    const delay=(60*c-37.2*s)/(s*c)*1000; // total extra delay per PARIS word, in ms
    letterGap=3*delay/19;wordGap=7*delay/19;
  }
  const tones:Tone[]=[];
  let time=0,letter=0;
  const words=normaliseMorse(morse).trim().split(/\s*[/|]\s*|\s*\n\s*|\s{3,}/).filter(w=>w.trim());
  words.forEach((word,wi)=>{
    if(wi>0)time+=wordGap;
    word.trim().split(/\s+/).forEach((code,li)=>{
      if(li>0)time+=letterGap;
      letter++;
      Array.from(code).forEach((symbol,si)=>{
        if(symbol!=='.'&&symbol!=='-')return;
        if(si>0)time+=unit;
        const duration=symbol==='.'?unit:3*unit;
        tones.push({start:time,duration,letter});
        time+=duration;
      });
    });
  });
  return {tones,total:time,unit};
}

export const MAX_AUDIO_MS=10*60*1000;

/** Renders the schedule to a 16-bit mono PCM WAV file, with 5 ms fades so tones do not click. */
export function renderWav(schedule:Schedule,frequency:number,sampleRate=22050,volume=0.6):Uint8Array{
  if(schedule.total>MAX_AUDIO_MS)throw Error('The Morse audio would be longer than 10 minutes. Shorten the message to download it.');
  const tail=Math.round(sampleRate*0.25);
  const length=Math.ceil(schedule.total/1000*sampleRate)+tail;
  const data=new Int16Array(length);
  const ramp=Math.max(1,Math.round(sampleRate*0.005));
  const step=2*Math.PI*frequency/sampleRate;
  for(const tone of schedule.tones){
    const from=Math.round(tone.start/1000*sampleRate),count=Math.round(tone.duration/1000*sampleRate);
    for(let i=0;i<count&&from+i<length;i++){
      const envelope=Math.min(1,i/ramp,(count-i)/ramp);
      data[from+i]=Math.round(Math.sin(step*i)*envelope*volume*32767);
    }
  }
  const bytes=new Uint8Array(44+data.length*2);
  const view=new DataView(bytes.buffer);
  const text=(offset:number,value:string)=>{for(let i=0;i<value.length;i++)bytes[offset+i]=value.charCodeAt(i)};
  text(0,'RIFF');view.setUint32(4,36+data.length*2,true);text(8,'WAVE');
  text(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
  view.setUint32(24,sampleRate,true);view.setUint32(28,sampleRate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);
  text(36,'data');view.setUint32(40,data.length*2,true);
  for(let i=0;i<data.length;i++)view.setInt16(44+i*2,data[i],true);
  return bytes;
}
