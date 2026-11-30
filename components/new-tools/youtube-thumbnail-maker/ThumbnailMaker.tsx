'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import '@fontsource/dancing-script/400.css';
import '@fontsource/great-vibes/400.css';
import {ArrowRight,Circle,Download,ImagePlus,Loader2,Plus,Square} from 'lucide-react';
import {beginToolAnalytics} from '@/lib/analytics';
import {DURATION_BADGE,THUMBNAIL,encodeUnderLimit,fitRect,formatSize,imageFileProblem,imageSizeProblem,outputName,topHit} from '@/lib/new-tools/canvas-design/layout';
import {createCanvas,decodeImage,downloadBlob} from '@/components/everyday-tools/client-utils';
import tools from '@/components/everyday-tools/tools.module.css';
import styles from '../canvas-design/design.module.css';
import {canvasBlob,drawLayer,drawSelection,layerBox,loadFont} from '../canvas-design/draw';
import {ColorField,Group,LayerList,RangeField,TextControls,Toggle,useCanvasEditing} from '../canvas-design/controls';
import {layerId,layerLabel,moveLayer,newShapeLayer,newTextLayer,type ImageLayer,type Layer,type ShapeKind,type ShapeLayer,type TextLayer} from '../canvas-design/layers';

const {width:W,height:H}=THUMBNAIL;
type Picture={source:HTMLCanvasElement;width:number;height:number;name:string};
type Background={mode:'solid'|'gradient'|'image';color:string;color2:string;angle:number;image:Picture|null;fit:'cover'|'contain';darken:number};
const IMPACT='Impact, Haettenschweiler, "Arial Narrow Bold", sans-serif';
const BLACK='"Arial Black", "Arial Bold", Gadget, sans-serif';

const headline=(text:string,o:Partial<TextLayer>={})=>newTextLayer({text,font:IMPACT,size:120,color:'#ffffff',strokeWidth:6,strokeColor:'#000000',shadowBlur:14,shadowOffset:6,...o});

/** Starter layouts: positions and colours only. Photos you added and a background photo are kept. */
const LAYOUTS:{id:string;label:string;make:()=>{background:Partial<Background>;layers:Layer[]}}[]=[
  {id:'headline',label:'Bold headline',make:()=>({background:{mode:'gradient',color:'#1b1f3b',color2:'#5b2a86',angle:135},layers:[
    headline('HOW I DID IT',{x:420,y:300,size:132,color:'#ffd400',align:'left'}),
    headline('in 7 days',{x:330,y:450,size:84,font:BLACK,strokeWidth:5,align:'left'}),
    newShapeLayer('arrow',{x:960,y:520,width:300,height:120,rotation:-24,fill:'#ffd400',strokeWidth:0})]})},
  {id:'centre',label:'Centred title',make:()=>({background:{mode:'solid',color:'#111827'},layers:[
    newShapeLayer('rect',{x:640,y:330,width:1040,height:220,radius:28,fill:'#e0374c',strokeWidth:0}),
    headline('BIG NEWS',{x:640,y:330,size:160,strokeWidth:0,shadow:false}),
    headline('Everything you need to know',{x:640,y:530,size:56,font:'Arial, Helvetica, sans-serif',bold:true,strokeWidth:3})]})},
  {id:'split',label:'Text and photo',make:()=>({background:{mode:'gradient',color:'#0f766e',color2:'#064e3b',angle:90},layers:[
    newShapeLayer('circle',{x:960,y:370,width:470,height:470,fill:'#ffffff',stroke:'#ffd400',strokeWidth:14}),
    headline('TOP 5\nTIPS',{x:360,y:350,size:150,lineHeight:1,align:'center'}),
    headline('Add your photo →',{x:960,y:370,size:40,font:'Arial, Helvetica, sans-serif',color:'#1f2937',strokeWidth:0,shadow:false})]})},
  {id:'versus',label:'Before / after',make:()=>({background:{mode:'solid',color:'#0b1020'},layers:[
    newShapeLayer('rect',{x:330,y:390,width:560,height:520,radius:22,fill:'#2563eb',strokeWidth:0}),
    newShapeLayer('rect',{x:950,y:390,width:560,height:520,radius:22,fill:'#e0374c',strokeWidth:0}),
    headline('BEFORE',{x:330,y:90,size:96}),headline('AFTER',{x:950,y:90,size:96}),
    newShapeLayer('circle',{x:640,y:390,width:150,height:150,fill:'#ffd400',stroke:'#000000',strokeWidth:6}),
    headline('VS',{x:640,y:392,size:72,color:'#000000',strokeWidth:0,shadow:false})]})}
];

