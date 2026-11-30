'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Copy,Plus,RotateCcw,Trash2,X} from 'lucide-react';
import {MAX_CREDITS,SCALE_PRESETS,cumulativeGpa,findGrade,formatGpa,scaleProblems,type Course,type GradeScale,type Semester} from '@/lib/new-tools/gpa-calculator';
import {beginToolAnalytics} from '@/lib/analytics';
import {useCopy} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import own from './gpa.module.css';

const STORAGE_KEY='editgoo.gpa-calculator.v1';
const MAX_SEMESTERS=16,MAX_COURSES=20;
const emptyCourse=():Course=>({name:'',credits:'',grade:''});
const newSemester=(n:number):Semester=>({name:'Semester '+n,courses:[emptyCourse(),emptyCourse(),emptyCourse(),emptyCourse()]});
type CustomDraft={max:string;grades:{label:string;points:string}[]};
const copyScale=(scale:GradeScale):CustomDraft=>({max:String(scale.max),grades:scale.grades.map(g=>({label:g.label,points:String(g.points)}))});
const toScale=(draft:CustomDraft):GradeScale=>({id:'custom',name:'Custom scale',note:'Your own grade points.',max:Number(draft.max),
  grades:draft.grades.map(g=>({label:g.label,points:g.points.trim()===''?Number.NaN:Number(g.points)}))});

type Draft={scaleId:string;custom:CustomDraft;semesters:Semester[];previous:{cgpa:string;credits:string};usePrevious:boolean};
const str=(v:unknown,max=80)=>typeof v==='string'?v.slice(0,max):'';

/** Reads a saved draft defensively: anything malformed is ignored rather than breaking the page. */
function readDraft():Draft|null{
  try{
    const raw=JSON.parse(localStorage.getItem(STORAGE_KEY)??'null') as Partial<Draft>|null;
    if(!raw||!Array.isArray(raw.semesters))return null;
    const semesters=raw.semesters.slice(0,MAX_SEMESTERS).map((s,i)=>({name:str(s?.name)||'Semester '+(i+1),
      courses:(Array.isArray(s?.courses)?s.courses:[]).slice(0,MAX_COURSES).map(c=>({name:str(c?.name),credits:str(c?.credits,6),grade:str(c?.grade,6)}))}));
    const customRaw=raw.custom;
    const custom:CustomDraft=customRaw&&Array.isArray(customRaw.grades)?{max:str(customRaw.max,6)||'4',
      grades:customRaw.grades.slice(0,30).map(g=>({label:str(g?.label,6),points:str(g?.points,6)}))}:copyScale(SCALE_PRESETS[0]);
    const scaleId=raw.scaleId==='custom'||SCALE_PRESETS.some(p=>p.id===raw.scaleId)?raw.scaleId!:SCALE_PRESETS[0].id;
    return {scaleId,custom,semesters:semesters.length?semesters:[newSemester(1)],previous:{cgpa:str(raw.previous?.cgpa,8),credits:str(raw.previous?.credits,8)},usePrevious:!!raw.usePrevious};
  }catch{return null}
}

