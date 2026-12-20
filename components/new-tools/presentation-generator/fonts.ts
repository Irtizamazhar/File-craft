'use client';
/**
 * Fonts for the Presentation Generator preview: the bundled metric-compatible fonts (Liberation Sans for Arial,
 * Carlito for Calibri, Caladea for Cambria, Gelasio for Georgia) are loaded only for the template in use, and text is
 * measured on a canvas with kerning off, the way PowerPoint and the PDF place the same characters.
 */
import {useEffect,useState} from 'react';
import {FONTS,templateFonts,type FontKey,type Template} from '@/lib/new-tools/presentation-generator/templates';
import {approxMeasure,type Measure} from '@/lib/new-tools/presentation-generator/layout';

const loaded=new Map<string,Promise<boolean>>();

function loadFace(font:FontKey,bold:boolean):Promise<boolean>{
  const url=bold?FONTS[font].bold:FONTS[font].regular;
  let job=loaded.get(url);
  if(!job){
    job=(async()=>{
      if(typeof FontFace==='undefined'||!document.fonts)return false;
      const face=new FontFace(FONTS[font].family,`url(${url})`,{weight:bold?'700':'400',style:'normal'});
      await face.load();
      document.fonts.add(face);
      return true;
    })().catch(()=>{loaded.delete(url);return false;});
    loaded.set(url,job);
  }
  return job;
}

/** Loads the fonts a template uses; resolves to false if any could not be loaded (system fonts stand in). */
export async function loadTemplateFonts(template:Template){
  const results=await Promise.all(templateFonts(template).map(f=>loadFace(f.font,f.bold)));
  return results.every(Boolean);
}

/** Text width in points, measured at 100 px and scaled, cached per font and string. */
export function createMeasure():Measure{
  const ctx=document.createElement('canvas').getContext('2d');
  if(!ctx)return approxMeasure;
  try{(ctx as CanvasRenderingContext2D&{fontKerning?:string}).fontKerning='none';}catch{/* older browsers measure with kerning */}
  const cache=new Map<string,number>();
  return (text,font,bold,size)=>{
    const key=(bold?'b':'r')+font+'\u0000'+text;
    let width=cache.get(key);
    if(width===undefined){
      ctx.font=`${bold?700:400} 100px ${FONTS[font].stack}`;
      width=ctx.measureText(text).width;
      if(cache.size>50_000)cache.clear();
      cache.set(key,width);
    }
    return width*size/100;
  };
}

export async function fetchFontBytes(url:string){
  const res=await fetch(url);
  if(!res.ok)throw Error('font '+res.status);
  return res.arrayBuffer();
}

/**
 * A measure for the template: the approximate one during server rendering and the first client render (so hydration
 * matches), a canvas measure after mounting, and a fresh one once the template's fonts have loaded.
 */
export function useMeasure(template:Template|null){
  const [measure,setMeasure]=useState<Measure>(()=>approxMeasure);
  useEffect(()=>{
    setMeasure(()=>createMeasure());
    if(!template)return;
    let live=true;
    void loadTemplateFonts(template).then(()=>{if(live)setMeasure(()=>createMeasure());});
    return ()=>{live=false;};
  },[template]);
  return measure;
}