function drawBackground(ctx:CanvasRenderingContext2D,bg:Background){
  ctx.fillStyle=bg.color;ctx.fillRect(0,0,W,H);
  if(bg.mode==='gradient'){
    const r=bg.angle*Math.PI/180,half=(Math.abs(W*Math.cos(r))+Math.abs(H*Math.sin(r)))/2;
    const gradient=ctx.createLinearGradient(W/2-Math.cos(r)*half,H/2-Math.sin(r)*half,W/2+Math.cos(r)*half,H/2+Math.sin(r)*half);
    gradient.addColorStop(0,bg.color);gradient.addColorStop(1,bg.color2);
    ctx.fillStyle=gradient;ctx.fillRect(0,0,W,H);
  }else if(bg.mode==='image'&&bg.image){
    const box=fitRect(bg.image.width,bg.image.height,W,H,bg.fit);
    ctx.drawImage(bg.image.source,box.x,box.y,box.width,box.height);
  }
  if(bg.darken>0){ctx.fillStyle=`rgba(0,0,0,${bg.darken})`;ctx.fillRect(0,0,W,H)}
}

function drawSafeArea(ctx:CanvasRenderingContext2D){
  const b=DURATION_BADGE;
  ctx.save();
  ctx.fillStyle='rgba(0,0,0,.55)';ctx.fillRect(b.x,b.y,b.width,b.height);
  ctx.setLineDash([10,6]);ctx.lineWidth=3;ctx.strokeStyle='#ffd400';ctx.strokeRect(b.x,b.y,b.width,b.height);
  ctx.fillStyle='#ffffff';ctx.font='700 30px Arial, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText('12:34',b.x+b.width/2,b.y+b.height/2);
  ctx.restore();
}

/** Decodes an image file into a canvas no larger than maxSide (a thumbnail never needs more). */
async function readPicture(file:File,maxSide:number):Promise<Picture>{
  const problem=imageFileProblem(file);
  if(problem)throw Error(problem);
  const decoded=await decodeImage(file);
  try{
    const sizeProblem=imageSizeProblem(decoded.width,decoded.height);
    if(sizeProblem)throw Error(sizeProblem);
    const scale=Math.min(1,maxSide/Math.max(decoded.width,decoded.height));
    const {canvas,context}=createCanvas(Math.max(1,Math.round(decoded.width*scale)),Math.max(1,Math.round(decoded.height*scale)));
    context.imageSmoothingQuality='high';
    context.drawImage(decoded.source,0,0,canvas.width,canvas.height);
    return {source:canvas,width:canvas.width,height:canvas.height,name:file.name};
  }finally{decoded.close()}
}

