import type {Align} from '@/lib/new-tools/canvas-design/layout';

/** Layer types shared by Add Text to Image and the YouTube Thumbnail Maker. Coordinates are canvas pixels; x/y is the centre. */
export type TextLayer={
  kind:'text';id:string;text:string;x:number;y:number;
  font:string;size:number;color:string;bold:boolean;italic:boolean;align:Align;letterSpacing:number;lineHeight:number;
  strokeColor:string;strokeWidth:number;
  shadow:boolean;shadowColor:string;shadowBlur:number;shadowOffset:number;
  box:boolean;boxColor:string;boxOpacity:number;boxPadding:number;boxRadius:number;
  opacity:number;rotation:number;
};
export type ImageLayer={
  kind:'image';id:string;name:string;x:number;y:number;width:number;rotation:number;opacity:number;
  source:CanvasImageSource;naturalWidth:number;naturalHeight:number;
  outline:number;outlineColor:string;shadow:boolean;radius:number;
};
export type ShapeKind='rect'|'circle'|'arrow';
export type ShapeLayer={
  kind:'shape';id:string;shape:ShapeKind;x:number;y:number;width:number;height:number;rotation:number;opacity:number;
  fill:string;stroke:string;strokeWidth:number;radius:number;
};
export type Layer=TextLayer|ImageLayer|ShapeLayer;

export type FontOption={label:string;css:string};
/** Web-safe stacks plus the two script fonts bundled with the site (@fontsource, SIL Open Font Licence). */
export const FONT_OPTIONS:readonly FontOption[]=[
  {label:'Arial',css:'Arial, Helvetica, sans-serif'},
  {label:'Arial Black',css:'"Arial Black", "Arial Bold", Gadget, sans-serif'},
  {label:'Impact',css:'Impact, Haettenschweiler, "Arial Narrow Bold", sans-serif'},
  {label:'Verdana',css:'Verdana, Geneva, sans-serif'},
  {label:'Trebuchet MS',css:'"Trebuchet MS", Tahoma, sans-serif'},
  {label:'Georgia',css:'Georgia, "Times New Roman", serif'},
  {label:'Times New Roman',css:'"Times New Roman", Times, serif'},
  {label:'Courier New',css:'"Courier New", Courier, monospace'},
  {label:'Dancing Script',css:'"Dancing Script", cursive'},
  {label:'Great Vibes',css:'"Great Vibes", cursive'}
];

let counter=0;
export function layerId(prefix='layer'){counter+=1;return `${prefix}-${Date.now().toString(36)}-${counter}`}

export function newTextLayer(overrides:Partial<TextLayer>={}):TextLayer{
  return {
    kind:'text',id:layerId('text'),text:'Your text',x:0,y:0,
    font:FONT_OPTIONS[0].css,size:64,color:'#ffffff',bold:true,italic:false,align:'center',letterSpacing:0,lineHeight:1.15,
    strokeColor:'#000000',strokeWidth:3,
    shadow:true,shadowColor:'#000000',shadowBlur:8,shadowOffset:3,
    box:false,boxColor:'#000000',boxOpacity:.55,boxPadding:16,boxRadius:10,
    opacity:1,rotation:0,...overrides
  };
}

export function newShapeLayer(shape:ShapeKind,overrides:Partial<ShapeLayer>={}):ShapeLayer{
  return {kind:'shape',id:layerId('shape'),shape,x:640,y:360,width:shape==='circle'?260:shape==='arrow'?320:420,height:shape==='circle'?260:shape==='arrow'?140:200,
    rotation:0,opacity:1,fill:shape==='arrow'?'#ffd400':'#e0374c',stroke:'#ffffff',strokeWidth:shape==='arrow'?0:6,radius:shape==='rect'?24:0,...overrides};
}

/** Short label for layer lists. */
export function layerLabel(layer:Layer){
  if(layer.kind==='text')return layer.text.replace(/\s+/g,' ').trim().slice(0,28)||'(empty text)';
  if(layer.kind==='image')return 'Image: '+(layer.name.slice(0,22)||'photo');
  return layer.shape==='rect'?'Rectangle':layer.shape==='circle'?'Circle':'Arrow';
}

/** Moves the layer with this id one step up (towards the front) or down in drawing order. */
export function moveLayer<T extends {id:string}>(layers:T[],id:string,direction:1|-1){
  const index=layers.findIndex(l=>l.id===id),target=index+direction;
  if(index<0||target<0||target>=layers.length)return layers;
  const next=[...layers];[next[index],next[target]]=[next[target],next[index]];
  return next;
}
