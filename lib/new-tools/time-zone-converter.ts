import {DateTime,IANAZone} from 'luxon';

/**
 * Time zone conversion for the Time Zone Converter. Wall-clock times are resolved against the IANA time zone
 * database that ships with the browser (through Luxon), so daylight saving time is applied for every date.
 */

export const POPULAR_ZONES=[
  'UTC','Europe/London','America/New_York','America/Los_Angeles','Asia/Dubai','Asia/Karachi',
  'Asia/Kolkata','Asia/Singapore','Asia/Tokyo','Australia/Sydney'
] as const;

/** Used when the browser cannot list its time zones (Intl.supportedValuesOf is missing). */
export const FALLBACK_ZONES=[
  'UTC','Africa/Cairo','Africa/Johannesburg','Africa/Lagos','Africa/Nairobi','America/Anchorage','America/Argentina/Buenos_Aires',
  'America/Bogota','America/Chicago','America/Denver','America/Halifax','America/Lima','America/Los_Angeles','America/Mexico_City',
  'America/New_York','America/Phoenix','America/Santiago','America/Sao_Paulo','America/St_Johns','America/Toronto','America/Vancouver',
  'Asia/Bangkok','Asia/Dhaka','Asia/Dubai','Asia/Hong_Kong','Asia/Jakarta','Asia/Jerusalem','Asia/Karachi','Asia/Kathmandu',
  'Asia/Kolkata','Asia/Kuala_Lumpur','Asia/Manila','Asia/Riyadh','Asia/Seoul','Asia/Shanghai','Asia/Singapore','Asia/Tehran',
  'Asia/Tokyo','Atlantic/Reykjavik','Australia/Adelaide','Australia/Brisbane','Australia/Perth','Australia/Sydney','Europe/Amsterdam',
  'Europe/Athens','Europe/Berlin','Europe/Dublin','Europe/Istanbul','Europe/Lisbon','Europe/London','Europe/Madrid','Europe/Moscow',
  'Europe/Paris','Europe/Rome','Europe/Stockholm','Europe/Zurich','Pacific/Auckland','Pacific/Honolulu'
] as const;

/** Every time zone the browser knows, sorted, always including UTC. */
export function availableZones():string[]{
  let zones:string[]=[];
  try{
    const supported=(Intl as unknown as {supportedValuesOf?:(key:string)=>string[]}).supportedValuesOf;
    if(typeof supported==='function')zones=supported('timeZone');
  }catch{zones=[]}
  if(!zones.length)zones=[...FALLBACK_ZONES];
  return [...new Set(['UTC',...zones])].sort((a,b)=>a==='UTC'?-1:b==='UTC'?1:a.localeCompare(b));
}

export function isValidZone(zone:string){
  return typeof zone==='string'&&zone.trim()!==''&&IANAZone.isValidZone(zone.trim());
}

/**
 * Finds a zone from what the user typed: an exact IANA name (any case), a city ("karachi", "new york") or a unique
 * part of a name. Returns null when nothing or more than one zone matches.
 */
export function findZone(text:string,zones:readonly string[]){
  const query=text.trim().toLowerCase().replace(/\s+/g,'_');
  if(!query)return null;
  const exact=zones.find(z=>z.toLowerCase()===query);
  if(exact)return exact;
  const city=zones.filter(z=>(z.split('/').pop()??'').toLowerCase()===query);
  if(city.length===1)return city[0];
  const partial=zones.filter(z=>z.toLowerCase().includes(query));
  return partial.length===1?partial[0]:null;
}

/** "America/Argentina/Buenos_Aires" → "Buenos Aires"; "UTC" stays "UTC". */
export function zoneCity(zone:string){
  const last=zone.split('/').pop()??zone;
  return last.replace(/_/g,' ');
}

