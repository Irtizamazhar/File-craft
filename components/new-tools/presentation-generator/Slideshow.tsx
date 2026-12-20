'use client';
/** Full-screen slideshow: arrows, Space, Page Up/Down, Home/End, a click or a swipe move between slides; Esc ends. */
import {useCallback,useEffect,useRef,useState} from 'react';
import {ChevronLeft,ChevronRight,X} from 'lucide-react';
import type {Slide} from '@/lib/new-tools/presentation-generator/generator';
import type {Template} from '@/lib/new-tools/presentation-generator/templates';
import type {Measure} from '@/lib/new-tools/presentation-generator/layout';
import {SlideView} from './SlideView';
import css from './presentation-generator.module.css';

export default function Slideshow({slides,template,measure,start,onClose}:{slides:Slide[];template:Template;measure:Measure;start:number;onClose:(index:number)=>void}){
  const [index,setIndex]=useState(Math.min(start,slides.length-1));
  const stage=useRef<HTMLDivElement>(null);
  const touch=useRef<number|null>(null);
  const indexRef=useRef(index);indexRef.current=index;
  const closeRef=useRef(onClose);closeRef.current=onClose;
  const go=useCallback((to:number)=>setIndex(Math.max(0,Math.min(slides.length-1,to))),[slides.length]);
  const close=useCallback(()=>{
    if(document.fullscreenElement)void document.exitFullscreen().catch(()=>undefined);
    closeRef.current(indexRef.current);
  },[]);

  useEffect(()=>{
    const el=stage.current;
    el?.focus();
    if(el?.requestFullscreen)void el.requestFullscreen().catch(()=>undefined);
    const left=()=>{if(!document.fullscreenElement&&stage.current?.dataset.full==='1')closeRef.current(indexRef.current);};
    const onChange=()=>{if(document.fullscreenElement&&stage.current)stage.current.dataset.full='1';left();};
    document.addEventListener('fullscreenchange',onChange);
    const overflow=document.body.style.overflow;document.body.style.overflow='hidden';
    return ()=>{document.removeEventListener('fullscreenchange',onChange);document.body.style.overflow=overflow;};
  },[]);

  return <div ref={stage} className={css.show} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Slideshow"
    onKeyDown={e=>{
      if((e.key===' '||e.key==='Enter')&&(e.target as HTMLElement).closest('button'))return;
      if(e.key==='Escape'){e.preventDefault();close();}
      else if(['ArrowRight','ArrowDown','PageDown',' ','Enter'].includes(e.key)){e.preventDefault();go(index+1);}
      else if(['ArrowLeft','ArrowUp','PageUp','Backspace'].includes(e.key)){e.preventDefault();go(index-1);}
      else if(e.key==='Home'){e.preventDefault();go(0);}
      else if(e.key==='End'){e.preventDefault();go(slides.length-1);}
    }}
    onTouchStart={e=>{touch.current=e.touches[0]?.clientX??null;}}
    onTouchEnd={e=>{const x=touch.current,end=e.changedTouches[0]?.clientX;touch.current=null;if(x===null||end===undefined||Math.abs(end-x)<40)return;go(index+(end<x?1:-1));}}>
    <div className={css.showSlide} onClick={()=>go(index+1)}>
      <div className={css.showFrame}><SlideView slide={slides[index]} template={template} measure={measure}/></div>
    </div>
    <div className={css.showBar}>
      <button type="button" onClick={()=>go(index-1)} disabled={index===0} aria-label="Previous slide"><ChevronLeft size={22} aria-hidden="true"/></button>
      <span aria-live="polite">{index+1} / {slides.length}</span>
      <button type="button" onClick={()=>go(index+1)} disabled={index===slides.length-1} aria-label="Next slide"><ChevronRight size={22} aria-hidden="true"/></button>
      <button type="button" onClick={close} aria-label="End slideshow (Esc)"><X size={20} aria-hidden="true"/></button>
    </div>
  </div>;
}
