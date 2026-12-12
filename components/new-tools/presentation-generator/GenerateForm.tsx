'use client';
/** The settings of the Presentation Generator: topic, description, category, slide count, template, tone, audience. */
import {useMemo,useState,type FormEvent} from 'react';
import {ArrowRight,Crown,LayoutTemplate} from 'lucide-react';
import {CATEGORIES,CATEGORY_KEYS,TONES,type CategoryKey,type ToneKey} from '@/lib/new-tools/presentation-generator/banks';
import {INPUT_LIMITS,MAX_SLIDES,MIN_SLIDES,type GenInput,type Slide} from '@/lib/new-tools/presentation-generator/generator';
import {PLAN_LIMITS,checkInput} from '@/lib/new-tools/presentation-generator/deck';
import {TEMPLATES,templateById,type TemplateId} from '@/lib/new-tools/presentation-generator/templates';
import type {Measure} from '@/lib/new-tools/presentation-generator/layout';
import {SlideView} from './SlideView';
import ui from '@/components/everyday-tools/tools.module.css';
import css from './presentation-generator.module.css';

const sample=(title:string,subtitle:string):Slide=>({id:'sample',kind:'title',title,subtitle,bullets:[],columns:[{heading:'',bullets:[]},{heading:'',bullets:[]}],notes:''});
const PICKER_SAMPLE=sample('Presentation title','Subtitle');

/** Template thumbnails; Pro templates carry the Pro badge and, for Free users, open the upgrade prompt. */
export function ThemePicker({value,pro,measure,onPick,label}:{value:TemplateId;pro:boolean;measure:Measure;onPick:(id:TemplateId)=>void;label:string}){
  return <div className={css.themes} role="group" aria-label={label}>
    {TEMPLATES.map(t=>{
      const locked=!t.free&&!pro;
      return <button key={t.id} type="button" className={css.theme} aria-pressed={value===t.id} onClick={()=>onPick(t.id)}
        aria-label={`${t.name} template${t.free?'':', Pro'}: ${t.look}`} title={t.look}>
        <span className={css.themeFrame}><SlideView slide={PICKER_SAMPLE} template={t} measure={measure}/></span>
        <span className={css.themeName}>{t.name}{!t.free&&<span className="directory-pro-badge"><Crown size={11} aria-hidden="true"/>Pro</span>}</span>
        {locked&&<span className={ui.srOnly}> (opens the Pro upgrade)</span>}
      </button>;
    })}
  </div>;
}

type Props={
  input:GenInput;onInput:(next:GenInput)=>void;template:TemplateId;onTemplate:(id:TemplateId)=>void;
  pro:boolean;planReady:boolean;left:number|null;measure:Measure;hasDeck:boolean;
  onGenerate:()=>void;onBack:()=>void;onNeedPro:(reason:'slides')=>void
};

