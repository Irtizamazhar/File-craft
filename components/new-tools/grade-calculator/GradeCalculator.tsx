'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Plus,RotateCcw,Trash2,X} from 'lucide-react';
import {DEFAULT_LETTERS,finalNeeded,letterFor,letterScaleProblems,percentage,round,weightedGrade,type GradeRow,type LetterStep} from '@/lib/new-tools/grade-calculator';
import {beginToolAnalytics} from '@/lib/analytics';
import styles from '@/components/everyday-tools/tools.module.css';
import own from './grade.module.css';

const STORAGE_KEY='editgoo.grade-calculator.v1';
const MAX_ROWS=30;
const row=(name='',weight=''):GradeRow=>({name,weight,mode:'percent',score:'',earned:'',possible:''});
const starter=():GradeRow[]=>[row('Assignments','20'),row('Quizzes','15'),row('Midterm exam','25'),row('Final exam','40')];
type LetterText={letter:string;min:string};
const lettersToText=(scale:readonly LetterStep[]):LetterText[]=>scale.map(s=>({letter:s.letter,min:String(s.min)}));
const str=(v:unknown,max=60)=>typeof v==='string'?v.slice(0,max):'';

export default function GradeCalculator(){
  const [rows,setRows]=useState<GradeRow[]>(starter);
  const [letterText,setLetterText]=useState<LetterText[]>(()=>lettersToText(DEFAULT_LETTERS));
  const [current,setCurrent]=useState('');
  const [finalWeight,setFinalWeight]=useState('');
  const [target,setTarget]=useState('');
  const [obtained,setObtained]=useState('');
  const [total,setTotal]=useState('');
  const loaded=useRef(false);
  const measured=useRef(false);

  useEffect(()=>{
    try{
      const raw=JSON.parse(localStorage.getItem(STORAGE_KEY)??'null') as {rows?:Partial<GradeRow>[];letters?:Partial<LetterText>[]}|null;
      if(raw&&Array.isArray(raw.rows)&&raw.rows.length){
        setRows(raw.rows.slice(0,MAX_ROWS).map(r=>({name:str(r?.name),weight:str(r?.weight,8),mode:r?.mode==='points'?'points':'percent',score:str(r?.score,8),earned:str(r?.earned,8),possible:str(r?.possible,8)})));
      }
      if(raw&&Array.isArray(raw.letters)&&raw.letters.length)setLetterText(raw.letters.slice(0,20).map(l=>({letter:str(l?.letter,4),min:str(l?.min,6)})));
    }catch{/* no saved draft */}
    loaded.current=true;
  },[]);
  useEffect(()=>{
    if(!loaded.current)return;
    try{localStorage.setItem(STORAGE_KEY,JSON.stringify({rows,letters:letterText}))}catch{/* storage unavailable */}
  },[rows,letterText]);

  const letters=useMemo(()=>letterText.map(l=>({letter:l.letter.trim(),min:l.min.trim()===''?Number.NaN:Number(l.min)})),[letterText]);
  const letterProblems=useMemo(()=>letterScaleProblems(letters),[letters]);
  const safeLetters=letterProblems.length?DEFAULT_LETTERS:letters;
  const weighted=useMemo(()=>weightedGrade(rows),[rows]);
  const final=useMemo(()=>current||finalWeight||target?finalNeeded(current,finalWeight,target):null,[current,finalWeight,target]);
  const pct=useMemo(()=>obtained||total?percentage(obtained,total):null,[obtained,total]);
  const issue=(index:number)=>weighted.issues.find(i=>i.row===index)?.message;
  const update=(index:number,patch:Partial<GradeRow>)=>setRows(list=>list.map((r,i)=>i===index?{...r,...patch}:r));

  // One analytics event the first time a weighted grade is produced on this visit.
  useEffect(()=>{
    if(weighted.average!==null&&!measured.current){measured.current=true;beginToolAnalytics('grade-calculator')('completed')}
  },[weighted.average]);

  const targets=[...safeLetters].filter(l=>l.min>0).sort((a,b)=>b.min-a.min).slice(0,4);
  const weightOff=weighted.weightSum>0&&Math.abs(weighted.weightSum-100)>0.001;

  return <div className={styles.stack}>
    <div className={styles.splitWide}>
      <section className={styles.panel+' '+styles.stack} aria-labelledby="grade-weighted">
        <h2 className={styles.heading} id="grade-weighted">Weighted course grade</h2>
        <p className={styles.small}>Add each part of your course with its weight. Leave the score empty for work that is not marked yet.</p>
        <div className={own.head} aria-hidden="true"><span>Assignment or category</span><span>Weight %</span><span>Score</span><span/></div>
        {rows.map((r,i)=>{
          const problem=issue(i);
          return <div className={own.row} key={i}>
            <input className={styles.input+' '+own.name} aria-label={`Row ${i+1} name`} placeholder={`Item ${i+1}`} maxLength={60} value={r.name} onChange={event=>update(i,{name:event.target.value})}/>
            <input className={styles.input} aria-label={`Row ${i+1} weight in percent`} inputMode="decimal" placeholder="25" maxLength={8} value={r.weight} aria-invalid={!!problem&&/Weight/.test(problem)} onChange={event=>update(i,{weight:event.target.value})}/>
            <div className={own.score}>
              {r.mode==='percent'
                ?<input className={styles.input} aria-label={`Row ${i+1} score in percent`} inputMode="decimal" placeholder="%" maxLength={8} value={r.score} aria-invalid={!!problem&&!/Weight/.test(problem)} onChange={event=>update(i,{score:event.target.value})}/>
                :<div className={own.points}>
                  <input className={styles.input} aria-label={`Row ${i+1} points earned`} inputMode="decimal" placeholder="earned" maxLength={8} value={r.earned} aria-invalid={!!problem&&!/Weight/.test(problem)} onChange={event=>update(i,{earned:event.target.value})}/>
                  <span aria-hidden="true">/</span>
                  <input className={styles.input} aria-label={`Row ${i+1} points possible`} inputMode="decimal" placeholder="out of" maxLength={8} value={r.possible} aria-invalid={!!problem&&!/Weight/.test(problem)} onChange={event=>update(i,{possible:event.target.value})}/>
                </div>}
              <button type="button" className={own.modeButton} aria-label={`Row ${i+1}: enter the score as ${r.mode==='percent'?'points':'a percentage'}`} onClick={()=>update(i,{mode:r.mode==='percent'?'points':'percent'})}>{r.mode==='percent'?'use points':'use %'}</button>
            </div>
            <button type="button" className={styles.linkButton} aria-label={`Remove row ${i+1}`} disabled={rows.length<=1} onClick={()=>setRows(list=>list.filter((_,j)=>j!==i))}><Trash2 size={16} aria-hidden="true"/></button>
            {problem&&<p className={styles.error+' '+own.issue} role="alert">{problem}</p>}
          </div>;
        })}
        <div className={styles.row}>
          <button type="button" className={'btn btn-outline '+styles.buttonSmall} disabled={rows.length>=MAX_ROWS} onClick={()=>setRows(list=>[...list,row()])}><Plus size={15} aria-hidden="true"/>Add row</button>
          <button type="button" className={styles.linkButton} onClick={()=>setRows(starter())}><RotateCcw size={15} aria-hidden="true"/> Reset rows</button>
        </div>
      </section>
      <section className={styles.panel+' '+styles.stack} aria-labelledby="grade-result">
        <h2 className={styles.heading} id="grade-result">Current grade</h2>
        <div className={styles.result} aria-live="polite">
          <span className={styles.resultLabel}>Weighted average</span>
          {weighted.average===null
            ?<p className={styles.muted}>Enter a weight and a score in at least one row.</p>
            :<>
              <span className={styles.resultValue} data-testid="weighted-average">{round(weighted.average)}%</span>
              <p className={styles.explain}>Letter grade: <strong data-testid="weighted-letter">{letterFor(weighted.average,safeLetters)}</strong></p>
              <p className={styles.explain}>Based on {round(weighted.gradedWeight)}% of the course marked so far. You have earned {round(weighted.earnedTowardCourse)} of the {round(weighted.gradedWeight)} percentage points available so far.</p>
            </>}
        </div>
        {weightOff&&<p className={styles.notice} role="status" data-testid="weight-warning">Your weights add up to {round(weighted.weightSum)}%, not 100%. The average is worked out from the weights you entered, so check them against your syllabus.</p>}
        {weighted.average!==null&&<button type="button" className={'btn btn-outline '+styles.buttonSmall} onClick={()=>setCurrent(round(weighted.average!))}>Use in the final exam calculator</button>}
        <details className={own.details}>
          <summary>Letter grade scale</summary>
          <div className={styles.stack}>
            {letterText.map((l,i)=><div className={own.letterRow} key={i}>
              <input className={styles.input} aria-label={`Letter ${i+1}`} maxLength={4} value={l.letter} onChange={event=>setLetterText(list=>list.map((x,j)=>j===i?{...x,letter:event.target.value}:x))}/>
              <span className={styles.small}>from</span>
              <input className={styles.input} aria-label={`Minimum percent for letter ${l.letter||i+1}`} inputMode="decimal" maxLength={6} value={l.min} onChange={event=>setLetterText(list=>list.map((x,j)=>j===i?{...x,min:event.target.value}:x))}/>
              <span className={styles.small}>%</span>
              <button type="button" className={styles.linkButton} aria-label={`Remove letter ${l.letter||i+1}`} disabled={letterText.length<=1} onClick={()=>setLetterText(list=>list.filter((_,j)=>j!==i))}><X size={15} aria-hidden="true"/></button>
            </div>)}
            <div className={styles.row}>
              <button type="button" className={styles.linkButton} disabled={letterText.length>=20} onClick={()=>setLetterText(list=>[...list,{letter:'',min:''}])}><Plus size={15} aria-hidden="true"/> Add letter</button>
              <button type="button" className={styles.linkButton} onClick={()=>setLetterText(lettersToText(DEFAULT_LETTERS))}>Restore A–F</button>
            </div>
            {letterProblems.length>0&&<ul className={styles.error} role="alert">{letterProblems.map(p=><li key={p}>{p}</li>)}<li>The standard A–F scale is used until this is fixed.</li></ul>}
          </div>
        </details>
      </section>
    </div>

    <div className={styles.split}>
      <section className={styles.panel+' '+styles.stack} aria-labelledby="grade-final">
        <h2 className={styles.heading} id="grade-final">What do I need on the final?</h2>
        <div className={styles.fields}>
          <label className={styles.field}><span>Current grade (%)</span><input className={styles.input} inputMode="decimal" placeholder="82" maxLength={8} value={current} onChange={event=>setCurrent(event.target.value)}/></label>
          <label className={styles.field}><span>Final exam weight (%)</span><input className={styles.input} inputMode="decimal" placeholder="30" maxLength={8} value={finalWeight} onChange={event=>setFinalWeight(event.target.value)}/></label>
          <label className={styles.field}><span>Grade you want (%)</span><input className={styles.input} inputMode="decimal" placeholder="90" maxLength={8} value={target} onChange={event=>setTarget(event.target.value)}/></label>
        </div>
        {targets.length>0&&<div className={styles.choices} role="group" aria-label="Target letter grade">
          {targets.map(t=><button type="button" key={t.letter} className={styles.choice} aria-pressed={target===String(t.min)} onClick={()=>setTarget(String(t.min))}>{t.letter} ({t.min}%)</button>)}
        </div>}
        <div className={styles.result} aria-live="polite">
          <span className={styles.resultLabel}>Score needed on the final</span>
          {!final?<p className={styles.muted}>Enter your current grade, the final exam weight and the grade you want.</p>
            :!final.ok?<p className={styles.error} data-testid="final-error">{final.error}</p>
            :<>
              <span className={styles.resultValue} data-testid="final-needed">{final.status==='secured'?'0%':round(final.needed)+'%'}</span>
              <p className={final.status==='impossible'?styles.error:final.status==='secured'?styles.success:styles.explain} data-testid="final-status">
                {final.status==='impossible'?`Not possible without extra credit: you would need ${round(final.needed)}% on the final.`
                  :final.status==='secured'?'Already secured: you reach your target even with 0% on the final.'
                  :`Score at least ${round(final.needed)}% on the final to finish with ${target}%.`}
              </p>
              <p className={styles.explain}>{final.explanation}</p>
            </>}
        </div>
      </section>
      <section className={styles.panel+' '+styles.stack} aria-labelledby="grade-percent">
        <h2 className={styles.heading} id="grade-percent">Marks to percentage</h2>
        <div className={styles.fields}>
          <label className={styles.field}><span>Marks obtained</span><input className={styles.input} inputMode="decimal" placeholder="45" maxLength={10} value={obtained} onChange={event=>setObtained(event.target.value)}/></label>
          <label className={styles.field}><span>Total marks</span><input className={styles.input} inputMode="decimal" placeholder="60" maxLength={10} value={total} onChange={event=>setTotal(event.target.value)}/></label>
        </div>
        <div className={styles.result} aria-live="polite">
          <span className={styles.resultLabel}>Percentage</span>
          {!pct?<p className={styles.muted}>Enter the marks you got and the total.</p>
            :!pct.ok?<p className={styles.error} data-testid="percent-error">{pct.error}</p>
            :<>
              <span className={styles.resultValue} data-testid="percent-result">{round(pct.percent)}%</span>
              <p className={styles.explain}>{obtained} ÷ {total} × 100 = {round(pct.percent)}% · letter grade <strong>{letterFor(pct.percent,safeLetters)}</strong></p>
            </>}
        </div>
      </section>
    </div>
  </div>;
}
