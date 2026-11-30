'use client';
import {useEffect,useRef,useState,type PointerEvent} from 'react';
import {Download,Eraser,Loader2,Paintbrush,RotateCcw,Scissors,Undo2,X,FileArchive,ImagePlus} from 'lucide-react';
import FileDrop from '@/components/everyday-tools/FileDrop';
import {canvasToBlob,decodeImage,downloadBlob,useObjectUrls} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import cut from '@/components/new-tools/cutout/cutout.module.css';
import {IMAGE_ACCEPT,MAX_IMAGE_BYTES,baseName,pixelBudget,readImage} from '@/components/new-tools/cutout/image';
import {useSegmentation} from '@/components/new-tools/cutout/useSegmentation';
import {makeSubject,refreshBounds,type Subject} from '@/components/new-tools/cutout/subject';
import {brushStroke,canvasPoint,type BrushMode,type Point} from '@/components/new-tools/cutout/brush';
import {beginToolAnalytics} from '@/lib/analytics';
import {PRODUCT_PRESETS,customSizeError,formatSize,workingSize,type Box} from '@/lib/new-tools/cutout/geometry';
import {renderProduct,toSubject,type Backdrop,type ProductSettings,type ShadowKind} from './render';

type Status='waiting'|'working'|'ready'|'failed';
type Item={id:number;name:string;file:File;thumb:string;status:Status;error?:string;subject?:Subject};
type Format='jpg'|'png'|'webp';
const MAX_ITEMS=10;
const MIME:Record<Format,'image/jpeg'|'image/png'>={jpg:'image/jpeg',png:'image/png',webp:'image/png'};

async function exportBlob(canvas:HTMLCanvasElement,format:Format,quality:number){
  if(format==='webp'){
    const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/webp',quality));
    if(!blob||blob.type!=='image/webp')throw Error('This browser cannot save WebP images. Choose JPG or PNG instead.');
    return blob;
  }
  return canvasToBlob(canvas,MIME[format],format==='jpg'?quality:undefined);
}

