'use client';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import '@fontsource/dancing-script/400.css';
import '@fontsource/great-vibes/400.css';
import {AlignVerticalJustifyCenter,ArrowDownToLine,ArrowUpToLine,Download,ImageUp,Loader2,Plus} from 'lucide-react';
import {beginToolAnalytics} from '@/lib/analytics';
import {imageFileProblem,imageSizeProblem,outputName,previewScale,formatSize,topHit} from '@/lib/new-tools/canvas-design/layout';
import {createCanvas,decodeImage,downloadBlob,type DecodedImage} from '@/components/everyday-tools/client-utils';
import FileDrop from '@/components/everyday-tools/FileDrop';
import tools from '@/components/everyday-tools/tools.module.css';
import styles from '../canvas-design/design.module.css';
import {canvasBlob,drawSelection,drawText,flattenWhite,loadFont,textBox} from '../canvas-design/draw';
import {LayerList,TextControls,useCanvasEditing} from '../canvas-design/controls';
import {layerId,layerLabel,moveLayer,newTextLayer,type TextLayer} from '../canvas-design/layers';

type Photo=DecodedImage&{name:string;type:string};
type Format='png'|'jpeg'|'webp';
const FORMATS:{id:Format;label:string;mime:'image/png'|'image/jpeg'|'image/webp';ext:string}[]=[
  {id:'png',label:'PNG',mime:'image/png',ext:'png'},{id:'jpeg',label:'JPG',mime:'image/jpeg',ext:'jpg'},{id:'webp',label:'WebP',mime:'image/webp',ext:'webp'}
];
const PREVIEW_SIDE=1600;

/** Default text styling scaled to the photo, so the first caption looks right on small and large images. */
function styledLayer(photo:{width:number;height:number},text:string,y:number):TextLayer{
  const size=Math.max(14,Math.round(Math.min(photo.width,photo.height)*.09));
  return newTextLayer({text,x:Math.round(photo.width/2),y:Math.round(y),size,strokeWidth:Math.max(1,Math.round(size*.06)),shadowBlur:Math.round(size*.15),
    shadowOffset:Math.max(1,Math.round(size*.04)),boxPadding:Math.round(size*.3),boxRadius:Math.round(size*.18)});
}

