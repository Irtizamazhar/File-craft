/**
 * PNG/JPG to SVG: presets, pixel preprocessing and SVG assembly around imagetracerjs (Unlicense).
 * The tracer turns each colour layer into closed outlines made of line (L) and quadratic curve (Q) segments.
 * buildSvg writes those outlines as <path> elements only: the output never contains the original pixels.
 * embedRasterSvg is the separate, clearly labelled alternative that wraps the original image in <image>.
 */
export type PresetId='logo'|'lineart'|'detailed'|'posterised'|'grayscale'|'smoothed';
export type OutputMode='fill'|'outline';
export type TraceSettings={
  preset:PresetId;
  /** Number of colours in the palette (2–64). Line art always uses black and white. */
  colors:number;
  /** Outlines with fewer edge points than this are dropped (removes specks). */
  pathomit:number;
  /** Error threshold for straight lines and curves (lower follows the pixels more closely). */
  smoothing:number;
  /** Selective blur radius before quantisation (0–5). */
  blur:number;
  /** Brightness cut-off for line art (0–255). */
  threshold:number;
  mode:OutputMode;
  strokeWidth:number;
  /** Output size multiplier (0.25–4). */
  scale:number;
  /** Leave near-white areas empty (transparent) instead of drawing white shapes. */
  dropWhite:boolean;
};

export type Preset={id:PresetId;label:string;hint:string;settings:TraceSettings};
const base:Omit<TraceSettings,'preset'>={colors:8,pathomit:8,smoothing:1,blur:0,threshold:128,mode:'fill',strokeWidth:1,scale:1,dropWhite:false};
export const PRESETS:readonly Preset[]=[
  {id:'logo',label:'Logo / flat colours',hint:'Clean shapes in a few solid colours. Best for logos, icons and flat artwork.',settings:{...base,preset:'logo',colors:8,pathomit:8,smoothing:1}},
  {id:'lineart',label:'Line art (black & white)',hint:'Black shapes on a transparent background. Best for signatures, sketches, text and scanned drawings.',settings:{...base,preset:'lineart',colors:2,pathomit:4,smoothing:.5,dropWhite:true}},
  {id:'detailed',label:'Detailed',hint:'Many colours and small shapes kept. Bigger files that follow the picture more closely.',settings:{...base,preset:'detailed',colors:32,pathomit:0,smoothing:.5}},
  {id:'posterised',label:'Posterised',hint:'A handful of bold colour areas, softened first. A graphic poster look for photos.',settings:{...base,preset:'posterised',colors:6,pathomit:12,smoothing:1,blur:3}},
  {id:'grayscale',label:'Grayscale',hint:'Shades of grey only, for monochrome prints and engraving.',settings:{...base,preset:'grayscale',colors:8,pathomit:8,smoothing:1}},
  {id:'smoothed',label:'Smoothed',hint:'Blurred first and fitted with gentle curves, for soft organic shapes.',settings:{...base,preset:'smoothed',colors:16,pathomit:8,smoothing:.1,blur:5}}
];
export function preset(id:PresetId){return PRESETS.find(p=>p.id===id)??PRESETS[0]}

const clamp=(value:number,min:number,max:number)=>Math.min(max,Math.max(min,Number.isFinite(value)?value:min));

/** Validated settings: every value inside the range the UI offers. */
export function normalizeSettings(s:TraceSettings):TraceSettings{
  return {
    preset:PRESETS.some(p=>p.id===s.preset)?s.preset:'logo',
    colors:s.preset==='lineart'?2:Math.round(clamp(s.colors,2,64)),
    pathomit:Math.round(clamp(s.pathomit,0,64)),
    smoothing:clamp(s.smoothing,.01,10),
    blur:Math.round(clamp(s.blur,0,5)),
    threshold:Math.round(clamp(s.threshold,1,254)),
    mode:s.mode==='outline'?'outline':'fill',
    strokeWidth:clamp(s.strokeWidth,.25,10),
    scale:clamp(s.scale,.25,4),
    dropWhite:!!s.dropWhite
  };
}

