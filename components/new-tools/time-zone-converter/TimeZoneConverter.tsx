'use client';
import {useEffect,useId,useMemo,useState} from 'react';
import {ArrowLeftRight,Clock,Copy,Plus,X} from 'lucide-react';
import {
  POPULAR_ZONES,availableZones,dayShiftLabel,describe,findZone,isValidZone,nowIn,parseLocal,planner,resolveLocal,zoneCity,zoneLabel,
  formatOffset,type ZoneTime
} from '@/lib/new-tools/time-zone-converter';
import {beginToolAnalytics} from '@/lib/analytics';
import {useCopy} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import tz from './timezone.module.css';

const STORAGE='editgoo.time-zone-targets.v1';
const DEFAULT_TARGETS=['UTC','Europe/London','America/New_York','Asia/Tokyo'];
const MAX_TARGETS=12;

function loadTargets(){
  try{
    const saved=JSON.parse(localStorage.getItem(STORAGE)??'null');
    if(Array.isArray(saved)){const list=saved.filter((z):z is string=>typeof z==='string'&&isValidZone(z)).slice(0,MAX_TARGETS);if(list.length)return list}
  }catch{/* storage unavailable */}
  return DEFAULT_TARGETS;
}
function saveTargets(list:string[]){try{localStorage.setItem(STORAGE,JSON.stringify(list))}catch{/* storage unavailable */}}

function ZoneInput({id,label,value,zones,onCommit,listId}:{id:string;label:string;value:string;zones:string[];onCommit:(zone:string)=>void;listId:string}){
  const [text,setText]=useState(value);
  const [error,setError]=useState('');
  useEffect(()=>{setText(value);setError('')},[value]);
  function commit(){
    const zone=findZone(text,zones)??(isValidZone(text)?text.trim():null);
    if(zone){setError('');onCommit(zone);setText(zone)}
    else setError(text.trim()?'Choose a time zone from the list, for example Europe/London or a city such as Karachi.':'Enter a time zone.');
  }
  return <label className={styles.field} htmlFor={id}>
    <span>{label}</span>
    <input id={id} className={styles.input} list={listId} value={text} autoComplete="off" spellCheck={false} aria-invalid={!!error}
      aria-describedby={error?id+'-error':undefined}
      onChange={event=>{setText(event.target.value);const exact=zones.find(z=>z===event.target.value);if(exact){setError('');onCommit(exact)}}}
      onBlur={commit} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();commit()}}}/>
    {error&&<span id={id+'-error'} className={styles.error} role="alert">{error}</span>}
  </label>;
}

function ResultCard({info,source,onRemove,onMakeSource}:{info:ZoneTime;source?:boolean;onRemove?:()=>void;onMakeSource?:()=>void}){
  return <li className={tz.zoneCard} data-source={!!source} data-testid={source?'tz-source':'tz-result'} data-zone={info.zone}>
    <div>
      <p className={tz.zoneName}>{source?'From: ':''}{info.city}</p>
      <p className={tz.zoneId}>{zoneLabel(info.zone)}</p>
    </div>
    {!source&&<div className={tz.cardActions}>
      {onMakeSource&&<button type="button" className={styles.linkButton} onClick={onMakeSource} aria-label={'Convert from '+info.city}>Convert from here</button>}
      {onRemove&&<button type="button" className={styles.linkButton} onClick={onRemove} aria-label={'Remove '+info.city}><X size={15} aria-hidden="true"/></button>}
    </div>}
    <div className={tz.time} style={{gridColumn:'1/-1'}}>{info.time24}<small>{info.time12}</small></div>
    <div className={tz.meta}>
      <span>{info.weekday}, {info.date}</span>
      {!source&&info.dayDifference!==0&&<span className={tz.badge+' '+tz.badgeDay}>{dayShiftLabel(info.dayDifference)}</span>}
      <span className={tz.badge}>{info.abbreviation&&!info.abbreviation.startsWith('GMT+')&&!info.abbreviation.startsWith('GMT-')?info.abbreviation+' · ':''}{info.offset}</span>
      <span className={tz.badge+(info.isDST?' '+tz.badgeDst:'')}>{info.isDST?'Daylight saving time':'Standard time'}</span>
    </div>
  </li>;
}

