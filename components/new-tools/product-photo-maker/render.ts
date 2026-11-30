'use client';
import {contactShadow,dropShadow,placeProduct,reflectionBox,type Alignment,type Box} from '@/lib/new-tools/cutout/geometry';
import {createCanvas} from '@/components/everyday-tools/client-utils';
import {subjectCanvas,type Subject} from '@/components/new-tools/cutout/subject';

export type Backdrop='white'|'grey'|'custom'|'gradient'|'image'|'transparent';
export type ShadowKind='none'|'drop'|'contact'|'reflection';
export type ProductSettings={
  width:number;height:number;backdrop:Backdrop;color:string;gradientTop:string;gradientBottom:string;
  fill:number;align:Alignment;shadow:ShadowKind;intensity:number;
};

function paintBackdrop(context:CanvasRenderingContext2D,settings:ProductSettings,image:HTMLCanvasElement|null,opaque:boolean){
  const {width,height}=settings;
  context.clearRect(0,0,width,height);
  if(settings.backdrop==='transparent'){
    if(opaque){context.fillStyle='#ffffff';context.fillRect(0,0,width,height)}
    return;
  }
  if(settings.backdrop==='image'&&image){
    const scale=Math.max(width/image.width,height/image.height);
    context.imageSmoothingQuality='high';
    context.drawImage(image,(width-image.width*scale)/2,(height-image.height*scale)/2,image.width*scale,image.height*scale);
    return;
  }
  if(settings.backdrop==='gradient'){
    const gradient=context.createLinearGradient(0,0,0,height);
    gradient.addColorStop(0,settings.gradientTop);gradient.addColorStop(1,settings.gradientBottom);
    context.fillStyle=gradient;
  }else context.fillStyle=settings.backdrop==='white'?'#ffffff':settings.backdrop==='grey'?'#f1f1f3':settings.color;
  context.fillRect(0,0,width,height);
}

/**
 * Draws the finished product photo onto `target` (resized to the output size) and returns where the product sits,
 * so pointer positions on the preview can be mapped back to the cutout for the cleanup brush.
 * `opaque` fills a transparent backdrop with white (for JPG export).
 */
export function renderProduct(target:HTMLCanvasElement,subject:Subject,settings:ProductSettings,backdrop:HTMLCanvasElement|null,opaque=false):Box{
  target.width=settings.width;target.height=settings.height;
  const context=target.getContext('2d');
  if(!context)throw Error('Your browser could not draw the image.');
  paintBackdrop(context,settings,backdrop,opaque);
  const product=subjectCanvas(subject);
  const box=placeProduct(settings.width,settings.height,product.width,product.height,settings.fill,settings.align);
  context.imageSmoothingQuality='high';
  if(settings.shadow==='contact'){
    const s=contactShadow(box,settings.intensity);
    context.save();
    context.translate(s.cx,s.cy);context.scale(1,s.ry/s.rx);
    const gradient=context.createRadialGradient(0,0,0,0,0,s.rx);
    gradient.addColorStop(0,`rgba(0,0,0,${s.alpha})`);gradient.addColorStop(.55,`rgba(0,0,0,${s.alpha*.45})`);gradient.addColorStop(1,'rgba(0,0,0,0)');
    context.fillStyle=gradient;context.fillRect(-s.rx,-s.rx,s.rx*2,s.rx*2);
    context.restore();
  }
  if(settings.shadow==='reflection'){
    const r=reflectionBox(box,settings.intensity);
    if(r.h>0){
      const {canvas:mirror,context:m}=createCanvas(r.w,r.h);
      m.save();m.translate(0,box.h);m.scale(1,-1);m.drawImage(product,0,0,box.w,box.h);m.restore();
      m.globalCompositeOperation='destination-in';
      const fade=m.createLinearGradient(0,0,0,r.h);
      fade.addColorStop(0,`rgba(0,0,0,${r.alpha})`);fade.addColorStop(1,'rgba(0,0,0,0)');
      m.fillStyle=fade;m.fillRect(0,0,r.w,r.h);
      context.drawImage(mirror,r.x,r.y);
    }
  }
  if(settings.shadow==='drop'){
    const s=dropShadow(box,settings.intensity);
    context.save();
    context.shadowColor=`rgba(0,0,0,${s.alpha})`;context.shadowBlur=s.blur;context.shadowOffsetX=s.offsetX;context.shadowOffsetY=s.offsetY;
    context.drawImage(product,box.x,box.y,box.w,box.h);
    context.restore();
  }else context.drawImage(product,box.x,box.y,box.w,box.h);
  return box;
}

/** Maps a point on the output image to the subject's own pixel coordinates. */
export function toSubject(point:{x:number;y:number},box:Box,subject:Subject){
  const b=subject.bounds;
  return {x:b.x+(point.x-box.x)*b.w/box.w,y:b.y+(point.y-box.y)*b.h/box.h,scale:b.w/box.w};
}
