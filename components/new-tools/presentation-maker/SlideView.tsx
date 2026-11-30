'use client';
/* eslint-disable @next/next/no-img-element -- slide images are local data URLs, which next/image cannot optimise. */
import {memo} from 'react';
import {SLIDE_H,SLIDE_W,slideModel,type Deck,type Slide} from '@/lib/new-tools/presentation-maker';
import local from './presentation-maker.module.css';

const pct=(v:number,of:number)=>`${(v/of)*100}%`;
const family=(font:string)=>`"${font}", ${/Georgia|Times/.test(font)?'serif':'sans-serif'}`;

/** HTML rendering of a slide from the shared layout model. Font sizes scale with the slide width (container units). */
export const SlideView=memo(function SlideView({slide,deck,label}:{slide:Slide;deck:Pick<Deck,'theme'|'accent'>;label?:string}){
  const model=slideModel(slide,deck);
  return <div className={local.slide} style={{background:'#'+model.background}} role={label?'img':undefined} aria-label={label} aria-hidden={label?undefined:true}>
    {model.elements.map((el,i)=>{
      const box={left:pct(el.x,SLIDE_W),top:pct(el.y,SLIDE_H),width:pct(el.w,SLIDE_W),height:pct(el.h,SLIDE_H)};
      if(el.kind==='rect')return <div key={i} className={local.el} style={{...box,background:'#'+el.fill}}/>;
      if(el.kind==='image')return <img key={i} className={local.el} style={{...box,objectFit:el.fit}} src={el.data} alt=""/>;
      return <div key={i} className={local.el+' '+local.text} style={{...box,color:'#'+el.color,fontFamily:family(el.font),fontWeight:el.bold?700:400,fontStyle:el.italic?'italic':'normal',textAlign:el.align,
        justifyContent:el.valign==='middle'?'center':el.valign==='bottom'?'flex-end':'flex-start',fontSize:`${el.size/9.6}cqw`}}>
        {el.paras.map((p,j)=><p key={j} className={p.bullet?local.bullet:undefined} style={{fontSize:p.level?`${Math.max(12,el.size-2*p.level)/9.6}cqw`:undefined,marginLeft:p.bullet?`${(p.level*0.45*72+el.size*0.9)/9.6}cqw`:undefined,marginBottom:p.bullet?`${6/9.6}cqw`:0}}>{p.text}</p>)}
      </div>;
    })}
  </div>;
});
