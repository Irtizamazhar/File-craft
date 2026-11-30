'use client';
import {brushMask} from '@/lib/advanced/mask-editor';
import type {Subject} from './subject';

export type BrushMode='erase'|'restore';
export type Point={x:number;y:number};

/**
 * Paints the subject's mask from `from` to `to` (subject pixel coordinates) with a round brush: erase hides pixels,
 * restore brings them back. Steps along the line so fast pointer moves leave no gaps.
 */
export function brushStroke(subject:Subject,from:Point|null,to:Point,radius:number,mode:BrushMode){
  const start=from??to;
  const steps=Math.max(1,Math.ceil(Math.hypot(to.x-start.x,to.y-start.y)/Math.max(1,radius/3)));
  for(let i=1;i<=steps;i++){
    brushMask(subject.alpha,subject.width,subject.height,start.x+(to.x-start.x)*i/steps,start.y+(to.y-start.y)*i/steps,radius,.85,mode==='erase'?0:255);
  }
}

/** Pointer position in the canvas's own pixel coordinates. */
export function canvasPoint(event:{clientX:number;clientY:number;currentTarget:HTMLCanvasElement}){
  const rect=event.currentTarget.getBoundingClientRect();
  return {x:(event.clientX-rect.left)*event.currentTarget.width/rect.width,y:(event.clientY-rect.top)*event.currentTarget.height/rect.height,scale:event.currentTarget.width/rect.width};
}
