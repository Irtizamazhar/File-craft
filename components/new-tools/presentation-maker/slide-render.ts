'use client';
import {SLIDE_H,SLIDE_W,slideModel,type Deck,type Element,type Slide} from '@/lib/new-tools/presentation-maker';

const images=new Map<string,Promise<HTMLImageElement>>();
function loadImage(data:string){
  let promise=images.get(data);
  if(!promise){
    promise=(async()=>{const image=new Image();image.src=data;await image.decode();return image})();
    promise.catch(()=>images.delete(data));
    images.set(data,promise);
    if(images.size>60)images.delete(images.keys().next().value!);
  }
  return promise;
}
const cssFont=(font:string)=>`"${font}", ${/Georgia|Times/.test(font)?'serif':'sans-serif'}`;

/** Draws one slide on a canvas (1920 × 1080 by default) from the same layout model as the preview and the PPTX. */
export async function renderSlide(slide:Slide,deck:Deck,width=1920){
  const height=Math.round(width*SLIDE_H/SLIDE_W),inch=width/SLIDE_W,pt=width/960;
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const c=canvas.getContext('2d');
  if(!c)throw Error('Your browser could not create the slide image.');
  const model=slideModel(slide,deck);
  c.fillStyle='#'+model.background;c.fillRect(0,0,width,height);
  for(const el of model.elements){
    const x=el.x*inch,y=el.y*inch,w=el.w*inch,h=el.h*inch;
    if(el.kind==='rect'){c.fillStyle='#'+el.fill;c.fillRect(x,y,w,h);continue}
    if(el.kind==='image'){
      try{
        const image=await loadImage(el.data);
        const r=el.fit==='cover'?Math.max(w/image.naturalWidth,h/image.naturalHeight):Math.min(w/image.naturalWidth,h/image.naturalHeight);
        const iw=image.naturalWidth*r,ih=image.naturalHeight*r;
        c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.drawImage(image,x+(w-iw)/2,y+(h-ih)/2,iw,ih);c.restore();
      }catch{/* an unreadable image is left out */}
      continue;
    }
    drawText(c,el,x,y,w,h,pt);
  }
  return canvas;
}

function drawText(c:CanvasRenderingContext2D,el:Extract<Element,{kind:'text'}>,x:number,y:number,w:number,h:number,pt:number){
  const inset=6*pt;
  type Line={text:string;x:number;size:number;bullet:boolean;gap:number};
  const lines:Line[]=[];
  for(const p of el.paras){
    const size=(p.level?Math.max(12,el.size-2*p.level):el.size)*pt;
    const indent=p.bullet?(p.level*0.45*72*pt+size*0.9):0;
    c.font=`${el.italic?'italic ':''}${el.bold?'bold ':''}${size}px ${cssFont(el.font)}`;
    const max=w-2*inset-indent;
    let current='',first=true;
    for(const word of p.text.split(/\s+/).filter(Boolean)){
      const next=current?current+' '+word:word;
      if(c.measureText(next).width<=max||!current){current=next;continue}
      lines.push({text:current,x:indent,size,bullet:p.bullet&&first,gap:0});first=false;current=word;
    }
    lines.push({text:current,x:indent,size,bullet:p.bullet&&first,gap:p.bullet?6*pt:0});
  }
  const lineHeight=(l:Line)=>l.size*1.2+l.gap;
  const total=lines.reduce((sum,l)=>sum+lineHeight(l),0);
  let top=el.valign==='middle'?y+(h-total)/2:el.valign==='bottom'?y+h-inset-total:y+inset;
  c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
  c.fillStyle='#'+el.color;c.textBaseline='alphabetic';
  for(const l of lines){
    c.font=`${el.italic?'italic ':''}${el.bold?'bold ':''}${l.size}px ${cssFont(el.font)}`;
    const width=c.measureText(l.text).width;
    const left=el.align==='center'?x+(w-width)/2:el.align==='right'?x+w-inset-width:x+inset+l.x;
    const base=top+l.size*0.95;
    if(l.bullet)c.fillText('•',x+inset+l.x-l.size*0.75,base);
    c.fillText(l.text,left,base);
    top+=lineHeight(l);
  }
  c.restore();
}

/** PDF with one page per slide (960 × 540 pt), each slide embedded as a high-resolution JPEG image. */
export async function buildPdf(deck:Deck,onProgress?:(done:number)=>void){
  const {PDFDocument}=await import('pdf-lib');
  const doc=await PDFDocument.create();
  doc.setTitle(deck.title||'Presentation');doc.setCreator('Editgoo Presentation Maker');doc.setProducer('Editgoo');
  for(let i=0;i<deck.slides.length;i++){
    const canvas=await renderSlide(deck.slides[i],deck);
    const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Your browser could not create the slide image.')),'image/jpeg',0.92));
    const image=await doc.embedJpg(new Uint8Array(await blob.arrayBuffer()));
    const page=doc.addPage([960,540]);
    page.drawImage(image,{x:0,y:0,width:960,height:540});
    onProgress?.(i+1);
  }
  return doc.save();
}
