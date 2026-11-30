'use client';
import {fitInside,outlineAlpha,stickerGeometry,type Box,type StickerOptions} from '@/lib/new-tools/cutout/geometry';
import {createCanvas} from '@/components/everyday-tools/client-utils';
import {subjectCanvas,type Subject} from '@/components/new-tools/cutout/subject';

export type StickerSettings=StickerOptions&{color:string};

/** Outline masks are slow to compute on big subjects, so the last one is kept until the mask or thickness changes. */
export type OutlineCache={key:string;alpha:Uint8ClampedArray|null};

function hexToRgb(hex:string){
  const m=/^#?([0-9a-f]{6})$/i.exec(hex);
  const n=m?parseInt(m[1],16):0xffffff;
  return [(n>>16)&255,(n>>8)&255,n&255];
}

/** Path of a badge shape (circle or rounded square) inset by `inset` pixels. */
function shapePath(context:CanvasRenderingContext2D,shape:Box,kind:'circle'|'rounded',inset:number){
  const x=shape.x+inset,y=shape.y+inset,w=shape.w-2*inset,h=shape.h-2*inset;
  context.beginPath();
  if(kind==='circle')context.arc(x+w/2,y+h/2,Math.max(0,Math.min(w,h)/2),0,Math.PI*2);
  else context.roundRect(x,y,Math.max(0,w),Math.max(0,h),Math.max(0,Math.min(w,h)*.18-inset*.5));
}

/**
 * Draws the sticker at its natural size (the trimmed subject plus outline, padding and shadow) on a transparent
 * canvas. `mask` is a counter that changes whenever the cutout mask was edited, for the outline cache.
 */
export function renderSticker(subject:Subject,settings:StickerSettings,cache:OutlineCache,mask:number){
  const b=subject.bounds;
  const g=stickerGeometry(b.w,b.h,settings);
  const {canvas,context}=createCanvas(g.canvasW,g.canvasH);
  const body=subjectCanvas(subject);
  const shadow=(on:boolean)=>{
    if(on&&settings.shadow){context.shadowColor='rgba(0,0,0,0.32)';context.shadowBlur=g.shadow;context.shadowOffsetX=g.shadow*.35;context.shadowOffsetY=g.shadow*.5}
    else{context.shadowColor='transparent';context.shadowBlur=0;context.shadowOffsetX=0;context.shadowOffsetY=0}
  };
  if(settings.shape==='diecut'){
    if(g.thickness>0){
      const ow=g.shape.w,oh=g.shape.h,key=`${mask}|${g.thickness}|${b.x},${b.y},${b.w},${b.h}`;
      if(cache.key!==key||!cache.alpha){
        // Solid subject pixels inside a frame that leaves room for the outline on every side.
        const solid=new Uint8Array(ow*oh);
        const pixels=body.getContext('2d')!.getImageData(0,0,b.w,b.h).data;
        for(let y=0;y<b.h;y++)for(let x=0;x<b.w;x++)if(pixels[(y*b.w+x)*4+3]>=110)solid[(y+g.thickness)*ow+x+g.thickness]=1;
        cache.key=key;cache.alpha=outlineAlpha(solid,ow,oh,g.thickness);
      }
      const [r,gr,bl]=hexToRgb(settings.color);
      const ring=createCanvas(ow,oh);
      const data=ring.context.createImageData(ow,oh);
      for(let i=0;i<ow*oh;i++){data.data[i*4]=r;data.data[i*4+1]=gr;data.data[i*4+2]=bl;data.data[i*4+3]=cache.alpha![i]}
      ring.context.putImageData(data,0,0);
      shadow(true);context.drawImage(ring.canvas,g.shape.x,g.shape.y);shadow(false);
      context.drawImage(body,g.subject.x,g.subject.y);
    }else{
      shadow(true);context.drawImage(body,g.subject.x,g.subject.y);shadow(false);
    }
    return canvas;
  }
  // Badge: a filled circle or rounded square in the outline colour, with the subject clipped to the inner shape.
  shadow(true);
  context.fillStyle=settings.color;
  shapePath(context,g.shape,settings.shape,0);context.fill();
  shadow(false);
  context.save();
  shapePath(context,g.shape,settings.shape,g.thickness);context.clip();
  context.drawImage(body,g.subject.x,g.subject.y);
  context.restore();
  return canvas;
}

/** The sticker scaled to fit a square canvas (e.g. 512 × 512) with a transparent margin. */
export function fitSquare(sticker:HTMLCanvasElement,size:number,margin:number){
  const box=fitInside(sticker.width,sticker.height,size,size,margin);
  const {canvas,context}=createCanvas(size,size);
  context.imageSmoothingQuality='high';
  context.drawImage(sticker,box.x,box.y,box.w,box.h);
  return canvas;
}

/** Encodes WebP, lowering the quality step by step until the file fits `maxBytes` (or the lowest step is reached). */
export async function webpUnder(canvas:HTMLCanvasElement,maxBytes:number){
  let last:Blob|null=null,used=0;
  for(const quality of [.92,.85,.78,.7,.6,.5,.4,.3]){
    const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/webp',quality));
    if(!blob||blob.type!=='image/webp')throw Error('This browser cannot save WebP images. Download the PNG instead.');
    last=blob;used=quality;
    if(blob.size<=maxBytes)break;
  }
  return {blob:last!,quality:used,fits:last!.size<=maxBytes};
}