export default function ThumbnailMaker(){
  const initial=useMemo(()=>LAYOUTS[0].make(),[]);
  const [background,setBackground]=useState<Background>({mode:'gradient',color:'#1b1f3b',color2:'#5b2a86',angle:135,image:null,fit:'cover',darken:0,...initial.background});
  const [layers,setLayers]=useState<Layer[]>(initial.layers);
  const [selected,setSelected]=useState<string|null>(initial.layers[0]?.id??null);
  const [layout,setLayout]=useState('headline');
  const [safeArea,setSafeArea]=useState(true);
  const [format,setFormat]=useState<'jpeg'|'png'>('jpeg');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [status,setStatus]=useState('');
  const [fontsReady,setFontsReady]=useState(0);
  const canvas=useRef<HTMLCanvasElement>(null);
  const photoInput=useRef<HTMLInputElement>(null);
  const bgInput=useRef<HTMLInputElement>(null);

  const current=layers.find(l=>l.id===selected)??null;
  const fonts=useMemo(()=>[...new Set(layers.flatMap(l=>l.kind==='text'?[l.font]:[]))].join('|'),[layers]);
  useEffect(()=>{
    let cancelled=false;
    void Promise.all(fonts.split('|').filter(Boolean).map(font=>loadFont(font,'700'))).then(()=>{if(!cancelled)setFontsReady(n=>n+1)});
    return ()=>{cancelled=true};
  },[fonts]);

  useEffect(()=>{
    const element=canvas.current;
    if(!element)return;
    const frame=requestAnimationFrame(()=>{
      const ctx=element.getContext('2d');
      if(!ctx)return;
      ctx.setTransform(1,0,0,1,0,0);
      drawBackground(ctx,background);
      for(const layer of layers)drawLayer(ctx,layer);
      if(safeArea)drawSafeArea(ctx);
      const active=layers.find(l=>l.id===selected);
      if(active)drawSelection(ctx,layerBox(ctx,active));
    });
    return ()=>cancelAnimationFrame(frame);
  },[background,layers,selected,safeArea,fontsReady]);

  function update(id:string,patch:Partial<TextLayer>|Partial<ImageLayer>|Partial<ShapeLayer>){
    setLayers(all=>all.map(l=>l.id===id?{...l,...patch} as Layer:l));
  }
  function add(layer:Layer){setLayers(all=>[...all,layer]);setSelected(layer.id)}
  function remove(id:string){setLayers(all=>all.filter(l=>l.id!==id));setSelected(s=>s===id?null:s)}
  function duplicate(id:string){
    const source=layers.find(l=>l.id===id);
    if(!source)return;
    const copy={...source,id:layerId(source.kind),x:source.x+30,y:source.y+30} as Layer;
    setLayers(all=>{const index=all.findIndex(l=>l.id===id);const next=[...all];next.splice(index+1,0,copy);return next});
    setSelected(copy.id);
  }
  function applyLayout(id:string){
    const choice=LAYOUTS.find(l=>l.id===id);
    if(!choice)return;
    const made=choice.make();
    setLayout(id);
    setBackground(bg=>bg.mode==='image'&&bg.image?bg:{...bg,...made.background});
    setLayers(all=>[...made.layers.filter(l=>l.kind==='shape'),...all.filter(l=>l.kind==='image'),...made.layers.filter(l=>l.kind==='text')]);
    setSelected(made.layers.find(l=>l.kind==='text')?.id??null);
    setStatus('');
  }

  async function addPhoto(file:File|undefined){
    if(!file)return;
    setError('');
    try{
      const picture=await readPicture(file,2000);
      const width=Math.round(Math.min(W*.42,H*.8*picture.width/picture.height));
      add({kind:'image',id:layerId('image'),name:file.name,x:W*.72,y:H*.52,width,rotation:0,opacity:1,source:picture.source,
        naturalWidth:picture.width,naturalHeight:picture.height,outline:0,outlineColor:'#ffffff',shadow:true,radius:0});
    }catch(e){setError((e as Error).message)}
  }
  async function setBackgroundImage(file:File|undefined){
    if(!file)return;
    setError('');
    try{
      const picture=await readPicture(file,2560);
      setBackground(bg=>({...bg,mode:'image',image:picture}));
    }catch(e){setError((e as Error).message)}
  }

  const editing=useCanvasEditing({width:W,height:H,step:2,
    hit:(x,y)=>{
      const ctx=canvas.current?.getContext('2d');
      if(!ctx)return null;
      const index=topHit(x,y,layers.map(l=>layerBox(ctx,l)),8);
      return index<0?null:layers[index].id;
    },
    select:setSelected,
    move:(id,dx,dy)=>setLayers(all=>all.map(l=>l.id===id?{...l,x:l.x+dx,y:l.y+dy}:l)),
    remove:()=>{if(selected)remove(selected)}
  });

  async function download(){
    const measure=beginToolAnalytics('youtube-thumbnail-maker');
    setBusy(true);setError('');setStatus('Creating your thumbnail…');
    let output:HTMLCanvasElement|null=null;
    try{
      await Promise.all(fonts.split('|').filter(Boolean).map(font=>loadFont(font,'700')));
      const {canvas:full,context}=createCanvas(W,H);
      output=full;
      drawBackground(context,background);
      for(const layer of layers)drawLayer(context,layer);
      const firstText=layers.find((l):l is TextLayer=>l.kind==='text')?.text.split('\n')[0]??'';
      if(format==='jpeg'){
        const {blob,quality,fits}=await encodeUnderLimit(q=>canvasBlob(full,'image/jpeg',q),THUMBNAIL.maxBytes);
        const name=outputName(firstText||'thumbnail','-thumbnail','jpg','thumbnail');
        downloadBlob(blob,name);
        if(!fits)setError(`The JPG is ${formatSize(blob.size)} even at ${Math.round(quality*100)}% quality, above the 2 MB thumbnail limit. Simplify the background photo and try again.`);
        setStatus(`Downloaded ${name}: 1280 × 720 px, ${formatSize(blob.size)} (JPG quality ${Math.round(quality*100)}%).`);
      }else{
        const blob=await canvasBlob(full,'image/png');
        const name=outputName(firstText||'thumbnail','-thumbnail','png','thumbnail');
        downloadBlob(blob,name);
        setStatus(`Downloaded ${name}: 1280 × 720 px, ${formatSize(blob.size)}.`+(blob.size>THUMBNAIL.maxBytes?' This PNG is over 2 MB, which YouTube does not accept for thumbnails; download a JPG instead.':''));
      }
      measure('completed');
    }catch(e){measure('failed');setError((e as Error).message);setStatus('')}
    finally{if(output){output.width=0;output.height=0}setBusy(false)}
  }

  return <div className={styles.editor}>
    <div className={styles.stageColumn}>
      <div className={styles.stage}>
        <canvas ref={canvas} className={styles.canvas} width={W} height={H} tabIndex={0} role="img"
          aria-label={`Thumbnail preview, 1280 by 720 pixels, with ${layers.length} layers. Drag a layer to move it; arrow keys nudge the selected layer.`}
          onPointerDown={editing.onPointerDown} onPointerMove={editing.onPointerMove} onPointerUp={editing.onPointerUp} onPointerCancel={editing.onPointerCancel}
          onKeyDown={event=>editing.onKeyDown(event,selected)}/>
      </div>
      <div className={styles.toolbar}>
        <button type="button" className={'btn btn-primary '+tools.buttonSmall} onClick={()=>add(headline('NEW TEXT',{x:W/2,y:H/2,size:110}))}><Plus size={15} aria-hidden="true"/>Text</button>
        <button type="button" className={'btn btn-outline '+tools.buttonSmall} onClick={()=>photoInput.current?.click()}><ImagePlus size={15} aria-hidden="true"/>Photo</button>
        {([['rect','Box',Square],['circle','Circle',Circle],['arrow','Arrow',ArrowRight]] as const).map(([shape,label,Icon])=>
          <button key={shape} type="button" className={'btn btn-outline '+tools.buttonSmall} onClick={()=>add(newShapeLayer(shape as ShapeKind))}><Icon size={15} aria-hidden="true"/>{label}</button>)}
        <input ref={photoInput} type="file" hidden accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" aria-label="Add a photo layer"
          onChange={event=>{const file=event.target.files?.[0];event.target.value='';void addPhoto(file)}}/>
      </div>
      <Toggle label="Show where the video length badge covers the thumbnail (preview only)" checked={safeArea} onChange={setSafeArea}/>
    </div>
    <div className={tools.stack}>
      <section className={styles.panel} aria-labelledby="yt-layouts">
        <h2 className={styles.panelTitle} id="yt-layouts">Starter layouts</h2>
        <div className={styles.templateGrid}>
          {LAYOUTS.map(l=><button key={l.id} type="button" className={styles.template} aria-pressed={layout===l.id} onClick={()=>applyLayout(l.id)}>{l.label}</button>)}
        </div>
        <p className={styles.hint}>A layout replaces the text and shapes. Photos you added and a background photo stay.</p>
      </section>
      <section className={styles.panel} aria-labelledby="yt-bg">
        <h2 className={styles.panelTitle} id="yt-bg">Background</h2>
        <div className={tools.choices} role="radiogroup" aria-label="Background type">
          {([['solid','Colour'],['gradient','Gradient'],['image','Photo']] as const).map(([mode,label])=>
            <button key={mode} type="button" role="radio" className={tools.choice} aria-checked={background.mode===mode}
              onClick={()=>{if(mode==='image'&&!background.image)bgInput.current?.click();else setBackground(bg=>({...bg,mode}))}}>{label}</button>)}
        </div>
        <input ref={bgInput} type="file" hidden accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" aria-label="Choose a background photo"
          onChange={event=>{const file=event.target.files?.[0];event.target.value='';void setBackgroundImage(file)}}/>
        <div className={styles.grid2}>
          <ColorField label={background.mode==='gradient'?'Start colour':background.mode==='image'?'Fill colour':'Colour'} value={background.color} onChange={color=>setBackground(bg=>({...bg,color}))}/>
          {background.mode==='gradient'&&<ColorField label="End colour" value={background.color2} onChange={color2=>setBackground(bg=>({...bg,color2}))}/>}
        </div>
        {background.mode==='gradient'&&<RangeField label="Gradient angle" value={background.angle} min={0} max={360} onChange={angle=>setBackground(bg=>({...bg,angle}))} format={v=>Math.round(v)+'°'}/>}
        {background.mode==='image'&&<>
          <div className={tools.choices} role="radiogroup" aria-label="Photo fit">
            {([['cover','Fill (crop)'],['contain','Fit (no crop)']] as const).map(([fit,label])=>
              <button key={fit} type="button" role="radio" className={tools.choice} aria-checked={background.fit===fit} onClick={()=>setBackground(bg=>({...bg,fit}))}>{label}</button>)}
          </div>
          <button type="button" className={tools.linkButton} onClick={()=>bgInput.current?.click()}>Choose another background photo</button>
        </>}
        <RangeField label="Darken" value={background.darken} min={0} max={.8} step={.05} onChange={darken=>setBackground(bg=>({...bg,darken}))} format={v=>Math.round(v*100)+'%'}/>
      </section>
      <section className={styles.panel} aria-labelledby="yt-layers">
        <h2 className={styles.panelTitle} id="yt-layers">Layers</h2>
        <LayerList layers={layers.map(l=>({id:l.id,label:layerLabel(l)}))} selected={selected} onSelect={setSelected}
          onMove={(id,d)=>setLayers(all=>moveLayer(all,id,d))} onDuplicate={duplicate} onDelete={remove}/>
      </section>
      {current&&<section className={styles.panel} aria-labelledby="yt-edit">
        <h2 className={styles.panelTitle} id="yt-edit">Edit {current.kind==='text'?'text':current.kind==='image'?'photo':'shape'}</h2>
        {current.kind==='text'&&<TextControls layer={current} scale={H} onChange={patch=>update(current.id,patch)}/>}
        {current.kind==='image'&&<div className={tools.stack}>
          <RangeField label="Size" value={current.width} min={40} max={2400} onChange={width=>update(current.id,{width})} format={v=>Math.round(v)+' px'}/>
          <div className={styles.grid2}>
            <RangeField label="Rotation" value={current.rotation} min={-180} max={180} onChange={rotation=>update(current.id,{rotation})} format={v=>Math.round(v)+'°'}/>
            <RangeField label="Opacity" value={current.opacity} min={.05} max={1} step={.05} onChange={opacity=>update(current.id,{opacity})} format={v=>Math.round(v*100)+'%'}/>
            <RangeField label="Rounded corners" value={current.radius} min={0} max={1} step={.05} onChange={radius=>update(current.id,{radius})} format={v=>v>=1?'Round':Math.round(v*100)+'%'}/>
            <RangeField label="Border" value={current.outline} min={0} max={40} onChange={outline=>update(current.id,{outline})} format={v=>Math.round(v)+' px'}/>
          </div>
          <ColorField label="Border colour" value={current.outlineColor} onChange={outlineColor=>update(current.id,{outlineColor})}/>
          <Toggle label="Drop shadow" checked={current.shadow} onChange={shadow=>update(current.id,{shadow})}/>
        </div>}
        {current.kind==='shape'&&<div className={tools.stack}>
          <div className={styles.grid2}>
            <RangeField label="Width" value={current.width} min={20} max={1600} onChange={width=>update(current.id,{width})} format={v=>Math.round(v)+' px'}/>
            <RangeField label="Height" value={current.height} min={20} max={1000} onChange={height=>update(current.id,{height})} format={v=>Math.round(v)+' px'}/>
            <RangeField label="Rotation" value={current.rotation} min={-180} max={180} onChange={rotation=>update(current.id,{rotation})} format={v=>Math.round(v)+'°'}/>
            <RangeField label="Opacity" value={current.opacity} min={.05} max={1} step={.05} onChange={opacity=>update(current.id,{opacity})} format={v=>Math.round(v*100)+'%'}/>
            {current.shape==='rect'&&<RangeField label="Corner radius" value={current.radius} min={0} max={200} onChange={radius=>update(current.id,{radius})} format={v=>Math.round(v)+' px'}/>}
            <RangeField label="Outline width" value={current.strokeWidth} min={0} max={40} onChange={strokeWidth=>update(current.id,{strokeWidth})} format={v=>Math.round(v)+' px'}/>
          </div>
          <div className={styles.grid2}>
            <ColorField label="Fill colour" value={current.fill} onChange={fill=>update(current.id,{fill})}/>
            <ColorField label="Outline colour" value={current.stroke} onChange={stroke=>update(current.id,{stroke})}/>
          </div>
        </div>}
      </section>}
      <section className={styles.panel} aria-labelledby="yt-export">
        <h2 className={styles.panelTitle} id="yt-export">Download</h2>
        <div className={tools.choices} role="radiogroup" aria-label="Thumbnail format">
          <button type="button" role="radio" className={tools.choice} aria-checked={format==='jpeg'} onClick={()=>setFormat('jpeg')}>JPG (under 2 MB)</button>
          <button type="button" role="radio" className={tools.choice} aria-checked={format==='png'} onClick={()=>setFormat('png')}>PNG</button>
        </div>
        <Group title="About the size limit">
          <p className={styles.hint}>Thumbnails are 1280 × 720 pixels (16:9). YouTube accepts JPG, PNG and GIF files up to 2 MB, so the JPG is saved at the highest quality that stays under that limit. The length badge overlay is never included in the download.</p>
        </Group>
        <button type="button" className={'btn btn-primary '+tools.button} disabled={busy} onClick={()=>void download()}>
          {busy?<Loader2 size={17} className="spin" aria-hidden="true"/>:<Download size={17} aria-hidden="true"/>}Download {format==='jpeg'?'JPG':'PNG'}
        </button>
      </section>
      {error&&<p className={tools.error} role="alert">{error}</p>}
      {status&&<p className={tools.success} role="status">{status}</p>}
    </div>
  </div>;
}
