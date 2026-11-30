'use client';
import {useEffect,useRef,useState,type PointerEvent} from 'react';
import {Download,Eraser,Loader2,Paintbrush,RotateCcw,Sticker,Undo2} from 'lucide-react';
import FileDrop from '@/components/everyday-tools/FileDrop';
import {canvasToBlob,downloadBlob} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import cut from '@/components/new-tools/cutout/cutout.module.css';
import {IMAGE_ACCEPT,baseName,pixelBudget,readImage} from '@/components/new-tools/cutout/image';
import {useSegmentation} from '@/components/new-tools/cutout/useSegmentation';
import {makeSubject,refreshBounds,type Subject} from '@/components/new-tools/cutout/subject';
import {brushStroke,canvasPoint,type BrushMode,type Point} from '@/components/new-tools/cutout/brush';
import {beginToolAnalytics} from '@/lib/analytics';
import {formatSize,stickerGeometry,type StickerShape} from '@/lib/new-tools/cutout/geometry';
import {fitSquare,renderSticker,webpUnder,type OutlineCache,type StickerSettings} from './render';

/** Longest side of the cut-out subject; larger subjects are scaled down so the outline stays quick to compute. */
const MAX_SUBJECT=2048;
const STICKER_SIZE=512,STICKER_MARGIN=16,WEBP_LIMIT=100*1024;

