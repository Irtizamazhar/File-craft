/**
 * Text to Animated GIF: frame timing and the animation state of each effect (no imports, so tests can load it directly).
 * The page draws each frame on a canvas from these values and encodes them with gifenc.
 */
export type Effect='typewriter'|'fade'|'blink'|'bounce'|'marquee'|'pulse'|'rainbow';
export const EFFECTS:readonly {id:Effect;label:string}[]=[
  {id:'typewriter',label:'Typewriter'},{id:'fade',label:'Fade in and out'},{id:'blink',label:'Blink'},
  {id:'bounce',label:'Bounce'},{id:'marquee',label:'Scrolling marquee'},{id:'pulse',label:'Zoom pulse'},{id:'rainbow',label:'Rainbow colours'}
];
export const MAX_FRAMES=200;
export const MAX_SIDE=800;
export const MIN_SIDE=50;

/**
 * Frame count and per-frame delays for a GIF. GIF delays are stored in hundredths of a second, so each delay is a
 * multiple of 10 ms; rounding errors are carried forward so the total stays as close as possible to the duration.
 * Browsers treat delays under 20 ms as slow, so fps is capped at 25 (40 ms).
 */
export function framePlan(durationSeconds:number,fps:number){
  const safeFps=Math.max(2,Math.min(25,Math.round(fps)));
  const duration=Math.max(0.5,Math.min(20,durationSeconds));
  let count=Math.max(2,Math.round(duration*safeFps));
  let capped=false;
  if(count>MAX_FRAMES){count=MAX_FRAMES;capped=true}
  const totalMs=duration*1000;
  const ideal=totalMs/count;
  const delays:number[]=[];let error=0;
  for(let i=0;i<count;i++){
    const wanted=ideal+error;
    const delay=Math.max(20,Math.round(wanted/10)*10);
    error=wanted-delay;
    delays.push(delay);
  }
  return {count,delays,fps:safeFps,capped,totalMs:delays.reduce((a,b)=>a+b,0)};
}

export type FrameState={chars:number|null;alpha:number;dx:number;dy:number;scale:number;hue:number|null;visible:boolean;cursor:boolean};

const ease=(t:number)=>t<0.5?2*t*t:1-(-2*t+2)**2/2;

/**
 * State of the text at progress t (0 ≤ t < 1 over the whole loop). `length` is the number of characters,
 * `width`/`height` the canvas size and `textWidth` the widest line (for the marquee).
 */
export function frameState(effect:Effect,t:number,{length,width,height,textWidth}:{length:number;width:number;height:number;textWidth:number}):FrameState{
  const p=((t%1)+1)%1;
  const base:FrameState={chars:null,alpha:1,dx:0,dy:0,scale:1,hue:null,visible:true,cursor:false};
  switch(effect){
    case 'typewriter':{
      // Type during the first 70 %, then hold the full text with a blinking cursor.
      const typed=Math.min(length,Math.floor(p/0.7*(length+1)));
      return {...base,chars:typed,cursor:Math.floor(p*12)%2===0||typed<length};
    }
    case 'fade':{
      const alpha=p<0.35?ease(p/0.35):p<0.65?1:1-ease((p-0.65)/0.35);
      return {...base,alpha:Math.max(0,Math.min(1,alpha))};
    }
    case 'blink':return {...base,visible:Math.floor(p*4)%2===0};
    case 'bounce':{
      const amplitude=height*0.12;
      return {...base,dy:-Math.abs(Math.sin(p*Math.PI*2))*amplitude+amplitude/2};
    }
    case 'marquee':{
      const travel=width+textWidth;
      return {...base,dx:width/2+textWidth/2-p*travel};
    }
    case 'pulse':return {...base,scale:1+0.12*Math.sin(p*Math.PI*2)};
    case 'rainbow':return {...base,hue:Math.round(p*360)%360};
  }
}

/** Clamps a canvas side to the allowed range, or null if it is not a number. */
export function clampSide(value:string|number){
  const n=typeof value==='number'?value:Number(String(value).trim());
  if(!Number.isFinite(n))return null;
  return Math.max(MIN_SIDE,Math.min(MAX_SIDE,Math.round(n)));
}

export const SIZE_PRESETS:readonly {id:string;label:string;width:number;height:number}[]=[
  {id:'wide',label:'Wide 480 × 270',width:480,height:270},
  {id:'square',label:'Square 500 × 500',width:500,height:500},
  {id:'banner',label:'Banner 600 × 200',width:600,height:200},
  {id:'small',label:'Small 320 × 180',width:320,height:180}
];
