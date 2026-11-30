/**
 * Favicon Generator: the ICO container, the web manifest and the HTML snippet (no imports, so tests can load it directly).
 * Images are drawn in the browser; this module only packages the PNG bytes it is given.
 */
export type IcoImage={size:number;png:Uint8Array};

/** The PNG files and sizes in the download, in order. `ico` sizes go into favicon.ico. */
export const ICO_SIZES=[16,32,48] as const;
export const PNG_OUTPUTS=[
  {name:'favicon-16x16.png',size:16,opaque:false},
  {name:'favicon-32x32.png',size:32,opaque:false},
  {name:'apple-touch-icon.png',size:180,opaque:true},
  {name:'android-chrome-192x192.png',size:192,opaque:false},
  {name:'android-chrome-512x512.png',size:512,opaque:false}
] as const;

const PNG_SIGNATURE=[0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a];
export function isPng(bytes:Uint8Array){return bytes.length>=24&&PNG_SIGNATURE.every((b,i)=>bytes[i]===b)}
/** Width and height from a PNG IHDR chunk. */
export function pngSize(bytes:Uint8Array){
  if(!isPng(bytes))throw Error('Not a PNG image');
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  return {width:view.getUint32(16),height:view.getUint32(20)};
}

/**
 * Writes a .ico file whose entries are PNG images (supported by every current browser and Windows Vista+).
 * Layout: ICONDIR (6 bytes) + one 16-byte ICONDIRENTRY per image + the PNG data, in entry order.
 */
export function buildIco(images:readonly IcoImage[]){
  if(!images.length)throw Error('An ICO file needs at least one image.');
  if(images.length>255)throw Error('Too many images for one ICO file.');
  const headerSize=6+16*images.length;
  const total=images.reduce((sum,image)=>sum+image.png.length,headerSize);
  const out=new Uint8Array(total);
  const view=new DataView(out.buffer);
  view.setUint16(0,0,true);            // reserved
  view.setUint16(2,1,true);            // type 1 = icon
  view.setUint16(4,images.length,true);// image count
  let offset=headerSize;
  images.forEach((image,i)=>{
    const {width,height}=pngSize(image.png);
    if(width!==image.size||height!==image.size)throw Error(`The ${image.size} px image is ${width} × ${height}.`);
    if(image.size<1||image.size>256)throw Error('ICO images must be 1 to 256 pixels.');
    const entry=6+16*i;
    out[entry]=image.size===256?0:image.size;     // width (0 means 256)
    out[entry+1]=image.size===256?0:image.size;   // height
    out[entry+2]=0;                               // palette colours (0 = no palette)
    out[entry+3]=0;                               // reserved
    view.setUint16(entry+4,1,true);               // colour planes
    view.setUint16(entry+6,32,true);              // bits per pixel
    view.setUint32(entry+8,image.png.length,true);// size of the image data
    view.setUint32(entry+12,offset,true);         // offset of the image data
    out.set(image.png,offset);
    offset+=image.png.length;
  });
  return out;
}

/** Reads the directory of an ICO file (used by the tests and to double-check the download). */
export function readIcoDirectory(bytes:Uint8Array){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(view.getUint16(0,true)!==0||view.getUint16(2,true)!==1)throw Error('Not an ICO file');
  const count=view.getUint16(4,true);
  return Array.from({length:count},(_,i)=>{
    const e=6+16*i;
    return {width:bytes[e]||256,height:bytes[e+1]||256,planes:view.getUint16(e+4,true),bitCount:view.getUint16(e+6,true),size:view.getUint32(e+8,true),offset:view.getUint32(e+12,true)};
  });
}

export const isHex=(text:string)=>/^#[0-9a-f]{6}$/i.test(text);

/** site.webmanifest for Android and installable web apps. */
export function webManifest({name,shortName,themeColor,backgroundColor}:{name:string;shortName:string;themeColor:string;backgroundColor:string}){
  const clean=(text:string,max:number)=>text.replace(/[\u0000-\u001f]/g,'').trim().slice(0,max);
  return JSON.stringify({
    name:clean(name,80)||'My website',
    short_name:clean(shortName,30)||clean(name,12)||'Website',
    icons:[
      {src:'/android-chrome-192x192.png',sizes:'192x192',type:'image/png'},
      {src:'/android-chrome-512x512.png',sizes:'512x512',type:'image/png'}
    ],
    theme_color:isHex(themeColor)?themeColor.toLowerCase():'#ffffff',
    background_color:isHex(backgroundColor)?backgroundColor.toLowerCase():'#ffffff',
    display:'standalone'
  },null,2)+'\n';
}

/** The <link> tags for the <head> of every page, assuming the files sit at the site root. */
export function headSnippet(themeColor:string){
  return [
    '<link rel="icon" href="/favicon.ico" sizes="48x48">',
    '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">',
    '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">',
    '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">',
    '<link rel="manifest" href="/site.webmanifest">',
    `<meta name="theme-color" content="${isHex(themeColor)?themeColor.toLowerCase():'#ffffff'}">`
  ].join('\n');
}

export function readme(themeColor:string){
  return [
    'Favicon package created with the Editgoo Favicon Generator (https://www.editgoo.com/favicon-generator).',
    '',
    '1. Upload every file in this folder to the root of your website (next to your home page).',
    '2. Add these lines inside the <head> of your pages:',
    '',
    headSnippet(themeColor),
    '',
    'Browsers cache favicons for a long time. After uploading, open /favicon.ico directly and reload, or test in a private window.',
    ''
  ].join('\n');
}

/** How an image of w × h fits a square of `size` with `padding` (0–0.4 of the size) on each side. */
export function fitSquare(w:number,h:number,size:number,padding:number,mode:'contain'|'cover'){
  const inner=size*(1-2*Math.max(0,Math.min(0.4,padding)));
  const scale=mode==='cover'?Math.max(inner/w,inner/h):Math.min(inner/w,inner/h);
  const dw=w*scale,dh=h*scale;
  return {x:(size-dw)/2,y:(size-dh)/2,width:dw,height:dh};
}

/** Up to two user-visible characters (grapheme clusters, so an emoji counts as one). */
export function faviconText(text:string){
  const trimmed=text.trim();
  type Seg={segment:string};
  const Segmenter=(Intl as unknown as {Segmenter?:new(locale?:string,options?:{granularity:'grapheme'})=>{segment(t:string):Iterable<Seg>}}).Segmenter;
  const parts=Segmenter?Array.from(new Segmenter(undefined,{granularity:'grapheme'}).segment(trimmed),s=>s.segment):Array.from(trimmed);
  return parts.slice(0,2).join('');
}
