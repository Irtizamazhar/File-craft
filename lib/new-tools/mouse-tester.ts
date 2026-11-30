/** Measurement helpers for the Mouse Tester. All values come from browser input events, so rates are estimates. */

export const MOUSE_BUTTONS=[
  {id:0,name:'Left button'},
  {id:1,name:'Middle button (wheel click)'},
  {id:2,name:'Right button'},
  {id:3,name:'Back button (side)'},
  {id:4,name:'Forward button (side)'}
] as const;

export const buttonName=(id:number)=>MOUSE_BUTTONS.find(b=>b.id===id)?.name??`Button ${id+1}`;

/** Two presses of the same button closer together than this are almost never intended: a worn switch "chatters". */
export const CHATTER_MS=80;

/** Classifies the gap between two presses of the same button. */
export function pressGap(previous:number|undefined,now:number,threshold=CHATTER_MS){
  if(previous===undefined)return {interval:null,chatter:false};
  const interval=Math.max(0,now-previous);
  return {interval,chatter:interval<threshold};
}

/**
 * Event rate in Hz from event timestamps (ms) seen in the last `windowMs`. Uses the median interval between
 * distinct timestamps so one stalled frame does not skew the result. Null until there are enough samples.
 */
export function reportRate(timestamps:number[],now:number,windowMs=1000){
  const recent=[...new Set(timestamps.filter(t=>now-t<=windowMs))].sort((a,b)=>a-b);
  if(recent.length<8)return null;
  const gaps:number[]=[];
  for(let i=1;i<recent.length;i++){const gap=recent[i]-recent[i-1];if(gap>0&&gap<100)gaps.push(gap)}
  if(gaps.length<6)return null;
  gaps.sort((a,b)=>a-b);
  const median=gaps[Math.floor(gaps.length/2)];
  return median>0?Math.round(1000/median):null;
}

/** Rounds a measured rate to the nearest common mouse polling rate when it is close (within 15%). */
export function nearestPollingRate(hz:number){
  const common=[125,250,500,1000,2000,4000,8000];
  const best=common.reduce((a,b)=>Math.abs(b-hz)<Math.abs(a-hz)?b:a);
  return Math.abs(best-hz)/best<=.15?best:null;
}

export function clicksPerSecond(clicks:number,durationMs:number){
  return durationMs>0?Math.round(clicks/(durationMs/1000)*10)/10:0;
}

export const WHEEL_MODES=['pixels','lines','pages'] as const;
export const wheelMode=(mode:number)=>WHEEL_MODES[mode]??'pixels';
