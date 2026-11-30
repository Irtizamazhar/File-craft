'use client';
import {fitFontSize,fitRect,wrapText} from '@/lib/new-tools/canvas-design/layout';
import {HEADING_FONTS,NAME_FONTS,bottomRow,contentBox,verticalLayout,type BorderStyle,type CertificateTemplate,type HeadingFont,type NameFont} from '@/lib/new-tools/certificate-designer';
import type {Orientation,PageSize} from '@/lib/new-tools/canvas-design/layout';

export type Picture={source:HTMLCanvasElement;width:number;height:number;name:string};
export type Signature={name:string;title:string;image:Picture|null};
export type Design={
  template:CertificateTemplate;border:BorderStyle;primary:string;accent:string;paper:string;
  headingFont:HeadingFont;nameFont:NameFont;size:PageSize;orientation:Orientation;
  organisation:string;heading:string;subheading:string;presented:string;recipient:string;description:string;
  showDate:boolean;date:string;signatureCount:0|1|2;signatures:[Signature,Signature];
  logo:Picture|null;seal:boolean;sealText:string;
};

type Ctx=CanvasRenderingContext2D;
const TEXT='#1f2937',MUTED='#4b5563';
const SANS='Arial, Helvetica, sans-serif';

function font(family:string,size:number,weight='400',italic=false){return `${italic?'italic ':''}${weight} ${Math.max(1,size)}px ${family}`}

/** Letter spacing where the browser supports it on canvas (ignored elsewhere, the text is still correct). */
function spacing(ctx:Ctx,px:number){const c=ctx as Ctx&{letterSpacing?:string};if('letterSpacing' in c)c.letterSpacing=px+'px'}

function centredText(ctx:Ctx,text:string,x:number,y:number,o:{family:string;size:number;weight?:string;italic?:boolean;color:string;maxWidth:number;tracking?:number}){
  if(!text)return;
  ctx.save();
  spacing(ctx,o.tracking??0);
  const size=fitFontSize([text],o.size,o.size*.45,o.maxWidth,(t,s)=>{ctx.font=font(o.family,s,o.weight,o.italic);return ctx.measureText(t).width});
  ctx.font=font(o.family,size,o.weight,o.italic);
  ctx.fillStyle=o.color;ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(text,x,y,o.maxWidth);
  ctx.restore();
}

function decorations(ctx:Ctx,W:number,H:number,d:Design,u:number){
  if(d.template==='modern'){
    ctx.fillStyle=d.primary;ctx.fillRect(0,0,W*.065,H);
    ctx.fillStyle=d.accent;ctx.fillRect(W*.065,0,W*.012,H);
    ctx.fillRect(W*.1,u*5,W*.9-u*9,u*.35);
    ctx.fillRect(W*.1,H-u*5.35,W*.9-u*9,u*.35);
  }else if(d.template==='academic'){
    ctx.save();ctx.globalAlpha=.06;ctx.fillStyle=d.primary;
    ctx.beginPath();ctx.arc(W/2,H*.52,Math.min(W,H)*.3,0,Math.PI*2);ctx.fill();ctx.restore();
  }else if(d.template==='classic'){
    ctx.save();ctx.globalAlpha=.05;ctx.fillStyle=d.accent;ctx.fillRect(u*3.2,u*3.2,W-u*6.4,H-u*6.4);ctx.restore();
  }
}