export type RGBA={r:number;g:number;b:number;a:number};
/** Options object for ImageTracer.imagedataToTracedata. */
export function tracerOptions(input:TraceSettings){
  const s=normalizeSettings(input);
  return {
    corsenabled:false,ltres:s.smoothing,qtres:s.smoothing,pathomit:s.pathomit,
    rightangleenhance:s.preset!=='smoothed',
    // 2 = deterministic sampling across the image; line art uses a fixed black/white palette.
    colorsampling:2,numberofcolors:s.colors,mincolorratio:0,colorquantcycles:3,layering:0,
    strokewidth:0,linefilter:s.preset==='smoothed',scale:1,roundcoords:s.preset==='detailed'?2:1,viewbox:false,desc:false,lcpr:0,qcpr:0,
    blurradius:s.blur,blurdelta:s.preset==='smoothed'?64:20,
    ...(s.preset==='lineart'?{pal:[{r:0,g:0,b:0,a:255},{r:255,g:255,b:255,a:255}] as RGBA[]}:{})
  };
}

/** Largest size used for tracing; the SVG is scaled back up with the scale setting, not by tracing more pixels. */
export function traceSize(width:number,height:number,maxEdge:number){
  const longest=Math.max(width,height);
  if(longest<=maxEdge)return {width,height,scaled:false};
  const factor=maxEdge/longest;
  return {width:Math.max(1,Math.round(width*factor)),height:Math.max(1,Math.round(height*factor)),scaled:true};
}

const luminance=(r:number,g:number,b:number)=>.2126*r+.7152*g+.0722*b;
/**
 * Prepares RGBA pixels in place for the chosen preset: grayscale for "Grayscale", a hard black/white cut for line art.
 * Transparent pixels become white so they join the background (dropped when "leave white transparent" is on).
 */
export function preprocessPixels(data:Uint8ClampedArray,input:TraceSettings){
  const s=normalizeSettings(input);
  for(let i=0;i<data.length;i+=4){
    const a=data[i+3];
    if(a<128&&(s.preset==='lineart'||s.preset==='grayscale')){data[i]=data[i+1]=data[i+2]=255;data[i+3]=255;continue}
    if(s.preset==='grayscale'){const y=Math.round(luminance(data[i],data[i+1],data[i+2]));data[i]=data[i+1]=data[i+2]=y}
    else if(s.preset==='lineart'){const v=luminance(data[i],data[i+1],data[i+2])<s.threshold?0:255;data[i]=data[i+1]=data[i+2]=v;data[i+3]=255}
  }
  return data;
}

export type Segment={type:'L'|'Q';x1:number;y1:number;x2:number;y2:number;x3?:number;y3?:number};
export type TracedPath={segments:Segment[];holechildren:number[];isholepath:boolean;boundingbox?:number[]};
export type TraceData={layers:TracedPath[][];palette:RGBA[];width:number;height:number};

const round=(value:number,decimals:number)=>{const f=10**decimals;const v=Math.round(value*f)/f;return Object.is(v,-0)?0:v};

/** SVG path data for one outline plus its holes (holes are written in reverse so the non-zero fill rule cuts them out). */
export function pathData(layer:TracedPath[],index:number,scale:number,decimals:number){
  const path=layer[index];
  if(!path||!path.segments.length)return '';
  const n=(v:number)=>String(round(v*scale,decimals));
  const first=path.segments[0];
  let d='M'+n(first.x1)+' '+n(first.y1);
  for(const s of path.segments){
    d+=s.type==='Q'&&s.x3!==undefined&&s.y3!==undefined?'Q'+n(s.x2)+' '+n(s.y2)+' '+n(s.x3)+' '+n(s.y3):'L'+n(s.x2)+' '+n(s.y2);
  }
  d+='Z';
  for(const h of path.holechildren){
    const hole=layer[h];
    if(!hole?.segments.length)continue;
    const last=hole.segments[hole.segments.length-1];
    d+=last.x3!==undefined&&last.y3!==undefined?'M'+n(last.x3)+' '+n(last.y3):'M'+n(last.x2)+' '+n(last.y2);
    for(let i=hole.segments.length-1;i>=0;i--){
      const s=hole.segments[i];
      d+=s.type==='Q'&&s.x3!==undefined?'Q'+n(s.x2)+' '+n(s.y2)+' '+n(s.x1)+' '+n(s.y1):'L'+n(s.x1)+' '+n(s.y1);
    }
    d+='Z';
  }
  return d;
}

