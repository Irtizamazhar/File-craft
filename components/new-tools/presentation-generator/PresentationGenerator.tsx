'use client';
/**
 * Presentation Generator: type a topic, Smart Generate a deck from templates (rule-based, in the browser), edit it
 * and export PPTX or PDF. Everything is free and needs no account. The deck autosaves in this browser.
 */
import {useCallback,useEffect,useRef,useState} from 'react';
import {DEFAULT_INPUT,checkInput,cleanInput,commit as record,createDeck,redo,restoreDeck,startHistory,undo,type Deck,type History} from '@/lib/new-tools/presentation-generator/deck';
import type {GenInput} from '@/lib/new-tools/presentation-generator/generator';
import {DEFAULT_TEMPLATE,templateById,type TemplateId} from '@/lib/new-tools/presentation-generator/templates';
import GenerateForm from './GenerateForm';
import Editor from './Editor';
import {useMeasure} from './fonts';
import ui from '@/components/everyday-tools/tools.module.css';
import css from './presentation-generator.module.css';

const DECK_KEY='editgoo:presentation-generator:deck';
const readJson=(key:string):unknown=>{try{const raw=localStorage.getItem(key);return raw?JSON.parse(raw):null;}catch{return null;}};

export default function PresentationGenerator(){
  const [input,setInput]=useState<GenInput>(DEFAULT_INPUT);
  const [formTemplate,setFormTemplate]=useState<TemplateId>(DEFAULT_TEMPLATE);
  const [history,setHistory]=useState<History|null>(null);
  const [stage,setStage]=useState<'form'|'editor'>('form');
  const [current,setCurrent]=useState(0);
  const [dirty,setDirty]=useState(false);
  const [notice,setNotice]=useState<string|null>(null);
  const [saved,setSaved]=useState<'idle'|'saved'|'failed'>('idle');
  const deck=history?.present??null;
  const template=templateById(stage==='editor'&&deck?deck.template:formTemplate);
  const measure=useMeasure(template);
  const top=useRef<HTMLDivElement>(null);

  // Restore the autosaved deck.
  useEffect(()=>{
    const restored=restoreDeck(readJson(DECK_KEY));
    if(restored){
      setHistory(startHistory(restored));setInput(restored.input);setFormTemplate(restored.template);setStage('editor');
      setNotice('Your last presentation was restored from this browser.');
    }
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

  /** Generates (or regenerates) a deck. */
  const run=(settings:GenInput,templateId:TemplateId,seed:number)=>{
    const clean=cleanInput(settings);
    if(checkInput(clean))return;
    if(deck&&dirty&&!window.confirm('Replace your current slides with newly generated ones? Your edits to them will be lost.'))return;
    const next=createDeck(clean,templateId,seed);
    setHistory(h=>h?record(h,next,null):startHistory(next));
    setInput(clean);setCurrent(0);setDirty(false);setNotice(null);
    if(stage!=='editor'){setStage('editor');focusTop('pg-editor-title');}
  };

  const generate=()=>run(input,formTemplate,1);
  const regenerate=()=>{if(deck)run(deck.input,deck.template,(deck.seed+1)>>>0);};
  const toSettings=()=>{if(deck){setInput(deck.input);setFormTemplate(deck.template);}setStage('form');focusTop('pg-topic');};
  const toEditor=()=>{setStage('editor');focusTop('pg-editor-title');};
  const select=useCallback((i:number)=>setCurrent(i),[]);
  const doUndo=useCallback(()=>setHistory(h=>h?undo(h):h),[]);
  const doRedo=useCallback(()=>setHistory(h=>h?redo(h):h),[]);

  useEffect(()=>{if(deck&&current>=deck.slides.length)setCurrent(deck.slides.length-1);},[deck,current]);

  return <div ref={top} className={css.root}>
    {notice&&<p className={ui.info+' '+css.notice} role="status">{notice} <button type="button" className={css.inlineLink} onClick={()=>setNotice(null)}>Dismiss</button></p>}
    {stage==='editor'&&deck
      ?<Editor deck={deck} measure={measure} current={current} onSelect={select} commit={commit}
        canUndo={!!history?.past.length} canRedo={!!history?.future.length} onUndo={doUndo} onRedo={doRedo}
        onRegenerate={regenerate} onSettings={toSettings} saved={saved}/>
      :<GenerateForm input={input} onInput={setInput} template={formTemplate} onTemplate={setFormTemplate}
        measure={measure} hasDeck={!!deck} onGenerate={generate} onBack={toEditor}/>}
  </div>;
}
