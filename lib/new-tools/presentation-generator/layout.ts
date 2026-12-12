/**
 * Text fitting for the Presentation Generator. Each text box gets the largest font size (between the template's max
 * and min) at which its text fits, with lines broken the way a browser or PowerPoint breaks them. The preview, the
 * PPTX and the PDF all use the result, so the three look the same. Measuring is injected: the browser measures with
 * the bundled fonts on a canvas, tests use a simple width table.
 */
import {FONTS,type BoxRole,type BoxSpec,type FontKey,type Shape,type Template} from './templates';
import type {Slide} from './generator';

export type Measure=(text:string,font:FontKey,bold:boolean,size:number)=>number;
export type Para={text:string;lines:string[]};
export type TextLayout=BoxSpec&{size:number;indent:number;gap:number;paras:Para[];height:number;overflow:boolean};
export type SlideLayout={bg:string;shapes:Shape[];texts:TextLayout[];overflow:boolean};

export const BULLET_CHAR='•';
/** Bullets hang at the box edge and the text starts 1em in; 0.45em of space follows each bullet point. */
export const BULLET_INDENT_EM=1;
export const PARA_GAP_EM=.45;

/** The text of one box of a slide, one entry per paragraph. */
export function boxText(slide:Slide,role:BoxRole):string[]{
  switch(role){
    case 'title':return [slide.title];
    case 'subtitle':return [slide.subtitle];
    case 'body':return slide.bullets;
    case 'head0':return [slide.columns[0].heading];
    case 'body0':return slide.columns[0].bullets;
    case 'head1':return [slide.columns[1].heading];
    case 'body1':return slide.columns[1].bullets;
  }
}

/** Greedy word wrap; a word wider than the line is split between characters. */
export function wrapText(text:string,width:number,measure:(s:string)=>number):string[]{
  const words=text.split(/\s+/).filter(Boolean);
  if(!words.length)return [''];
  const lines:string[]=[];let line='';
  for(const word of words){
    const next=line?line+' '+word:word;
    if(measure(next)<=width){line=next;continue;}
    if(line)lines.push(line);
    if(measure(word)<=width){line=word;continue;}
    let part='';
    for(const ch of word){
      if(part&&measure(part+ch)>width){lines.push(part);part=ch;}else part+=ch;
    }
    line=part;
  }
  lines.push(line);
  return lines;
}

function layAt(spec:BoxSpec,paras:string[],size:number,measure:Measure):TextLayout{
  const indent=spec.bullets?size*BULLET_INDENT_EM:0,gap=spec.bullets?size*PARA_GAP_EM:0;
  const laid=paras.map(text=>({text,lines:wrapText(text,spec.w-indent,s=>measure(s,spec.font,spec.bold,size))}));
  const lines=laid.reduce((n,p)=>n+p.lines.length,0);
  const height=lines*size*spec.lh+gap*Math.max(0,laid.length-1);
  return {...spec,size,indent,gap,paras:laid,height,overflow:height>spec.h+.01};
}

/** The largest whole point size from max down to min at which the text fits; at min it may still overflow. */
export function fitBox(spec:BoxSpec,paras:string[],measure:Measure):TextLayout{
  const smallest=layAt(spec,paras,spec.min,measure);
  if(smallest.overflow)return smallest;
  let lo=spec.min,hi=spec.max,best=smallest;
  while(lo<hi){
    const mid=Math.ceil((lo+hi)/2),r=layAt(spec,paras,mid,measure);
    if(r.overflow)hi=mid-1;else{lo=mid;best=r;}
  }
  return best;
}

/**
 * Lays out a slide. Exports leave out empty text; the editor keeps it (keepEmpty) so every box has a size for its
 * placeholder. The two columns of a two-column slide share one size, so both sides match.
 */
export function layoutSlide(slide:Slide,template:Template,measure:Measure,keepEmpty=false):SlideLayout{
  const design=template.design(slide.kind);
  const texts:TextLayout[]=[];
  for(const spec of design.boxes){
    let paras=boxText(slide,spec.role).map(t=>t.replace(/\s+/g,' ').trim());
    if(!keepEmpty)paras=paras.filter(Boolean);
    else if(!paras.length)paras=[''];
    if(paras.length)texts.push(fitBox(spec,paras,measure));
  }
  for(const [a,b] of [['head0','head1'],['body0','body1']] as const){
    const i=texts.findIndex(t=>t.role===a),j=texts.findIndex(t=>t.role===b);
    if(i<0||j<0||texts[i].size===texts[j].size)continue;
    const size=Math.min(texts[i].size,texts[j].size);
    for(const k of [i,j])texts[k]=layAt(texts[k],texts[k].paras.map(p=>p.text),size,measure);
  }
  return {bg:design.bg,shapes:design.shapes,texts,overflow:texts.some(t=>t.overflow)};
}

export type PlacedLine={text:string;top:number;baseline:number;bullet:boolean};
/**
 * Where each line sits, in slide points: the top of its line box and its baseline. Matches CSS line boxes (the
 * leading is split above and below the font's ascent and descent), which is how the preview draws the same text.
 */
export function placeLines(t:TextLayout):PlacedLine[]{
  const lineHeight=t.size*t.lh,f=FONTS[t.font];
  const offset=(lineHeight-(f.asc+f.desc)*t.size)/2+f.asc*t.size;
  let y=t.valign==='top'?t.y:t.valign==='middle'?t.y+(t.h-t.height)/2:t.y+t.h-t.height;
  const out:PlacedLine[]=[];
  t.paras.forEach((p,i)=>{
    if(i>0)y+=t.gap;
    p.lines.forEach((line,j)=>{out.push({text:line,top:y,baseline:y+offset,bullet:t.bullets&&j===0});y+=lineHeight;});
  });
  return out;
}

/** Rough widths per character, for tests and for places without a canvas. */
export function approxMeasure(text:string,font:FontKey,bold:boolean,size:number){
  const base=font==='calibri'?.49:font==='georgia'?.56:.53;
  let units=0;
  for(const ch of text)units+=ch===' '?.28:/[il.,'’!|:;]/.test(ch)?.28:/[mwMW@]/.test(ch)?.85:/[A-Z]/.test(ch)?.68:base;
  return units*size*(bold?1.06:1);
}
