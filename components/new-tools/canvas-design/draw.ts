'use client';
import {layoutText,lineStart,type Box} from '@/lib/new-tools/canvas-design/layout';
import type {ImageLayer,Layer,ShapeLayer,TextLayer} from './layers';

type Ctx=CanvasRenderingContext2D;
const RAD=Math.PI/180;

export function textFont(layer:Pick<TextLayer,'italic'|'bold'|'size'|'font'>){
  return `${layer.italic?'italic ':''}${layer.bold?'700':'400'} ${Math.max(1,layer.size)}px ${layer.font}`;
}

/** Current drawing scale (shadow blur and offsets are not affected by the transform, so they are scaled by hand). */
function currentScale(ctx:Ctx){const t=ctx.getTransform();return Math.hypot(t.a,t.b)||1}

export function roundRectPath(ctx:Ctx,x:number,y:number,w:number,h:number,r:number){
  const radius=Math.max(0,Math.min(r,w/2,h/2));
  ctx.beginPath();
  ctx.moveTo(x+radius,y);
  ctx.arcTo(x+w,y,x+w,y+h,radius);
  ctx.arcTo(x+w,y+h,x,y+h,radius);
  ctx.arcTo(x,y+h,x,y,radius);
  ctx.arcTo(x,y,x+w,y,radius);
  ctx.closePath();
}

function textLayout(ctx:Ctx,layer:TextLayer){
  ctx.font=textFont(layer);
  return layoutText(layer.text,layer.size,layer.lineHeight,layer.align,s=>ctx.measureText(s).width,layer.letterSpacing);
}

export function textBox(ctx:Ctx,layer:TextLayer):Box{
  ctx.save();
  const layout=textLayout(ctx,layer);
  ctx.restore();
  const pad=(layer.box?layer.boxPadding:0)+layer.strokeWidth;
  return {cx:layer.x,cy:layer.y,halfW:Math.max(layer.size/2,layout.width/2+pad),halfH:Math.max(layer.size/2,layout.height/2+pad),rotation:layer.rotation};
}

export function imageHeight(layer:ImageLayer){return layer.width*layer.naturalHeight/layer.naturalWidth}

export function layerBox(ctx:Ctx,layer:Layer):Box{
  if(layer.kind==='text')return textBox(ctx,layer);
  if(layer.kind==='image')return {cx:layer.x,cy:layer.y,halfW:layer.width/2+layer.outline,halfH:imageHeight(layer)/2+layer.outline,rotation:layer.rotation};
  return {cx:layer.x,cy:layer.y,halfW:layer.width/2+layer.strokeWidth/2,halfH:layer.height/2+layer.strokeWidth/2,rotation:layer.rotation};
}

export function drawText(ctx:Ctx,layer:TextLayer){
  if(!layer.text)return;
  const scale=currentScale(ctx);
  ctx.save();
  ctx.translate(layer.x,layer.y);
  ctx.rotate(layer.rotation*RAD);
  const layout=textLayout(ctx,layer);
  ctx.textBaseline='middle';
  if(layer.box){
    const pad=layer.boxPadding;
    ctx.globalAlpha=layer.opacity*layer.boxOpacity;
    ctx.fillStyle=layer.boxColor;
    roundRectPath(ctx,-layout.width/2-pad,-layout.height/2-pad,layout.width+pad*2,layout.height+pad*2,layer.boxRadius);
    ctx.fill();
  }
  ctx.globalAlpha=layer.opacity;
  ctx.lineJoin='round';ctx.miterLimit=2;
  ctx.lineWidth=layer.strokeWidth*2;ctx.strokeStyle=layer.strokeColor;ctx.fillStyle=layer.color;
  const passes:('stroke'|'fill')[]=layer.strokeWidth>0?['stroke','fill']:['fill'];
  passes.forEach((pass,index)=>{
    if(index===0&&layer.shadow){
      ctx.shadowColor=layer.shadowColor;ctx.shadowBlur=layer.shadowBlur*scale;
      ctx.shadowOffsetX=ctx.shadowOffsetY=layer.shadowOffset*scale;
    }else{ctx.shadowColor='transparent';ctx.shadowBlur=0;ctx.shadowOffsetX=ctx.shadowOffsetY=0}
    for(const line of layout.lines){
      if(!line.text)continue;
      if(!layer.letterSpacing){
        ctx.textAlign=layer.align;
        if(pass==='stroke')ctx.strokeText(line.text,line.x,line.y);else ctx.fillText(line.text,line.x,line.y);
        continue;
      }
      ctx.textAlign='left';
      let x=lineStart(line.x,line.width,layer.align);
      for(const char of Array.from(line.text)){
        if(pass==='stroke')ctx.strokeText(char,x,line.y);else ctx.fillText(char,x,line.y);
        x+=ctx.measureText(char).width+layer.letterSpacing;
      }
    }
  });
  ctx.restore();
}

