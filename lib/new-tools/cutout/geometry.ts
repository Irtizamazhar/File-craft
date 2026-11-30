/**
 * Pure geometry and pixel helpers for the cutout tools (E-commerce Product Photo Maker, Photo to Sticker Maker) and the
 * AI Object Remover's mask handling. No DOM access: everything works on typed arrays, so it is unit tested in Node
 * (tests/new-tools-batch5b.test.mjs).
 */
export type Box={x:number;y:number;w:number;h:number};

/** Value used for "far away" in the distance transform (finite, so the parabola maths never produces NaN). */
const FAR=1e20;

function edt1d(f:Float32Array,n:number,out:Float32Array,v:Int32Array,z:Float32Array){
  let k=0;v[0]=0;z[0]=-FAR;z[1]=FAR;
  for(let q=1;q<n;q++){
    let s=((f[q]+q*q)-(f[v[k]]+v[k]*v[k]))/(2*q-2*v[k]);
    while(k>0&&s<=z[k]){k--;s=((f[q]+q*q)-(f[v[k]]+v[k]*v[k]))/(2*q-2*v[k])}
    k++;v[k]=q;z[k]=s;z[k+1]=FAR;
  }
  k=0;
  for(let q=0;q<n;q++){while(z[k+1]<q)k++;const d=q-v[k];out[q]=d*d+f[v[k]]}
}

/**
 * Exact squared Euclidean distance from every pixel to the nearest pixel where `inside` is non-zero
 * (Felzenszwalb & Huttenlocher, linear time). Pixels inside get 0. With no inside pixel at all, every value is ≥ FAR.
 */
export function squaredDistanceField(inside:Uint8Array,width:number,height:number){
  if(inside.length!==width*height)throw Error('The mask size does not match the image.');
  const out=new Float32Array(width*height);
  const n=Math.max(width,height);
  const f=new Float32Array(n),d=new Float32Array(n),v=new Int32Array(n),z=new Float32Array(n+1);
  for(let x=0;x<width;x++){
    for(let y=0;y<height;y++)f[y]=inside[y*width+x]?0:FAR;
    edt1d(f,height,d,v,z);
    for(let y=0;y<height;y++)out[y*width+x]=d[y];
  }
  for(let y=0;y<height;y++){
    const row=y*width;
    for(let x=0;x<width;x++)f[x]=out[row+x];
    edt1d(f,width,d,v,z);
    for(let x=0;x<width;x++)out[row+x]=d[x];
  }
  return out;
}

/** 1 where alpha ≥ threshold, else 0. */
export function solidMask(alpha:ArrayLike<number>,threshold=128){
  const out=new Uint8Array(alpha.length);
  for(let i=0;i<alpha.length;i++)out[i]=alpha[i]>=threshold?1:0;
  return out;
}

/**
 * Anti-aliased band of `thickness` pixels around (and under) the solid pixels: 255 within the band, fading to 0 over
 * one pixel at its outer edge. Used for the sticker outline.
 */
export function outlineAlpha(solid:Uint8Array,width:number,height:number,thickness:number){
  const field=squaredDistanceField(solid,width,height);
  const out=new Uint8ClampedArray(width*height);
  const t=Math.max(0,thickness);
  for(let i=0;i<out.length;i++){
    const coverage=t+.5-Math.sqrt(field[i]);
    out[i]=coverage>=1?255:coverage<=0?0:Math.round(coverage*255);
  }
  return out;
}

/** Smallest box containing every pixel with alpha > threshold, or null when the image has no such pixel. */
export function contentBounds(alpha:ArrayLike<number>,width:number,height:number,threshold=8):Box|null{
  let minX=width,minY=height,maxX=-1,maxY=-1;
  for(let y=0;y<height;y++){
    const row=y*width;
    for(let x=0;x<width;x++){
      if(alpha[row+x]>threshold){if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y}
    }
  }
  return maxX<0?null:{x:minX,y:minY,w:maxX-minX+1,h:maxY-minY+1};
}