function border(ctx:Ctx,W:number,H:number,d:Design,u:number){
  const left=d.template==='modern'?W*.077+u*1.5:u*3.2,m=u*3.2;
  const rect=(inset:number)=>[left+inset,m+inset,W-left-m-inset*2,H-m*2-inset*2] as const;
  ctx.save();
  if(d.border==='ornate'){
    ctx.strokeStyle=d.primary;ctx.lineWidth=u*1.3;ctx.strokeRect(...rect(0));
    const inner=rect(u*2.1);
    ctx.strokeStyle=d.accent;ctx.lineWidth=u*.3;ctx.strokeRect(...inner);
    const [x,y,w,h]=inner;
    for(const [cx,cy,sx,sy] of [[x,y,1,1],[x+w,y,-1,1],[x,y+h,1,-1],[x+w,y+h,-1,-1]]){
      ctx.fillStyle=d.accent;
      ctx.beginPath();ctx.moveTo(cx,cy-u*1.6);ctx.lineTo(cx+u*1.6,cy);ctx.lineTo(cx,cy+u*1.6);ctx.lineTo(cx-u*1.6,cy);ctx.closePath();ctx.fill();
      ctx.strokeStyle=d.accent;ctx.lineWidth=u*.25;
      for(const r of [u*4,u*5.4]){ctx.beginPath();ctx.arc(cx,cy,r,sx>0?(sy>0?0:-Math.PI/2):(sy>0?Math.PI/2:Math.PI),sx>0?(sy>0?Math.PI/2:0):(sy>0?Math.PI:Math.PI*1.5));ctx.stroke()}
    }
  }else if(d.border==='double'){
    ctx.strokeStyle=d.accent;ctx.lineWidth=u*.4;ctx.strokeRect(...rect(0));
    ctx.lineWidth=u*.2;ctx.strokeRect(...rect(u*1.3));
    const [x,y,w,h]=rect(0);ctx.fillStyle=d.accent;
    for(const [cx,cy] of [[x,y],[x+w,y],[x,y+h],[x+w,y+h]])ctx.fillRect(cx-u*.9,cy-u*.9,u*1.8,u*1.8);
  }else if(d.border==='single'){
    ctx.strokeStyle=d.primary;ctx.lineWidth=u*.6;ctx.strokeRect(...rect(u));
  }else if(d.border==='dotted'){
    ctx.strokeStyle=d.primary;ctx.lineWidth=u*.45;ctx.strokeRect(...rect(0));
    const [x,y,w,h]=rect(u*1.7);ctx.fillStyle=d.accent;
    const dots=(x1:number,y1:number,x2:number,y2:number)=>{
      const length=Math.hypot(x2-x1,y2-y1),count=Math.max(2,Math.round(length/(u*2.2)));
      for(let i=0;i<count;i++){ctx.beginPath();ctx.arc(x1+(x2-x1)*i/count,y1+(y2-y1)*i/count,u*.42,0,Math.PI*2);ctx.fill()}
    };
    dots(x,y,x+w,y);dots(x+w,y,x+w,y+h);dots(x+w,y+h,x,y+h);dots(x,y+h,x,y);
    ctx.lineWidth=u*.15;ctx.strokeRect(...rect(u*3.3));
  }
  ctx.restore();
}

function seal(ctx:Ctx,x:number,y:number,r:number,d:Design,u:number){
  ctx.save();
  ctx.fillStyle=d.accent;ctx.beginPath();
  const points=28;
  for(let i=0;i<points*2;i++){const a=i*Math.PI/points-Math.PI/2,rr=i%2?r*.88:r;ctx.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr)}
  ctx.closePath();ctx.fill();
  ctx.fillStyle=d.primary;ctx.beginPath();ctx.arc(x,y,r*.76,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle=d.accent;ctx.lineWidth=u*.22;ctx.beginPath();ctx.arc(x,y,r*.66,0,Math.PI*2);ctx.stroke();
  const words=d.sealText.trim().toUpperCase().split(/\s+/).filter(Boolean).slice(0,3);
  const lines=words.length>1?[words.slice(0,Math.ceil(words.length/2)).join(' '),words.slice(Math.ceil(words.length/2)).join(' ')]:words;
  lines.forEach((line,i)=>centredText(ctx,line,x,y+(i-(lines.length-1)/2)*u*2.1,{family:SANS,size:u*1.7,weight:'700',color:'#ffffff',maxWidth:r*1.15,tracking:u*.1}));
  ctx.restore();
}

function picture(ctx:Ctx,image:Picture,cx:number,bottom:number,maxW:number,maxH:number){
  const box=fitRect(image.width,image.height,maxW,maxH,'contain');
  ctx.drawImage(image.source,cx-box.width/2,bottom-box.height,box.width,box.height);
}

