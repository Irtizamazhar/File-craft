/**
 * PPTX export of the Presentation Generator with PptxGenJS (MIT), loaded only when the user exports. Every slide is
 * built from the same layout as the preview: real, editable text boxes in PowerPoint-safe fonts at the fitted sizes,
 * native bullets, the template's shapes and the speaker notes, on a 16:9 widescreen slide.
 */
import type {Deck} from './deck';
import {layoutSlide,type Measure} from './layout';
import {FONTS,templateById,type Shape} from './templates';

type PptxSlide={background?:{color:string};addShape:(shape:unknown,opts:Record<string,unknown>)=>void;addText:(text:unknown,opts:Record<string,unknown>)=>void;addNotes:(notes:string)=>void};
type Pptx={layout:string;title:string;subject:string;author:string;company:string;theme?:{headFontFace?:string;bodyFontFace?:string};ShapeType?:Record<string,unknown>;shapes?:Record<string,unknown>;addSlide:()=>PptxSlide;write:(o:{outputType:'blob'})=>Promise<unknown>};
type PptxConstructor=new()=>Pptx;

const inches=(pt:number)=>Math.round(pt/72*10000)/10000;
const round=(n:number)=>Math.round(n*100)/100;

function addShape(pptx:Pptx,slide:PptxSlide,shape:Shape){
  const types=pptx.ShapeType??pptx.shapes??{};
  if(shape.t==='line'){
    slide.addShape(types.line??'line',{x:inches(Math.min(shape.x1,shape.x2)),y:inches(Math.min(shape.y1,shape.y2)),w:inches(Math.abs(shape.x2-shape.x1)),h:inches(Math.abs(shape.y2-shape.y1)),line:{color:shape.color,width:shape.sw}});
    return;
  }
  const opts:Record<string,unknown>={x:inches(shape.x),y:inches(shape.y),w:inches(shape.w),h:inches(shape.h)};
  if(shape.fill)opts.fill=shape.opacity!==undefined&&shape.opacity<1?{color:shape.fill,transparency:Math.round((1-shape.opacity)*100)}:{color:shape.fill};
  if(shape.t==='rect'&&shape.stroke)opts.line={color:shape.stroke,width:shape.sw??1};
  slide.addShape(shape.t==='rect'?types.rect??'rect':types.ellipse??'ellipse',opts);
}

export async function buildPptx(deck:Deck,measure:Measure):Promise<Blob>{
  const mod=await import('pptxgenjs') as unknown as {default?:PptxConstructor};
  const Pptx=(mod.default??mod) as PptxConstructor;
  const pptx=new Pptx();
  pptx.layout='LAYOUT_WIDE';
  pptx.title=deck.input.topic.trim()||'Presentation';
  pptx.subject='Presentation';
  pptx.author='Editgoo Presentation Generator';
  pptx.company='';
  const template=templateById(deck.template);
  // The template's fonts as the theme fonts: text the user adds in PowerPoint (and paragraph marks) use them too.
  pptx.theme={headFontFace:FONTS[template.heading].name,bodyFontFace:FONTS[template.body].name};
  for(const slide of deck.slides){
    const layout=layoutSlide(slide,template,measure);
    const s=pptx.addSlide();
    s.background={color:layout.bg};
    for(const shape of layout.shapes)addShape(pptx,s,shape);
    for(const box of layout.texts){
      const run={fontFace:FONTS[box.font].name,fontSize:box.size,bold:box.bold,color:box.color,lineSpacing:round(box.size*box.lh)};
      const paragraphs=box.paras.map((p,i)=>({text:p.text,options:{...run,breakLine:i<box.paras.length-1,...(box.bullets?{bullet:{indent:round(box.indent)},paraSpaceAfter:round(box.gap)}:{})}}));
      s.addText(paragraphs,{x:inches(box.x),y:inches(box.y),w:inches(box.w),h:inches(box.h),margin:0,align:box.align,valign:box.valign,wrap:true,...run});
    }
    if(slide.notes.trim())s.addNotes(slide.notes.trim());
  }
  const out=await pptx.write({outputType:'blob'});
  return out instanceof Blob?out:new Blob([out as BlobPart],{type:'application/vnd.openxmlformats-officedocument.presentationml.presentation'});
}