export function drawImageLayer(ctx:Ctx,layer:ImageLayer){
  const scale=currentScale(ctx);
  const w=layer.width,h=imageHeight(layer);
  ctx.save();
  ctx.globalAlpha=layer.opacity;
  ctx.translate(layer.x,layer.y);
  ctx.rotate(layer.rotation*RAD);
  const radius=Math.min(w,h)/2*layer.radius;
  if(layer.shadow||layer.outline>0){
    const o=layer.outline;
    ctx.save();
    if(layer.shadow){ctx.shadowColor='rgba(0,0,0,.55)';ctx.shadowBlur=24*scale;ctx.shadowOffsetX=ctx.shadowOffsetY=6*scale}
    ctx.fillStyle=layer.outline>0?layer.outlineColor:'#000';
    roundRectPath(ctx,-w/2-o,-h/2-o,w+o*2,h+o*2,radius+o);
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  roundRectPath(ctx,-w/2,-h/2,w,h,radius);
  ctx.clip();
  ctx.drawImage(layer.source,-w/2,-h/2,w,h);
  ctx.restore();
  ctx.restore();
}

export function drawShape(ctx:Ctx,layer:ShapeLayer){
  const {width:w,height:h}=layer;
  ctx.save();
  ctx.globalAlpha=layer.opacity;
  ctx.translate(layer.x,layer.y);
  ctx.rotate(layer.rotation*RAD);
  ctx.beginPath();
  if(layer.shape==='rect')roundRectPath(ctx,-w/2,-h/2,w,h,layer.radius);
  else if(layer.shape==='circle')ctx.ellipse(0,0,w/2,h/2,0,0,Math.PI*2);
  else{
    const head=Math.min(w*.45,h*1.1),shaft=h*.42;
    ctx.moveTo(-w/2,-shaft/2);ctx.lineTo(w/2-head,-shaft/2);ctx.lineTo(w/2-head,-h/2);ctx.lineTo(w/2,0);
    ctx.lineTo(w/2-head,h/2);ctx.lineTo(w/2-head,shaft/2);ctx.lineTo(-w/2,shaft/2);ctx.closePath();
  }
  ctx.fillStyle=layer.fill;ctx.fill();
  if(layer.strokeWidth>0){ctx.lineWidth=layer.strokeWidth;ctx.lineJoin='round';ctx.strokeStyle=layer.stroke;ctx.stroke()}
  ctx.restore();
}

export function drawLayer(ctx:Ctx,layer:Layer){
  if(layer.kind==='text')drawText(ctx,layer);
  else if(layer.kind==='image')drawImageLayer(ctx,layer);
  else drawShape(ctx,layer);
}

/** Dashed outline around the selected layer (preview only, never exported). */
export function drawSelection(ctx:Ctx,box:Box){
  const scale=currentScale(ctx);
  ctx.save();
  ctx.translate(box.cx,box.cy);
  ctx.rotate(box.rotation*RAD);
  ctx.lineWidth=4/scale;ctx.strokeStyle='rgba(255,255,255,.9)';
  ctx.strokeRect(-box.halfW,-box.halfH,box.halfW*2,box.halfH*2);
  ctx.setLineDash([8/scale,6/scale]);ctx.lineWidth=2/scale;ctx.strokeStyle='#e0374c';
  ctx.strokeRect(-box.halfW,-box.halfH,box.halfW*2,box.halfH*2);
  ctx.restore();
}

/** Waits for a font stack to be ready (web fonts load on first use); never throws. */
export async function loadFont(css:string,weight='400',sample='Aa'){
  if(typeof document==='undefined'||!document.fonts)return;
  try{await Promise.all([document.fonts.load(`${weight} 48px ${css}`,sample),document.fonts.load(`italic ${weight} 48px ${css}`,sample)])}catch{/* the fallback font is used */}
}

/** Canvas → Blob of exactly the requested type (some browsers silently fall back to PNG for WebP). */
export function canvasBlob(canvas:HTMLCanvasElement,type:'image/png'|'image/jpeg'|'image/webp',quality?:number){
  return new Promise<Blob>((resolve,reject)=>{
    try{
      canvas.toBlob(blob=>{
        if(!blob)return reject(Error('Your browser could not create the image. It may be too large for this device; try a smaller image.'));
        if(blob.type!==type)return reject(Error(type==='image/webp'?'Your browser cannot save WebP images. Choose PNG or JPG instead.':'Your browser could not create this image type.'));
        resolve(blob);
      },type,quality);
    }catch{reject(Error('Your browser could not create the image. It may be too large for this device; try a smaller image.'))}
  });
}

/** Fills the canvas white behind transparent pixels (for JPG output). */
export function flattenWhite(ctx:Ctx,width:number,height:number){
  ctx.save();ctx.globalCompositeOperation='destination-over';ctx.fillStyle='#ffffff';ctx.fillRect(0,0,width,height);ctx.restore();
}

