'use client';
import {useCallback,useEffect,useRef,useState,type KeyboardEvent,type PointerEvent} from 'react';
import {Brush,Download,Eraser,Hand,Loader2,Redo2,RotateCcw,Trash2,Undo2,Wand2,ZoomIn,ZoomOut,Eye} from 'lucide-react';
import FileDrop from '@/components/everyday-tools/FileDrop';
import {canvasToBlob,downloadBlob} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import cut from '@/components/new-tools/cutout/cutout.module.css';
import {IMAGE_ACCEPT,baseName,canvasOf,readImage,type LoadedImage} from '@/components/new-tools/cutout/image';
import {canvasPoint,type Point} from '@/components/new-tools/cutout/brush';
import {beginToolAnalytics} from '@/lib/analytics';
import {defaultExpansion,dilateHole,holeCoverage,holeFromOverlay} from '@/lib/new-tools/inpaint/geometry';
import {INPAINT_MODEL,type InpaintMessage,type InpaintRequest,type InpaintWarmup} from '@/lib/new-tools/inpaint/model';

type Tool='paint'|'erase'|'move';
type Stroke={mode:'paint'|'erase';size:number;points:Point[]};
const ZOOMS=[1,1.5,2,3,4];
const TIMEOUT=180_000;
const PAINT='#e0374c';

function drawStroke(context:CanvasRenderingContext2D,stroke:Stroke,from=0){
  context.save();
  context.globalCompositeOperation=stroke.mode==='paint'?'source-over':'destination-out';
  context.strokeStyle=context.fillStyle=PAINT;
  context.lineWidth=stroke.size;context.lineCap='round';context.lineJoin='round';
  const points=stroke.points;
  if(points.length===1||from===points.length-1&&from===0){
    context.beginPath();context.arc(points[0].x,points[0].y,stroke.size/2,0,Math.PI*2);context.fill();
  }else{
    context.beginPath();
    const start=points[Math.max(0,from-1)];
    context.moveTo(start.x,start.y);
    for(let i=Math.max(1,from);i<points.length;i++)context.lineTo(points[i].x,points[i].y);
    context.stroke();
  }
  context.restore();
}

