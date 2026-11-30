/** Test screens for the Dead Pixel & Monitor Test, drawn on a canvas at the display's device-pixel resolution. */

export type Pattern=
  |{id:string;name:string;kind:'solid';color:string;hint:string}
  |{id:string;name:string;kind:'gradient'|'checker'|'grid';hint:string};

export const PATTERNS:readonly Pattern[]=[
  {id:'black',name:'Black',kind:'solid',color:'#000000',hint:'Look for bright dots: a lit pixel here is stuck or “hot”. In a dark room, glowing edges show backlight bleed.'},
  {id:'white',name:'White',kind:'solid',color:'#ffffff',hint:'Look for black or coloured dots: a black dot is a dead pixel.'},
  {id:'red',name:'Red',kind:'solid',color:'#ff0000',hint:'Every pixel should be red. A dark or differently coloured dot means a faulty sub-pixel.'},
  {id:'green',name:'Green',kind:'solid',color:'#00ff00',hint:'Every pixel should be green.'},
  {id:'blue',name:'Blue',kind:'solid',color:'#0000ff',hint:'Every pixel should be blue.'},
  {id:'cyan',name:'Cyan',kind:'solid',color:'#00ffff',hint:'Cyan lights green and blue together.'},
  {id:'magenta',name:'Magenta',kind:'solid',color:'#ff00ff',hint:'Magenta lights red and blue together.'},
  {id:'yellow',name:'Yellow',kind:'solid',color:'#ffff00',hint:'Yellow lights red and green together.'},
  {id:'grey',name:'50% grey',kind:'solid',color:'#808080',hint:'Uniformity: the grey should look even, without patches, tints or dark corners.'},
  {id:'dark',name:'Dark grey',kind:'solid',color:'#1a1a1a',hint:'Backlight and uniformity: look for clouding or bright edges, best in a dark room.'},
  {id:'gradient',name:'Gradients',kind:'gradient',hint:'Smooth ramps: visible steps (banding) are normal on some panels; jumps or colour tints are worth noting.'},
  {id:'checker',name:'1-pixel checkerboard',kind:'checker',hint:'Sharpness: it should look like an even grey texture. Moiré, flicker or blur suggests scaling or a non-native resolution.'},
  {id:'grid',name:'Grid',kind:'grid',hint:'Geometry: lines should be straight and evenly spaced to the screen edges.'}
];

export const wrapIndex=(index:number,length:number)=>((index%length)+length)%length;

/** Draws one test screen. width/height are in device pixels. */
export function drawPattern(ctx:CanvasRenderingContext2D,pattern:Pattern,width:number,height:number){
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  if(pattern.kind==='solid'){
    ctx.fillStyle=pattern.color;ctx.fillRect(0,0,width,height);
  }else if(pattern.kind==='gradient'){
    const bands=['#ffffff','#ff0000','#00ff00','#0000ff'];
    const h=height/bands.length;
    bands.forEach((color,i)=>{
      const g=ctx.createLinearGradient(0,0,width,0);
      g.addColorStop(0,'#000000');g.addColorStop(1,color);
      ctx.fillStyle=g;ctx.fillRect(0,Math.floor(i*h),width,Math.ceil(h));
    });
  }else if(pattern.kind==='checker'){
    const image=ctx.createImageData(width,height);
    const d=image.data;
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const v=(x+y)&1?255:0,i=(y*width+x)*4;
      d[i]=d[i+1]=d[i+2]=v;d[i+3]=255;
    }
    ctx.putImageData(image,0,0);
  }else{
    ctx.fillStyle='#000000';ctx.fillRect(0,0,width,height);
    ctx.fillStyle='#ffffff';
    const step=Math.max(16,Math.round(Math.min(width,height)/20));
    for(let x=0;x<width;x+=step)ctx.fillRect(x,0,1,height);
    for(let y=0;y<height;y+=step)ctx.fillRect(0,y,width,1);
    ctx.fillRect(width-1,0,1,height);ctx.fillRect(0,height-1,width,1);
  }
  ctx.restore();
}

/** Colours cycled by the stuck-pixel exerciser. */
export const EXERCISE_COLORS=['#ff0000','#00ff00','#0000ff','#ffffff','#000000'] as const;