export default function GenerateForm({input,onInput,template,onTemplate,pro,planReady,left,measure,hasDeck,onGenerate,onBack,onNeedPro}:Props){
  const [error,setError]=useState<ReturnType<typeof checkInput>>(null);
  const set=<K extends keyof GenInput>(key:K,value:GenInput[K])=>{onInput({...input,[key]:value});if(error?.field===key)setError(null);};
  const preview=useMemo(()=>sample(input.topic.trim()||'Your presentation title',`${CATEGORIES[input.category].label} · ${input.slides} slides`),[input.topic,input.category,input.slides]);
  const submit=(e:FormEvent)=>{
    e.preventDefault();
    const problem=checkInput(input,pro);
    setError(problem);
    if(problem?.pro){onNeedPro('slides');return;}
    if(problem){document.getElementById(problem.field==='topic'?'pg-topic':'pg-slides')?.focus();return;}
    onGenerate();
  };
  const overFree=!pro&&input.slides>PLAN_LIMITS.free.maxSlides;
  return <form className={ui.panel+' '+css.form} onSubmit={submit} noValidate>
    <div className={css.formGrid}>
      <div className={ui.stack}>
        <label className={ui.field}>
          <span>Topic <span className={css.required}>(required)</span></span>
          <input id="pg-topic" className={ui.input} value={input.topic} maxLength={INPUT_LIMITS.topic} placeholder="e.g. Remote work productivity" autoComplete="off"
            aria-invalid={error?.field==='topic'} aria-describedby={error?.field==='topic'?'pg-topic-error':undefined} onChange={e=>set('topic',e.target.value)}/>
          {error?.field==='topic'&&<span id="pg-topic-error" className={ui.error} role="alert">{error.message}</span>}
        </label>
        <label className={ui.field}>
          <span>Description <span className={css.optional}>(optional)</span></span>
          <textarea className={ui.textarea} rows={4} value={input.description} maxLength={INPUT_LIMITS.description} placeholder="Key points to cover, separated by commas: e.g. async communication, measuring output, avoiding burnout"
            onChange={e=>set('description',e.target.value)}/>
          <span className={ui.small}>Key phrases from here get their own slides.</span>
        </label>
        <fieldset className={css.fieldset}>
          <legend className={css.legend}>Category</legend>
          <div className={css.choices}>
            {CATEGORY_KEYS.map(key=><label key={key} className={css.choiceLabel}>
              <input type="radio" name="pg-category" value={key} checked={input.category===key} onChange={()=>set('category',key as CategoryKey)}/>
              <span>{CATEGORIES[key].label}</span>
            </label>)}
          </div>
        </fieldset>
        <div className={css.row3}>
          <label className={ui.field}>
            <span>Slides ({MIN_SLIDES}–{MAX_SLIDES})</span>
            <input id="pg-slides" className={ui.input} type="number" inputMode="numeric" min={MIN_SLIDES} max={MAX_SLIDES} step={1} value={Number.isFinite(input.slides)?input.slides:''}
              aria-invalid={error?.field==='slides'} aria-describedby={'pg-slides-help'+(error?.field==='slides'?' pg-slides-error':'')}
              onChange={e=>set('slides',e.target.value===''?NaN:Math.round(Number(e.target.value)))}/>
          </label>
          <label className={ui.field}>
            <span>Tone <span className={css.optional}>(optional)</span></span>
            <select className={ui.select} value={input.tone} onChange={e=>set('tone',e.target.value as ToneKey)}>
              {TONES.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </label>
          <label className={ui.field}>
            <span>Audience <span className={css.optional}>(optional)</span></span>
            <input className={ui.input} value={input.audience} maxLength={INPUT_LIMITS.audience} placeholder="e.g. new employees" autoComplete="off" onChange={e=>set('audience',e.target.value)}/>
          </label>
        </div>
        <p id="pg-slides-help" className={ui.small}>
          {overFree?<>More than {PLAN_LIMITS.free.maxSlides} slides is part of Pro. <button type="button" className={css.inlineLink} onClick={()=>onNeedPro('slides')}>See Pro</button></>:<>Free: up to {PLAN_LIMITS.free.maxSlides} slides. <span className="directory-pro-badge"><Crown size={11} aria-hidden="true"/>Pro</span> up to {MAX_SLIDES}.</>}
        </p>
        {error?.field==='slides'&&!error.pro&&<p id="pg-slides-error" className={ui.error} role="alert">{error.message}</p>}
      </div>
      <div className={ui.stack}>
        <div className={css.previewBox}>
          <span className={css.legend}>Preview</span>
          <div className={css.previewFrame}><SlideView slide={preview} template={templateById(template)} measure={measure}/></div>
        </div>
        <div>
          <span className={css.legend} id="pg-template-label">Template</span>
          <ThemePicker value={template} pro={pro} measure={measure} onPick={onTemplate} label="Template"/>
        </div>
      </div>
    </div>
    <div className={css.generateBar}>
      <p className={css.honest}>Content is generated from smart templates. Edit anything to make it yours.</p>
      <div className={css.generateActions}>
        {hasDeck&&<button type="button" className={'btn btn-outline '+ui.button} onClick={onBack}>Back to my slides <ArrowRight size={16} aria-hidden="true"/></button>}
        <button type="submit" className={'btn btn-primary '+ui.button} disabled={!planReady} aria-describedby="pg-generations">
          <LayoutTemplate size={17} aria-hidden="true"/> {hasDeck?'Smart Generate new slides':'Smart Generate'}
        </button>
      </div>
      <p id="pg-generations" className={ui.small} aria-live="polite">
        {!planReady?'Checking your plan…':pro?'Pro: unlimited Smart Generate runs.':left===null?'':left>0?`${left} of ${PLAN_LIMITS.free.generationsPerDay} free generations left today.`:'No free generations left today. Pro has no daily limit.'}
        {hasDeck&&planReady?' A new generation replaces the slides you have now.':''}
      </p>
    </div>
  </form>;
}