export default function TimeZoneConverter(){
  const listId=useId()+'-zones';
  const [zones,setZones]=useState<string[]>([...POPULAR_ZONES]);
  const [ready,setReady]=useState(false);
  const [date,setDate]=useState('');
  const [time,setTime]=useState('');
  const [source,setSource]=useState('UTC');
  const [targets,setTargets]=useState<string[]>(DEFAULT_TARGETS);
  const [occurrence,setOccurrence]=useState<0|1>(0);
  const [adding,setAdding]=useState('');
  const [addError,setAddError]=useState('');
  const [showPlanner,setShowPlanner]=useState(true);
  const {label:copyLabel,copy}=useCopy('Copy summary');

  useEffect(()=>{
    // Browser-only values: the zone list, the local zone, the current time and saved targets.
    const list=availableZones();
    setZones(list);
    let local='UTC';
    try{local=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'}catch{local='UTC'}
    if(!isValidZone(local))local='UTC';
    const now=nowIn(local);
    setSource(local);setDate(now.date);setTime(now.time);
    setTargets(loadTargets().filter(z=>z!==local));
    setReady(true);
  },[]);
  useEffect(()=>{if(ready)saveTargets(targets)},[targets,ready]);

  const parsed=useMemo(()=>date||time?parseLocal(date,time):null,[date,time]);
  const resolution=useMemo(()=>parsed?.ok&&isValidZone(source)?resolveLocal(parsed.value,source):null,[parsed,source]);
  const instant=resolution?resolution.status==='ambiguous'?resolution.instants[occurrence]:resolution.instant:null;
  const sourceInfo=instant!==null?describe(instant,source,date):null;
  const results=instant!==null?targets.map(zone=>describe(instant,zone,date)):[];
  const rows=useMemo(()=>showPlanner&&ready&&parsed?.ok&&isValidZone(source)?planner(date,source,targets):[],[showPlanner,ready,parsed,date,source,targets]);

  function setNow(){const now=nowIn(source);setDate(now.date);setTime(now.time);setOccurrence(0)}
  function addZone(zone:string){
    if(zone===source){setAddError('That is the zone you are converting from.');return}
    if(targets.includes(zone)){setAddError(zoneCity(zone)+' is already in the list.');return}
    if(targets.length>=MAX_TARGETS){setAddError(`You can compare up to ${MAX_TARGETS} time zones. Remove one first.`);return}
    setTargets(list=>[...list,zone]);setAddError('');setAdding('');
  }
  function submitAdd(){
    const zone=findZone(adding,zones)??(isValidZone(adding)?adding.trim():null);
    if(!zone){setAddError(adding.trim()?'No single time zone matches “'+adding.trim()+'”. Pick one from the suggestions.':'Type a city or time zone name first.');return}
    addZone(zone);
  }
  /** Makes `zone` the source and keeps the same moment in time. */
  function convertFrom(zone:string){
    if(instant===null){setSource(zone);return}
    const info=describe(instant,zone,date);
    setTargets(list=>[source,...list.filter(z=>z!==zone)]);
    setSource(zone);setDate(info.isoDate);setTime(info.time24);setOccurrence(0);
  }
  function swap(){if(targets.length)convertFrom(targets[0])}
  async function copySummary(){
    if(!sourceInfo)return;
    const measure=beginToolAnalytics('time-zone-converter');
    const line=(i:ZoneTime)=>`${i.time24} (${i.time12}) ${i.weekday} ${i.date} — ${i.city}, ${i.offset}${i.isDST?', daylight saving time':''}`;
    const text=[`${line(sourceInfo)} is:`,...results.map(r=>'• '+line(r)+(r.dayDifference?` [${dayShiftLabel(r.dayDifference)}]`:''))].join('\n');
    measure(await copy(text)?'completed':'failed');
  }

  const inputError=parsed&&!parsed.ok?parsed.error:'';

  return <div className={styles.stack}>
    <datalist id={listId}>{zones.map(z=><option key={z} value={z}>{zoneLabel(z)}</option>)}</datalist>
    <div className={styles.splitWide}>
      <section className={styles.panel+' '+styles.stack} aria-labelledby="tz-from-heading">
        <h2 className={styles.heading} id="tz-from-heading">Convert from</h2>
        <div className={styles.fields}>
          <label className={styles.field}><span>Date</span>
            <input type="date" className={styles.input} value={date} onChange={e=>{setDate(e.target.value);setOccurrence(0)}} aria-invalid={!!inputError&&!/time/i.test(inputError)} data-testid="tz-date"/>
          </label>
          <label className={styles.field}><span>Time (24-hour)</span>
            <input type="time" className={styles.input} value={time} step={60} onChange={e=>{setTime(e.target.value);setOccurrence(0)}} aria-invalid={!!inputError&&/time/i.test(inputError)} data-testid="tz-time"/>
          </label>
        </div>
        <ZoneInput id="tz-source" label="Time zone" value={source} zones={zones} listId={listId} onCommit={zone=>{setSource(zone);setTargets(list=>list.filter(z=>z!==zone));setOccurrence(0)}}/>
        <div className={styles.row}>
          <button type="button" className={'btn btn-outline '+styles.button} onClick={setNow}><Clock size={16} aria-hidden="true"/>Now</button>
          <button type="button" className={'btn btn-outline '+styles.button} onClick={swap} disabled={!targets.length||instant===null}><ArrowLeftRight size={16} aria-hidden="true"/>Swap with {targets[0]?zoneCity(targets[0]):'first zone'}</button>
        </div>
        <div aria-live="polite">
          {inputError&&<p className={styles.error} role="alert" data-testid="tz-error">{inputError}</p>}
          {resolution?.status==='gap'&&<p className={styles.notice} data-testid="tz-gap">{time} does not exist in {zoneCity(source)} on this date: the clocks go forward {resolution.gapMinutes} minutes. The converter uses {resolution.shiftedTo}, the moment the clock shows after the change.</p>}
          {resolution?.status==='ambiguous'&&<div className={styles.notice} data-testid="tz-ambiguous">
            <p style={{margin:0}}>{time} happens twice in {zoneCity(source)} on this date because the clocks go back. Choose which one you mean:</p>
            <div className={tz.radioList} role="radiogroup" aria-label="Which occurrence">
              {resolution.offsets.map((offset,i)=><label key={i} className={styles.check}>
                <input type="radio" name="tz-occurrence" checked={occurrence===i} onChange={()=>setOccurrence(i as 0|1)}/>
                {i===0?'First':'Second'} time ({formatOffset(offset)}{i===0?', before the clocks go back':', after the clocks go back'})
              </label>)}
            </div>
          </div>}
        </div>
        {sourceInfo&&<ul className={tz.zoneList}><ResultCard info={sourceInfo} source/></ul>}
      </section>

      <section className={styles.panel+' '+styles.stack} aria-labelledby="tz-to-heading">
        <div className={styles.row} style={{justifyContent:'space-between'}}>
          <h2 className={styles.heading} id="tz-to-heading">Converted times</h2>
          <button type="button" className={'btn btn-primary '+styles.buttonSmall} onClick={()=>void copySummary()} disabled={!sourceInfo||!results.length}><Copy size={15} aria-hidden="true"/>{copyLabel}</button>
        </div>
        <div className={tz.addRow}>
          <label className={styles.field+' '+tz.grow}><span>Add a time zone or city</span>
            <input className={styles.input} list={listId} value={adding} placeholder="e.g. Dubai or America/Chicago" autoComplete="off" spellCheck={false}
              aria-invalid={!!addError} data-testid="tz-add" onChange={e=>{setAdding(e.target.value);setAddError('')}}
              onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();submitAdd()}}}/>
          </label>
          <button type="button" className={'btn btn-outline '+styles.button} onClick={submitAdd}><Plus size={16} aria-hidden="true"/>Add</button>
        </div>
        {addError&&<p className={styles.error} role="alert">{addError}</p>}
        <div className={tz.presets} aria-label="Popular time zones">
          {POPULAR_ZONES.filter(z=>z!==source).map(z=><button type="button" key={z} className={styles.choice} aria-pressed={targets.includes(z)}
            onClick={()=>targets.includes(z)?setTargets(list=>list.filter(x=>x!==z)):addZone(z)}>{zoneCity(z)}</button>)}
        </div>
        <div aria-live="polite">
          {!ready?<p className={styles.muted}>Loading your time zone…</p>
            :!targets.length?<p className={styles.info}>Add a time zone to see the converted time.</p>
            :instant===null?<p className={styles.muted}>Enter a valid date and time to convert.</p>
            :<ul className={tz.zoneList} data-testid="tz-results">
              {results.map(info=><ResultCard key={info.zone} info={info} onRemove={()=>setTargets(list=>list.filter(z=>z!==info.zone))} onMakeSource={()=>convertFrom(info.zone)}/>)}
            </ul>}
        </div>
      </section>
    </div>

    <section className={styles.panel+' '+styles.stack} aria-labelledby="tz-planner-heading">
      <div className={styles.row} style={{justifyContent:'space-between'}}>
        <h2 className={styles.heading} id="tz-planner-heading">Meeting planner for {date||'the chosen date'}</h2>
        <label className={styles.check}><input type="checkbox" checked={showPlanner} onChange={e=>setShowPlanner(e.target.checked)}/>Show planner</label>
      </div>
      {showPlanner&&<>
        <p className={styles.small}>Each row is one hour of the day in {zoneCity(source)}. Working hours (09:00–17:59) are green; night (22:00–05:59) is grey; a green outline marks hours that are working hours everywhere.</p>
        <div className={tz.legend} aria-hidden="true"><span className={tz.legendWork}>Working hours</span><span className={tz.legendNight}>Night</span><span className={tz.legendAll}>Works for everyone</span></div>
        {rows.length?<div className={tz.tableWrap} tabIndex={0} role="region" aria-label="Meeting planner table">
          <table className={tz.planner} data-testid="tz-planner">
            <thead><tr>{[source,...targets].map(z=><th key={z} scope="col">{zoneCity(z)}</th>)}</tr></thead>
            <tbody>{rows.map(row=><tr key={row.instant} data-all={row.allWorking} data-selected={instant!==null&&row.instant<=instant&&instant<row.instant+3600000}>
              {row.cells.map((cell,i)=><td key={i} data-kind={cell.kind}>{cell.time}{cell.dayShift!==0&&<sup>{cell.dayShift>0?'+':'−'}{Math.abs(cell.dayShift)}d</sup>}</td>)}
            </tr>)}</tbody>
          </table>
        </div>:<p className={styles.muted}>Enter a valid date to see the planner.</p>}
      </>}
    </section>
  </div>;
}
