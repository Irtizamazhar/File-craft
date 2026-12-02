/**
 * World Clock helpers: a list of well-known cities with their IANA time zones, and formatting of the current time in
 * any zone with Intl.DateTimeFormat (the browser's own time zone data, so daylight saving time is always applied).
 * Pure functions, no I/O.
 */
export type City={id:string;city:string;country:string;zone:string};

const c=(city:string,country:string,zone:string):City=>({id:zone+'|'+city,city,country,zone});
export const CITIES:readonly City[]=[
  c('London','United Kingdom','Europe/London'),c('New York','United States','America/New_York'),c('Los Angeles','United States','America/Los_Angeles'),
  c('Chicago','United States','America/Chicago'),c('Denver','United States','America/Denver'),c('Phoenix','United States','America/Phoenix'),
  c('Anchorage','United States','America/Anchorage'),c('Honolulu','United States','Pacific/Honolulu'),c('Toronto','Canada','America/Toronto'),
  c('Vancouver','Canada','America/Vancouver'),c('Mexico City','Mexico','America/Mexico_City'),c('São Paulo','Brazil','America/Sao_Paulo'),
  c('Buenos Aires','Argentina','America/Argentina/Buenos_Aires'),c('Bogotá','Colombia','America/Bogota'),c('Lima','Peru','America/Lima'),
  c('Santiago','Chile','America/Santiago'),c('Paris','France','Europe/Paris'),c('Berlin','Germany','Europe/Berlin'),c('Madrid','Spain','Europe/Madrid'),
  c('Rome','Italy','Europe/Rome'),c('Amsterdam','Netherlands','Europe/Amsterdam'),c('Brussels','Belgium','Europe/Brussels'),c('Zurich','Switzerland','Europe/Zurich'),
  c('Stockholm','Sweden','Europe/Stockholm'),c('Oslo','Norway','Europe/Oslo'),c('Copenhagen','Denmark','Europe/Copenhagen'),c('Warsaw','Poland','Europe/Warsaw'),
  c('Athens','Greece','Europe/Athens'),c('Istanbul','Türkiye','Europe/Istanbul'),c('Moscow','Russia','Europe/Moscow'),c('Kyiv','Ukraine','Europe/Kyiv'),
  c('Dublin','Ireland','Europe/Dublin'),c('Lisbon','Portugal','Europe/Lisbon'),c('Cairo','Egypt','Africa/Cairo'),c('Lagos','Nigeria','Africa/Lagos'),
  c('Nairobi','Kenya','Africa/Nairobi'),c('Johannesburg','South Africa','Africa/Johannesburg'),c('Casablanca','Morocco','Africa/Casablanca'),
  c('Dubai','United Arab Emirates','Asia/Dubai'),c('Abu Dhabi','United Arab Emirates','Asia/Dubai'),c('Riyadh','Saudi Arabia','Asia/Riyadh'),
  c('Mecca','Saudi Arabia','Asia/Riyadh'),c('Doha','Qatar','Asia/Qatar'),c('Kuwait City','Kuwait','Asia/Kuwait'),c('Tehran','Iran','Asia/Tehran'),
  c('Karachi','Pakistan','Asia/Karachi'),c('Lahore','Pakistan','Asia/Karachi'),c('Islamabad','Pakistan','Asia/Karachi'),c('Kabul','Afghanistan','Asia/Kabul'),
  c('New Delhi','India','Asia/Kolkata'),c('Mumbai','India','Asia/Kolkata'),c('Kathmandu','Nepal','Asia/Kathmandu'),c('Dhaka','Bangladesh','Asia/Dhaka'),
  c('Colombo','Sri Lanka','Asia/Colombo'),c('Tashkent','Uzbekistan','Asia/Tashkent'),c('Almaty','Kazakhstan','Asia/Almaty'),c('Bangkok','Thailand','Asia/Bangkok'),
  c('Jakarta','Indonesia','Asia/Jakarta'),c('Kuala Lumpur','Malaysia','Asia/Kuala_Lumpur'),c('Singapore','Singapore','Asia/Singapore'),
  c('Manila','Philippines','Asia/Manila'),c('Ho Chi Minh City','Vietnam','Asia/Ho_Chi_Minh'),c('Hong Kong','Hong Kong','Asia/Hong_Kong'),
  c('Beijing','China','Asia/Shanghai'),c('Shanghai','China','Asia/Shanghai'),c('Taipei','Taiwan','Asia/Taipei'),c('Seoul','South Korea','Asia/Seoul'),
  c('Tokyo','Japan','Asia/Tokyo'),c('Perth','Australia','Australia/Perth'),c('Adelaide','Australia','Australia/Adelaide'),c('Brisbane','Australia','Australia/Brisbane'),
  c('Sydney','Australia','Australia/Sydney'),c('Melbourne','Australia','Australia/Melbourne'),c('Auckland','New Zealand','Pacific/Auckland'),
  c('Fiji','Fiji','Pacific/Fiji'),c('Reykjavik','Iceland','Atlantic/Reykjavik'),c('UTC','Coordinated Universal Time','UTC')
];
export const DEFAULT_CITY_IDS=['Europe/London|London','America/New_York|New York','Asia/Dubai|Dubai','Asia/Karachi|Karachi','Asia/Tokyo|Tokyo','Australia/Sydney|Sydney'];

