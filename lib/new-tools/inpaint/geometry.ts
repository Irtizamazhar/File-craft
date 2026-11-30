/**
 * Mask and pixel conversion helpers for the AI Object Remover (MI-GAN inpainting). Pure functions, unit tested in Node.
 *
 * The MI-GAN "pipeline v2" ONNX model (inputs `image` uint8 [1,3,H,W] RGB and `mask` uint8 [1,1,H,W], output `result`
 * uint8 [1,3,H,W]) accepts any image size and crops/resizes around the hole internally. Its mask convention was
 * verified by inference: **0 marks the area to fill, 255 the pixels to keep**. Pixels outside the hole come back
 * unchanged; compositeResult() still copies them from the original so nothing outside the selection can change.
 */
import {contentBounds,expandBox,squaredDistanceField,type Box} from '../cutout/geometry';

/** 1 where the painted overlay's alpha reaches the threshold (anti-aliased brush edges count from 25 % coverage). */
export function holeFromOverlay(rgba:Uint8ClampedArray,threshold=64){
  const out=new Uint8Array(rgba.length/4);
  for(let i=0;i<out.length;i++)out[i]=rgba[i*4+3]>=threshold?1:0;
  return out;
}

/** Bounding box of the hole, or null when nothing is selected. */
export function holeBounds(hole:Uint8Array,width:number,height:number):Box|null{
  return contentBounds(hole,width,height,0);
}

/**
 * Grows the hole by `radius` pixels (round brush), so the fill also covers the soft edge and shadow of the removed
 * object. Only the hole's bounding box (plus the radius) is processed, so large images stay fast.
 */
export function dilateHole(hole:Uint8Array,width:number,height:number,radius:number){
  const r=Math.max(0,Math.round(radius));
  const bounds=holeBounds(hole,width,height);
  if(!bounds||!r)return hole.slice();
  const box=expandBox(bounds,r,width,height);
  const local=new Uint8Array(box.w*box.h);
  for(let y=0;y<box.h;y++)for(let x=0;x<box.w;x++)local[y*box.w+x]=hole[(box.y+y)*width+box.x+x];
  const field=squaredDistanceField(local,box.w,box.h);
  const out=hole.slice(),limit=r*r;
  for(let y=0;y<box.h;y++)for(let x=0;x<box.w;x++)if(field[y*box.w+x]<=limit)out[(box.y+y)*width+box.x+x]=1;
  return out;
}

/** Share of the image covered by the hole (0–1). */
export function holeCoverage(hole:Uint8Array){
  let n=0;for(let i=0;i<hole.length;i++)n+=hole[i];
  return hole.length?n/hole.length:0;
}

/** Default extra margin around the painted area: about 0.3 % of the shorter side, at least 3 px. */
export function defaultExpansion(width:number,height:number){
  return Math.max(3,Math.round(Math.min(width,height)*.003));
}

/** RGBA (interleaved) → RGB planes, the model's NCHW layout. */
export function toPlanarRgb(rgba:Uint8ClampedArray,width:number,height:number){
  const n=width*height;
  if(rgba.length!==n*4)throw Error('The image data has the wrong size.');
  const out=new Uint8Array(n*3);
  for(let i=0;i<n;i++){out[i]=rgba[i*4];out[n+i]=rgba[i*4+1];out[2*n+i]=rgba[i*4+2]}
  return out;
}

/** Hole (1 = fill) → model mask (0 = fill, 255 = keep). */
export function modelMask(hole:Uint8Array){
  const out=new Uint8Array(hole.length);
  for(let i=0;i<hole.length;i++)out[i]=hole[i]?0:255;
  return out;
}

/**
 * New RGBA image: the model's pixels inside the hole, the original pixels everywhere else. Alpha is kept from the
 * original, except that filled pixels become fully opaque.
 */
export function compositeResult(original:Uint8ClampedArray,planar:Uint8Array,hole:Uint8Array,width:number,height:number){
  const n=width*height;
  if(original.length!==n*4||planar.length!==n*3||hole.length!==n)throw Error('The inpainting result has the wrong size.');
  const out=new Uint8ClampedArray(original);
  for(let i=0;i<n;i++){
    if(!hole[i])continue;
    out[i*4]=planar[i];out[i*4+1]=planar[n+i];out[i*4+2]=planar[2*n+i];out[i*4+3]=255;
  }
  return out;
}