export default function PhotoToSticker(){
  const segmentation=useSegmentation();
  const [file,setFile]=useState<File|null>(null);
  const [subject,setSubject]=useState<Subject|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const [shape,setShape]=useState<StickerShape>('diecut');
  const [thickness,setThickness]=useState(4);
  const [padding,setPadding]=useState(3);
  const [shadow,setShadow]=useState(true);
  const [color,setColor]=useState('#ffffff');
  const [edit,setEdit]=useState<'off'|BrushMode>('off');
  const [brush,setBrush]=useState(24);
  const [mask,setMask]=useState(0);
  const [exporting,setExporting]=useState(false);
  const preview=useRef<HTMLCanvasElement>(null);
  const cache=useRef<OutlineCache>({key:'',alpha:null});
  const history=useRef<Uint8ClampedArray[]>([]);
  const stroke=useRef<{last:Point}|null>(null);
  const frame=useRef(0);

  const settings:StickerSettings={shape,thicknessPct:thickness,paddingPct:padding,shadow,color};
  const settingsKey=JSON.stringify(settings);

  useEffect(()=>{
    const canvas=preview.current;if(!canvas||!subject)return;
    cancelAnimationFrame(frame.current);
    frame.current=requestAnimationFrame(()=>{
      try{
        const sticker=renderSticker(subject,JSON.parse(settingsKey) as StickerSettings,cache.current,mask);
        canvas.width=sticker.width;canvas.height=sticker.height;
        canvas.getContext('2d')!.drawImage(sticker,0,0);
      }catch(e){setError(e instanceof Error?e.message:String(e))}
    });
    return ()=>cancelAnimationFrame(frame.current);
  },[subject,settingsKey,mask]);

  async function make(chosen:File){
    if(busy)return;
    setFile(chosen);setSubject(null);setError('');setMessage('');history.current=[];cache.current={key:'',alpha:null};
    const measure=beginToolAnalytics('photo-to-sticker');
    setBusy(true);
    try{
      segmentation.setStage('Opening the photo...');
      const loaded=await readImage(chosen,Math.min(pixelBudget(),12_000_000));
      const result=await segmentation.segment(loaded.image);
      const next=makeSubject(loaded.image,result,MAX_SUBJECT);
      setSubject(next);setMask(n=>n+1);setEdit('off');
      setMessage(`Sticker ready (cutout on your device, ${result.backend}). Check the edges, adjust the outline and download.`);
      measure('completed');
    }catch(e){
      const text=e instanceof Error?e.message:String(e);
      setError(text==='Cancelled.'?'':text);if(text==='Cancelled.')setMessage('Cancelled.');
      measure('failed');
    }finally{setBusy(false);segmentation.setStage('')}
  }

  function toSubject(event:PointerEvent<HTMLCanvasElement>){
    if(!subject)return null;
    const p=canvasPoint(event);
    const g=stickerGeometry(subject.bounds.w,subject.bounds.h,settings);
    return {point:{x:subject.bounds.x+p.x-g.subject.x,y:subject.bounds.y+p.y-g.subject.y},radius:Math.max(1,brush/2*p.scale)};
  }
  function down(event:PointerEvent<HTMLCanvasElement>){
    if(edit==='off'||!subject||busy)return;
    const hit=toSubject(event);if(!hit)return;
    event.currentTarget.setPointerCapture(event.pointerId);
    history.current.push(subject.alpha.slice());if(history.current.length>8)history.current.shift();
    brushStroke(subject,null,hit.point,hit.radius,edit);
    stroke.current={last:hit.point};setMask(n=>n+1);
  }
  function move(event:PointerEvent<HTMLCanvasElement>){
    if(!stroke.current||!subject||edit==='off')return;
    const hit=toSubject(event);if(!hit)return;
    brushStroke(subject,stroke.current.last,hit.point,hit.radius,edit);
    stroke.current.last=hit.point;setMask(n=>n+1);
  }
  function up(){
    if(!stroke.current||!subject)return;
    stroke.current=null;refreshBounds(subject);setMask(n=>n+1);
  }
  function undoEdit(){const last=history.current.pop();if(last&&subject){subject.alpha.set(last);refreshBounds(subject);setMask(n=>n+1)}}
  function resetEdits(){if(subject){history.current=[];subject.alpha.set(subject.base);refreshBounds(subject);setMask(n=>n+1)}}

  async function save(kind:'png'|'png512'|'webp512'){
    if(!subject||!file)return;
    setExporting(true);setError('');
    try{
      const sticker=renderSticker(subject,settings,cache.current,mask);
      const name=baseName(file.name)+'-sticker';
      if(kind==='png'){
        const blob=await canvasToBlob(sticker,'image/png');
        downloadBlob(blob,name+'.png');setMessage(`Saved ${name}.png: ${sticker.width} × ${sticker.height} px, ${formatSize(blob.size)}.`);
      }else if(kind==='png512'){
        const blob=await canvasToBlob(fitSquare(sticker,STICKER_SIZE,STICKER_MARGIN),'image/png');
        downloadBlob(blob,name+'-512.png');setMessage(`Saved ${name}-512.png: 512 × 512 px, ${formatSize(blob.size)}.`);
      }else{
        const {blob,quality,fits}=await webpUnder(fitSquare(sticker,STICKER_SIZE,STICKER_MARGIN),WEBP_LIMIT);
        downloadBlob(blob,name+'-512.webp');
        setMessage(`Saved ${name}-512.webp: 512 × 512 px, ${formatSize(blob.size)} at quality ${Math.round(quality*100)}.`+(fits?'':' It is still above 100 KB; some messaging apps may refuse it. A simpler photo or a thinner outline makes smaller files.'));
      }
    }catch(e){setError(e instanceof Error?e.message:String(e))}
    finally{setExporting(false)}
  }

  const shapes:[StickerShape,string][]=[['diecut','Die-cut outline'],['circle','Circle badge'],['rounded','Rounded square']];
  return <div className={styles.stack}>
    <FileDrop accept={IMAGE_ACCEPT} disabled={busy} paste title={subject?'Make another sticker':'Choose a photo for your sticker'}
      hint="JPG, PNG or WebP up to 25 MB. A photo with one clear subject (a person, pet or object) works best." button="Choose photo" inputLabel="Choose a photo" onFiles={files=>{if(files[0])void make(files[0])}}/>
    <p className={styles.info}>The subject is cut out on your device with the same AI model as Editgoo’s Remove Background tool. The first use downloads the model (about 190 MB) once; your browser keeps it for later visits. Your photo is never uploaded.</p>
    {error&&<p className={styles.error} role="alert">{error}</p>}
    {(busy||segmentation.stage)&&<div className={styles.panel+' '+cut.meter} role="status" aria-live="polite">
      <span>{busy&&<Loader2 size={15} className="spin" aria-hidden="true"/>} {segmentation.stage||'Working...'}</span>
      {busy&&segmentation.progress!==null&&<progress className={styles.progress} max={100} value={segmentation.progress} aria-label="Model download progress"/>}
      {busy&&<div><button type="button" className={'btn btn-outline '+styles.buttonSmall} onClick={segmentation.cancel}>Cancel</button></div>}
    </div>}
    {message&&!busy&&<p className={styles.success} role="status">{message}</p>}
    {subject&&<div className={cut.workspace}>
      <div className={cut.stage}>
        <div className={cut.toolbar} role="toolbar" aria-label="Edge cleanup">
          <button type="button" className={cut.iconButton} aria-pressed={edit==='off'} onClick={()=>setEdit('off')}>View</button>
          <button type="button" className={cut.iconButton} aria-pressed={edit==='erase'} onClick={()=>setEdit('erase')}><Eraser size={17} aria-hidden="true"/>Erase</button>
          <button type="button" className={cut.iconButton} aria-pressed={edit==='restore'} onClick={()=>setEdit('restore')}><Paintbrush size={17} aria-hidden="true"/>Restore</button>
          <button type="button" className={cut.iconButton} aria-label="Undo edge edit" onClick={undoEdit} disabled={!history.current.length}><Undo2 size={17} aria-hidden="true"/></button>
          <button type="button" className={cut.iconButton} onClick={resetEdits}><RotateCcw size={17} aria-hidden="true"/>Reset edits</button>
          {edit!=='off'&&<label className={styles.inline} style={{minWidth:180,flex:'1 1 180px'}}><span className={styles.unit}>Brush {brush} px</span><input className={styles.range} type="range" min={4} max={100} value={brush} onChange={e=>setBrush(Number(e.target.value))} aria-label="Brush size"/></label>}
        </div>
        <div className={cut.frame+' '+cut.checker}>
          <canvas ref={preview} data-testid="sticker-preview" className={cut.preview+(edit!=='off'?' '+cut.previewPainting:'')} aria-label="Sticker preview"
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}/>
        </div>
        <p className={styles.small}>The checkered pattern marks transparent areas; it is not part of the sticker. Use Erase and Restore to fix edges the AI missed.</p>
      </div>
      <div className={styles.panel+' '+cut.side}>
        <div className={cut.group}>
          <h3>Shape</h3>
          <div className={styles.choices} role="radiogroup" aria-label="Sticker shape">
            {shapes.map(([id,label])=><button key={id} type="button" role="radio" aria-checked={shape===id} className={styles.choice} onClick={()=>setShape(id)}>{label}</button>)}
          </div>
        </div>
        <div className={cut.group}>
          <h3>Outline</h3>
          <label className={styles.field}><span>{shape==='diecut'?'Outline':'Rim'} thickness: {thickness}%</span><input className={styles.range} type="range" min={0} max={10} step={.5} value={thickness} onChange={e=>setThickness(Number(e.target.value))}/></label>
          <label className={styles.color}><input type="color" value={color} onChange={e=>setColor(e.target.value)} aria-label="Outline colour"/><code>{color}</code></label>
          <label className={styles.field}><span>Padding: {padding}%</span><input className={styles.range} type="range" min={0} max={12} step={1} value={padding} onChange={e=>setPadding(Number(e.target.value))}/></label>
          <label className={styles.check}><input type="checkbox" checked={shadow} onChange={e=>setShadow(e.target.checked)}/>Drop shadow</label>
        </div>
        <div className={cut.group}>
          <h3>Download</h3>
          <div className={cut.actions}>
            <button type="button" className={'btn btn-primary '+styles.button} disabled={exporting} onClick={()=>void save('png')}><Download size={17} aria-hidden="true"/>PNG (full size)</button>
            <button type="button" className={'btn btn-outline '+styles.button} disabled={exporting} onClick={()=>void save('png512')}><Sticker size={17} aria-hidden="true"/>PNG 512 × 512</button>
            <button type="button" className={'btn btn-outline '+styles.button} disabled={exporting} onClick={()=>void save('webp512')}><Sticker size={17} aria-hidden="true"/>WebP 512 × 512</button>
          </div>
          <p className={styles.small}>All downloads keep the transparent background. The WebP version is compressed to try to stay under 100 KB, a limit some messaging apps use for stickers.</p>
        </div>
      </div>
    </div>}
  </div>;
}
