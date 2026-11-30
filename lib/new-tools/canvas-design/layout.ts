/**
 * Pure layout maths shared by Add Text to Image, YouTube Thumbnail Maker and Certificate Designer.
 * No DOM access: text widths come from an injected `measure` function, so everything here is unit tested
 * (tests/new-tools-batch2a.test.mjs). Drawing lives in components/new-tools/canvas-design/draw.ts.
 */
export type Align='left'|'center'|'right';
export type Measure=(text:string)=>number;

export const MAX_IMAGE_BYTES=25*1024*1024;
export const MAX_IMAGE_PIXELS=40_000_000;
export const IMAGE_TYPES=['image/jpeg','image/png','image/webp'] as const;

/** Splits text into lines on any newline style. An empty string is one empty line. */
export function splitLines(text:string){return text.replace(/\r\n?/g,'\n').split('\n')}

/** Width of one line, adding `letterSpacing` between characters (not after the last one). */
export function lineWidth(line:string,measure:Measure,letterSpacing=0){
  if(!letterSpacing)return measure(line);
  const chars=Array.from(line);
  if(!chars.length)return 0;
  return chars.reduce((sum,char)=>sum+measure(char),0)+letterSpacing*(chars.length-1);
}

export type LaidOutLine={text:string;width:number;x:number;y:number};
export type TextLayout={lines:LaidOutLine[];width:number;height:number;step:number};

/**
 * Lays out a text block centred on (0,0). Each line's `y` is its vertical centre (draw with textBaseline 'middle');
 * `x` is the anchor for the line's alignment: left edge, centre or right edge of the block.
 */
export function layoutText(text:string,size:number,lineHeight:number,align:Align,measure:Measure,letterSpacing=0):TextLayout{
  const lines=splitLines(text);
  const step=size*lineHeight;
  const widths=lines.map(line=>lineWidth(line,measure,letterSpacing));
  const width=Math.max(0,...widths);
  const height=lines.length*step;
  const x=align==='left'?-width/2:align==='right'?width/2:0;
  return {lines:lines.map((line,i)=>({text:line,width:widths[i],x,y:-height/2+step*(i+.5)})),width,height,step};
}

/** Start x of a line drawn character by character (letter spacing), for the given alignment anchor. */
export function lineStart(anchor:number,width:number,align:Align){return align==='left'?anchor:align==='right'?anchor-width:anchor-width/2}

/** Greedy word wrap. Paragraphs (newlines) are kept; a word wider than maxWidth is broken between characters. */
export function wrapText(text:string,maxWidth:number,measure:Measure){
  const out:string[]=[];
  for(const paragraph of splitLines(text)){
    const words=paragraph.split(/\s+/).filter(Boolean);
    if(!words.length){out.push('');continue}
    let line='';
    for(const word of words){
      const candidate=line?line+' '+word:word;
      if(measure(candidate)<=maxWidth){line=candidate;continue}
      if(line)out.push(line);
      if(measure(word)<=maxWidth){line=word;continue}
      let piece='';
      for(const char of Array.from(word)){
        if(piece&&measure(piece+char)>maxWidth){out.push(piece);piece=char}else piece+=char;
      }
      line=piece;
    }
    out.push(line);
  }
  return out;
}

/** Largest font size (from `size` down to `min`) at which every line fits maxWidth. */
export function fitFontSize(lines:string[],size:number,min:number,maxWidth:number,measureAt:(text:string,size:number)=>number){
  let current=size;
  while(current>min&&lines.some(line=>measureAt(line,current)>maxWidth))current=Math.max(min,current*.94);
  return current;
}

export type Box={cx:number;cy:number;halfW:number;halfH:number;rotation:number};

/** Point (px,py) in a box's own unrotated coordinates, relative to its centre. */
export function toLocal(px:number,py:number,cx:number,cy:number,rotationDeg:number){
  const r=-rotationDeg*Math.PI/180,dx=px-cx,dy=py-cy;
  return {x:dx*Math.cos(r)-dy*Math.sin(r),y:dx*Math.sin(r)+dy*Math.cos(r)};
}

/** True when a point lies inside a (rotated) box, with an optional tolerance in the same units. */
export function hitBox(px:number,py:number,box:Box,tolerance=0){
  const p=toLocal(px,py,box.cx,box.cy,box.rotation);
  return Math.abs(p.x)<=box.halfW+tolerance&&Math.abs(p.y)<=box.halfH+tolerance;
}

/** Index of the top-most box containing the point (the last in drawing order), or -1. */
export function topHit(px:number,py:number,boxes:Box[],tolerance=0){
  for(let i=boxes.length-1;i>=0;i--)if(hitBox(px,py,boxes[i],tolerance))return i;
  return -1;
}

/** Where an image of srcW×srcH lands inside dstW×dstH when it covers or fits (contain) the area, centred. */
export function fitRect(srcW:number,srcH:number,dstW:number,dstH:number,mode:'cover'|'contain'){
  const scale=mode==='cover'?Math.max(dstW/srcW,dstH/srcH):Math.min(dstW/srcW,dstH/srcH);
  const width=srcW*scale,height=srcH*scale;
  return {x:(dstW-width)/2,y:(dstH-height)/2,width,height};
}

