'use client';
/**
 * The slide editor of the Presentation Generator: thumbnails (drag to reorder), the slide being edited, speaker
 * notes, slide actions, themes, undo/redo (Pro), the slideshow and the PPTX and PDF exports.
 */
import {useEffect,useRef,useState,type DragEvent,type ReactNode} from 'react';
import {ArrowDown,ArrowLeft,ArrowUp,ChevronDown,Copy,Crown,FileDown,LayoutTemplate,Loader2,Palette,Play,Plus,Redo2,RefreshCw,Trash2,Undo2,X} from 'lucide-react';
import type {Slide} from '@/lib/new-tools/presentation-generator/generator';
import {FREE_KINDS,SLIDE_KINDS,TEXT_LIMITS,addSlide,changeKind,deckFileName,deleteSlide,duplicateSlide,insertSlide,maxSlidesFor,moveSlide,setTemplate,updateSlide,type Deck} from '@/lib/new-tools/presentation-generator/deck';
import {templateById,type SlideKind,type TemplateId} from '@/lib/new-tools/presentation-generator/templates';
import type {Measure} from '@/lib/new-tools/presentation-generator/layout';
import {downloadBlob} from '@/components/everyday-tools/client-utils';
import {EditableSlide,SlideView,useOverflow,type EditPatch} from './SlideView';
import {ThemePicker} from './GenerateForm';
import Slideshow from './Slideshow';
import {createMeasure,fetchFontBytes,loadTemplateFonts} from './fonts';
import type {ProReason} from './ProDialog';
import ui from '@/components/everyday-tools/tools.module.css';
import css from './presentation-generator.module.css';

const ProBadge=()=><span className="directory-pro-badge"><Crown size={11} aria-hidden="true"/>Pro</span>;
const isTyping=(target:EventTarget|null)=>target instanceof HTMLElement&&(target.isContentEditable||!!target.closest('input,textarea,select'));

/** A button that opens a small panel of actions; closes on Escape, on outside clicks and after a choice. */
function MenuButton({label,icon,children}:{label:string;icon:ReactNode;children:(close:()=>void)=>ReactNode}){
  const [open,setOpen]=useState(false);
  const root=useRef<HTMLDivElement>(null),button=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    if(!open)return;
    const outside=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))setOpen(false);};
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);button.current?.focus();}};
    document.addEventListener('pointerdown',outside);document.addEventListener('keydown',key);
    root.current?.querySelector<HTMLButtonElement>('[data-menu-item]')?.focus();
    return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key);};
  },[open]);
  return <div className={css.menu} ref={root}>
    <button ref={button} type="button" className={'btn btn-outline '+ui.buttonSmall} aria-expanded={open} onClick={()=>setOpen(o=>!o)}>{icon}{label}<ChevronDown size={14} aria-hidden="true"/></button>
    {open&&<div className={css.menuPanel}>{children(()=>setOpen(false))}</div>}
  </div>;
}

type Props={
  deck:Deck;pro:boolean;measure:Measure;current:number;onSelect:(index:number)=>void;
  commit:(next:Deck,key?:string|null)=>void;canUndo:boolean;canRedo:boolean;onUndo:()=>void;onRedo:()=>void;
  onRegenerate:()=>void;onSettings:()=>void;onNeedPro:(reason:ProReason)=>void;saved:'idle'|'saved'|'failed';
};

