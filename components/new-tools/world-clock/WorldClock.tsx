'use client';
import {useEffect,useMemo,useState} from 'react';
import {ChevronDown,ChevronUp,Moon,Plus,RotateCcw,Sun,Sunrise,Sunset,X} from 'lucide-react';
import {
  DEFAULT_CITY_IDS,cityById,cityForZone,formatDifference,formatOffset,isValidZone,parseSavedCities,partOfDay,readClock,searchCities,type City
} from '@/lib/new-tools/world-clock';
import {beginToolAnalytics} from '@/lib/analytics';
import styles from '@/components/everyday-tools/tools.module.css';
import ui from './world-clock.module.css';

const STORAGE='editgoo.world-clock.cities.v1';
const FORMAT='editgoo.world-clock.12h.v1';
const MAX=24;
const DAY_ICON={night:Moon,morning:Sunrise,day:Sun,evening:Sunset};

function save(key:string,value:unknown){try{localStorage.setItem(key,JSON.stringify(value))}catch{/* storage unavailable */}}

export default function WorldClock(){
  const [now,setNow]=useState<Date|null>(null);
  const [localZone,setLocalZone]=useState('UTC');
  const [ids,setIds]=useState<string[]>(DEFAULT_CITY_IDS);
  const [hour12,setHour12]=useState(false);
  const [query,setQuery]=useState('');
  const [message,setMessage]=useState('');
  const [zones,setZones]=useState<string[]>([]);
  const [ready,setReady]=useState(false);

  useEffect(()=>{
    let zone='UTC';
    try{zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'}catch{/* keep UTC */}
    setLocalZone(isValidZone(zone)?zone:'UTC');
    try{setZones(typeof Intl.supportedValuesOf==='function'?Intl.supportedValuesOf('timeZone'):[])}catch{setZones([])}
    try{
      const saved=parseSavedCities(localStorage.getItem(STORAGE),MAX);
      if(saved)setIds(saved.filter(id=>cityById(id)));
      setHour12(localStorage.getItem(FORMAT)==='true');
    }catch{/* storage unavailable */}
    setNow(new Date());setReady(true);
    // Tick on the second boundary so every clock changes together.
    let timer:ReturnType<typeof setTimeout>;
    const tick=()=>{setNow(new Date());timer=setTimeout(tick,1000-Date.now()%1000+5)};
    timer=setTimeout(tick,1000-Date.now()%1000+5);
    return ()=>clearTimeout(timer);
  },[]);
  useEffect(()=>{if(ready)save(STORAGE,ids)},[ids,ready]);
  useEffect(()=>{if(ready)save(FORMAT,hour12)},[hour12,ready]);

  const cities=useMemo(()=>ids.map(cityById).filter((x):x is City=>!!x),[ids]);
  const matches=useMemo(()=>searchCities(query,zones,10),[query,zones]);

  function add(city:City){
    if(ids.includes(city.id)){setMessage(city.city+' is already on your list.');return}
    if(ids.length>=MAX){setMessage(`You can show up to ${MAX} clocks. Take one off first.`);return}
    setIds(list=>[...list,city.id]);setQuery('');setMessage('');
    beginToolAnalytics('world-clock')('completed');
  }
  function submit(){
    if(matches[0])add(matches[0]);
    else setMessage(query.trim()?'No city or time zone matches “'+query.trim()+'”. Try a larger city nearby or a zone such as Europe/Paris.':'Type a city or country first.');
  }
  function move(index:number,by:number){
    setIds(list=>{const next=[...list];const [item]=next.splice(index,1);next.splice(Math.max(0,Math.min(next.length,index+by)),0,item);return next});
  }

  const local=now?readClock(localZone,now,hour12,localZone):null;
  const localCity=cityForZone(localZone);

  return <div className={styles.stack}>
    <div className={styles.panel+' '+ui.local} data-testid="local-clock">
      <p className={styles.resultLabel}>Your local time · {localCity.city}</p>
      <p className={ui.bigTime} aria-live="off">{local?<>{local.time}<span className={ui.sec}>:{local.seconds}</span>{local.period&&<span className={ui.period}> {local.period}</span>}</>:'--:--'}</p>
      <p className={styles.muted}>{local?`${local.weekday}, ${local.date} · ${formatOffset(local.offset)} · ${localZone}`:'Reading your clock…'}</p>
      <div className={styles.row}>
        <div className={styles.choices} role="group" aria-label="Clock format">
          <button type="button" className={styles.choice} aria-pressed={!hour12} onClick={()=>setHour12(false)}>24-hour</button>
          <button type="button" className={styles.choice} aria-pressed={hour12} onClick={()=>setHour12(true)}>12-hour</button>
        </div>
        <button type="button" className={styles.linkButton} onClick={()=>{setIds(DEFAULT_CITY_IDS);setMessage('')}}><RotateCcw size={14} aria-hidden="true"/> Reset cities</button>
      </div>
    </div>

    <div className={styles.panel+' '+styles.stack}>
      <form className={ui.addRow} onSubmit={event=>{event.preventDefault();submit()}}>
        <label className={styles.field+' '+ui.grow}>
          <span>Add a city or time zone</span>
          <input className={styles.input} value={query} onChange={event=>{setQuery(event.target.value);setMessage('')}} placeholder="e.g. Toronto, Japan or Asia/Dubai"
            autoComplete="off" spellCheck={false} aria-describedby={message?'wc-message':undefined} data-testid="city-search"/>
        </label>
        <button type="submit" className={'btn btn-primary '+styles.button}><Plus size={16} aria-hidden="true"/>Add</button>
      </form>
      {query.trim()&&matches.length>0&&<ul className={ui.matches} aria-label="Matching cities">
        {matches.map(city=><li key={city.id}><button type="button" className={styles.choice} onClick={()=>add(city)}>{city.city}{city.country?', '+city.country:''}</button></li>)}
      </ul>}
      {message&&<p id="wc-message" className={styles.notice} role="status">{message}</p>}
    </div>

    {cities.length===0&&<p className={styles.info}>No cities yet. Add one above.</p>}
    <ul className={ui.grid} aria-label="World clocks">
      {cities.map((city,index)=>{
        const reading=now?readClock(city.zone,now,hour12,localZone):null;
        const diff=reading&&local?reading.offset-local.offset:0;
        const part=reading?partOfDay(reading.hour):'day';
        const Icon=DAY_ICON[part];
        return <li key={city.id} className={ui.card} data-part={part} data-testid="world-clock-card" data-zone={city.zone}>
          <div className={ui.cardHead}>
            <div className={ui.cardTitle}>
              <p className={ui.city}>{city.city}</p>
              <p className={ui.country}>{city.country}</p>
            </div>
            <div className={ui.cardActions}>
              <button type="button" className={styles.linkButton} onClick={()=>move(index,-1)} disabled={index===0} aria-label={'Move '+city.city+' up'}><ChevronUp size={15} aria-hidden="true"/></button>
              <button type="button" className={styles.linkButton} onClick={()=>move(index,1)} disabled={index===cities.length-1} aria-label={'Move '+city.city+' down'}><ChevronDown size={15} aria-hidden="true"/></button>
              <button type="button" className={styles.linkButton} onClick={()=>setIds(list=>list.filter(id=>id!==city.id))} aria-label={'Take '+city.city+' off the list'}><X size={15} aria-hidden="true"/></button>
            </div>
          </div>
          <p className={ui.time}><Icon size={20} aria-hidden="true" className={ui.icon}/>{reading?<>{reading.time}<span className={ui.sec}>:{reading.seconds}</span>{reading.period&&<span className={ui.period}> {reading.period}</span>}</>:'--:--'}</p>
          <p className={ui.meta}>
            {reading&&<>{reading.weekday}, {reading.date}</>}
            {reading&&reading.dayDifference!==0&&<span className={ui.badgeDay}>{reading.dayDifference>0?'Tomorrow':'Yesterday'}</span>}
          </p>
          <p className={ui.meta}>
            {reading&&<><span className={ui.badge}>{formatOffset(reading.offset)}</span><span className={ui.badge}>{diff===0?'Same as you':formatDifference(diff)+' from you'}</span></>}
          </p>
        </li>;
      })}
    </ul>
  </div>;
}