/** "Asia/Kolkata" → "Kolkata (Asia)". */
export function zoneLabel(zone:string){
  if(zone==='UTC')return 'UTC (Coordinated Universal Time)';
  const parts=zone.split('/');
  return parts.length>1?`${zoneCity(zone)} (${parts.slice(0,-1).join('/').replace(/_/g,' ')})`:zoneCity(zone);
}

export function formatOffset(minutes:number){
  if(minutes===0)return 'UTC±00:00';
  const sign=minutes<0?'−':'+';
  const abs=Math.abs(minutes);
  return `UTC${sign}${String(Math.floor(abs/60)).padStart(2,'0')}:${String(abs%60).padStart(2,'0')}`;
}

const DATE=/^(\d{4})-(\d{2})-(\d{2})$/;
const TIME=/^(\d{2}):(\d{2})$/;

export type LocalInput={year:number;month:number;day:number;hour:number;minute:number};

/** Checks a date (YYYY-MM-DD) and time (HH:mm) typed by the user. */
export function parseLocal(date:string,time:string):{ok:true;value:LocalInput}|{ok:false;error:string}{
  const d=DATE.exec(date.trim()),t=TIME.exec(time.trim());
  if(!d)return {ok:false,error:'Enter a date, for example 2026-11-30.'};
  if(!t)return {ok:false,error:'Enter a time in 24-hour format, for example 14:30.'};
  const value={year:+d[1],month:+d[2],day:+d[3],hour:+t[1],minute:+t[2]};
  if(value.year<1900||value.year>2200)return {ok:false,error:'Enter a year between 1900 and 2200.'};
  const check=new Date(Date.UTC(value.year,value.month-1,value.day));
  if(check.getUTCMonth()!==value.month-1||check.getUTCDate()!==value.day)return {ok:false,error:'That date does not exist. Check the day and month.'};
  if(value.hour>23||value.minute>59)return {ok:false,error:'Enter a time between 00:00 and 23:59.'};
  return {ok:true,value};
}

export type Resolution=
  |{status:'ok';instant:number}
  /** The wall-clock time is skipped when clocks go forward. `instant` is the time moved forward by the gap. */
  |{status:'gap';instant:number;gapMinutes:number;shiftedTo:string}
  /** The wall-clock time happens twice when clocks go back: `instants` = [first occurrence, second occurrence]. */
  |{status:'ambiguous';instants:[number,number];offsets:[number,number]};

/**
 * Turns a wall-clock time in a zone into an instant (milliseconds since the epoch). Every UTC offset the zone uses
 * within a day of that time is tried; offsets that map back to the same wall-clock time are valid. None valid means
 * the time falls in a spring-forward gap; two valid means it falls in a fall-back overlap.
 */
export function resolveLocal(local:LocalInput,zone:string):Resolution{
  const iana=IANAZone.create(zone);
  if(!iana.isValid)throw Error('Unknown time zone: '+zone);
  const wall=Date.UTC(local.year,local.month-1,local.day,local.hour,local.minute);
  const offsets=new Set<number>();
  for(const hours of [-36,-24,-12,-6,-3,0,3,6,12,24,36])offsets.add(iana.offset(wall+hours*3600000));
  const valid=[...offsets].filter(offset=>iana.offset(wall-offset*60000)===offset).sort((a,b)=>b-a);
  if(valid.length>=2){
    // A larger offset gives an earlier instant: the first time the clock shows this time.
    return {status:'ambiguous',instants:[wall-valid[0]*60000,wall-valid[valid.length-1]*60000],offsets:[valid[0],valid[valid.length-1]]};
  }
  if(valid.length===1)return {status:'ok',instant:wall-valid[0]*60000};
  // Gap: use the offset in force just before the change, which moves the time forward by the length of the gap.
  const before=iana.offset(wall-24*3600000),after=iana.offset(wall+24*3600000);
  const instant=wall-before*60000;
  const shifted=DateTime.fromMillis(instant,{zone});
  return {status:'gap',instant,gapMinutes:Math.abs(after-before),shiftedTo:shifted.toFormat('HH:mm')};
}