/** Grows a box by `pad` pixels on every side, clamped to the image. */
export function expandBox(box:Box,pad:number,width:number,height:number):Box{
  const x=Math.max(0,box.x-pad),y=Math.max(0,box.y-pad);
  return {x,y,w:Math.min(width,box.x+box.w+pad)-x,h:Math.min(height,box.y+box.h+pad)-y};
}

/** Copies a box out of an interleaved pixel array with `channels` values per pixel. */
export function cropChannels<T extends Uint8ClampedArray|Uint8Array>(data:T,width:number,box:Box,channels:number):T{
  const out=new (data.constructor as {new(length:number):T})(box.w*box.h*channels);
  for(let y=0;y<box.h;y++){
    const from=((box.y+y)*width+box.x)*channels;
    out.set(data.subarray(from,from+box.w*channels),y*box.w*channels);
  }
  return out;
}

/** Size to process an image at: unchanged when it fits, otherwise scaled down to the pixel budget and longest side. */
export function workingSize(width:number,height:number,maxPixels:number,maxSide:number){
  if(!(width>0&&height>0))throw Error('The image has no pixels.');
  const scale=Math.min(1,Math.sqrt(maxPixels/(width*height)),maxSide/Math.max(width,height));
  return {width:Math.max(1,Math.floor(width*scale)),height:Math.max(1,Math.floor(height*scale)),scale};
}

/** Detects JPG, PNG and WebP from the first bytes of a file (the extension alone is not trusted). */
export function sniffImage(bytes:Uint8Array):'image/jpeg'|'image/png'|'image/webp'|null{
  if(bytes.length>=3&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff)return 'image/jpeg';
  if(bytes.length>=8&&bytes[0]===0x89&&bytes[1]===0x50&&bytes[2]===0x4e&&bytes[3]===0x47&&bytes[4]===0x0d&&bytes[5]===0x0a&&bytes[6]===0x1a&&bytes[7]===0x0a)return 'image/png';
  if(bytes.length>=12&&String.fromCharCode(...bytes.subarray(0,4))==='RIFF'&&String.fromCharCode(...bytes.subarray(8,12))==='WEBP')return 'image/webp';
  return null;
}

/* ---------------- product photos ---------------- */

export type ProductPreset={id:string;label:string;width:number;height:number};
/** Commonly requested listing and social sizes. No marketplace rule is implied. */
export const PRODUCT_PRESETS:readonly ProductPreset[]=[
  {id:'square-2000',label:'Square 2000 × 2000',width:2000,height:2000},
  {id:'square-1600',label:'Square 1600 × 1600',width:1600,height:1600},
  {id:'square-1080',label:'Square 1080 × 1080 (social)',width:1080,height:1080},
  {id:'portrait-1080',label:'Portrait 4:5, 1080 × 1350',width:1080,height:1350},
  {id:'landscape-1920',label:'Landscape 16:9, 1920 × 1080',width:1920,height:1080}
];
export const CUSTOM_MIN=100,CUSTOM_MAX=4000;

/** Error message for a custom output size, or '' when it is valid. */
export function customSizeError(width:number,height:number){
  if(!Number.isInteger(width)||!Number.isInteger(height))return 'Enter whole numbers for the width and height.';
  if(width<CUSTOM_MIN||height<CUSTOM_MIN||width>CUSTOM_MAX||height>CUSTOM_MAX)return `Width and height must be between ${CUSTOM_MIN} and ${CUSTOM_MAX} pixels.`;
  return '';
}

export type Alignment='center'|'bottom';
/**
 * Where the trimmed product goes on the output canvas. The product is scaled (up or down) so that its longer side
 * relative to the frame fills `fill` (0.3–0.98) of the width or height, whichever limits first. Bottom alignment keeps
 * `bottomMargin` (fraction of the height) between the product and the lower edge.
 */