export default function Editor({deck,pro,measure,current,onSelect,commit,canUndo,canRedo,onUndo,onRedo,onRegenerate,onSettings,onNeedPro,saved}:Props){
  const template=templateById(deck.template);
  const index=Math.min(current,deck.slides.length-1);
  const slide=deck.slides[index];
  const max=maxSlidesFor(pro);
  const [showing,setShowing]=useState(false);
  const [themes,setThemes]=useState(false);
  const [busy,setBusy]=useState<'pptx'|'pdf'|null>(null);
  const [error,setError]=useState<string|null>(null);
  const [message,setMessage]=useState<string|null>(null);
  const [warning,setWarning]=useState<string|null>(null);
  const [removed,setRemoved]=useState<{slide:Slide;index:number}|null>(null);
  const [dragFrom,setDragFrom]=useState<number|null>(null);
  const [dropAt,setDropAt]=useState<number|null>(null);
  // Phones start with the notes closed. Decided before the first render: the panel's own toggle event would undo a later change.
  const [notesOpen,setNotesOpen]=useState(()=>typeof window==='undefined'||!window.matchMedia('(max-width: 760px)').matches);
  const thumbs=useRef<HTMLOListElement>(null);
  const overflow=useOverflow(slide,template,measure);

  useEffect(()=>{thumbs.current?.querySelector('[aria-current="true"]')?.scrollIntoView({block:'nearest',inline:'nearest'});},[index]);
  useEffect(()=>{if(!removed)return;const timer=setTimeout(()=>setRemoved(null),10_000);return ()=>clearTimeout(timer);},[removed]);
  useEffect(()=>{if(!message)return;const timer=setTimeout(()=>setMessage(null),6000);return ()=>clearTimeout(timer);},[message]);

  // Arrow keys move between slides while no field has focus; Ctrl+Z / Ctrl+Y undo and redo (Pro).
  const keys=useRef({index,count:deck.slides.length,pro,canUndo,canRedo,showing});
  keys.current={index,count:deck.slides.length,pro,canUndo,canRedo,showing};
  useEffect(()=>{
    const onKey=(e:KeyboardEvent)=>{
      const k=keys.current;
      if(k.showing||isTyping(e.target)||document.querySelector('dialog[open]'))return;
      const mod=e.ctrlKey||e.metaKey;
      if(mod&&!e.altKey&&(e.key==='z'||e.key==='Z'||e.key==='y'||e.key==='Y')){
        const redo=e.key==='y'||e.key==='Y'||e.shiftKey;
        e.preventDefault();
        if(!k.pro){onNeedPro('undo');return;}
        if(redo){if(k.canRedo)onRedo();}else if(k.canUndo)onUndo();
        return;
      }
      if(mod||e.altKey)return;
      const to=e.key==='ArrowLeft'||e.key==='ArrowUp'?k.index-1:e.key==='ArrowRight'||e.key==='ArrowDown'?k.index+1:e.key==='Home'?0:e.key==='End'?k.count-1:null;
      if(to===null)return;
      e.preventDefault();
      onSelect(Math.max(0,Math.min(k.count-1,to)));
    };
    window.addEventListener('keydown',onKey);
    return ()=>window.removeEventListener('keydown',onKey);
  },[onNeedPro,onRedo,onSelect,onUndo]);

  const full=()=>{if(pro)setMessage(`A presentation can have up to ${max} slides.`);else onNeedPro('add');};
  const add=(kind:SlideKind)=>{
    if(!pro&&!FREE_KINDS.includes(kind)){onNeedPro('layout');return;}
    if(deck.slides.length>=max){full();return;}
    const r=addSlide(deck,index,kind);commit(r.deck);onSelect(r.index);
  };
  const duplicate=()=>{
    if(deck.slides.length>=max){full();return;}
    const r=duplicateSlide(deck,index);commit(r.deck);onSelect(r.index);
  };
  const remove=()=>{
    const r=deleteSlide(deck,index);
    if(!r.removed){setMessage('A presentation needs at least one slide.');return;}
    commit(r.deck);setRemoved({slide:r.removed,index});onSelect(Math.min(index,r.deck.slides.length-1));
  };
  const restore=()=>{
    if(!removed)return;
    commit(insertSlide(deck,removed.slide,removed.index));onSelect(removed.index);setRemoved(null);
  };
  const move=(from:number,to:number)=>{if(to<0||to>=deck.slides.length||from===to)return;commit(moveSlide(deck,from,to));onSelect(to);};
  const relayout=(kind:SlideKind)=>{if(!pro){onNeedPro('layout');return;}commit(changeKind(deck,index,kind));};
  const pickTheme=(id:TemplateId)=>{
    if(!templateById(id).free&&!pro){onNeedPro('template');return;}
    commit(setTemplate(deck,id));
  };
  const edit=(patch:EditPatch,field:string)=>commit(updateSlide(deck,index,patch),field);

  const download=async(kind:'pptx'|'pdf')=>{
    setBusy(kind);setError(null);setWarning(null);
    try{
      await loadTemplateFonts(template);
      const exact=createMeasure();
      const {blob,missing}=kind==='pptx'
        ?{blob:await (await import('@/lib/new-tools/presentation-generator/export-pptx')).buildPptx(deck,exact),missing:[] as string[]}
        :await (await import('@/lib/new-tools/presentation-generator/export-pdf')).buildPdf(deck,exact,fetchFontBytes);
      downloadBlob(blob,deckFileName(deck.input.topic||deck.slides[0]?.title||'presentation',kind));
      if(missing.length){
        // The PDF fonts cover Latin script; other letters would show as empty boxes, so say which ones.
        setMessage(null);
        setWarning(`PDF downloaded, but its fonts do not have these characters, so they show as empty boxes: ${missing.slice(0,16).join(' ')}${missing.length>16?' …':''}. Download PPTX to keep them: PowerPoint shows them.`);
      }else setMessage(kind==='pptx'?'PowerPoint file downloaded.':'PDF downloaded.');
    }catch{
      setError(kind==='pptx'?'The PowerPoint file could not be created. Check your connection and try again.':'The PDF could not be created. Check your connection and try again.');
    }finally{setBusy(null);}
  };

  const onDragOver=(i:number)=>(e:DragEvent)=>{if(dragFrom===null)return;e.preventDefault();e.dataTransfer.dropEffect='move';setDropAt(i);};
  const onDrop=(i:number)=>(e:DragEvent)=>{e.preventDefault();if(dragFrom!==null)move(dragFrom,i);setDragFrom(null);setDropAt(null);};

  return <section className={css.editor} aria-labelledby="pg-editor-title">
    <h2 id="pg-editor-title" className={ui.srOnly} tabIndex={-1}>Your slides</h2>
    <div className={css.toolbar} role="toolbar" aria-label="Presentation">
      <div className={css.toolGroup}>
        <button type="button" className={'btn btn-outline '+ui.buttonSmall} onClick={onSettings}><ArrowLeft size={15} aria-hidden="true"/>Settings</button>
        <button type="button" className={'btn btn-outline '+ui.buttonSmall} onClick={onRegenerate} title="A new version of all slides from the same settings"><RefreshCw size={15} aria-hidden="true"/>Regenerate</button>
      </div>
      <div className={css.toolGroup}>
        <button type="button" className={'btn btn-outline '+ui.buttonSmall} onClick={()=>pro?onUndo():onNeedPro('undo')} disabled={pro&&!canUndo} aria-label={pro?'Undo':'Undo (Pro)'}><Undo2 size={15} aria-hidden="true"/>Undo{!pro&&<ProBadge/>}</button>
        <button type="button" className={'btn btn-outline '+ui.buttonSmall} onClick={()=>pro?onRedo():onNeedPro('undo')} disabled={pro&&!canRedo} aria-label={pro?'Redo':'Redo (Pro)'}><Redo2 size={15} aria-hidden="true"/>Redo{!pro&&<ProBadge/>}</button>
        <button type="button" className={'btn btn-outline '+ui.buttonSmall} aria-expanded={themes} aria-controls="pg-themes" onClick={()=>setThemes(o=>!o)}><Palette size={15} aria-hidden="true"/>Theme: {template.name}</button>
      </div>
      <div className={css.toolGroup}>
        <button type="button" className={'btn btn-outline '+ui.buttonSmall} onClick={()=>setShowing(true)}><Play size={15} aria-hidden="true"/>Present</button>
        <button type="button" className={'btn btn-primary '+ui.buttonSmall} onClick={()=>void download('pptx')} disabled={busy!==null} aria-busy={busy==='pptx'}>
          {busy==='pptx'?<Loader2 size={15} className={css.spin} aria-hidden="true"/>:<FileDown size={15} aria-hidden="true"/>}{busy==='pptx'?'Creating PPTX…':'Download PPTX'}
        </button>
        <button type="button" className={'btn btn-outline '+ui.buttonSmall} onClick={()=>void download('pdf')} disabled={busy!==null} aria-busy={busy==='pdf'}>
          {busy==='pdf'?<Loader2 size={15} className={css.spin} aria-hidden="true"/>:<FileDown size={15} aria-hidden="true"/>}{busy==='pdf'?'Creating PDF…':'Download PDF'}
        </button>
      </div>
    </div>
    {themes&&<div id="pg-themes" className={css.themePanel}>
      <ThemePicker value={deck.template} pro={pro} measure={measure} onPick={pickTheme} label="Theme"/>
      <p className={ui.small}>Changing the theme keeps all your text.</p>
    </div>}
    {error&&<p className={ui.error} role="alert">{error}</p>}

    <div className={css.workspace}>
      <ol ref={thumbs} className={css.thumbs} aria-label="Slides">
        {deck.slides.map((s,i)=><li key={s.id} className={css.thumbItem+(dropAt===i&&dragFrom!==null&&dragFrom!==i?' '+css.dropTarget:'')+(dragFrom===i?' '+css.dragging:'')}
          draggable onDragStart={e=>{setDragFrom(i);e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(i));}}
          onDragOver={onDragOver(i)} onDrop={onDrop(i)} onDragEnd={()=>{setDragFrom(null);setDropAt(null);}}>
          <button type="button" className={css.thumb} aria-current={i===index?'true':undefined} onClick={()=>onSelect(i)} aria-label={`Slide ${i+1}: ${s.title.trim()||'Untitled'}`}>
            <span className={css.thumbNum} aria-hidden="true">{i+1}</span>
            <span className={css.thumbFrame}><SlideView slide={s} template={template} measure={measure}/></span>
          </button>
        </li>)}
      </ol>

      <div className={css.main}>
        <div className={css.slideActions} role="group" aria-label="Slide actions">
          <MenuButton label="Add slide" icon={<Plus size={15} aria-hidden="true"/>}>
            {close=><>{SLIDE_KINDS.map(k=>{
              const locked=!pro&&!FREE_KINDS.includes(k.kind);
              return <button key={k.kind} type="button" data-menu-item className={css.menuItem} aria-label={locked?k.label+' (Pro)':undefined} onClick={()=>{close();add(k.kind);}}>{k.label}{locked&&<ProBadge/>}</button>;
            })}</>}
          </MenuButton>
          <button type="button" className={'btn btn-outline '+ui.buttonSmall} onClick={duplicate}><Copy size={15} aria-hidden="true"/>Duplicate</button>
          <button type="button" className={'btn btn-outline '+ui.buttonSmall} onClick={()=>move(index,index-1)} disabled={index===0} aria-label="Move slide earlier"><ArrowUp size={15} aria-hidden="true"/><span className={css.wideOnly}>Move up</span></button>
          <button type="button" className={'btn btn-outline '+ui.buttonSmall} onClick={()=>move(index,index+1)} disabled={index===deck.slides.length-1} aria-label="Move slide later"><ArrowDown size={15} aria-hidden="true"/><span className={css.wideOnly}>Move down</span></button>
          <MenuButton label="Layout" icon={<LayoutTemplate size={15} aria-hidden="true"/>}>
            {close=><>{SLIDE_KINDS.map(k=><button key={k.kind} type="button" data-menu-item className={css.menuItem} aria-pressed={slide.kind===k.kind} aria-label={pro?undefined:k.label+' (Pro)'} onClick={()=>{close();relayout(k.kind);}}>{k.label}{!pro&&<ProBadge/>}</button>)}</>}
          </MenuButton>
          <button type="button" className={'btn btn-outline '+ui.buttonSmall+' '+css.danger} onClick={remove} disabled={deck.slides.length<=1}><Trash2 size={15} aria-hidden="true"/>Delete</button>
        </div>

        <div className={css.canvas}>
          <EditableSlide key={slide.id} slide={slide} template={template} measure={measure} onEdit={edit} label={`Slide ${index+1} of ${deck.slides.length}, editing`}/>
        </div>
        <div className={css.status}>
          <span>Slide {index+1} of {deck.slides.length}</span>
          <span aria-live="polite">{saved==='saved'?'Saved in this browser':saved==='failed'?'Not saved: this browser’s storage is full or blocked':''}</span>
        </div>
        {overflow&&<p className={ui.notice} role="status">Some text does not fit on this slide, even at the smallest size. Shorten it, or split it across two slides.</p>}
        {removed&&<p className={css.toast} role="status">Slide {removed.index+1} deleted. <button type="button" className={css.inlineLink} onClick={restore}>Undo</button><button type="button" className={css.toastClose} onClick={()=>setRemoved(null)} aria-label="Dismiss"><X size={14} aria-hidden="true"/></button></p>}
        {message&&<p className={ui.success} role="status">{message}</p>}
        {warning&&<p className={ui.notice} role="status">{warning} <button type="button" className={css.inlineLink} onClick={()=>setWarning(null)}>Dismiss</button></p>}

        <details className={css.notes} open={notesOpen} onToggle={e=>setNotesOpen((e.currentTarget as HTMLDetailsElement).open)}>
          <summary>Speaker notes</summary>
          <textarea className={ui.textarea} rows={4} value={slide.notes} maxLength={TEXT_LIMITS.notes} aria-label={`Speaker notes for slide ${index+1}`} placeholder="Notes for you while presenting. They are saved in the PPTX file."
            onChange={e=>commit(updateSlide(deck,index,{notes:e.target.value}),slide.id+':notes')}/>
        </details>
      </div>
    </div>

    {showing&&<Slideshow slides={deck.slides} template={template} measure={measure} start={index} onClose={i=>{setShowing(false);onSelect(i);}}/>}
  </section>;
}
