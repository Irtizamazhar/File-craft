'use client';
/**
 * Slide rendering for the Presentation Generator. Shapes are an SVG in slide points; text boxes are positioned in
 * percent with sizes in cqw (container width), so one layout scales from a thumbnail to full screen. SlideView draws
 * the fitted lines exactly as the PDF does; EditableSlide puts textareas in the same boxes for inline editing.
 */
import {forwardRef,memo,useCallback,useEffect,useImperativeHandle,useLayoutEffect,useMemo,useRef,useState,type CSSProperties,type KeyboardEvent,type TextareaHTMLAttributes} from 'react';
import {FONTS,SLIDE_H,SLIDE_W,type BoxRole,type Template} from '@/lib/new-tools/presentation-generator/templates';
import {BULLET_CHAR,BULLET_INDENT_EM,PARA_GAP_EM,layoutSlide,type Measure,type SlideLayout,type TextLayout} from '@/lib/new-tools/presentation-generator/layout';
import type {Column,Slide} from '@/lib/new-tools/presentation-generator/generator';
import {TEXT_LIMITS} from '@/lib/new-tools/presentation-generator/deck';
import css from './presentation-generator.module.css';

const pct=(value:number,of:number)=>`${(value/of*100).toFixed(4)}%`;
const hex=(color:string)=>'#'+color;