const hex=(c:RGBA)=>'#'+[c.r,c.g,c.b].map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
export const isNearWhite=(c:RGBA)=>c.r>=240&&c.g>=240&&c.b>=240;

export type SvgResult={svg:string;paths:number;colors:number;width:number;height:number};
/**
 * Writes the traced outlines as a standalone SVG made only of <path> elements, grouped by colour.
 * Fully transparent colour layers are skipped; with dropWhite, near-white layers are too.
 */
export function buildSvg(trace:TraceData,input:TraceSettings,decimals=1,outputScale?:number):SvgResult{
  // outputScale (when given) replaces the scale setting, e.g. the user's scale × how much the image was reduced for tracing.
  const s={...normalizeSettings(input),...(outputScale!==undefined?{scale:clamp(outputScale,.01,200)}:{})};
  const width=round(trace.width*s.scale,2),height=round(trace.height*s.scale,2);
  const groups:string[]=[];let paths=0,colors=0;
  trace.layers.forEach((layer,l)=>{
    const color=trace.palette[l];
    if(!color||color.a<8)return;
    if(s.dropWhite&&isNearWhite(color))return;
    const shapes:string[]=[];
    layer.forEach((path,p)=>{
      if(path.isholepath)return;
      if(s.preset==='smoothed'&&path.segments.length<3)return;
      const d=pathData(layer,p,s.scale,decimals);
      if(d)shapes.push('<path d="'+d+'"/>');
    });
    if(!shapes.length)return;
    paths+=shapes.length;colors++;
    const opacity=color.a<255?' opacity="'+round(color.a/255,3)+'"':'';
    const c=hex(color);
    // Fill mode adds a hairline stroke in the same colour so neighbouring shapes meet without visible seams.
    const paint=s.mode==='outline'
      ?'fill="none" stroke="'+c+'" stroke-width="'+round(s.strokeWidth,2)+'" stroke-linejoin="round"'
      :'fill="'+c+'" stroke="'+c+'" stroke-width="'+round(.5*s.scale,2)+'" stroke-linejoin="round"';
    groups.push('<g '+paint+opacity+'>'+shapes.join('')+'</g>');
  });
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'">'+
    '<desc>Vector paths traced with Editgoo PNG/JPG to SVG (imagetracerjs)</desc>'+groups.join('')+'</svg>';
  return {svg,paths,colors,width,height};
}

/** The original image wrapped in an SVG <image> element. Not vectorised: it is still pixels and blurs when enlarged. */
export function embedRasterSvg(base64:string,mime:string,width:number,height:number){
  if(!/^image\/(png|jpeg|webp)$/.test(mime))throw Error('Only PNG, JPG and WebP images can be embedded.');
  if(!/^[A-Za-z0-9+/]*={0,2}$/.test(base64))throw Error('The image data is not valid Base64.');
  return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'">'+
    '<desc>Raster image embedded in SVG (not vectorised)</desc>'+
    // xlink:href is understood by browsers and by older vector editors that ignore plain href.
    '<image width="'+width+'" height="'+height+'" xlink:href="data:'+mime+';base64,'+base64+'"/></svg>';
}

/** Counts elements in an SVG string without parsing it as a document. */
export function countPaths(svg:string){return (svg.match(/<path\b/g)??[]).length}
