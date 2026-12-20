/**
 * PDF export of the Presentation Generator with pdf-lib and @pdf-lib/fontkit (both MIT), loaded only when the user
 * exports. One 16:9 page (960×540 pt) per slide, drawn from the same layout as the preview: the template's shapes and
 * real, selectable text in the bundled fonts (embedded as subsets), line for line as the preview breaks it.
 */
import type {Deck} from './deck';
import {BULLET_CHAR,layoutSlide,placeLines,type Measure} from './layout';
import {FONTS,SLIDE_H,SLIDE_W,templateById,type FontKey,type Shape} from './templates';
import {padGlyphRecords} from '@/lib/word-pdf/ttf';

type Fontkit=typeof import('@pdf-lib/fontkit');
type PdfLib=typeof import('pdf-lib');
type Page=import('pdf-lib').PDFPage;

function colorOf(lib:PdfLib,hex:string){
  const n=parseInt(hex.replace('#',''),16);
  return lib.rgb((n>>16&255)/255,(n>>8&255)/255,(n&255)/255);
}

function drawShape(lib:PdfLib,page:Page,shape:Shape){
  if(shape.t==='line'){
    page.drawLine({start:{x:shape.x1,y:SLIDE_H-shape.y1},end:{x:shape.x2,y:SLIDE_H-shape.y2},thickness:shape.sw,color:colorOf(lib,shape.color)});
    return;
  }
  if(shape.t==='ellipse'){
    page.drawEllipse({x:shape.x+shape.w/2,y:SLIDE_H-shape.y-shape.h/2,xScale:shape.w/2,yScale:shape.h/2,color:colorOf(lib,shape.fill),opacity:shape.opacity??1});
    return;
  }
  page.drawRectangle({x:shape.x,y:SLIDE_H-shape.y-shape.h,width:shape.w,height:shape.h,
    ...(shape.fill?{color:colorOf(lib,shape.fill),opacity:shape.opacity??1}:{}),
    ...(shape.stroke?{borderColor:colorOf(lib,shape.stroke),borderWidth:shape.sw??1}:{})});
}

/**
 * fetchFont returns a font file's bytes (from the browser cache after the preview loaded it). `missing` lists the
 * characters the bundled fonts do not have (for example Urdu or Chinese letters): pdf-lib draws them as empty boxes.
 */
export async function buildPdf(deck:Deck,measure:Measure,fetchFont:(url:string)=>Promise<ArrayBuffer>):Promise<{blob:Blob;missing:string[]}>{
  const [lib,fontkitModule]=await Promise.all([import('pdf-lib'),import('@pdf-lib/fontkit')]);
  const fontkit=((fontkitModule as unknown as {default?:Fontkit}).default??fontkitModule) as Fontkit;
  const pdf=await lib.PDFDocument.create();
  pdf.registerFontkit(fontkit as Parameters<typeof pdf.registerFontkit>[0]);
  pdf.setTitle(deck.input.topic.trim()||'Presentation');
  pdf.setCreator('Editgoo Presentation Generator');
  pdf.setProducer('Editgoo');
  const template=templateById(deck.template);
  const embedded=new Map<string,Promise<Awaited<ReturnType<typeof pdf.embedFont>>>>();
  const charsets=new Map<object,Set<number>>();
  const missing=new Set<string>();
  const check=(font:Awaited<ReturnType<typeof pdf.embedFont>>,text:string)=>{
    let set=charsets.get(font);
    if(!set){set=new Set(font.getCharacterSet());charsets.set(font,set);}
    for(const ch of text)if(ch.trim()&&!set.has(ch.codePointAt(0)!))missing.add(ch);
  };
  const fontFor=(font:FontKey,bold:boolean)=>{
    const url=bold?FONTS[font].bold:FONTS[font].regular;
    // padGlyphRecords: without it, the subsets of fonts like Carlito lose most of their glyphs (see ttf.ts).
    if(!embedded.has(url))embedded.set(url,fetchFont(url).then(bytes=>pdf.embedFont(padGlyphRecords(bytes),{subset:true})));
    return embedded.get(url)!;
  };
  for(const slide of deck.slides){
    const layout=layoutSlide(slide,template,measure);
    const page=pdf.addPage([SLIDE_W,SLIDE_H]);
    page.drawRectangle({x:0,y:0,width:SLIDE_W,height:SLIDE_H,color:colorOf(lib,layout.bg)});
    for(const shape of layout.shapes)drawShape(lib,page,shape);
    for(const box of layout.texts){
      const font=await fontFor(box.font,box.bold),color=colorOf(lib,box.color);
      for(const line of placeLines(box)){
        const y=SLIDE_H-line.baseline;
        if(line.bullet){check(font,BULLET_CHAR);page.drawText(BULLET_CHAR,{x:box.x,y,size:box.size,font,color});}
        if(!line.text)continue;
        check(font,line.text);
        const width=font.widthOfTextAtSize(line.text,box.size);
        const x=box.align==='center'?box.x+(box.w-width)/2:box.x+box.indent;
        page.drawText(line.text,{x,y,size:box.size,font,color});
      }
    }
  }
  return {blob:new Blob([await pdf.save() as BlobPart],{type:'application/pdf'}),missing:[...missing]};
}
