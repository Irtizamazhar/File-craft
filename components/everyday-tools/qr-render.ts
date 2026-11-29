/** Draws a QR module matrix to a canvas or an SVG string with exact output sizes, colours, quiet zone and an optional logo. */
export type Matrix={size:number;get(row:number,col:number):number|boolean};
export type Logo={image:CanvasImageSource;width:number;height:number;dataUrl:string};
export type Design={pixels:number;margin:number;fg:string;bg:string;logo:Logo|null};

/** Share of the code's width taken by the logo, and the background padding around it in modules. */
export const LOGO_SHARE=0.22;
const LOGO_PAD=0.6;

function logoBox(count:number,margin:number){
  const box=count*LOGO_SHARE;
  const start=margin+(count-box)/2;
  return {start,box,padStart:start-LOGO_PAD,padBox:box+LOGO_PAD*2};
}
function fit(logo:Logo,box:number){
  const scale=Math.min(box/logo.width,box/logo.height);
  return {w:logo.width*scale,h:logo.height*scale};
}

export function drawQr(context:CanvasRenderingContext2D,matrix:Matrix,{pixels,margin,fg,bg,logo}:Design){
  const count=matrix.size,unit=pixels/(count+margin*2);
  const edge=(i:number)=>Math.round(i*unit);
  context.save();
  context.setTransform(1,0,0,1,0,0);
  context.imageSmoothingEnabled=true;
  context.fillStyle=bg;
  context.fillRect(0,0,pixels,pixels);
  context.fillStyle=fg;
  for(let row=0;row<count;row++){
    for(let col=0;col<count;col++){
      if(!matrix.get(row,col))continue;
      const x=edge(col+margin),y=edge(row+margin);
      context.fillRect(x,y,edge(col+margin+1)-x,edge(row+margin+1)-y);
    }
  }
  if(logo){
    const {start,box,padStart,padBox}=logoBox(count,margin);
    context.fillStyle=bg;
    context.fillRect(Math.round(padStart*unit),Math.round(padStart*unit),Math.round(padBox*unit),Math.round(padBox*unit));
    const {w,h}=fit(logo,box);
    context.imageSmoothingQuality='high';
    context.drawImage(logo.image,(start+(box-w)/2)*unit,(start+(box-h)/2)*unit,w*unit,h*unit);
  }
  context.restore();
}

const attr=(text:string)=>text.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');

export function qrSvg(matrix:Matrix,{pixels,margin,fg,bg,logo}:Design){
  const count=matrix.size,total=count+margin*2;
  let path='';
  for(let row=0;row<count;row++){
    let col=0;
    while(col<count){
      if(!matrix.get(row,col)){col++;continue}
      let end=col;
      while(end<count&&matrix.get(row,end))end++;
      path+=`M${col+margin} ${row+margin}h${end-col}v1h-${end-col}z`;
      col=end;
    }
  }
  let extra='';
  if(logo){
    const {start,box,padStart,padBox}=logoBox(count,margin);
    const {w,h}=fit(logo,box);
    const n=(v:number)=>Number(v.toFixed(3));
    extra=`<rect x="${n(padStart)}" y="${n(padStart)}" width="${n(padBox)}" height="${n(padBox)}" fill="${bg}"/><image x="${n(start+(box-w)/2)}" y="${n(start+(box-h)/2)}" width="${n(w)}" height="${n(h)}" href="${attr(logo.dataUrl)}" preserveAspectRatio="xMidYMid meet"/>`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${pixels}" height="${pixels}" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="${bg}"/><path fill="${fg}" d="${path}"/>${extra}</svg>\n`;
}
