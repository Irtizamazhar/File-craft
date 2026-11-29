'use client';
import {useEffect,useRef,useState} from 'react';
import ReactCrop,{type Crop} from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import {Download,ImageUp,RotateCcw,RotateCw} from 'lucide-react';
import {formatBytes,readHeader,renameFile,sniffImage} from '@/lib/everyday-tools/image-files';
import {beginToolAnalytics} from '@/lib/analytics';
import {canvasToBlob,createCanvas,decodeImage,downloadBlob,type DecodedImage} from './client-utils';
import FileDrop from './FileDrop';
import styles from './tools.module.css';

const MAX_BYTES=30*1024*1024;
const MAX_PIXELS=50_000_000;
const DISPLAY_EDGE=1600;
const PREVIEW_EDGE=320;
const RATIOS:[string,number|undefined][]=[['Free',undefined],['1:1',1],['4:3',4/3],['16:9',16/9],['3:4',3/4]];
type Rotation=0|90|180|270;
type Source={image:DecodedImage;file:File;kind:'jpeg'|'png'|'webp'};

/** Draws the image rotated clockwise by `rotation`, scaled, then shifted so (offsetX, offsetY) lands at the origin. */
function drawRotated(context:CanvasRenderingContext2D,image:DecodedImage,rotation:Rotation,scale:number,offsetX=0,offsetY=0){
  const {width:w,height:h}=image;
  context.save();
  context.translate(-offsetX,-offsetY);
  context.scale(scale,scale);
  if(rotation===90){context.translate(h,0);context.rotate(Math.PI/2)}
  else if(rotation===180){context.translate(w,h);context.rotate(Math.PI)}
  else if(rotation===270){context.translate(0,w);context.rotate(-Math.PI/2)}
  context.imageSmoothingQuality='high';
  context.drawImage(image.source,0,0);
  context.restore();
}
const rotatedSize=(image:DecodedImage,rotation:Rotation)=>rotation%180?{w:image.height,h:image.width}:{w:image.width,h:image.height};

/** The largest centred crop with the ratio that fits in 90% of the image (or 90% × 90% when free). */
function startCrop(aspect:number|undefined,w:number,h:number):Crop{
  let cw=w*0.9,ch=aspect?cw/aspect:h*0.9;
  if(ch>h*0.9){ch=h*0.9;cw=aspect?ch*aspect:cw}
  const width=cw/w*100,height=ch/h*100;
  return {unit:'%',x:(100-width)/2,y:(100-height)/2,width,height};
}

/** The crop in whole pixels of the rotated full-size image, keeping a fixed ratio exact. */
function pixelCrop(crop:Crop,w:number,h:number,aspect:number|undefined){
  const x=Math.min(w-1,Math.max(0,Math.round(crop.x/100*w))),y=Math.min(h-1,Math.max(0,Math.round(crop.y/100*h)));
  let cw=Math.max(1,Math.min(w-x,Math.round(crop.width/100*w)));
  let ch=Math.max(1,Math.min(h-y,Math.round(crop.height/100*h)));
  if(aspect){const exact=Math.round(cw/aspect);if(exact<=h-y)ch=Math.max(1,exact);else cw=Math.max(1,Math.min(w-x,Math.round(ch*aspect)))}
  return {x,y,width:cw,height:ch};
}