/** Short zone name such as EST, BST or IST when one exists in English; otherwise a GMT offset. */
export function zoneAbbreviation(instant:number,zone:string){
  let fallback='';
  for(const locale of ['en-US','en-GB','en-IN','en-AU','en-NZ','en-CA']){
    try{
      const name=new Intl.DateTimeFormat(locale,{timeZone:zone,timeZoneName:'short'}).formatToParts(new Date(instant)).find(p=>p.type==='timeZoneName')?.value??'';
      if(!fallback)fallback=name;
      if(name&&!/^(GMT|UTC)[+\-−]/.test(name))return name;
    }catch{/* unsupported locale data: try the next */}
  }
  return fallback;
}

export type ZoneTime={
  zone:string;city:string;isoDate:string;date:string;weekday:string;time24:string;time12:string;
  offsetMinutes:number;offset:string;abbreviation:string;isDST:boolean;dayDifference:number;
};

/** Whole calendar days from date a to date b (both YYYY-MM-DD). */
export function dayDifference(a:string,b:string){
  const [ya,ma,da]=a.split('-').map(Number),[yb,mb,db]=b.split('-').map(Number);
  return Math.round((Date.UTC(yb,mb-1,db)-Date.UTC(ya,ma-1,da))/86400000);
}

/** The instant as seen in a zone; dayDifference is relative to `referenceDate` (the source date). */
export function describe(instant:number,zone:string,referenceDate:string):ZoneTime{
  const dt=DateTime.fromMillis(instant,{zone}).setLocale('en-GB');
  const isoDate=dt.toISODate()??'';
  return {
    zone,city:zoneCity(zone),isoDate,
    date:dt.toFormat('d LLL yyyy'),weekday:dt.toFormat('cccc'),
    time24:dt.toFormat('HH:mm'),time12:dt.toFormat('h:mm a').toUpperCase(),
    offsetMinutes:dt.offset,offset:formatOffset(dt.offset),abbreviation:zoneAbbreviation(instant,zone),
    isDST:dt.isInDST,dayDifference:dayDifference(referenceDate,isoDate)
  };
}

export function nowIn(zone:string){
  const dt=DateTime.now().setZone(zone);
  return {date:dt.toISODate()??'',time:dt.toFormat('HH:mm')};
}

export type PlannerCell={time:string;dayShift:number;kind:'work'|'night'|'other'};
export type PlannerRow={instant:number;cells:PlannerCell[];allWorking:boolean};

/** Working hours 09:00–17:59, night 22:00–05:59. */
export function hourKind(hour:number):PlannerCell['kind']{
  return hour>=9&&hour<18?'work':hour>=22||hour<6?'night':'other';
}

/**
 * One row per hour of the source date in the source zone (23 or 25 rows on a daylight saving change day),
 * with the local time in each zone.
 */
export function planner(date:string,sourceZone:string,zones:string[]):PlannerRow[]{
  const start=DateTime.fromISO(date,{zone:sourceZone}).startOf('day');
  if(!start.isValid)return [];
  const end=start.plus({days:1}).startOf('day');
  const rows:PlannerRow[]=[];
  for(let t=start.toMillis();t<end.toMillis()&&rows.length<26;t+=3600000){
    const cells=[sourceZone,...zones].map(zone=>{
      const local=DateTime.fromMillis(t,{zone});
      return {time:local.toFormat('HH:mm'),dayShift:dayDifference(date,local.toISODate()??date),kind:hourKind(local.hour)} satisfies PlannerCell;
    });
    rows.push({instant:t,cells,allWorking:cells.every(c=>c.kind==='work')});
  }
  return rows;
}

export function dayShiftLabel(days:number){
  if(days===0)return 'Same day';
  return (days>0?'+':'−')+Math.abs(days)+(Math.abs(days)===1?' day':' days');
}
