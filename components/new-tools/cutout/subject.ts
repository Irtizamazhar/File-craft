'use client';
import {contentBounds,cropChannels,expandBox,type Box} from '@/lib/new-tools/cutout/geometry';
import {createCanvas} from '@/components/everyday-tools/client-utils';
import type {Cutout} from './useSegmentation';

/**
 * A cut-out subject, cropped to the area around it so several photos fit in memory:
 * - rgba: colours from the model's colour-decontaminated foreground, with the photo's own alpha.
 * - alpha: the editable cutout mask (cleanup brush), base: the model's mask for "Reset edits".
 * - bounds: the box around the visible subject inside this crop (recomputed after edits).
 */
export type Subject={width:number;height:number;rgba:Uint8ClampedArray;alpha:Uint8ClampedArray;base:Uint8ClampedArray;bounds:Box};

/** Crops the cutout to the subject plus a margin (so the restore brush can bring back missed parts nearby). */
export function makeSubject(image:ImageData,cut:Cutout,maxSide=Infinity):Subject{
  const {width,height}=image;
  const found=contentBounds(cut.alpha,width,height,12);
  if(!found)throw Error('No subject was found in this photo.');
  const box=expandBox(found,Math.round(Math.max(width,height)*.04),width,height);
  const colours=new Uint8ClampedArray(cut.foreground);
  for(let i=0;i<width*height;i++)colours[i*4+3]=image.data[i*4+3];
  let rgba:Uint8ClampedArray=cropChannels(colours,width,box,4),alpha:Uint8ClampedArray=cropChannels(cut.alpha,width,box,1),w=box.w,h=box.h;
  const scale=Math.min(1,maxSide/Math.max(w,h));
  if(scale<1){
    const sw=Math.max(1,Math.round(w*scale)),sh=Math.max(1,Math.round(h*scale));
    rgba=resample(rgba,w,h,sw,sh);
    const mask=new Uint8ClampedArray(w*h*4);for(let i=0;i<w*h;i++){mask[i*4]=mask[i*4+1]=mask[i*4+2]=255;mask[i*4+3]=alpha[i]}
    const scaled=resample(mask,w,h,sw,sh);alpha=new Uint8ClampedArray(sw*sh);for(let i=0;i<alpha.length;i++)alpha[i]=scaled[i*4+3];
    w=sw;h=sh;
  }
  return {width:w,height:h,rgba,alpha,base:alpha.slice(),bounds:contentBounds(alpha,w,h,12)??{x:0,y:0,w,h}};
}

function resample(rgba:Uint8ClampedArray,w:number,h:number,tw:number,th:number){
  const from=createCanvas(w,h);from.context.putImageData(new ImageData(rgba,w,h),0,0);
  const to=createCanvas(tw,th);to.context.imageSmoothingQuality='high';to.context.drawImage(from.canvas,0,0,tw,th);
  return to.context.getImageData(0,0,tw,th).data;
}

/** Recomputes the visible bounds after the mask was edited. Keeps the old bounds if everything was erased. */
export function refreshBounds(subject:Subject){
  subject.bounds=contentBounds(subject.alpha,subject.width,subject.height,12)??subject.bounds;
}

/** The subject with its mask applied, cropped to `box` (default: its visible bounds). */
export function subjectCanvas(subject:Subject,box:Box=subject.bounds){
  const {canvas,context}=createCanvas(box.w,box.h);
  const out=context.createImageData(box.w,box.h);
  for(let y=0;y<box.h;y++)for(let x=0;x<box.w;x++){
    const s=(box.y+y)*subject.width+box.x+x,d=y*box.w+x;
    out.data[d*4]=subject.rgba[s*4];out.data[d*4+1]=subject.rgba[s*4+1];out.data[d*4+2]=subject.rgba[s*4+2];
    out.data[d*4+3]=Math.round(subject.rgba[s*4+3]*subject.alpha[s]/255);
  }
  context.putImageData(out,0,0);
  return canvas;
}