export default function CropImage(){
  const [source,setSource]=useState<Source|null>(null);
  const [rotation,setRotation]=useState<Rotation>(0);
  const [aspect,setAspect]=useState<number|undefined>(undefined);
  const [crop,setCrop]=useState<Crop>();
  const [format,setFormat]=useState<'jpeg'|'png'>('png');
  const [quality,setQuality]=useState(92);
  const [problem,setProblem]=useState('');
  const [saving,setSaving]=useState(false);
  const display=useRef<HTMLCanvasElement>(null);
  const preview=useRef<HTMLCanvasElement>(null);
  const another=useRef<HTMLInputElement>(null);
  const sourceRef=useRef(source);
  sourceRef.current=source;

  useEffect(()=>()=>sourceRef.current?.image.close(),[]);

  // Redraw the editing canvas when the image or its rotation changes.
  useEffect(()=>{
    const canvas=display.current;
    if(!source||!canvas)return;
    const {w,h}=rotatedSize(source.image,rotation);
    const scale=Math.min(1,DISPLAY_EDGE/Math.max(w,h));
    canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
    const context=canvas.getContext('2d')!;
    context.clearRect(0,0,canvas.width,canvas.height);
    drawRotated(context,source.image,rotation,scale);
  },[source,rotation]);

  const size=source?rotatedSize(source.image,rotation):null;
  const area=crop&&size?pixelCrop(crop,size.w,size.h,aspect):null;

  // Small live preview of the cropped result.
  useEffect(()=>{
    const canvas=preview.current;
    if(!source||!area||!canvas)return;
    const scale=Math.min(1,PREVIEW_EDGE/Math.max(area.width,area.height));
    canvas.width=Math.max(1,Math.round(area.width*scale));canvas.height=Math.max(1,Math.round(area.height*scale));
    const context=canvas.getContext('2d')!;
    context.clearRect(0,0,canvas.width,canvas.height);
    if(format==='jpeg'){context.fillStyle='#ffffff';context.fillRect(0,0,canvas.width,canvas.height)}
    drawRotated(context,source.image,rotation,scale,area.x*scale,area.y*scale);
  },[source,rotation,area?.x,area?.y,area?.width,area?.height,format]); // eslint-disable-line react-hooks/exhaustive-deps

  async function choose(files:File[]){
    setProblem('');
    const file=files[0];
    if(!file)return;
    try{
      if(!file.size)throw Error('This file is empty.');
      if(file.size>MAX_BYTES)throw Error('Choose an image up to 30 MB.');
      const kind=sniffImage(await readHeader(file));
      if(kind!=='jpeg'&&kind!=='png'&&kind!=='webp')throw Error('Choose a JPG, PNG or WebP image.');
      const image=await decodeImage(file);
      if(image.width*image.height>MAX_PIXELS){image.close();throw Error(`This image is ${image.width} × ${image.height} pixels. Choose an image up to 50 megapixels.`)}
      sourceRef.current?.image.close();
      setSource({image,file,kind});
      setRotation(0);
      setFormat(kind==='jpeg'?'jpeg':'png');
      setCrop(startCrop(aspect,image.width,image.height));
    }catch(error){setProblem((error as Error).message)}
  }

  function rotate(by:90|-90){
    if(!source)return;
    const next=((rotation+by+360)%360) as Rotation;
    setRotation(next);
    const {w,h}=rotatedSize(source.image,next);
    setCrop(startCrop(aspect,w,h));
  }
  function chooseRatio(value:number|undefined){
    setAspect(value);
    if(size)setCrop(startCrop(value,size.w,size.h));
  }

  async function save(){
    if(!source||!area||saving)return;
    setSaving(true);setProblem('');
    const measure=beginToolAnalytics('crop-image');
    try{
      const {canvas,context}=createCanvas(area.width,area.height);
      if(format==='jpeg'){context.fillStyle='#ffffff';context.fillRect(0,0,area.width,area.height)}
      drawRotated(context,source.image,rotation,1,area.x,area.y);
      const blob=await canvasToBlob(canvas,format==='png'?'image/png':'image/jpeg',format==='jpeg'?quality/100:undefined);
      downloadBlob(blob,renameFile(source.file.name,format==='png'?'png':'jpg','-cropped'));
      measure('completed');
    }catch(error){setProblem((error as Error).message);measure('failed')}
    finally{setSaving(false)}
  }

  if(!source)return <div className={styles.stack}>
    <FileDrop accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" title="Choose an image to crop" hint="JPG, PNG or WebP, up to 30 MB and 50 megapixels. The image is edited on your device." button="Choose image" inputLabel="Choose an image to crop" paste onFiles={files=>void choose(files)}/>
    {problem&&<p className={styles.error} role="alert">{problem}</p>}
  </div>;

  return <div className={styles.splitWide}>
    <div className={styles.panel+' '+styles.stack}>
      <div className={styles.field}>
        <span className={styles.label} id="crop-ratio">Aspect ratio</span>
        <div className={styles.choices} role="group" aria-labelledby="crop-ratio">
          {RATIOS.map(([label,value])=><button type="button" key={label} className={styles.choice} aria-pressed={aspect===value} onClick={()=>chooseRatio(value)}>{label}</button>)}
        </div>
      </div>
      <div className={styles.cropArea}>
        <ReactCrop crop={crop} onChange={(_,percent)=>setCrop(percent)} aspect={aspect} keepSelection minWidth={16} minHeight={16} ruleOfThirds ariaLabels={{cropArea:'Crop area. Use the arrow keys to move it.',nwDragHandle:'Resize from the top left corner',nDragHandle:'Resize from the top edge',neDragHandle:'Resize from the top right corner',eDragHandle:'Resize from the right edge',seDragHandle:'Resize from the bottom right corner',sDragHandle:'Resize from the bottom edge',swDragHandle:'Resize from the bottom left corner',wDragHandle:'Resize from the left edge'}}>
          <canvas ref={display} style={{display:'block',maxWidth:'100%',maxHeight:'min(62vh,560px)'}} aria-label={'Image to crop: '+source.file.name} role="img"/>
        </ReactCrop>
      </div>
      <div className={styles.row}>
        <button type="button" className={'btn btn-outline '+styles.buttonSmall} onClick={()=>rotate(-90)}><RotateCcw size={16} aria-hidden="true"/>Rotate left</button>
        <button type="button" className={'btn btn-outline '+styles.buttonSmall} onClick={()=>rotate(90)}><RotateCw size={16} aria-hidden="true"/>Rotate right</button>
        <button type="button" className={'btn btn-outline '+styles.buttonSmall} onClick={()=>another.current?.click()}><ImageUp size={16} aria-hidden="true"/>Choose another image</button>
        <input ref={another} type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" hidden aria-label="Choose another image" onChange={event=>{const files=Array.from(event.target.files??[]);event.target.value='';void choose(files)}}/>
      </div>
      <p className={styles.small} style={{overflowWrap:'anywhere'}}>{source.file.name} · {source.image.width} × {source.image.height} px · {formatBytes(source.file.size)}</p>
    </div>

    <div className={styles.panel+' '+styles.stack}>
      <h2 className={styles.heading}>Cropped result</h2>
      {area&&<canvas ref={preview} className={styles.cropPreview} role="img" aria-label="Preview of the cropped image"/>}
      {area&&<p className={styles.muted} data-testid="crop-size">{area.width} × {area.height} px</p>}
      <div className={styles.field}>
        <span className={styles.label} id="crop-format">Format</span>
        <div className={styles.choices} role="group" aria-labelledby="crop-format">
          <button type="button" className={styles.choice} aria-pressed={format==='png'} onClick={()=>setFormat('png')}>PNG (lossless)</button>
          <button type="button" className={styles.choice} aria-pressed={format==='jpeg'} onClick={()=>setFormat('jpeg')}>JPG</button>
        </div>
      </div>
      {format==='jpeg'&&<label className={styles.field}><span>JPG quality: {quality}%</span><input className={styles.range} type="range" min={50} max={100} value={quality} onChange={event=>setQuality(Number(event.target.value))}/></label>}
      {format==='jpeg'&&source.kind!=='jpeg'&&<p className={styles.small}>JPG has no transparency, so transparent areas become white.</p>}
      <button type="button" className={'btn btn-primary '+styles.button} disabled={!area||saving} onClick={()=>void save()}><Download size={17} aria-hidden="true"/>{saving?'Saving…':`Download ${format==='png'?'PNG':'JPG'}`}</button>
      {problem&&<p className={styles.error} role="alert">{problem}</p>}
    </div>
  </div>;
}
