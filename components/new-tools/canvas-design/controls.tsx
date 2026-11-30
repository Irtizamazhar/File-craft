'use client';
import {useRef,type KeyboardEvent,type PointerEvent,type ReactNode} from 'react';
import {AlignCenter,AlignLeft,AlignRight,ArrowDown,ArrowUp,Copy,Trash2} from 'lucide-react';
import {toCanvasPoint} from '@/lib/new-tools/canvas-design/layout';
import {FONT_OPTIONS,type TextLayer} from './layers';
import tools from '@/components/everyday-tools/tools.module.css';
import styles from './design.module.css';

export function ColorField({label,value,onChange}:{label:string;value:string;onChange:(value:string)=>void}){
  return <label className={tools.field}><span>{label}</span>
    <span className={tools.color}><input type="color" value={value} aria-label={label} onChange={event=>onChange(event.target.value)}/><code>{value}</code></span>
  </label>;
}

export function RangeField({label,value,min,max,step=1,onChange,format}:{label:string;value:number;min:number;max:number;step?:number;onChange:(value:number)=>void;format?:(value:number)=>string}){
  return <label className={tools.field}><span>{label}</span>
    <span className={styles.rangeRow}>
      <input className={tools.range} type="range" min={min} max={max} step={step} value={value} aria-label={label} onChange={event=>onChange(Number(event.target.value))}/>
      <output>{format?format(value):Math.round(value)}</output>
    </span>
  </label>;
}

export function Toggle({label,checked,onChange}:{label:string;checked:boolean;onChange:(value:boolean)=>void}){
  return <label className={tools.check}><input type="checkbox" checked={checked} onChange={event=>onChange(event.target.checked)}/>{label}</label>;
}

export function Group({title,children,open=false}:{title:string;children:ReactNode;open?:boolean}){
  return <details className={styles.group} open={open}><summary>{title}</summary><div>{children}</div></details>;
}

const pct=(v:number)=>Math.round(v*100)+'%';

/** Every setting of one text layer. Sizes are in canvas pixels; `scale` sets sensible slider ranges for the canvas size. */
export function TextControls({layer,onChange,scale}:{layer:TextLayer;onChange:(patch:Partial<TextLayer>)=>void;scale:number}){
  const maxSize=Math.max(40,Math.round(scale*.5));
  return <div className={tools.stack}>
    <label className={tools.field}><span>Text</span>
      <textarea className={tools.textarea} style={{minHeight:84}} value={layer.text} maxLength={500} onChange={event=>onChange({text:event.target.value})}/>
    </label>
    <div className={styles.grid2}>
      <label className={tools.field}><span>Font</span>
        <select className={tools.select} value={layer.font} onChange={event=>onChange({font:event.target.value})}>
          {FONT_OPTIONS.map(font=><option key={font.label} value={font.css}>{font.label}</option>)}
        </select>
      </label>
      <ColorField label="Text colour" value={layer.color} onChange={color=>onChange({color})}/>
    </div>
    <RangeField label="Size" value={layer.size} min={8} max={maxSize} onChange={size=>onChange({size})} format={v=>Math.round(v)+' px'}/>
    <div className={styles.toolbar} role="group" aria-label="Style and alignment">
      <button type="button" className={tools.choice} aria-pressed={layer.bold} onClick={()=>onChange({bold:!layer.bold})}><strong>B</strong> Bold</button>
      <button type="button" className={tools.choice} aria-pressed={layer.italic} onClick={()=>onChange({italic:!layer.italic})}><em>I</em> Italic</button>
      <button type="button" className={styles.iconButton} aria-label="Align left" aria-pressed={layer.align==='left'} onClick={()=>onChange({align:'left'})} style={layer.align==='left'?{borderColor:'#e0374c',color:'#a3203a'}:undefined}><AlignLeft size={17}/></button>
      <button type="button" className={styles.iconButton} aria-label="Align centre" aria-pressed={layer.align==='center'} onClick={()=>onChange({align:'center'})} style={layer.align==='center'?{borderColor:'#e0374c',color:'#a3203a'}:undefined}><AlignCenter size={17}/></button>
      <button type="button" className={styles.iconButton} aria-label="Align right" aria-pressed={layer.align==='right'} onClick={()=>onChange({align:'right'})} style={layer.align==='right'?{borderColor:'#e0374c',color:'#a3203a'}:undefined}><AlignRight size={17}/></button>
    </div>
    <div className={styles.grid2}>
      <RangeField label="Line height" value={layer.lineHeight} min={.7} max={2.5} step={.05} onChange={lineHeight=>onChange({lineHeight})} format={v=>v.toFixed(2)}/>
      <RangeField label="Letter spacing" value={layer.letterSpacing} min={-Math.round(layer.size*.1)} max={Math.round(layer.size*.6)} onChange={letterSpacing=>onChange({letterSpacing})} format={v=>Math.round(v)+' px'}/>
      <RangeField label="Opacity" value={layer.opacity} min={.05} max={1} step={.05} onChange={opacity=>onChange({opacity})} format={pct}/>
      <RangeField label="Rotation" value={layer.rotation} min={-180} max={180} onChange={rotation=>onChange({rotation})} format={v=>Math.round(v)+'°'}/>
    </div>
    <Group title="Outline">
      <RangeField label="Outline width" value={layer.strokeWidth} min={0} max={Math.max(4,Math.round(layer.size*.25))} onChange={strokeWidth=>onChange({strokeWidth})} format={v=>Math.round(v)+' px'}/>
      <ColorField label="Outline colour" value={layer.strokeColor} onChange={strokeColor=>onChange({strokeColor})}/>
    </Group>
    <Group title="Shadow">
      <Toggle label="Drop shadow" checked={layer.shadow} onChange={shadow=>onChange({shadow})}/>
      <ColorField label="Shadow colour" value={layer.shadowColor} onChange={shadowColor=>onChange({shadowColor})}/>
      <div className={styles.grid2}>
        <RangeField label="Shadow blur" value={layer.shadowBlur} min={0} max={Math.max(10,Math.round(layer.size*.6))} onChange={shadowBlur=>onChange({shadowBlur})} format={v=>Math.round(v)+' px'}/>
        <RangeField label="Shadow offset" value={layer.shadowOffset} min={0} max={Math.max(10,Math.round(layer.size*.3))} onChange={shadowOffset=>onChange({shadowOffset})} format={v=>Math.round(v)+' px'}/>
      </div>
    </Group>
    <Group title="Background box">
      <Toggle label="Box behind the text" checked={layer.box} onChange={box=>onChange({box})}/>
      <ColorField label="Box colour" value={layer.boxColor} onChange={boxColor=>onChange({boxColor})}/>
      <div className={styles.grid2}>
        <RangeField label="Box opacity" value={layer.boxOpacity} min={.05} max={1} step={.05} onChange={boxOpacity=>onChange({boxOpacity})} format={pct}/>
        <RangeField label="Box padding" value={layer.boxPadding} min={0} max={Math.max(20,Math.round(layer.size))} onChange={boxPadding=>onChange({boxPadding})} format={v=>Math.round(v)+' px'}/>
        <RangeField label="Corner radius" value={layer.boxRadius} min={0} max={Math.max(20,Math.round(layer.size))} onChange={boxRadius=>onChange({boxRadius})} format={v=>Math.round(v)+' px'}/>
      </div>
    </Group>
  </div>;
}