export default function AddTextToImage(){
  const [photo,setPhoto]=useState<Photo|null>(null);
  const [layers,setLayers]=useState<TextLayer[]>([]);
  const [selected,setSelected]=useState<string|null>(null);
  const [format,setFormat]=useState<Format>('png');
  const [quality,setQuality]=useState(.92);
  const [error,setError]=useState('');
  const [status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  const [fontsReady,setFontsReady]=useState(0);
  const canvas=useRef<HTMLCanvasElement>(null);
  const picker=useRef<HTMLInputElement>(null);
  const photoRef=useRef<Photo|null>(null);
  photoRef.current=photo;
  useEffect(()=>()=>photoRef.current?.close(),[]);

  const scale=photo?previewScale(photo.width,photo.height,PREVIEW_SIDE):1;
  const current=layers.find(l=>l.id===selected)??null;
  const fonts=useMemo(()=>[...new Set(layers.map(l=>l.font))].join('|'),[layers]);

  useEffect(()=>{
    let cancelled=false;
    void Promise.all(fonts.split('|').filter(Boolean).map(font=>loadFont(font,'700'))).then(()=>{if(!cancelled)setFontsReady(n=>n+1)});
    return ()=>{cancelled=true};
  },[fonts]);

  // Preview: the photo scaled down to at most 1600 px, with the layers drawn in full-size image coordinates.
  useEffect(()=>{
    const element=canvas.current;
    if(!element||!photo)return;
    const frame=requestAnimationFrame(()=>{
      const ctx=element.getContext('2d');
      if(!ctx)return;
      ctx.setTransform(1,0,0,1,0,0);
      ctx.clearRect(0,0,element.width,element.height);
      ctx.setTransform(scale,0,0,scale,0,0);
      ctx.drawImage(photo.source,0,0,photo.width,photo.height);
      for(const layer of layers)drawText(ctx,layer);
      const active=layers.find(l=>l.id===selected);
      if(active)drawSelection(ctx,textBox(ctx,active));
    });
    return ()=>cancelAnimationFrame(frame);
  },[photo,layers,selected,scale,fontsReady]);

  const update=useCallback((id:string,patch:Partial<TextLayer>)=>setLayers(all=>all.map(l=>l.id===id?{...l,...patch}:l)),[]);

  async function open(files:File[]){
    const file=files[0];
    if(!file)return;
    setError('');setStatus('');
    const problem=imageFileProblem(file);
    if(problem)return setError(problem);
    setBusy(true);
    try{
      const decoded=await decodeImage(file);
      const sizeProblem=imageSizeProblem(decoded.width,decoded.height);
      if(sizeProblem){decoded.close();throw Error(sizeProblem)}
      photoRef.current?.close();
      const next:Photo={...decoded,name:file.name,type:file.type};
      setPhoto(next);
      setFormat(file.type==='image/jpeg'?'jpeg':file.type==='image/webp'?'webp':'png');
      const first=styledLayer(next,'Your text here',next.height*.84);
      setLayers([first]);setSelected(first.id);
      setStatus(`Opened ${file.name} (${decoded.width} × ${decoded.height}). Drag the text to move it.`);
    }catch(e){setError((e as Error).message)}
    finally{setBusy(false)}
  }

  function addLayer(){
    if(!photo)return;
    const layer=styledLayer(photo,'New text',photo.height/2);
    setLayers(all=>[...all,layer]);setSelected(layer.id);
  }
  function duplicate(id:string){
    const source=layers.find(l=>l.id===id);
    if(!source)return;
    const copy={...source,id:layerId('text'),x:source.x+source.size*.5,y:source.y+source.size*.5};
    setLayers(all=>{const index=all.findIndex(l=>l.id===id);const next=[...all];next.splice(index+1,0,copy);return next});
    setSelected(copy.id);
  }
  function remove(id:string){
    setLayers(all=>all.filter(l=>l.id!==id));
    setSelected(s=>s===id?null:s);
  }
  /** Moves the selected layer to the top, middle or bottom, keeping it fully inside the image. */
  function place(where:'top'|'middle'|'bottom'){
    const ctx=canvas.current?.getContext('2d');
    if(!photo||!current||!ctx)return;
    const box=textBox(ctx,{...current,rotation:0});
    const margin=Math.min(photo.width,photo.height)*.04;
    const y=where==='top'?margin+box.halfH:where==='bottom'?photo.height-margin-box.halfH:photo.height/2;
    update(current.id,{x:photo.width/2,y});
  }

  const editing=useCanvasEditing({
    width:photo?.width??1,height:photo?.height??1,step:Math.max(1,Math.round((photo?Math.min(photo.width,photo.height):100)/200)),
    hit:(x,y)=>{
      const ctx=canvas.current?.getContext('2d');
      if(!ctx)return null;
      const index=topHit(x,y,layers.map(l=>textBox(ctx,l)),(photo?photo.width:1000)*.01);
      return index<0?null:layers[index].id;
    },
    select:setSelected,
    move:(id,dx,dy)=>setLayers(all=>all.map(l=>l.id===id?{...l,x:l.x+dx,y:l.y+dy}:l)),
    remove:()=>{if(selected)remove(selected)}
  });

  async function download(){
    if(!photo)return;
    const spec=FORMATS.find(f=>f.id===format)!;
    const measure=beginToolAnalytics('add-text-to-image');
    setBusy(true);setError('');setStatus('Creating your image…');
    let output:HTMLCanvasElement|null=null;
    try{
      await Promise.all([...new Set(layers.map(l=>l.font))].map(font=>loadFont(font,'700')));
      const {canvas:full,context}=createCanvas(photo.width,photo.height);
      output=full;
      context.drawImage(photo.source,0,0,photo.width,photo.height);
      for(const layer of layers)drawText(context,layer);
      if(spec.id==='jpeg')flattenWhite(context,photo.width,photo.height);
      const blob=await canvasBlob(full,spec.mime,spec.id==='png'?undefined:quality);
      const name=outputName(photo.name,'-with-text',spec.ext);
      downloadBlob(blob,name);
      measure('completed');
      setStatus(`Downloaded ${name}: ${photo.width} × ${photo.height} px, ${formatSize(blob.size)}.`);
    }catch(e){measure('failed');setError((e as Error).message);setStatus('')}
    finally{if(output){output.width=0;output.height=0}setBusy(false)}
  }

  if(!photo)return <div className={tools.stack}>
    <FileDrop accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" title="Add text to a photo" hint="JPG, PNG or WebP up to 25 MB and 40 megapixels. Your image stays on your device."
      button="Choose an image" inputLabel="Choose an image" paste disabled={busy} onFiles={files=>void open(files)}/>
    {busy&&<p className={tools.info} role="status"><Loader2 size={15} className="spin" aria-hidden="true"/> Opening image…</p>}
    {error&&<p className={tools.error} role="alert">{error}</p>}
  </div>;

  return <div className={styles.editor}>
    <div className={styles.stageColumn}>
      <div className={styles.stage}>
        <canvas ref={canvas} className={styles.canvas} width={Math.max(1,Math.round(photo.width*scale))} height={Math.max(1,Math.round(photo.height*scale))}
          tabIndex={0} role="img" aria-label={`Preview of ${photo.name} with ${layers.length} text layer${layers.length===1?'':'s'}. Drag text to move it; arrow keys nudge the selected text.`}
          onPointerDown={editing.onPointerDown} onPointerMove={editing.onPointerMove} onPointerUp={editing.onPointerUp} onPointerCancel={editing.onPointerCancel}
          onKeyDown={event=>editing.onKeyDown(event,selected)}/>
      </div>
      <div className={styles.toolbar}>
        <button type="button" className={'btn btn-primary '+tools.button} onClick={addLayer}><Plus size={17} aria-hidden="true"/>Add text</button>
        <button type="button" className={'btn btn-outline '+tools.buttonSmall} disabled={!current} onClick={()=>place('top')}><ArrowUpToLine size={15} aria-hidden="true"/>Top</button>
        <button type="button" className={'btn btn-outline '+tools.buttonSmall} disabled={!current} onClick={()=>place('middle')}><AlignVerticalJustifyCenter size={15} aria-hidden="true"/>Centre</button>
        <button type="button" className={'btn btn-outline '+tools.buttonSmall} disabled={!current} onClick={()=>place('bottom')}><ArrowDownToLine size={15} aria-hidden="true"/>Bottom</button>
        <button type="button" className={tools.linkButton} onClick={()=>picker.current?.click()}><ImageUp size={15} aria-hidden="true"/> Change image</button>
        <input ref={picker} type="file" hidden accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" aria-label="Choose a different image"
          onChange={event=>{const files=Array.from(event.target.files??[]);event.target.value='';void open(files)}}/>
      </div>
      <p className={styles.hint}>Tip: drag text on the preview, or select the preview and use the arrow keys (Shift moves further).</p>
    </div>
    <div className={tools.stack}>
      <section className={styles.panel} aria-labelledby="att-layers">
        <h2 className={styles.panelTitle} id="att-layers">Text layers</h2>
        <LayerList layers={layers.map(l=>({id:l.id,label:layerLabel(l)}))} selected={selected} onSelect={setSelected}
          onMove={(id,d)=>setLayers(all=>moveLayer(all,id,d))} onDuplicate={duplicate} onDelete={remove} label="Text layers"/>
      </section>
      {current?<section className={styles.panel} aria-labelledby="att-style">
        <h2 className={styles.panelTitle} id="att-style">Edit selected text</h2>
        <TextControls layer={current} scale={Math.min(photo.width,photo.height)} onChange={patch=>update(current.id,patch)}/>
      </section>:<p className={tools.info}>Select a text layer on the preview or in the list to edit it, or add a new one.</p>}
      <section className={styles.panel} aria-labelledby="att-export">
        <h2 className={styles.panelTitle} id="att-export">Download</h2>
        <div className={tools.choices} role="radiogroup" aria-label="Image format">
          {FORMATS.map(f=><button key={f.id} type="button" role="radio" className={tools.choice} aria-checked={format===f.id} onClick={()=>setFormat(f.id)}>{f.label}</button>)}
        </div>
        {format!=='png'&&<label className={tools.field}><span>Quality: {Math.round(quality*100)}%</span>
          <input className={tools.range} type="range" min={.5} max={1} step={.01} value={quality} onChange={event=>setQuality(Number(event.target.value))}/>
        </label>}
        <p className={styles.hint}>Saved at the original size, {photo.width} × {photo.height} pixels.{format==='jpeg'?' Transparent areas become white in JPG.':''}</p>
        <button type="button" className={'btn btn-primary '+tools.button} disabled={busy||!layers.length} onClick={()=>void download()}>
          {busy?<Loader2 size={17} className="spin" aria-hidden="true"/>:<Download size={17} aria-hidden="true"/>}Download {FORMATS.find(f=>f.id===format)!.label}
        </button>
        {!layers.length&&<p className={tools.notice}>Add at least one text layer before downloading.</p>}
      </section>
      {error&&<p className={tools.error} role="alert">{error}</p>}
      {status&&!error&&<p className={tools.success} role="status">{status}</p>}
    </div>
  </div>;
}