/** The recipient's name only (also used for the per-name overlays of many-names PDFs). */
export function drawName(ctx:Ctx,W:number,H:number,d:Design,name:string){
  const box=contentBox(W,H,d.template),u=box.unit,v=verticalLayout(d.orientation,!!d.logo);
  const nf=NAME_FONTS[d.nameFont];
  centredText(ctx,name,box.cx,v.name*H,{family:nf.css,size:u*8*nf.scale,weight:nf.weight,italic:nf.italic,color:d.primary,maxWidth:box.width*.86});
}

/** Draws the whole certificate at W×H pixels. With includeName false, the name is left out (it is drawn separately). */
export function drawCertificate(ctx:Ctx,W:number,H:number,d:Design,includeName=true){
  const box=contentBox(W,H,d.template),u=box.unit,v=verticalLayout(d.orientation,!!d.logo);
  ctx.save();
  ctx.fillStyle=d.paper;ctx.fillRect(0,0,W,H);
  decorations(ctx,W,H,d,u);
  border(ctx,W,H,d,u);
  const headingFamily=HEADING_FONTS[d.headingFont];
  if(d.logo)picture(ctx,d.logo,box.cx,(v.logo+v.logoHeight)*H,box.width*.3,v.logoHeight*H);
  centredText(ctx,d.organisation.toUpperCase(),box.cx,v.organisation*H,{family:SANS,size:u*2.1,weight:'700',color:MUTED,maxWidth:box.width*.8,tracking:u*.3});
  centredText(ctx,d.heading,box.cx,v.heading*H,{family:headingFamily,size:u*6.2,weight:'700',color:d.primary,maxWidth:box.width*.86});
  centredText(ctx,d.subheading.toUpperCase(),box.cx,v.subheading*H,{family:SANS,size:u*2.3,weight:'700',color:d.accent,maxWidth:box.width*.8,tracking:u*.45});
  centredText(ctx,d.presented,box.cx,v.presented*H,{family:headingFamily,size:u*2.4,italic:true,color:MUTED,maxWidth:box.width*.8});
  if(includeName)drawName(ctx,W,H,d,d.recipient);
  ctx.strokeStyle=d.accent;ctx.lineWidth=u*.25;
  ctx.beginPath();ctx.moveTo(box.cx-box.width*.27,v.underline*H);ctx.lineTo(box.cx+box.width*.27,v.underline*H);ctx.stroke();
  if(d.description.trim()){
    const size=u*2.25;
    ctx.font=font(headingFamily,size);
    const lines=wrapText(d.description.trim(),box.width*.72,t=>ctx.measureText(t).width);
    const shown=lines.slice(0,4);
    if(lines.length>4)shown[3]=shown[3].replace(/\s*\S*$/,'')+'…';
    shown.forEach((line,i)=>centredText(ctx,line,box.cx,v.description*H+i*size*1.5,{family:headingFamily,size,color:TEXT,maxWidth:box.width*.76}));
  }
  const row=bottomRow(d.showDate,d.signatureCount,d.seal);
  const y=v.bottom*H,blockW=Math.min(box.width/Math.max(1,row.length)*.82,box.width*.3);
  for(const item of row){
    const x=box.x+box.width*item.x;
    if(item.kind==='seal'){seal(ctx,x,y-u*1.4,u*7,d,u);continue}
    ctx.strokeStyle=TEXT;ctx.lineWidth=u*.18;
    ctx.beginPath();ctx.moveTo(x-blockW/2,y);ctx.lineTo(x+blockW/2,y);ctx.stroke();
    if(item.kind==='date'){
      centredText(ctx,d.date,x,y-u*1.7,{family:headingFamily,size:u*2.2,color:TEXT,maxWidth:blockW});
      centredText(ctx,'Date',x,y+u*2.3,{family:SANS,size:u*1.8,color:MUTED,maxWidth:blockW});
    }else{
      const s=d.signatures[item.index];
      if(s.image)picture(ctx,s.image,x,y-u*.5,blockW*.9,u*7);
      centredText(ctx,s.name,x,y+u*2.4,{family:headingFamily,size:u*2.1,weight:'700',color:TEXT,maxWidth:blockW});
      centredText(ctx,s.title,x,y+u*4.7,{family:SANS,size:u*1.75,color:MUTED,maxWidth:blockW});
    }
  }
  ctx.restore();
}