/** Layer list, top-most first. "Up" brings a layer forward. */
export function LayerList({layers,selected,onSelect,onMove,onDuplicate,onDelete,label='Layers'}:{
  layers:{id:string;label:string}[];selected:string|null;onSelect:(id:string)=>void;onMove:(id:string,direction:1|-1)=>void;
  onDuplicate:(id:string)=>void;onDelete:(id:string)=>void;label?:string;
}){
  if(!layers.length)return <p className={styles.empty}>No layers yet.</p>;
  const ordered=[...layers].reverse();
  return <ul className={styles.layers} aria-label={label}>
    {ordered.map((layer,index)=><li key={layer.id} className={styles.layer} data-selected={layer.id===selected}>
      <button type="button" className={styles.layerName} aria-pressed={layer.id===selected} onClick={()=>onSelect(layer.id)}>{layer.label}</button>
      <button type="button" className={styles.iconButton} aria-label={`Bring “${layer.label}” forward`} disabled={index===0} onClick={()=>onMove(layer.id,1)}><ArrowUp size={16}/></button>
      <button type="button" className={styles.iconButton} aria-label={`Send “${layer.label}” backward`} disabled={index===ordered.length-1} onClick={()=>onMove(layer.id,-1)}><ArrowDown size={16}/></button>
      <button type="button" className={styles.iconButton} aria-label={`Duplicate “${layer.label}”`} onClick={()=>onDuplicate(layer.id)}><Copy size={16}/></button>
      <button type="button" className={styles.iconButton} aria-label={`Delete “${layer.label}”`} onClick={()=>onDelete(layer.id)}><Trash2 size={16}/></button>
    </li>)}
  </ul>;
}

/**
 * Pointer and keyboard handling for a canvas editor: press selects the top-most layer under the pointer and drags it
 * (mouse, pen or touch); arrow keys nudge the selection (Shift for ten steps); Delete removes it.
 */
export function useCanvasEditing({width,height,hit,select,move,remove,step}:{
  width:number;height:number;hit:(x:number,y:number)=>string|null;select:(id:string|null)=>void;
  move:(id:string,dx:number,dy:number)=>void;remove:()=>void;step:number;
}){
  const drag=useRef<{id:string;x:number;y:number;pointer:number}|null>(null);
  return {
    onPointerDown(event:PointerEvent<HTMLCanvasElement>){
      if(event.button!==0&&event.pointerType==='mouse')return;
      const canvas=event.currentTarget;
      const point=toCanvasPoint(event.clientX,event.clientY,canvas.getBoundingClientRect(),width,height);
      const id=hit(point.x,point.y);
      select(id);
      canvas.focus({preventScroll:true});
      if(!id)return;
      event.preventDefault();
      drag.current={id,x:point.x,y:point.y,pointer:event.pointerId};
      try{canvas.setPointerCapture(event.pointerId)}catch{/* capture is optional */}
    },
    onPointerMove(event:PointerEvent<HTMLCanvasElement>){
      const current=drag.current;
      if(!current||current.pointer!==event.pointerId)return;
      const point=toCanvasPoint(event.clientX,event.clientY,event.currentTarget.getBoundingClientRect(),width,height);
      move(current.id,point.x-current.x,point.y-current.y);
      current.x=point.x;current.y=point.y;
    },
    onPointerUp(event:PointerEvent<HTMLCanvasElement>){
      if(drag.current?.pointer===event.pointerId)drag.current=null;
    },
    onPointerCancel(){drag.current=null},
    onKeyDown(event:KeyboardEvent<HTMLCanvasElement>,selected:string|null){
      if(!selected)return;
      const amount=step*(event.shiftKey?10:1);
      const moves:Record<string,[number,number]>={ArrowLeft:[-amount,0],ArrowRight:[amount,0],ArrowUp:[0,-amount],ArrowDown:[0,amount]};
      if(moves[event.key]){event.preventDefault();move(selected,...moves[event.key]);return}
      if(event.key==='Delete'||event.key==='Backspace'){event.preventDefault();remove()}
    }
  };
}