export default function GpaCalculator(){
  const [scaleId,setScaleId]=useState(SCALE_PRESETS[0].id);
  const [custom,setCustom]=useState<CustomDraft>(()=>copyScale(SCALE_PRESETS[0]));
  const customScale=useMemo(()=>toScale(custom),[custom]);
  const [semesters,setSemesters]=useState<Semester[]>(()=>[newSemester(1)]);
  const [usePrevious,setUsePrevious]=useState(false);
  const [previous,setPrevious]=useState({cgpa:'',credits:''});
  const [restored,setRestored]=useState(false);
  const loaded=useRef(false);
  const {label,copy}=useCopy('Copy summary');

  useEffect(()=>{
    const draft=readDraft();
    if(draft){setScaleId(draft.scaleId);setCustom(draft.custom);setSemesters(draft.semesters);setPrevious(draft.previous);setUsePrevious(draft.usePrevious);setRestored(true)}
    loaded.current=true;
  },[]);
  useEffect(()=>{
    if(!loaded.current)return;
    try{localStorage.setItem(STORAGE_KEY,JSON.stringify({scaleId,custom,semesters,previous,usePrevious}))}catch{/* storage unavailable: the calculator still works */}
  },[scaleId,custom,semesters,previous,usePrevious]);

  const scale=scaleId==='custom'?customScale:SCALE_PRESETS.find(p=>p.id===scaleId)??SCALE_PRESETS[0];
  const problems=useMemo(()=>scaleId==='custom'?scaleProblems(customScale):[],[scaleId,customScale]);
  const result=useMemo(()=>cumulativeGpa(semesters,scale,usePrevious?previous:undefined),[semesters,scale,usePrevious,previous]);

  const updateCourse=(s:number,c:number,patch:Partial<Course>)=>setSemesters(list=>list.map((sem,i)=>i!==s?sem:{...sem,courses:sem.courses.map((course,j)=>j===c?{...course,...patch}:course)}));
  const issueFor=(s:number,c:number)=>result.semesters[s]?.issues.find(i=>i.course===c)?.message;

  function reset(){
    setSemesters([newSemester(1)]);setPrevious({cgpa:'',credits:''});setUsePrevious(false);setRestored(false);
    try{localStorage.removeItem(STORAGE_KEY)}catch{/* ignore */}
  }
  function summary(){
    const lines=[`Grading scale: ${scale.name}`];
    semesters.forEach((s,i)=>{const r=result.semesters[i];lines.push(`${s.name}: GPA ${formatGpa(r.gpa)} (${r.credits} credits)`)});
    if(usePrevious&&!result.previousError&&previous.cgpa)lines.push(`Previous CGPA ${previous.cgpa} over ${previous.credits} credits included`);
    lines.push(`CGPA: ${formatGpa(result.cgpa)} over ${result.credits} credits`);
    const done=beginToolAnalytics('gpa-calculator');
    void copy(lines.join('\n')).then(ok=>done(ok?'completed':'failed'));
  }
  const hasIssues=result.semesters.some(r=>r.issues.length>0)||!!result.previousError||problems.length>0;

  return <div className={styles.splitWide}>
    <div className={styles.stack}>
      <section className={styles.panel+' '+styles.stack} aria-labelledby="gpa-scale">
        <h2 className={styles.heading} id="gpa-scale">Grading scale</h2>
        <label className={styles.field}><span>Scale</span>
          <select className={styles.select} value={scaleId} onChange={event=>setScaleId(event.target.value)}>
            {SCALE_PRESETS.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
            <option value="custom">Custom scale</option>
          </select>
        </label>
        <p className={styles.small}>{scale.note}</p>
        {scaleId!=='custom'&&<details className={own.details}>
          <summary>Show grade points</summary>
          <ul className={own.scaleList}>{scale.grades.map(g=><li key={g.label}><strong>{g.label}</strong> {g.points}{g.range?<span> · {g.range}</span>:null}</li>)}</ul>
          <button type="button" className={styles.linkButton} onClick={()=>{setCustom(copyScale(scale));setScaleId('custom')}}>Customise this scale</button>
        </details>}
        {scaleId==='custom'&&<div className={styles.stack}>
          <label className={styles.field}><span>Highest grade point</span>
            <input className={styles.input} inputMode="decimal" maxLength={6} value={custom.max} aria-invalid={!(Number(custom.max)>0)} onChange={event=>setCustom({...custom,max:event.target.value})}/>
          </label>
          <div className={own.scaleEditor} role="group" aria-label="Custom grades">
            {custom.grades.map((g,i)=><div className={own.scaleRow} key={i}>
              <input className={styles.input} aria-label={`Grade ${i+1} label`} maxLength={6} value={g.label} onChange={event=>setCustom({...custom,grades:custom.grades.map((x,j)=>j===i?{...x,label:event.target.value}:x)})}/>
              <input className={styles.input} aria-label={`Grade ${i+1} points`} inputMode="decimal" maxLength={6} value={g.points} onChange={event=>setCustom({...custom,grades:custom.grades.map((x,j)=>j===i?{...x,points:event.target.value}:x)})}/>
              <button type="button" className={styles.linkButton} aria-label={`Remove grade ${g.label||i+1}`} disabled={custom.grades.length<=1} onClick={()=>setCustom({...custom,grades:custom.grades.filter((_,j)=>j!==i)})}><X size={16} aria-hidden="true"/></button>
            </div>)}
          </div>
          <div className={styles.row}>
            <button type="button" className={styles.linkButton} disabled={custom.grades.length>=30} onClick={()=>setCustom({...custom,grades:[...custom.grades,{label:'',points:''}]})}><Plus size={15} aria-hidden="true"/> Add grade</button>
            <label className={styles.inline}><span className={styles.small}>Start from</span>
              <select className={styles.select} value="" onChange={event=>{const p=SCALE_PRESETS.find(x=>x.id===event.target.value);if(p)setCustom(copyScale(p))}}>
                <option value="">Choose a preset…</option>
                {SCALE_PRESETS.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
          </div>
          {problems.length>0&&<ul className={styles.error} role="alert">{problems.map(p=><li key={p}>{p}</li>)}</ul>}
        </div>}
      </section>

      {semesters.map((semester,s)=>{
        const r=result.semesters[s];
        return <section className={styles.panel+' '+styles.stack} key={s} aria-label={semester.name||'Semester '+(s+1)}>
          <div className={own.semesterHead}>
            <input className={styles.input+' '+own.semesterName} aria-label={`Semester ${s+1} name`} maxLength={40} value={semester.name} onChange={event=>setSemesters(list=>list.map((x,i)=>i===s?{...x,name:event.target.value}:x))}/>
            <p className={own.semesterGpa} aria-live="polite">GPA <strong data-testid={'semester-gpa-'+s}>{formatGpa(r?.gpa??null)}</strong> · {r?.credits??0} credits</p>
          </div>
          <div className={own.courseHead} aria-hidden="true"><span>Course</span><span>Credits</span><span>Grade</span><span/></div>
          {semester.courses.map((course,c)=>{
            const issue=issueFor(s,c);
            const unknown=course.grade&&!findGrade(scale,course.grade);
            return <div className={own.courseRow} key={c}>
              <input className={styles.input+' '+own.courseName} aria-label={`Semester ${s+1} course ${c+1} name`} placeholder={`Course ${c+1}`} maxLength={80} value={course.name} onChange={event=>updateCourse(s,c,{name:event.target.value})}/>
              <input className={styles.input} aria-label={`Semester ${s+1} course ${c+1} credit hours`} placeholder="3" inputMode="decimal" maxLength={6} value={course.credits} aria-invalid={!!issue&&/[Cc]redit/.test(issue)} onChange={event=>updateCourse(s,c,{credits:event.target.value})}/>
              <select className={styles.select} aria-label={`Semester ${s+1} course ${c+1} grade`} value={course.grade} aria-invalid={!!unknown} onChange={event=>updateCourse(s,c,{grade:event.target.value})}>
                <option value="">Grade</option>
                {scale.grades.map((g,i)=><option key={i} value={g.label}>{g.label} ({g.points})</option>)}
                {unknown&&<option value={course.grade}>{course.grade} (not on this scale)</option>}
              </select>
              <button type="button" className={styles.linkButton+' '+own.remove} aria-label={`Remove course ${c+1}`} disabled={semester.courses.length<=1} onClick={()=>setSemesters(list=>list.map((x,i)=>i===s?{...x,courses:x.courses.filter((_,j)=>j!==c)}:x))}><Trash2 size={16} aria-hidden="true"/></button>
              {issue&&<p className={styles.error+' '+own.rowIssue} role="alert">{issue}</p>}
            </div>;
          })}
          <div className={styles.row}>
            <button type="button" className={'btn btn-outline '+styles.buttonSmall} disabled={semester.courses.length>=MAX_COURSES} onClick={()=>setSemesters(list=>list.map((x,i)=>i===s?{...x,courses:[...x.courses,emptyCourse()]}:x))}><Plus size={15} aria-hidden="true"/>Add course</button>
            {semesters.length>1&&<button type="button" className={styles.linkButton} onClick={()=>setSemesters(list=>list.filter((_,i)=>i!==s))}>Remove semester</button>}
          </div>
        </section>;
      })}
      <div className={styles.row}>
        <button type="button" className={'btn btn-outline '+styles.button} disabled={semesters.length>=MAX_SEMESTERS} onClick={()=>setSemesters(list=>[...list,newSemester(list.length+1)])}><Plus size={17} aria-hidden="true"/>Add semester</button>
        <button type="button" className={'btn btn-outline '+styles.button} onClick={reset}><RotateCcw size={17} aria-hidden="true"/>Start again</button>
      </div>
    </div>

    <div className={own.sticky}>
      <section className={styles.panel+' '+styles.stack} aria-labelledby="gpa-result">
        <h2 className={styles.heading} id="gpa-result">Your results</h2>
        <div className={styles.result} aria-live="polite">
          <span className={styles.resultLabel}>{semesters.length>1||usePrevious?'Cumulative GPA (CGPA)':'Semester GPA'}</span>
          <span className={styles.resultValue} data-testid="cgpa">{formatGpa(result.cgpa)}</span>
          <p className={styles.explain}>out of {scale.max} · {result.credits} credit hours</p>
          {result.cgpa!==null&&<p className={styles.explain}>{Math.round(result.points*100)/100} quality points ÷ {result.credits} credits = {formatGpa(result.cgpa)}</p>}
        </div>
        <dl className={styles.stats}>
          {semesters.map((s,i)=><div className={styles.stat} key={i}><dt>{s.name||'Semester '+(i+1)}</dt><dd>{formatGpa(result.semesters[i]?.gpa??null)}</dd></div>)}
        </dl>
        <label className={styles.check}><input type="checkbox" checked={usePrevious} onChange={event=>setUsePrevious(event.target.checked)}/>Include an earlier CGPA</label>
        {usePrevious&&<div className={styles.fields}>
          <label className={styles.field}><span>Previous CGPA</span><input className={styles.input} inputMode="decimal" maxLength={8} value={previous.cgpa} aria-invalid={!!result.previousError} onChange={event=>setPrevious({...previous,cgpa:event.target.value})}/></label>
          <label className={styles.field}><span>Credits it covers</span><input className={styles.input} inputMode="decimal" maxLength={8} value={previous.credits} aria-invalid={!!result.previousError} onChange={event=>setPrevious({...previous,credits:event.target.value})}/></label>
        </div>}
        {result.previousError&&<p className={styles.error} role="alert">{result.previousError}</p>}
        {hasIssues&&!result.previousError&&<p className={styles.notice}>Rows with a problem are left out until they are fixed. Credit hours can be 0 to {MAX_CREDITS}.</p>}
        <button type="button" className={'btn btn-primary '+styles.button} disabled={result.cgpa===null} onClick={summary}><Copy size={17} aria-hidden="true"/>{label}</button>
        {restored&&<p className={styles.small}>Your last entries were restored from this browser. Start again to clear them.</p>}
        <p className={styles.small}>CGPA = sum of (grade points × credit hours) ÷ total credit hours. Your university’s rules for repeated, pass/fail or transfer courses can change the official figure.</p>
      </section>
    </div>
  </div>;
}