export function placeProduct(canvasW:number,canvasH:number,objectW:number,objectH:number,fill:number,align:Alignment,bottomMargin=.06):Box{
  const f=Math.min(.98,Math.max(.3,fill));
  const maxH=align==='bottom'?Math.min(canvasH*f,canvasH*(1-bottomMargin)-canvasH*(1-f)/2):canvasH*f;
  const scale=Math.min(canvasW*f/objectW,Math.max(1,maxH)/objectH);
  const w=Math.max(1,Math.round(objectW*scale)),h=Math.max(1,Math.round(objectH*scale));
  const x=Math.round((canvasW-w)/2);
  const y=align==='bottom'?Math.round(canvasH*(1-bottomMargin)-h):Math.round((canvasH-h)/2);
  return {x,y,w,h};
}

/** Soft elliptical shadow on the "floor" under the product. intensity 0–1. */
export function contactShadow(box:Box,intensity:number){
  const i=Math.min(1,Math.max(0,intensity));
  return {cx:box.x+box.w/2,cy:box.y+box.h-Math.max(1,box.h*.01),rx:Math.max(4,box.w*.46),ry:Math.max(3,box.h*.045),alpha:.55*i};
}

/** Canvas shadow settings for a soft drop shadow below and behind the product. */
export function dropShadow(box:Box,intensity:number){
  const i=Math.min(1,Math.max(0,intensity));
  const size=Math.max(box.w,box.h);
  return {blur:Math.max(2,Math.round(size*.045)),offsetX:0,offsetY:Math.max(1,Math.round(size*.022)),alpha:.42*i};
}

/** Mirror image under the product, fading out over `depth` of its height. */
export function reflectionBox(box:Box,intensity:number){
  const i=Math.min(1,Math.max(0,intensity));
  return {x:box.x,y:box.y+box.h,w:box.w,h:Math.round(box.h*.35),alpha:.32*i};
}

/* ---------------- stickers ---------------- */

export type StickerShape='diecut'|'circle'|'rounded';
export type StickerOptions={shape:StickerShape;thicknessPct:number;paddingPct:number;shadow:boolean};
/**
 * Layout of a sticker made from a trimmed subject of size w×h: outline thickness and padding in pixels (percentages
 * of the subject's longer side), the canvas size and where the subject sits on it. A shadow adds room below and right.
 */
export function stickerGeometry(w:number,h:number,options:StickerOptions){
  const long=Math.max(w,h);
  const thickness=Math.round(long*Math.min(12,Math.max(0,options.thicknessPct))/100);
  const padding=Math.round(long*Math.min(15,Math.max(0,options.paddingPct))/100);
  const shadow=options.shadow?Math.max(4,Math.round(long*.035)):0;
  let inner:{w:number;h:number};
  if(options.shape==='diecut')inner={w:w+2*thickness,h:h+2*thickness};
  else{
    // Badge shapes: the subject sits inside a square (rounded or circular) that also holds the padding and the rim.
    const side=options.shape==='circle'?Math.ceil(Math.hypot(w,h)*.92)+2*thickness:long+2*thickness;
    inner={w:side,h:side};
  }
  const canvasW=inner.w+2*padding+shadow,canvasH=inner.h+2*padding+shadow;
  return {
    thickness,padding,shadow,canvasW,canvasH,
    shape:{x:padding,y:padding,w:inner.w,h:inner.h},
    subject:{x:padding+Math.round((inner.w-w)/2),y:padding+Math.round((inner.h-h)/2),w,h}
  };
}

/** Contain-fit of a w×h image inside target size with an empty margin on every side. */
export function fitInside(w:number,h:number,targetW:number,targetH:number,margin=0):Box&{scale:number}{
  const scale=Math.min((targetW-2*margin)/w,(targetH-2*margin)/h);
  const fw=Math.max(1,Math.round(w*scale)),fh=Math.max(1,Math.round(h*scale));
  return {x:Math.round((targetW-fw)/2),y:Math.round((targetH-fh)/2),w:fw,h:fh,scale};
}

/** Human-readable size: 950 B, 12.3 KB, 4.1 MB. */
export function formatSize(bytes:number){
  return bytes<1024?bytes+' B':bytes<1048576?(bytes/1024).toFixed(1)+' KB':(bytes/1048576).toFixed(1)+' MB';
}