/** Preview scale so the longer side is at most maxSide (never enlarges). */
export function previewScale(width:number,height:number,maxSide:number){return Math.min(1,maxSide/Math.max(width,height))}

/** Converts a pointer position on a scaled element into canvas units. */
export function toCanvasPoint(clientX:number,clientY:number,rect:{left:number;top:number;width:number;height:number},logicalW:number,logicalH:number){
  return {x:(clientX-rect.left)*logicalW/rect.width,y:(clientY-rect.top)*logicalH/rect.height};
}

export function clamp(value:number,min:number,max:number){return Math.min(max,Math.max(min,value))}

/** '#rrggbb' + alpha (0-1) → rgba(). Invalid colours fall back to black. */
export function withAlpha(hex:string,alpha:number){
  const match=/^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const value=match?parseInt(match[1],16):0;
  return `rgba(${value>>16&255},${value>>8&255},${value&255},${clamp(alpha,0,1)})`;
}

/** Validates a chosen image file before decoding. Returns an error message or null. */
export function imageFileProblem(file:{name:string;type:string;size:number},maxBytes=MAX_IMAGE_BYTES){
  const type=file.type.toLowerCase();
  const ext=/\.([a-z0-9]+)$/i.exec(file.name)?.[1]?.toLowerCase()??'';
  const known=(IMAGE_TYPES as readonly string[]).includes(type)||(!type&&['jpg','jpeg','png','webp'].includes(ext));
  if(!known)return `“${file.name}” is not a JPG, PNG or WebP image.`;
  if(file.size===0)return `“${file.name}” is empty.`;
  if(file.size>maxBytes)return `“${file.name}” is larger than ${Math.round(maxBytes/1048576)} MB. Choose a smaller image.`;
  return null;
}

/** Checks decoded image dimensions. Returns an error message or null. */
export function imageSizeProblem(width:number,height:number,maxPixels=MAX_IMAGE_PIXELS){
  if(!width||!height)return 'This image has no pixels to edit.';
  if(width*height>maxPixels)return `This image is ${width} × ${height} pixels (${(width*height/1e6).toFixed(1)} MP). Images up to ${Math.round(maxPixels/1e6)} MP are supported; resize it first.`;
  return null;
}

/** File name without its extension, made safe for every operating system. */
export function safeBaseName(name:string,fallback='image'){
  const base=name.replace(/\.[^.]*$/,'')
    .replace(/[\\/:*?"<>|\u0000-\u001f\u007f]+/g,'-')
    .replace(/\s+/g,'-')
    .replace(/-{2,}/g,'-')
    .replace(/^[-.]+|[-.]+$/g,'')
    .slice(0,80);
  return base||fallback;
}

export function outputName(original:string,suffix:string,extension:string,fallback='image'){
  return `${safeBaseName(original,fallback)}${suffix}.${extension}`;
}

export const JPEG_QUALITIES=[.92,.86,.8,.74,.68,.6,.52,.45,.38] as const;

/** Encodes at falling JPEG qualities until the result is at most `limit` bytes; returns the last attempt either way. */
export async function encodeUnderLimit(encode:(quality:number)=>Promise<Blob>,limit:number,qualities:readonly number[]=JPEG_QUALITIES){
  let blob:Blob|null=null,quality=qualities[0];
  for(const q of qualities){
    quality=q;blob=await encode(q);
    if(blob.size<=limit)return {blob,quality,fits:true};
  }
  return {blob:blob!,quality,fits:false};
}

export function formatSize(bytes:number){
  if(bytes<1024)return bytes+' B';
  if(bytes<1048576)return (bytes/1024).toFixed(1)+' KB';
  return (bytes/1048576).toFixed(2)+' MB';
}

/* ---------- YouTube thumbnail ---------- */
export const THUMBNAIL={width:1280,height:720,maxBytes:2*1024*1024} as const;
/** Approximate area of the video-length badge players draw over the bottom-right corner of a thumbnail. */
export const DURATION_BADGE={x:1280-16-150,y:720-16-64,width:150,height:64} as const;

/* ---------- certificates ---------- */
export type PageSize='a4'|'letter';
export type Orientation='landscape'|'portrait';
const PAGE_INCHES:Record<PageSize,[number,number]>={a4:[297/25.4,210/25.4],letter:[11,8.5]};

/** Page size in pixels at the given resolution (A4 landscape at 300 dpi = 3508 × 2480). */
export function pagePixels(size:PageSize,orientation:Orientation,dpi:number){
  const [long,short]=PAGE_INCHES[size];
  const width=Math.round((orientation==='landscape'?long:short)*dpi),height=Math.round((orientation==='landscape'?short:long)*dpi);
  return {width,height};
}

/** Page size in PDF points (1/72 inch). */
export function pagePoints(size:PageSize,orientation:Orientation){
  const [long,short]=PAGE_INCHES[size];
  const width=+(long*72).toFixed(2),height=+(short*72).toFixed(2);
  return orientation==='landscape'?{width,height}:{width:height,height:width};
}

export const MAX_NAMES=200;
/** One name per line: trims, collapses spaces, drops empty lines and caps the list. */
export function parseNames(text:string,cap=MAX_NAMES){
  const all=splitLines(text).map(line=>line.replace(/\s+/g,' ').trim().slice(0,80)).filter(Boolean);
  return {names:all.slice(0,cap),total:all.length,truncated:all.length>cap};
}