export default function ProductPhotoMaker(){
  const segmentation=useSegmentation();
  const urls=useObjectUrls();
  const [items,setItems]=useState<Item[]>([]);
  const itemsRef=useRef<Item[]>([]);itemsRef.current=items;
  const [activeId,setActiveId]=useState<number|null>(null);
  const [presetId,setPresetId]=useState(PRODUCT_PRESETS[0].id);
  const [custom,setCustom]=useState({width:'1500',height:'1500'});
  const [backdrop,setBackdrop]=useState<Backdrop>('white');
  const [color,setColor]=useState('#eaf1fb');
  const [gradient,setGradient]=useState({top:'#ffffff',bottom:'#e7e9ef'});
  const [fill,setFill]=useState(85);
  const [align,setAlign]=useState<'center'|'bottom'>('center');
  const [shadow,setShadow]=useState<ShadowKind>('contact');
  const [intensity,setIntensity]=useState(60);
  const [format,setFormat]=useState<Format>('jpg');
  const [quality,setQuality]=useState(90);
  const [backdropImage,setBackdropImage]=useState<{canvas:HTMLCanvasElement;name:string}|null>(null);
  const [busy,setBusy]=useState(false);
  const [exporting,setExporting]=useState(false);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const [edit,setEdit]=useState<'off'|BrushMode>('off');
  const [brush,setBrush]=useState(30);
  const [version,setVersion]=useState(0);
  const preview=useRef<HTMLCanvasElement>(null);
  const box=useRef<Box|null>(null);
  const stroke=useRef<{last:Point}|null>(null);
  const history=useRef(new Map<number,Uint8ClampedArray[]>());
  const frame=useRef(0);
  const backdropInput=useRef<HTMLInputElement>(null);
  const nextId=useRef(1);

  const preset=PRODUCT_PRESETS.find(p=>p.id===presetId);
  const customW=Number(custom.width),customH=Number(custom.height);
  const sizeError=preset?'':customSizeError(customW,customH);
  const settings:ProductSettings={
    width:preset?preset.width:sizeError?1500:customW,height:preset?preset.height:sizeError?1500:customH,
    backdrop,color,gradientTop:gradient.top,gradientBottom:gradient.bottom,fill:fill/100,align,shadow,intensity:intensity/100
  };
  const active=items.find(i=>i.id===activeId)??null;
  const ready=items.filter(i=>i.status==='ready');

  function update(id:number,patch:Partial<Item>){setItems(list=>list.map(i=>i.id===id?{...i,...patch}:i))}

  // Redraw the preview whenever the product, the settings or the cutout mask change.
  const settingsKey=JSON.stringify(settings);
  useEffect(()=>{
    const canvas=preview.current;
    if(!canvas||!active?.subject)return;
    cancelAnimationFrame(frame.current);
    frame.current=requestAnimationFrame(()=>{
      try{box.current=renderProduct(canvas,active.subject!,JSON.parse(settingsKey) as ProductSettings,backdrop==='image'?backdropImage?.canvas??null:null)}
      catch(e){setError(e instanceof Error?e.message:String(e))}
    });
    return ()=>cancelAnimationFrame(frame.current);
  },[active,settingsKey,backdropImage,backdrop,version]);

  function addFiles(files:File[]){
    setError('');setMessage('');
    const room=MAX_ITEMS-itemsRef.current.length;
    const problems:string[]=[];
    const accepted:Item[]=[];
    for(const file of files){
      if(accepted.length>=room){problems.push(`Only ${MAX_ITEMS} photos can be processed at a time.`);break}
      if(!/\.(jpe?g|png|webp)$/i.test(file.name)){problems.push(`“${file.name}” is not a JPG, PNG or WebP image.`);continue}
      if(file.size>MAX_IMAGE_BYTES){problems.push(`“${file.name}” is larger than 25 MB.`);continue}
      if(!file.size){problems.push(`“${file.name}” is empty.`);continue}
      accepted.push({id:nextId.current++,name:file.name,file,thumb:urls.create(file),status:'waiting'});
    }
    if(problems.length)setError(problems.join(' '));
    if(!accepted.length)return;
    setItems(list=>[...list,...accepted]);
    if(activeId===null)setActiveId(accepted[0].id);
    segmentation.warm();
  }

  function remove(id:number){
    const item=itemsRef.current.find(i=>i.id===id);if(!item)return;
    urls.revoke(item.thumb);history.current.delete(id);
    const rest=itemsRef.current.filter(i=>i.id!==id);
    setItems(rest);
    if(activeId===id)setActiveId(rest[0]?.id??null);
  }

  async function process(){
    const queue=itemsRef.current.filter(i=>i.status==='waiting'||i.status==='failed');
    if(!queue.length||busy)return;
    const measure=beginToolAnalytics('product-photo-maker');
    setBusy(true);setError('');setMessage('');
    let done=0,failed=0;
    for(const [index,item] of queue.entries()){
      if(!itemsRef.current.some(i=>i.id===item.id))continue;
      update(item.id,{status:'working',error:undefined});
      segmentation.setStage(`Photo ${index+1} of ${queue.length}: preparing...`);
      try{
        const loaded=await readImage(item.file,Math.min(pixelBudget(),12_000_000));
        const result=await segmentation.segment(loaded.image);
        const subject=makeSubject(loaded.image,result);
        update(item.id,{status:'ready',subject});
        setActiveId(current=>current===null||current===item.id||!itemsRef.current.find(i=>i.id===current)?.subject?item.id:current);
        done++;
      }catch(e){
        const text=e instanceof Error?e.message:String(e);
        update(item.id,{status:'failed',error:text});failed++;
        if(text==='Cancelled.')break;
      }
    }
    segmentation.setStage('');
    setBusy(false);
    if(done){measure('completed');setMessage(`${done} product photo${done===1?' is':'s are'} ready.${failed?` ${failed} could not be processed.`:''} Check the edges, adjust the settings and download.`)}
    else{measure('failed');setError(e=>e||'No photo could be processed. Check the messages under each photo.')}
  }

  async function chooseBackdrop(file?:File){
    if(!file)return;
    try{
      if(!/\.(jpe?g|png|webp)$/i.test(file.name)||file.size>MAX_IMAGE_BYTES)throw Error('Choose a JPG, PNG or WebP backdrop up to 25 MB.');
      const decoded=await decodeImage(file);
      try{
        const size=workingSize(decoded.width,decoded.height,16_000_000,4000);
        const canvas=document.createElement('canvas');canvas.width=size.width;canvas.height=size.height;
        canvas.getContext('2d')!.drawImage(decoded.source,0,0,size.width,size.height);
        setBackdropImage({canvas,name:file.name});setBackdrop('image');
      }finally{decoded.close()}
    }catch(e){setError(e instanceof Error?e.message:String(e))}
  }

  function pointer(event:PointerEvent<HTMLCanvasElement>){
    const subject=active?.subject;
    if(!subject||!box.current)return null;
    const point=canvasPoint(event);
    const mapped=toSubject(point,box.current,subject);
    return {point:{x:mapped.x,y:mapped.y},radius:Math.max(1,brush/2*point.scale*mapped.scale),subject};
  }
  function down(event:PointerEvent<HTMLCanvasElement>){
    if(edit==='off'||busy)return;
    const hit=pointer(event);if(!hit||!active)return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const stack=history.current.get(active.id)??[];stack.push(hit.subject.alpha.slice());if(stack.length>8)stack.shift();history.current.set(active.id,stack);
    brushStroke(hit.subject,null,hit.point,hit.radius,edit);
    stroke.current={last:hit.point};setVersion(n=>n+1);
  }
  function move(event:PointerEvent<HTMLCanvasElement>){
    if(!stroke.current)return;
    const hit=pointer(event);if(!hit)return;
    brushStroke(hit.subject,stroke.current.last,hit.point,hit.radius,edit==='off'?'erase':edit);
    stroke.current.last=hit.point;setVersion(n=>n+1);
  }
  function up(){
    if(!stroke.current)return;
    stroke.current=null;
    if(active?.subject){refreshBounds(active.subject);setVersion(n=>n+1)}
  }
  function undoEdit(){
    if(!active?.subject)return;
    const stack=history.current.get(active.id);const last=stack?.pop();
    if(last){active.subject.alpha.set(last);refreshBounds(active.subject);setVersion(n=>n+1)}
  }
  function resetEdits(){
    if(!active?.subject)return;
    history.current.delete(active.id);active.subject.alpha.set(active.subject.base);refreshBounds(active.subject);setVersion(n=>n+1);
  }

  const extension=format;
  const fileName=(item:Item)=>`${baseName(item.name)}-${settings.width}x${settings.height}.${extension}`;
  async function render(item:Item){
    const canvas=document.createElement('canvas');
    renderProduct(canvas,item.subject!,settings,backdrop==='image'?backdropImage?.canvas??null:null,format==='jpg');
    return exportBlob(canvas,format,quality/100);
  }
  async function downloadOne(){
    if(!active?.subject||sizeError)return;
    setExporting(true);setError('');
    try{const blob=await render(active);downloadBlob(blob,fileName(active));setMessage(`Saved ${fileName(active)} (${formatSize(blob.size)}).`)}
    catch(e){setError(e instanceof Error?e.message:String(e))}
    finally{setExporting(false)}
  }
  async function downloadAll(){
    if(!ready.length||sizeError)return;
    setExporting(true);setError('');
    try{
      const {default:JSZip}=await import('jszip');
      const zip=new JSZip();const used=new Set<string>();
      for(const item of ready){
        let name=fileName(item),n=2;
        while(used.has(name.toLowerCase()))name=fileName(item).replace(/(\.\w+)$/,`-${n++}$1`);
        used.add(name.toLowerCase());
        zip.file(name,await render(item));
      }
      const blob=await zip.generateAsync({type:'blob',compression:'STORE'});
      downloadBlob(blob,'product-photos.zip');
      setMessage(`Saved ${ready.length} photos in product-photos.zip (${formatSize(blob.size)}).`);
    }catch(e){setError(e instanceof Error?e.message:String(e))}
    finally{setExporting(false)}
  }

  const waiting=items.filter(i=>i.status==='waiting'||i.status==='failed').length;
  const backdrops:[Backdrop,string][]=[['white','White'],['grey','Light grey'],['custom','Colour'],['gradient','Gradient'],['image','Image'],['transparent','Transparent']];
  const shadows:[ShadowKind,string][]=[['none','None'],['contact','Ground shadow'],['drop','Drop shadow'],['reflection','Reflection']];

  return <div className={styles.stack}>
    <FileDrop accept={IMAGE_ACCEPT} multiple disabled={busy||items.length>=MAX_ITEMS} paste title={items.length?'Add more product photos':'Add your product photos'}
      hint={`JPG, PNG or WebP up to 25 MB each, up to ${MAX_ITEMS} photos. Everything is processed on your device.`} button="Choose photos" inputLabel="Choose product photos" onFiles={addFiles}/>
    <p className={styles.info}>The cutout runs on your device with the same AI model as Editgoo’s Remove Background tool. The first use downloads the model (about 190 MB) once; your browser keeps it for later visits. Photos are never uploaded.</p>
    {error&&<p className={styles.error} role="alert">{error}</p>}
    {items.length>0&&<div className={styles.panel+' '+styles.stack}>
      <ul className={cut.items} aria-label="Product photos">
        {items.map((item,index)=><li key={item.id} className={cut.item}>
          {/* eslint-disable-next-line @next/next/no-img-element -- local object URL thumbnail */}
          <button type="button" aria-pressed={item.id===activeId} aria-label={`Show photo ${index+1}: ${item.name}`} onClick={()=>setActiveId(item.id)}><img src={item.thumb} alt=""/></button>
          <span className={cut.itemStatus} data-state={item.status}>{item.status==='waiting'?'Waiting':item.status==='working'?'Cutting out...':item.status==='ready'?'Ready':'Failed'}</span>
          <button type="button" className={styles.linkButton} disabled={busy} onClick={()=>remove(item.id)} aria-label={`Remove ${item.name}`}><X size={14} aria-hidden="true"/> Remove</button>
        </li>)}
      </ul>
      <div className={cut.actions}>
        <button type="button" className={'btn btn-primary '+styles.button} disabled={busy||!waiting} onClick={()=>void process()}>
          {busy?<><Loader2 size={17} className="spin" aria-hidden="true"/>Cutting out...</>:<><Scissors size={17} aria-hidden="true"/>{waiting?`Cut out ${waiting} photo${waiting===1?'':'s'}`:'All photos are cut out'}</>}
        </button>
        {busy&&<button type="button" className={'btn btn-outline '+styles.button} onClick={segmentation.cancel}>Cancel</button>}
      </div>
      <div role="status" aria-live="polite" className={cut.meter}>
        {segmentation.stage&&busy&&<span>{segmentation.stage}</span>}
        {busy&&segmentation.progress!==null&&<progress className={styles.progress} max={100} value={segmentation.progress} aria-label="Model download progress"/>}
      </div>
      {message&&<p className={styles.success} role="status">{message}</p>}
      {active?.status==='failed'&&<p className={styles.error}>{active.name}: {active.error}</p>}
    </div>}
    {active?.subject&&<div className={cut.workspace}>
      <div className={cut.stage}>
        <div className={cut.toolbar} role="toolbar" aria-label="Edge cleanup">
          <button type="button" className={cut.iconButton} aria-pressed={edit==='off'} onClick={()=>setEdit('off')}>View</button>
          <button type="button" className={cut.iconButton} aria-pressed={edit==='erase'} onClick={()=>setEdit('erase')}><Eraser size={17} aria-hidden="true"/>Erase</button>
          <button type="button" className={cut.iconButton} aria-pressed={edit==='restore'} onClick={()=>setEdit('restore')}><Paintbrush size={17} aria-hidden="true"/>Restore</button>
          <button type="button" className={cut.iconButton} aria-label="Undo edge edit" onClick={undoEdit} disabled={!history.current.get(active.id)?.length}><Undo2 size={17} aria-hidden="true"/></button>
          <button type="button" className={cut.iconButton} onClick={resetEdits}><RotateCcw size={17} aria-hidden="true"/>Reset edits</button>
          {edit!=='off'&&<label className={styles.inline} style={{minWidth:180,flex:'1 1 180px'}}><span className={styles.unit}>Brush {brush} px</span><input className={styles.range} type="range" min={4} max={120} value={brush} onChange={e=>setBrush(Number(e.target.value))} aria-label="Brush size"/></label>}
        </div>
        <div className={cut.frame+' '+cut.checker}>
          <canvas ref={preview} data-testid="product-preview" className={cut.preview+(edit!=='off'?' '+cut.previewPainting:'')} aria-label={`Preview of ${active.name} at ${settings.width} × ${settings.height} pixels`}
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}/>
        </div>
        <p className={styles.small}>Preview at {settings.width} × {settings.height} px. Use Erase and Restore to fix edges the AI missed; the checkered pattern marks transparent areas.</p>
      </div>
      <div className={styles.panel+' '+cut.side}>
        <div className={cut.group}>
          <h3>Size</h3>
          <label className={styles.field}><span>Output size</span>
            <select className={styles.select} value={presetId} onChange={e=>setPresetId(e.target.value)}>
              {PRODUCT_PRESETS.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}
              <option value="custom">Custom size</option>
            </select></label>
          {!preset&&<div className={styles.fields}>
            <label className={styles.field}><span>Width (px)</span><input className={styles.input} inputMode="numeric" value={custom.width} aria-invalid={!!sizeError} onChange={e=>setCustom(c=>({...c,width:e.target.value}))}/></label>
            <label className={styles.field}><span>Height (px)</span><input className={styles.input} inputMode="numeric" value={custom.height} aria-invalid={!!sizeError} onChange={e=>setCustom(c=>({...c,height:e.target.value}))}/></label>
          </div>}
          {sizeError&&<p className={styles.error}>{sizeError}</p>}
          <label className={styles.field}><span>Product size: {fill}% of the frame</span><input className={styles.range} type="range" min={40} max={95} value={fill} onChange={e=>setFill(Number(e.target.value))}/></label>
          <div className={styles.choices} role="radiogroup" aria-label="Product position">
            {([['center','Centred'],['bottom','Standing on the bottom']] as const).map(([id,label])=><button key={id} type="button" role="radio" aria-checked={align===id} className={styles.choice} onClick={()=>setAlign(id)}>{label}</button>)}
          </div>
        </div>
        <div className={cut.group}>
          <h3>Backdrop</h3>
          <div className={styles.choices} role="radiogroup" aria-label="Backdrop">
            {backdrops.map(([id,label])=><button key={id} type="button" role="radio" aria-checked={backdrop===id} className={styles.choice}
              onClick={()=>{if(id==='image'&&!backdropImage)backdropInput.current?.click();else setBackdrop(id)}}>{label}</button>)}
          </div>
          {backdrop==='custom'&&<label className={styles.color}><input type="color" value={color} onChange={e=>setColor(e.target.value)} aria-label="Backdrop colour"/><code>{color}</code></label>}
          {backdrop==='gradient'&&<div className={styles.fields}>
            <label className={styles.color}><input type="color" value={gradient.top} onChange={e=>setGradient(g=>({...g,top:e.target.value}))} aria-label="Gradient top colour"/><code>Top</code></label>
            <label className={styles.color}><input type="color" value={gradient.bottom} onChange={e=>setGradient(g=>({...g,bottom:e.target.value}))} aria-label="Gradient bottom colour"/><code>Bottom</code></label>
          </div>}
          {backdrop==='image'&&backdropImage&&<p className={styles.small}>Backdrop: {backdropImage.name} <button type="button" className={styles.linkButton} onClick={()=>backdropInput.current?.click()}><ImagePlus size={14} aria-hidden="true"/> Change</button></p>}
          {backdrop==='transparent'&&format==='jpg'&&<p className={styles.notice}>JPG cannot store transparency, so the backdrop becomes white. Choose PNG or WebP to keep it transparent.</p>}
          <input ref={backdropInput} type="file" hidden accept={IMAGE_ACCEPT} aria-label="Choose a backdrop image" onChange={e=>{void chooseBackdrop(e.target.files?.[0]);e.target.value=''}}/>
        </div>
        <div className={cut.group}>
          <h3>Shadow</h3>
          <div className={styles.choices} role="radiogroup" aria-label="Shadow">
            {shadows.map(([id,label])=><button key={id} type="button" role="radio" aria-checked={shadow===id} className={styles.choice} onClick={()=>setShadow(id)}>{label}</button>)}
          </div>
          {shadow!=='none'&&<label className={styles.field}><span>Shadow strength: {intensity}%</span><input className={styles.range} type="range" min={10} max={100} value={intensity} onChange={e=>setIntensity(Number(e.target.value))}/></label>}
        </div>
        <div className={cut.group}>
          <h3>Download</h3>
          <div className={styles.fields}>
            <label className={styles.field}><span>Format</span>
              <select className={styles.select} value={format} onChange={e=>setFormat(e.target.value as Format)}>
                <option value="jpg">JPG</option><option value="png">PNG</option><option value="webp">WebP</option>
              </select></label>
            {format!=='png'&&<label className={styles.field}><span>Quality: {quality}</span><input className={styles.range} type="range" min={50} max={100} value={quality} onChange={e=>setQuality(Number(e.target.value))}/></label>}
          </div>
          <div className={cut.actions}>
            <button type="button" className={'btn btn-primary '+styles.button} disabled={exporting||!!sizeError} onClick={()=>void downloadOne()}><Download size={17} aria-hidden="true"/>Download this photo</button>
            {ready.length>1&&<button type="button" className={'btn btn-outline '+styles.button} disabled={exporting||!!sizeError} onClick={()=>void downloadAll()}><FileArchive size={17} aria-hidden="true"/>Download all ({ready.length}) as ZIP</button>}
          </div>
        </div>
      </div>
    </div>}
  </div>;
}