function Decor({layout}:{layout:SlideLayout}){
  return <svg className={css.decor} viewBox={`0 0 ${SLIDE_W} ${SLIDE_H}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
    {layout.shapes.map((s,i)=>s.t==='line'
      ?<line key={i} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke={hex(s.color)} strokeWidth={s.sw}/>
      :s.t==='ellipse'
        ?<ellipse key={i} cx={s.x+s.w/2} cy={s.y+s.h/2} rx={s.w/2} ry={s.h/2} fill={hex(s.fill)} fillOpacity={s.opacity??1}/>
        :<rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} fill={s.fill?hex(s.fill):'none'} fillOpacity={s.opacity??1} stroke={s.stroke?hex(s.stroke):undefined} strokeWidth={s.stroke?s.sw??1:undefined}/>)}
  </svg>;
}

function boxStyle(t:TextLayout):CSSProperties{
  return {left:pct(t.x,SLIDE_W),top:pct(t.y,SLIDE_H),width:pct(t.w,SLIDE_W),height:pct(t.h,SLIDE_H),
    justifyContent:t.valign==='top'?'flex-start':t.valign==='middle'?'center':'flex-end',textAlign:t.align,
    fontFamily:FONTS[t.font].stack,fontWeight:t.bold?700:400,color:hex(t.color),fontSize:`${(t.size/SLIDE_W*100).toFixed(4)}cqw`,lineHeight:t.lh};
}
const paraStyle=(t:TextLayout,last:boolean):CSSProperties=>({paddingLeft:t.bullets?BULLET_INDENT_EM+'em':undefined,marginBottom:t.bullets&&!last?PARA_GAP_EM+'em':undefined});

/** A slide as it is exported: fitted lines, nothing editable. */
export const SlideView=memo(function SlideView({slide,template,measure}:{slide:Slide;template:Template;measure:Measure}){
  const layout=useMemo(()=>layoutSlide(slide,template,measure),[slide,template,measure]);
  return <div className={css.slide} style={{background:hex(layout.bg)}}>
    <Decor layout={layout}/>
    {layout.texts.map(t=><div key={t.role} className={css.box} style={boxStyle(t)}>
      {t.paras.map((p,i)=><div key={i} className={css.para} style={paraStyle(t,i===t.paras.length-1)}>
        {t.bullets&&<span className={css.bullet} aria-hidden="true">{BULLET_CHAR}</span>}
        {p.lines.map((line,j)=><span key={j} className={css.line}>{line||' '}</span>)}
      </div>)}
    </div>)}
  </div>;
});

type AutoProps=Omit<TextareaHTMLAttributes<HTMLTextAreaElement>,'value'>&{value:string;size:number};
/** A one-row textarea that grows with its text and re-measures when the slide is resized. */
const AutoTextarea=forwardRef<HTMLTextAreaElement,AutoProps>(function AutoTextarea({value,size,className,...rest},ref){
  const inner=useRef<HTMLTextAreaElement>(null);
  useImperativeHandle(ref,()=>inner.current as HTMLTextAreaElement);
  const fit=useCallback(()=>{const el=inner.current;if(!el)return;el.style.height='0px';el.style.height=el.scrollHeight+'px';},[]);
  useLayoutEffect(fit,[value,size,fit]);
  useEffect(()=>{
    const el=inner.current;
    if(!el||typeof ResizeObserver==='undefined')return;
    let width=el.clientWidth;
    const observer=new ResizeObserver(()=>{if(el.clientWidth!==width){width=el.clientWidth;fit();}});
    observer.observe(el);
    return ()=>observer.disconnect();
  },[fit]);
  return <textarea ref={inner} rows={1} value={value} spellCheck className={css.field+(className?' '+className:'')} {...rest}/>;
});

export type EditPatch=Partial<Pick<Slide,'title'|'subtitle'|'bullets'|'columns'>>;
type FocusTarget={role:BoxRole;index:number;caret:number};
const ROLE_LABEL:Record<BoxRole,string>={title:'Slide title',subtitle:'Subtitle',body:'Bullet point',head0:'Left column heading',body0:'Left column point',head1:'Right column heading',body1:'Right column point'};
const PLACEHOLDER:Record<BoxRole,string>={title:'Add a title',subtitle:'Add a subtitle',body:'Add a point',head0:'Add a heading',body0:'Add a point',head1:'Add a heading',body1:'Add a point'};
const oneLine=(text:string)=>text.replace(/[\r\n\t]+/g,' ');

function textOf(slide:Slide,role:BoxRole):string|string[]{
  switch(role){
    case 'title':return slide.title;
    case 'subtitle':return slide.subtitle;
    case 'head0':return slide.columns[0].heading;
    case 'head1':return slide.columns[1].heading;
    case 'body':return slide.bullets;
    case 'body0':return slide.columns[0].bullets;
    case 'body1':return slide.columns[1].bullets;
  }
}
function patchFor(slide:Slide,role:BoxRole,value:string|string[]):EditPatch{
  if(role==='title'||role==='subtitle')return {[role]:value as string};
  if(role==='body')return {bullets:value as string[]};
  const i=role.endsWith('0')?0:1;
  const columns=[...slide.columns] as [Column,Column];
  columns[i]=role.startsWith('head')?{...columns[i],heading:value as string}:{...columns[i],bullets:value as string[]};
  return {columns};
}

/**
 * The slide being edited: every text box is a textarea at the same place and size as in the export. Enter adds a
 * bullet point (or moves on from a title), Backspace at the start joins a point with the one before, pasted lines
 * become separate points.
 */
export function EditableSlide({slide,template,measure,onEdit,label}:{slide:Slide;template:Template;measure:Measure;onEdit:(patch:EditPatch,field:string)=>void;label:string}){
  const layout=useMemo(()=>layoutSlide(slide,template,measure,true),[slide,template,measure]);
  const refs=useRef(new Map<string,HTMLTextAreaElement>());
  const [focus,setFocus]=useState<FocusTarget|null>(null);
  useLayoutEffect(()=>{
    if(!focus)return;
    const el=refs.current.get(focus.role+':'+focus.index);
    if(el){el.focus();el.setSelectionRange(focus.caret,focus.caret);}
    setFocus(null);
  },[focus]);
  const order=layout.texts.map(t=>t.role);
  const nextField=(role:BoxRole)=>{const next=order[order.indexOf(role)+1];if(next)setFocus({role:next,index:0,caret:0});};
  const register=(key:string)=>(el:HTMLTextAreaElement|null)=>{if(el)refs.current.set(key,el);else refs.current.delete(key);};

  const field=(t:TextLayout)=>{
    const value=textOf(slide,t.role) as string;
    const max=t.role==='title'?TEXT_LIMITS.title:t.role==='subtitle'?TEXT_LIMITS.subtitle:TEXT_LIMITS.heading;
    return <AutoTextarea ref={register(t.role+':0')} value={value} size={t.size} maxLength={max} aria-label={ROLE_LABEL[t.role]} placeholder={PLACEHOLDER[t.role]}
      onChange={e=>onEdit(patchFor(slide,t.role,oneLine(e.target.value)),slide.id+':'+t.role)}
      onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();nextField(t.role);}}}/>;
  };

  const bullets=(t:TextLayout)=>{
    const items=textOf(slide,t.role) as string[];
    const list=items.length?items:[''];
    const save=(next:string[],caretAt?:FocusTarget)=>{onEdit(patchFor(slide,t.role,next),slide.id+':'+t.role);if(caretAt)setFocus(caretAt);};
    const change=(i:number,raw:string)=>{
      const parts=raw.split(/\r?\n/).map(oneLine);
      const next=[...list];next.splice(i,1,...parts);
      const capped=next.slice(0,TEXT_LIMITS.bullets);
      save(capped,parts.length>1?{role:t.role,index:Math.min(i+parts.length-1,capped.length-1),caret:parts[parts.length-1].length}:undefined);
    };
    const keyDown=(i:number)=>(e:KeyboardEvent<HTMLTextAreaElement>)=>{
      const el=e.currentTarget,start=el.selectionStart,end=el.selectionEnd;
      if(e.key==='Enter'&&!e.shiftKey){
        e.preventDefault();
        if(list.length>=TEXT_LIMITS.bullets)return;
        const next=[...list];next.splice(i,1,list[i].slice(0,start),list[i].slice(end));
        save(next,{role:t.role,index:i+1,caret:0});
      }else if(e.key==='Backspace'&&start===0&&end===0&&list.length>1){
        e.preventDefault();
        if(i===0){if(!list[0])save(list.slice(1),{role:t.role,index:0,caret:0});return;}
        const caret=list[i-1].length,next=[...list];next.splice(i-1,2,list[i-1]+list[i]);
        save(next,{role:t.role,index:i-1,caret});
      }else if(e.key==='ArrowUp'&&start===0&&end===0&&i>0){
        e.preventDefault();setFocus({role:t.role,index:i-1,caret:list[i-1].length});
      }else if(e.key==='ArrowDown'&&start===list[i].length&&i<list.length-1){
        e.preventDefault();setFocus({role:t.role,index:i+1,caret:0});
      }
    };
    return list.map((text,i)=><div key={i} className={css.para} style={paraStyle(t,i===list.length-1)}>
      <span className={css.bullet} aria-hidden="true">{BULLET_CHAR}</span>
      <AutoTextarea ref={register(t.role+':'+i)} value={text} size={t.size} maxLength={TEXT_LIMITS.bullet} aria-label={`${ROLE_LABEL[t.role]} ${i+1} of ${list.length}`} placeholder={PLACEHOLDER[t.role]}
        onChange={e=>change(i,e.target.value)} onKeyDown={keyDown(i)}/>
    </div>);
  };

  return <div className={css.slide+' '+css.editing} style={{background:hex(layout.bg)}} role="group" aria-label={label}>
    <Decor layout={layout}/>
    {layout.texts.map(t=><div key={t.role} className={css.box} style={boxStyle(t)}>{t.bullets?bullets(t):field(t)}</div>)}
  </div>;
}

/** True when some text of the slide does not fit its box even at the smallest size. */
export function useOverflow(slide:Slide,template:Template,measure:Measure){
  return useMemo(()=>layoutSlide(slide,template,measure).overflow,[slide,template,measure]);
}
