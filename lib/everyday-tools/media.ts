/** Small helpers shared by the video and audio tools. */

/** 83.456 → "1:23.4", 3723 → "1:02:03.0". */
export function formatTimestamp(seconds:number,decimals=1){
  if(!Number.isFinite(seconds)||seconds<0)seconds=0;
  const factor=10**decimals;
  const total=Math.round(seconds*factor)/factor;
  const h=Math.floor(total/3600),m=Math.floor((total%3600)/60),s=total-h*3600-m*60;
  const secs=s.toFixed(decimals).padStart(decimals?decimals+3:2,'0');
  return (h?h+':'+String(m).padStart(2,'0'):String(m))+':'+secs;
}

/** Accepts "83.4", "1:23.4" or "1:02:03" and returns seconds, or null. */
export function parseTimestamp(text:string):number|null{
  const parts=text.trim().split(':');
  if(!parts.length||parts.length>3||parts.some(p=>!/^\d+(\.\d+)?$/.test(p)))return null;
  const numbers=parts.map(Number);
  if(numbers.slice(1).some(n=>n>=60))return null;
  return numbers.reduce((total,n)=>total*60+n,0);
}

/** Percentage saved from `before` to `after` bytes (negative when the file grew). */
export function savedPercent(before:number,after:number){return before>0?Math.round((1-after/before)*1000)/10:0}

/** Output size for a maximum height, keeping the aspect ratio and even dimensions (required by H.264). */
export function fitHeight(width:number,height:number,maxHeight:number){
  if(height<=maxHeight)return {width:width-width%2,height:height-height%2};
  const w=Math.round(width*maxHeight/height);
  return {width:w-w%2,height:maxHeight-maxHeight%2};
}

/** Frame times from start (inclusive) to end (exclusive) at a frame rate. */
export function frameTimes(start:number,end:number,fps:number){
  const times:number[]=[];
  for(let i=0;;i++){const t=start+i/fps;if(t>=end-1e-6)break;times.push(Math.round(t*1000)/1000)}
  return times;
}

/** Scales width × height to fit inside maxWidth (never enlarging), with even numbers. */
export function fitWidth(width:number,height:number,maxWidth:number){
  const scale=Math.min(1,maxWidth/width);
  return {width:Math.max(2,Math.round(width*scale)),height:Math.max(2,Math.round(height*scale))};
}
