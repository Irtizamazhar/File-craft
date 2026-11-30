/** Pure helpers for the Online Timer: input validation and display formatting. */
export const MAX_TIMER_MS=(99*3600+59*60+59)*1000;

export type DurationCheck={ok:true;ms:number}|{ok:false;error:string};

/** Hours, minutes and seconds as typed. Minutes and seconds above 59 are allowed (90 minutes is fine). */
export function parseDuration(hours:string,minutes:string,seconds:string):DurationCheck{
  const parts=[hours,minutes,seconds].map(v=>v.trim());
  const values:number[]=[];
  for(const part of parts){
    if(part==='')values.push(0);
    else if(/^\d{1,6}$/.test(part))values.push(Number(part));
    else return {ok:false,error:'Use whole numbers (0 or more) for hours, minutes and seconds.'};
  }
  const ms=((values[0]*60+values[1])*60+values[2])*1000;
  if(ms<=0)return {ok:false,error:'Set a time longer than zero.'};
  if(ms>MAX_TIMER_MS)return {ok:false,error:'The longest timer is 99 hours, 59 minutes and 59 seconds.'};
  return {ok:true,ms};
}

/** Splits a duration into the hour/minute/second fields. */
export function splitDuration(ms:number){
  const total=Math.round(ms/1000);
  return {hours:Math.floor(total/3600),minutes:Math.floor(total/60)%60,seconds:total%60};
}

/** Remaining time rounded up to whole seconds, so the display reaches 00:00 only when time is up. "05:00" or "1:05:00". */
export function formatRemaining(ms:number){
  const total=Math.max(0,Math.ceil(ms/1000-1e-9));
  const h=Math.floor(total/3600),m=Math.floor(total/60)%60,s=total%60;
  const pad=(n:number)=>String(n).padStart(2,'0');
  return h>0?`${h}:${pad(m)}:${pad(s)}`:`${pad(m)}:${pad(s)}`;
}

/** Human description such as "1 hour 5 minutes" for notifications and labels. */
export function describeDuration(ms:number){
  const {hours,minutes,seconds}=splitDuration(ms);
  const parts:string[]=[];
  if(hours)parts.push(hours+(hours===1?' hour':' hours'));
  if(minutes)parts.push(minutes+(minutes===1?' minute':' minutes'));
  if(seconds)parts.push(seconds+(seconds===1?' second':' seconds'));
  return parts.join(' ')||'0 seconds';
}

/** Adds time to a running or paused timer without exceeding the maximum. */
export function addTime(remainingMs:number,extraMs:number){
  return Math.min(MAX_TIMER_MS,Math.max(0,remainingMs)+extraMs);
}