export default function AiObjectRemover(){
  const [loaded,setLoaded]=useState<LoadedImage|null>(null);
  const original=useRef<ImageData|null>(null),current=useRef<ImageData|null>(null),previous=useRef<ImageData|null>(null);
  const base=useRef<HTMLCanvasElement>(null),overlay=useRef<HTMLCanvasElement>(null),frame=useRef<HTMLDivElement>(null);
  const strokes=useRef<Stroke[]>([]),redo=useRef<Stroke[]>([]),drawing=useRef<Stroke|null>(null),pan=useRef<{x:number;y:number;left:number;top:number}|null>(null);
  const worker=useRef<Worker|null>(null),request=useRef(0),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const [tool,setTool]=useState<Tool>('paint');
  const [brush,setBrush]=useState(36);
  const [zoom,setZoom]=useState(1);
  const [expand,setExpand]=useState(true);
  const [format,setFormat]=useState<'png'|'jpg'>('png');
  const [busy,setBusy]=useState(false);
  const [stage,setStage]=useState('');
  const [progress,setProgress]=useState<number|null>(null);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const [comparing,setComparing]=useState(false);
  const [passes,setPasses]=useState(0);
  const [,setVersion]=useState(0);
  const bump=()=>setVersion(n=>n+1);

  const stopWorker=useCallback(()=>{clearTimeout(timer.current);worker.current?.terminate();worker.current=null},[]);
  useEffect(()=>()=>{request.current=0;stopWorker()},[stopWorker]);

  function ensureWorker(){
    if(!worker.current)worker.current=new Worker(new URL('../../../lib/new-tools/inpaint/inpaint.worker.ts',import.meta.url),{type:'module'});
    return worker.current;
  }

  function show(data:ImageData|null){
    const canvas=base.current;if(!canvas||!data)return;
    canvas.width=data.width;canvas.height=data.height;
    canvas.getContext('2d')?.putImageData(data,0,0);
  }
  function redrawOverlay(){
    const canvas=overlay.current,data=current.current;if(!canvas||!data)return;
    if(canvas.width!==data.width||canvas.height!==data.height){canvas.width=data.width;canvas.height=data.height}
    const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)return;
    context.clearRect(0,0,canvas.width,canvas.height);
    for(const stroke of strokes.current)drawStroke(context,stroke);
  }

  // The canvases mount after the image is set, so draw once they exist.
  useEffect(()=>{if(loaded){show(current.current);redrawOverlay()}},[loaded]);

  async function open(files:File[]){
    if(busy)return;
    const file=files[0];if(!file)return;
    setError('');setMessage('');
    try{
      const image=await readImage(file);
      original.current=image.image;current.current=new ImageData(new Uint8ClampedArray(image.image.data),image.image.width,image.image.height);previous.current=null;
      strokes.current=[];redo.current=[];setPasses(0);setZoom(1);setTool('paint');setStage('');
      setLoaded(image);
      show(current.current);redrawOverlay();bump();
      // Start loading the model while the user paints (downloaded once, then cached by the browser).
      try{const warm:InpaintWarmup={id:0,origin:location.origin,warm:true};ensureWorker().postMessage(warm)}catch{/* run() reports problems */}
    }catch(e){setError(e instanceof Error?e.message:String(e))}
  }

  const hasSelection=strokes.current.some(s=>s.mode==='paint');

  function down(event:PointerEvent<HTMLCanvasElement>){
    if(busy||!current.current||comparing)return;
    if(tool==='move'){pan.current={x:event.clientX,y:event.clientY,left:frame.current?.scrollLeft??0,top:frame.current?.scrollTop??0};event.currentTarget.setPointerCapture(event.pointerId);return}
    event.currentTarget.setPointerCapture(event.pointerId);
    const {x,y,scale}=canvasPoint(event);
    drawing.current={mode:tool,size:Math.max(2,brush*scale),points:[{x,y}]};
    const context=overlay.current?.getContext('2d',{willReadFrequently:true});
    if(context)drawStroke(context,drawing.current);
  }
  function move(event:PointerEvent<HTMLCanvasElement>){
    if(pan.current&&frame.current){frame.current.scrollLeft=pan.current.left-(event.clientX-pan.current.x);frame.current.scrollTop=pan.current.top-(event.clientY-pan.current.y);return}
    const stroke=drawing.current;if(!stroke)return;
    const {x,y}=canvasPoint(event);
    stroke.points.push({x,y});
    const context=overlay.current?.getContext('2d',{willReadFrequently:true});
    if(context)drawStroke(context,stroke,stroke.points.length-1);
  }
  function up(){
    pan.current=null;
    if(!drawing.current)return;
    strokes.current.push(drawing.current);drawing.current=null;redo.current=[];
    setMessage('');bump();
  }
  function undo(){const s=strokes.current.pop();if(s){redo.current.push(s);redrawOverlay();bump()}}
  function redoStroke(){const s=redo.current.pop();if(s){strokes.current.push(s);redrawOverlay();bump()}}
  function clearSelection(){strokes.current=[];redo.current=[];redrawOverlay();bump()}

  function run(){
    const image=current.current,canvas=overlay.current;
    if(!image||!canvas||busy)return;
    setError('');setMessage('');
    const context=canvas.getContext('2d',{willReadFrequently:true});
    if(!context){setError('Your browser could not read the selection.');return}
    let hole=holeFromOverlay(context.getImageData(0,0,canvas.width,canvas.height).data);
    if(expand)hole=dilateHole(hole,image.width,image.height,defaultExpansion(image.width,image.height));
    const coverage=holeCoverage(hole);
    if(!coverage){setError('Paint over the object you want to remove first.');return}
    const measure=beginToolAnalytics('ai-object-remover');
    const id=Date.now();request.current=id;
    setBusy(true);setProgress(null);setStage('Starting...');
    const started=performance.now();
    const finish=()=>{clearTimeout(timer.current);setBusy(false);setProgress(null)};
    const fail=(text:string)=>{measure('failed');setError(text);setStage('');finish()};
    const arm=()=>{clearTimeout(timer.current);timer.current=setTimeout(()=>{stopWorker();request.current=0;fail('Processing timed out on this device. Try a smaller image or a smaller selection.')},TIMEOUT)};
    try{
      const active=ensureWorker();
      active.onerror=()=>{stopWorker();fail('The AI worker could not start. Check that your browser supports WebAssembly and has enough memory.')};
      active.onmessage=(event:MessageEvent<InpaintMessage>)=>{
        const data=event.data;
        if(data.id!==id||request.current!==id)return;
        arm();
        if('stage' in data){setStage(data.stage);setProgress(data.progress??null);return}
        if('error' in data){stopWorker();fail(data.error);return}
        previous.current=image;
        current.current=new ImageData(data.result,image.width,image.height);
        strokes.current=[];redo.current=[];
        show(current.current);redrawOverlay();
        setPasses(n=>n+1);setStage('');
        setMessage(`Area filled in ${((performance.now()-started)/1000).toFixed(1)} s. Check the result, paint more areas to repeat, or download.`+(coverage>.35?' Large selections are harder to fill convincingly; removing big objects in smaller parts often looks better.':''));
        measure('completed');finish();bump();
      };
      arm();
      const rgba=new Uint8ClampedArray(image.data);
      const message:InpaintRequest={id,origin:location.origin,width:image.width,height:image.height,rgba,hole};
      active.postMessage(message,[rgba.buffer,hole.buffer]);
    }catch(e){fail(e instanceof Error?e.message:String(e))}
  }

  function cancel(){request.current=0;stopWorker();setBusy(false);setProgress(null);setStage('');setMessage('Cancelled. Your image and selection are unchanged.')}
  function undoRemoval(){if(previous.current){current.current=previous.current;previous.current=null;show(current.current);redrawOverlay();setPasses(n=>Math.max(0,n-1));setMessage('The last fill was undone.');bump()}}
  function startOver(){if(original.current){current.current=new ImageData(new Uint8ClampedArray(original.current.data),original.current.width,original.current.height);previous.current=null;strokes.current=[];redo.current=[];show(current.current);redrawOverlay();setPasses(0);setMessage('Back to your original image.');bump()}}
  function compare(on:boolean){
    if(!passes&&on)return;
    setComparing(on);
    show(on?original.current:current.current);
  }
  function compareKey(event:KeyboardEvent<HTMLButtonElement>,on:boolean){if(event.key===' '||event.key==='Enter'){event.preventDefault();compare(on)}}

  async function download(){
    const image=current.current;if(!image||!loaded)return;
    try{
      setError('');
      const canvas=canvasOf(image);
      let target=canvas;
      if(format==='jpg'){
        const flat=document.createElement('canvas');flat.width=canvas.width;flat.height=canvas.height;
        const context=flat.getContext('2d')!;context.fillStyle='#ffffff';context.fillRect(0,0,flat.width,flat.height);context.drawImage(canvas,0,0);target=flat;
      }
      const blob=await canvasToBlob(target,format==='png'?'image/png':'image/jpeg',.92);
      downloadBlob(blob,`${baseName(loaded.name)}-edited.${format}`);
    }catch(e){setError(e instanceof Error?e.message:String(e))}
  }

  const image=current.current;
  return <div className={styles.stack}>
    {!loaded&&<FileDrop accept={IMAGE_ACCEPT} paste title="Choose a photo to clean up" hint="JPG, PNG or WebP up to 25 MB. The photo is processed on your device and is not uploaded." button="Choose image" inputLabel="Choose an image" onFiles={files=>void open(files)}/>}
    <p className={styles.info}>Runs on your device with the MI-GAN inpainting model. The first time, the model ({INPAINT_MODEL.sizeLabel}) downloads once and your browser keeps it for next time. Your photo is never uploaded.</p>
    {error&&<p className={styles.error} role="alert">{error}</p>}
    {loaded&&image&&<div className={cut.workspace}>
      <div className={cut.stage}>
        <div className={cut.toolbar} role="toolbar" aria-label="Selection tools">
          <button type="button" className={cut.iconButton} aria-pressed={tool==='paint'} onClick={()=>setTool('paint')} disabled={busy}><Brush size={17} aria-hidden="true"/>Brush</button>
          <button type="button" className={cut.iconButton} aria-pressed={tool==='erase'} onClick={()=>setTool('erase')} disabled={busy}><Eraser size={17} aria-hidden="true"/>Eraser</button>
          <button type="button" className={cut.iconButton} aria-pressed={tool==='move'} onClick={()=>setTool('move')} disabled={busy}><Hand size={17} aria-hidden="true"/>Move</button>
          <span className={cut.sep} aria-hidden="true"/>
          <button type="button" className={cut.iconButton} aria-label="Undo brush stroke" onClick={undo} disabled={busy||!strokes.current.length}><Undo2 size={17} aria-hidden="true"/></button>
          <button type="button" className={cut.iconButton} aria-label="Redo brush stroke" onClick={redoStroke} disabled={busy||!redo.current.length}><Redo2 size={17} aria-hidden="true"/></button>
          <button type="button" className={cut.iconButton} onClick={clearSelection} disabled={busy||!strokes.current.length}><Trash2 size={17} aria-hidden="true"/>Clear</button>
          <span className={cut.sep} aria-hidden="true"/>
          <button type="button" className={cut.iconButton} aria-label="Zoom out" onClick={()=>setZoom(z=>ZOOMS[Math.max(0,ZOOMS.indexOf(z)-1)])} disabled={zoom===ZOOMS[0]}><ZoomOut size={17} aria-hidden="true"/></button>
          <span className={cut.zoom} aria-live="polite">{zoom===1?'Fit':Math.round(zoom*100)+'%'}</span>
          <button type="button" className={cut.iconButton} aria-label="Zoom in" onClick={()=>setZoom(z=>ZOOMS[Math.min(ZOOMS.length-1,ZOOMS.indexOf(z)+1)])} disabled={zoom===ZOOMS[ZOOMS.length-1]}><ZoomIn size={17} aria-hidden="true"/></button>
        </div>
        <div ref={frame} className={cut.frame+' '+cut.checker}>
          <div className={cut.layers} style={{width:zoom*100+'%'}}>
            <canvas ref={base} aria-label={comparing?'Original image':'Edited image'}/>
            <canvas ref={overlay} data-testid="mask-overlay" aria-label="Selection layer: paint over objects to remove" style={{visibility:comparing?'hidden':'visible'}}
              className={tool==='move'?cut.moving:cut.painting}
              onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up}/>
          </div>
        </div>
        <p className={styles.small}>{image.width} × {image.height} px{loaded.scaled?` (your photo is ${loaded.original.width} × ${loaded.original.height} px and was scaled down to fit this device's memory, so the download has this smaller size)`:''}. Paint over everything that belongs to the object, including its shadow.</p>
      </div>
      <div className={styles.panel+' '+cut.side}>
        <div className={cut.group}>
          <h3>1. Select what to remove</h3>
          <label className={styles.field}><span>Brush size: {brush} px</span><input className={styles.range} type="range" min={6} max={160} value={brush} onChange={e=>setBrush(Number(e.target.value))}/></label>
          <label className={styles.check}><input type="checkbox" checked={expand} onChange={e=>setExpand(e.target.checked)}/>Expand the selection slightly to cover soft edges</label>
        </div>
        <div className={cut.group}>
          <h3>2. Fill the area</h3>
          <div className={cut.actions}>
            <button type="button" className={'btn btn-primary '+styles.button} onClick={run} disabled={busy||!hasSelection}>{busy?<><Loader2 size={17} className="spin" aria-hidden="true"/>Working...</>:<><Wand2 size={17} aria-hidden="true"/>Remove selected area</>}</button>
            {busy&&<button type="button" className={'btn btn-outline '+styles.button} onClick={cancel}>Cancel</button>}
          </div>
          <div role="status" aria-live="polite" className={cut.meter}>
            {stage&&<span>{stage}</span>}
            {busy&&progress!==null&&<progress className={styles.progress} max={100} value={progress} aria-label="Model download progress"/>}
          </div>
          {message&&<p className={styles.success} role="status">{message}</p>}
        </div>
        <div className={cut.group}>
          <h3>3. Check and download</h3>
          <div className={cut.actions}>
            <button type="button" className={cut.iconButton} disabled={!passes||busy}
              onPointerDown={()=>compare(true)} onPointerUp={()=>compare(false)} onPointerLeave={()=>comparing&&compare(false)} onPointerCancel={()=>compare(false)}
              onKeyDown={e=>compareKey(e,true)} onKeyUp={e=>compareKey(e,false)} onBlur={()=>comparing&&compare(false)}><Eye size={17} aria-hidden="true"/>Hold to see original</button>
            <button type="button" className={cut.iconButton} onClick={undoRemoval} disabled={busy||!previous.current}><Undo2 size={17} aria-hidden="true"/>Undo last fill</button>
            <button type="button" className={cut.iconButton} onClick={startOver} disabled={busy||!passes}><RotateCcw size={17} aria-hidden="true"/>Start over</button>
          </div>
          <div className={styles.row}>
            <label className={styles.field} style={{flex:'1 1 140px'}}><span>Format</span>
              <select className={styles.select} value={format} onChange={e=>setFormat(e.target.value as 'png'|'jpg')}><option value="png">PNG (lossless)</option><option value="jpg">JPG (smaller)</option></select></label>
          </div>
          <div className={cut.actions}>
            <button type="button" className={'btn btn-primary '+styles.button} onClick={()=>void download()} disabled={busy||!passes}><Download size={17} aria-hidden="true"/>Download {format.toUpperCase()}</button>
            <button type="button" className={'btn btn-outline '+styles.button} disabled={busy} onClick={()=>{setLoaded(null);original.current=current.current=previous.current=null;setError('');setMessage('')}}>Choose another image</button>
          </div>
        </div>
      </div>
    </div>}
  </div>;
}
