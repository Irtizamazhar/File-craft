'use client';
/**
 * Presentation Generator: type a topic, Smart Generate a deck from templates (rule-based, in the browser), edit it
 * and export PPTX or PDF. Free: 3 templates, 10 slides, 3 generations a day. Pro (the existing plan check): all
 * templates, 20 slides, no daily limit, undo/redo and every slide layout. The deck autosaves in this browser.
 */
import {useCallback,useEffect,useRef,useState} from 'react';
import {isPaid,useSession} from '@/lib/session-client';
import {DEFAULT_INPUT,PLAN_LIMITS,checkInput,cleanInput,commit as record,countGeneration,createDeck,localDay,maxSlidesFor,redo,restoreDeck,startHistory,undo,usedToday,type Deck,type History} from '@/lib/new-tools/presentation-generator/deck';
import type {GenInput} from '@/lib/new-tools/presentation-generator/generator';
import {DEFAULT_TEMPLATE,templateById,type TemplateId} from '@/lib/new-tools/presentation-generator/templates';
import GenerateForm from './GenerateForm';
import Editor from './Editor';
import ProDialog,{type ProReason} from './ProDialog';
import {useMeasure} from './fonts';
import ui from '@/components/everyday-tools/tools.module.css';
import css from './presentation-generator.module.css';

const DECK_KEY='editgoo:presentation-generator:deck';
const USAGE_KEY='editgoo:presentation-generator:usage';
const readJson=(key:string):unknown=>{try{const raw=localStorage.getItem(key);return raw?JSON.parse(raw):null;}catch{return null;}};

export default function PresentationGenerator(){
  const session=useSession();
  const pro=session.status==='user'&&isPaid(session.user);
  const planReady=session.status!=='loading';
  const [input,setInput]=useState<GenInput>(DEFAULT_INPUT);
  const [formTemplate,setFormTemplate]=useState<TemplateId>(DEFAULT_TEMPLATE);
  const [history,setHistory]=useState<History|null>(null);
  const [stage,setStage]=useState<'form'|'editor'>('form');
  const [current,setCurrent]=useState(0);
  const [reason,setReason]=useState<ProReason|null>(null);
  const [left,setLeft]=useState<number|null>(null);
  const [dirty,setDirty]=useState(false);
  const [notice,setNotice]=useState<string|null>(null);
  const [saved,setSaved]=useState<'idle'|'saved'|'failed'>('idle');
  const deck=history?.present??null;
  const template=templateById(stage==='editor'&&deck?deck.template:formTemplate);
  const measure=useMeasure(template);
  const top=useRef<HTMLDivElement>(null);

  // Restore the autosaved deck and today's free generation count.
  useEffect(()=>{
    const restored=restoreDeck(readJson(DECK_KEY));
    if(restored){
      setHistory(startHistory(restored));setInput(restored.input);setFormTemplate(restored.template);setStage('editor');
      setNotice('Your last presentation was restored from this browser.');
    }
    setLeft(PLAN_LIMITS.free.generationsPerDay-usedToday(readJson(USAGE_KEY),localDay()));
  },[]);

  // Autosave (debounced). Storage can be full or blocked; the editor then says the deck is not saved.
  useEffect(()=>{
    if(!deck)return;
    const timer=setTimeout(()=>{
      try{localStorage.setItem(DECK_KEY,JSON.stringify(deck));setSaved('saved');}catch{setSaved('failed');}
    },400);
    return ()=>clearTimeout(timer);
  },[deck]);

  /** After switching between settings and editor, bring the tool into view and move focus to it. */
  const focusTop=(id:'pg-topic'|'pg-editor-title')=>requestAnimationFrame(()=>{
    top.current?.scrollIntoView({block:'start'});
    document.getElementById(id)?.focus({preventScroll:true});
  });

  const commit=useCallback((next:Deck,key:string|null=null)=>{setHistory(h=>h?record(h,next,key):h);setDirty(true);},[]);

  /** Generates (or regenerates) a deck; Free generations are counted per day in this browser. */
  const run=(settings:GenInput,templateId:TemplateId,seed:number)=>{
    const clean=cleanInput(settings);
    const problem=checkInput(clean,pro);
    if(problem?.pro){setReason('slides');return;}
    if(problem)return;
    if(!templateById(templateId).free&&!pro){setReason('template');return;}
    const used=usedToday(readJson(USAGE_KEY),localDay());
    if(!pro&&used>=PLAN_LIMITS.free.generationsPerDay){setLeft(0);setReason('generations');return;}
    if(deck&&dirty&&!window.confirm('Replace your current slides with newly generated ones? Your edits to them will be lost.'))return;
    const next=createDeck(clean,templateId,seed);
    if(!pro){
      const usage=countGeneration(readJson(USAGE_KEY),localDay());
      try{localStorage.setItem(USAGE_KEY,JSON.stringify(usage));}catch{/* storage blocked: the count cannot persist */}
      setLeft(PLAN_LIMITS.free.generationsPerDay-usage.count);
    }
    setHistory(h=>h&&pro?record(h,next,null):startHistory(next));
    setInput(clean);setCurrent(0);setDirty(false);setNotice(null);
    if(stage!=='editor'){setStage('editor');focusTop('pg-editor-title');}
  };

  const generate=()=>run(input,formTemplate,1);
  const regenerate=()=>{if(deck)run(deck.input,deck.template,(deck.seed+1)>>>0);};
  const toSettings=()=>{if(deck){setInput(deck.input);setFormTemplate(deck.template);}setStage('form');focusTop('pg-topic');};
  const toEditor=()=>{setStage('editor');focusTop('pg-editor-title');};
  const pickFormTemplate=(id:TemplateId)=>{if(!templateById(id).free&&!pro){setReason('template');return;}setFormTemplate(id);};
  const select=useCallback((i:number)=>setCurrent(i),[]);
  const doUndo=useCallback(()=>setHistory(h=>h?undo(h):h),[]);
  const doRedo=useCallback(()=>setHistory(h=>h?redo(h):h),[]);
  const needPro=useCallback((r:ProReason)=>setReason(r),[]);

  useEffect(()=>{if(deck&&current>=deck.slides.length)setCurrent(deck.slides.length-1);},[deck,current]);

  return <div ref={top} className={css.root}>
    {notice&&<p className={ui.info+' '+css.notice} role="status">{notice} <button type="button" className={css.inlineLink} onClick={()=>setNotice(null)}>Dismiss</button></p>}
    {stage==='editor'&&deck
      ?<Editor deck={deck} pro={pro} measure={measure} current={current} onSelect={select} commit={commit}
        canUndo={!!history?.past.length} canRedo={!!history?.future.length} onUndo={doUndo} onRedo={doRedo}
        onRegenerate={regenerate} onSettings={toSettings} onNeedPro={needPro} saved={saved}/>
      :<GenerateForm input={input} onInput={setInput} template={formTemplate} onTemplate={pickFormTemplate} pro={pro} planReady={planReady}
        left={left===null?null:Math.max(0,left)} measure={measure} hasDeck={!!deck} onGenerate={generate} onBack={toEditor} onNeedPro={needPro}/>}
    {deck&&!pro&&deck.slides.length>maxSlidesFor(false)&&stage==='editor'&&<p className={ui.notice}>This presentation has more than {PLAN_LIMITS.free.maxSlides} slides from a Pro session. You can keep editing and exporting it; adding slides needs Pro.</p>}
    <ProDialog reason={reason} session={session} onClose={()=>setReason(null)}/>
  </div>;
}