export function isValidZone(zone:string){
  try{new Intl.DateTimeFormat('en-US',{timeZone:zone});return true}catch{return false}
}

/** A city entry for any IANA zone that is not in the list ("America/Indiana/Knox" → "Knox"). */
export function cityForZone(zone:string):City{
  const known=CITIES.find(x=>x.zone===zone);
  if(known)return known;
  const parts=zone.split('/');
  return {id:zone+'|'+zone,city:(parts.at(-1)??zone).replace(/_/g,' '),country:parts.length>1?parts[0].replace(/_/g,' '):'',zone};
}
export function cityById(id:string):City|null{
  const known=CITIES.find(x=>x.id===id);
  if(known)return known;
  const zone=id.split('|')[0];
  return zone&&isValidZone(zone)?cityForZone(zone):null;
}

/** Cities whose name, country or zone contains the query (case- and accent-insensitive). */
export function searchCities(query:string,extraZones:readonly string[]=[],limit=12):City[]{
  const fold=(s:string)=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
  const q=fold(query.trim());
  if(!q)return [];
  const fromList=CITIES.filter(x=>fold(x.city+' '+x.country+' '+x.zone).includes(q));
  const listed=new Set(fromList.map(x=>x.zone));
  const fromZones=extraZones.filter(z=>!listed.has(z)&&fold(z.replace(/_/g,' ')).includes(q)).map(cityForZone);
  return [...fromList,...fromZones].slice(0,limit);
}

/** Minutes the zone is ahead of UTC at the given moment. */
export function offsetMinutes(zone:string,date:Date){
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:zone,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(date);
  const get=(type:string)=>Number(parts.find(p=>p.type===type)?.value);
  const asUtc=Date.UTC(get('year'),get('month')-1,get('day'),get('hour')%24,get('minute'),get('second'));
  return Math.round((asUtc-Math.floor(date.getTime()/1000)*1000)/60000);
}

export function formatOffset(minutes:number){
  const sign=minutes<0?'−':'+';
  const abs=Math.abs(minutes);
  return 'UTC'+sign+String(Math.floor(abs/60)).padStart(2,'0')+':'+String(abs%60).padStart(2,'0');
}

/** "+4 h 30 min", "−9 h", "Same time" relative to another zone. */
export function formatDifference(minutes:number){
  if(minutes===0)return 'Same time';
  const sign=minutes<0?'−':'+';
  const abs=Math.abs(minutes);
  const h=Math.floor(abs/60),m=abs%60;
  return sign+(h?h+' h':'')+(h&&m?' ':'')+(m?m+' min':'');
}

export type ClockReading={time:string;seconds:string;period:string;weekday:string;date:string;offset:number;hour:number;dayDifference:number};

/** The time in `zone` at `date`, plus how many calendar days it is ahead of or behind `referenceZone`. */
export function readClock(zone:string,date:Date,hour12:boolean,referenceZone:string):ClockReading{
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'2-digit',minute:'2-digit',second:'2-digit',...(hour12?{hour12:true}:{hourCycle:'h23' as const}),weekday:'long',year:'numeric',month:'short',day:'numeric'}).formatToParts(date);
  const get=(type:string)=>parts.find(p=>p.type===type)?.value??'';
  const hour24=Number(new Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'2-digit',hourCycle:'h23'}).format(date))%24;
  const dayKey=(z:string)=>new Intl.DateTimeFormat('en-CA',{timeZone:z,year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
  const dayDifference=Math.round((Date.parse(dayKey(zone))-Date.parse(dayKey(referenceZone)))/86_400_000);
  return {
    time:get('hour')+':'+get('minute'),seconds:get('second'),period:hour12?get('dayPeriod'):'',
    weekday:get('weekday'),date:get('month')+' '+get('day')+', '+get('year'),offset:offsetMinutes(zone,date),hour:hour24,dayDifference
  };
}

/** Rough part of the day for the clock face colour. */
export function partOfDay(hour:number):'night'|'morning'|'day'|'evening'{
  if(hour<6||hour>=21)return 'night';
  if(hour<12)return 'morning';
  if(hour<18)return 'day';
  return 'evening';
}

/** Reads the saved list of city ids: strings only, de-duplicated, at most `max`. */
export function parseSavedCities(raw:string|null,max=24){
  try{
    const list=JSON.parse(raw??'null');
    if(!Array.isArray(list))return null;
    return [...new Set(list.filter((x):x is string=>typeof x==='string'&&x.length<120))].slice(0,max);
  }catch{return null}
}
