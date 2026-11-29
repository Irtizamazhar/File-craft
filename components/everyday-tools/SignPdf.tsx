'use client';
/* eslint-disable @next/next/no-img-element -- signature previews are local data URLs, which next/image cannot optimise. */
import {useEffect,useRef,useState} from 'react';
import '@fontsource/dancing-script/400.css';
import '@fontsource/great-vibes/400.css';
import {ChevronLeft,ChevronRight,Download,Eraser,FileUp,PenLine,Trash2,Undo2,X} from 'lucide-react';
import type {PDFDocumentProxy} from 'pdfjs-dist';
import {moduleUrl} from '@/lib/module-url';
import {clampBox,placeOnPage,type Box} from '@/lib/everyday-tools/pdf-sign-geometry';
import {formatBytes,readHeader,renameFile,sniffImage} from '@/lib/everyday-tools/image-files';
import {beginToolAnalytics} from '@/lib/analytics';
import {createCanvas,decodeImage,downloadBlob} from './client-utils';
import FileDrop from './FileDrop';
import styles from './tools.module.css';

const MAX_BYTES=100*1024*1024;
const MAX_PAGES=300;
const FONTS=[['Dancing Script','Dancing Script'],['Great Vibes','Great Vibes']] as const;
const INKS=[['#111827','Black'],['#1d3f9a','Blue']] as const;
type Signature={id:number;data:string;width:number;height:number};
type Placement={id:number;page:number;signature:number;box:Box};
type Point={x:number;y:number};

/** Crops a canvas to its non-transparent pixels (plus a small margin) and returns a PNG data URL. */
function trimmed(canvas:HTMLCanvasElement):Signature|null{
  const context=canvas.getContext('2d')!;
  const {width,height}=canvas,data=context.getImageData(0,0,width,height).data;
  let minX=width,minY=height,maxX=-1,maxY=-1;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(data[(y*width+x)*4+3]>8){if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y}
  if(maxX<0)return null;
  const pad=6,x0=Math.max(0,minX-pad),y0=Math.max(0,minY-pad),w=Math.min(width,maxX+pad+1)-x0,h=Math.min(height,maxY+pad+1)-y0;
  const {canvas:out,context:outContext}=createCanvas(w,h);
  outContext.drawImage(canvas,x0,y0,w,h,0,0,w,h);
  return {id:0,data:out.toDataURL('image/png'),width:w,height:h};
}

export default function SignPdf(){
  const [pdf,setPdf]=useState<{file:File;bytes:Uint8Array;doc:PDFDocumentProxy;pages:number}|null>(null);
  const [page,setPage]=useState(1);
  const [view,setView]=useState<{width:number;height:number}|null>(null);
  const [tab,setTab]=useState<'draw'|'type'|'upload'>('draw');
  const [ink,setInk]=useState<string>(INKS[0][0]);
  const [thickness,setThickness]=useState(3);
  const [typed,setTyped]=useState('');
  const [font,setFont]=useState<string>(FONTS[0][0]);
  const [upload,setUpload]=useState<{canvas:HTMLCanvasElement;name:string}|null>(null);
  const [removeWhite,setRemoveWhite]=useState(true);
  const [signatures,setSignatures]=useState<Signature[]>([]);
  const [active,setActive]=useState<number|null>(null);
  const [placements,setPlacements]=useState<Placement[]>([]);
  const [selected,setSelected]=useState<number|null>(null);
  const [problem,setProblem]=useState('');
  const [busy,setBusy]=useState('');
  const [signed,setSigned]=useState<{name:string;size:number}|null>(null);
  const pageCanvas=useRef<HTMLCanvasElement>(null);
  const pad=useRef<HTMLCanvasElement>(null);
  const strokes=useRef<Point[][]>([]);
  const drawing=useRef<Point[]|null>(null);
  const nextId=useRef(1);
  const renderTask=useRef<{cancel():void}|null>(null);
  const uploadInput=useRef<HTMLInputElement>(null);

  useEffect(()=>()=>{void pdf?.doc.destroy()},[pdf]);

  async function choose(files:File[]){
    setProblem('');setSigned(null);
    const file=files[0];
    if(!file)return;
    try{
      if(!file.size)throw Error('This file is empty.');
      if(file.size>MAX_BYTES)throw Error('Choose a PDF up to 100 MB.');
      const bytes=new Uint8Array(await file.arrayBuffer());
      if(new TextDecoder('latin1').decode(bytes.subarray(0,1024)).indexOf('%PDF')<0)throw Error('This file is not a PDF.');
      if(/\/ByteRange\s*\[/.test(new TextDecoder('latin1').decode(bytes)))throw Error('This PDF already has a digital signature. Adding a signature image would change the file and invalidate that signature, so it is not edited.');
      const pdfjs=await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc=await moduleUrl('/pdf.worker.min.mjs');
      let doc:PDFDocumentProxy;
      try{doc=await pdfjs.getDocument({data:bytes.slice(),useSystemFonts:true}).promise}
      catch(error){throw Error((error as Error).name==='PasswordException'?'This PDF is password-protected. Remove the password first, then sign it.':'This PDF could not be opened. It may be damaged.')}
      if(doc.numPages>MAX_PAGES){await doc.destroy();throw Error(`This PDF has ${doc.numPages} pages. Choose a PDF with up to ${MAX_PAGES} pages.`)}
      setPlacements([]);setSelected(null);setPage(1);
      setPdf({file,bytes,doc,pages:doc.numPages});
    }catch(error){setProblem((error as Error).message)}
  }

  // Render the current page.
  useEffect(()=>{
    if(!pdf||!pageCanvas.current)return;
    let cancelled=false;
    void (async()=>{
      const p=await pdf.doc.getPage(page);
      if(cancelled)return;
      const base=p.getViewport({scale:1});
      const scale=Math.min(2,1600/Math.max(base.width,base.height));
      const viewport=p.getViewport({scale});
      const canvas=pageCanvas.current!;
      canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
      renderTask.current?.cancel();
      const task=p.render({canvasContext:canvas.getContext('2d')!,viewport,background:'rgb(255,255,255)'});
      renderTask.current=task;
      try{await task.promise;if(!cancelled)setView({width:base.width,height:base.height})}catch{/* cancelled by a newer render */}
    })();
    return ()=>{cancelled=true};
  },[pdf,page]);

  // Signature pad drawing.
  function redrawPad(){
    const canvas=pad.current;if(!canvas)return;
    const context=canvas.getContext('2d')!;
    context.clearRect(0,0,canvas.width,canvas.height);
    context.strokeStyle=ink;context.lineWidth=thickness*2;context.lineCap='round';context.lineJoin='round';
    for(const stroke of [...strokes.current,...(drawing.current?[drawing.current]:[])]){
      context.beginPath();
      stroke.forEach((point,i)=>i?context.lineTo(point.x,point.y):context.moveTo(point.x,point.y));
      if(stroke.length===1)context.lineTo(stroke[0].x+0.1,stroke[0].y);
      context.stroke();
    }
  }
  useEffect(redrawPad);
  const padPoint=(event:React.PointerEvent<HTMLCanvasElement>)=>{const box=event.currentTarget.getBoundingClientRect();return {x:(event.clientX-box.left)*event.currentTarget.width/box.width,y:(event.clientY-box.top)*event.currentTarget.height/box.height}};

  async function chooseUpload(file:File|undefined){
    setProblem('');
    if(!file)return;
    try{
      if(file.size>5*1024*1024)throw Error('Choose a signature image up to 5 MB.');
      const kind=sniffImage(await readHeader(file));
      if(kind!=='png'&&kind!=='jpeg'&&kind!=='webp')throw Error('Choose a PNG, JPG or WebP image of your signature.');
      const image=await decodeImage(file);
      const scale=Math.min(1,1200/Math.max(image.width,image.height));
      const {canvas,context}=createCanvas(Math.max(1,Math.round(image.width*scale)),Math.max(1,Math.round(image.height*scale)));
      context.drawImage(image.source,0,0,canvas.width,canvas.height);image.close();
      setUpload({canvas,name:file.name});
    }catch(error){setProblem((error as Error).message)}
  }

  async function createSignature(){
    setProblem('');
    let source:HTMLCanvasElement;
    if(tab==='draw'){
      if(!strokes.current.length)return setProblem('Draw your signature in the box first.');
      source=pad.current!;
    }else if(tab==='type'){
      const name=typed.trim();
      if(!name)return setProblem('Type your name first.');
      await document.fonts.load(`96px "${font}"`).catch(()=>[]);
      const {canvas,context}=createCanvas(1400,260);
      context.font=`96px "${font}", cursive`;context.fillStyle=ink;context.textBaseline='middle';
      const width=Math.min(1360,context.measureText(name).width);
      context.fillText(name,20,130,width);
      source=canvas;
    }else{
      if(!upload)return setProblem('Choose an image of your signature first.');
      const {canvas,context}=createCanvas(upload.canvas.width,upload.canvas.height);
      context.drawImage(upload.canvas,0,0);
      if(removeWhite){
        const image=context.getImageData(0,0,canvas.width,canvas.height),d=image.data;
        for(let i=0;i<d.length;i+=4){const light=Math.min(d[i],d[i+1],d[i+2]);if(light>220)d[i+3]=0;else if(light>170)d[i+3]=Math.round(d[i+3]*(220-light)/50)}
        context.putImageData(image,0,0);
      }
      source=canvas;
    }
    const signature=trimmed(source);
    if(!signature)return setProblem('The signature is empty. Draw, type or upload something visible.');
    signature.id=nextId.current++;
    setSignatures(list=>[...list,signature]);setActive(signature.id);
    if(pdf)place(signature);
  }

  function place(signature:Signature){
    if(!view)return;
    const width=0.3,height=width*view.width/view.height*signature.height/signature.width;
    const box=clampBox({x:0.5-width/2,y:0.65,width,height});
    const id=nextId.current++;
    setPlacements(list=>[...list,{id,page,signature:signature.id,box}]);setSelected(id);setSigned(null);
    // Bring the new signature into view; it is placed in the lower part of the page.
    setTimeout(()=>document.querySelector(`[data-placement="${id}"]`)?.scrollIntoView({block:'center',behavior:'smooth'}),50);
  }

  function startMove(placement:Placement,event:React.PointerEvent,resize:boolean){
    event.preventDefault();event.stopPropagation();
    setSelected(placement.id);
    const stage=(event.currentTarget as HTMLElement).closest('[data-stage]')!.getBoundingClientRect();
    const startX=event.clientX,startY=event.clientY,origin=placement.box,ratio=origin.height/origin.width;
    const onMove=(e:PointerEvent)=>{
      const dx=(e.clientX-startX)/stage.width,dy=(e.clientY-startY)/stage.height;
      const box=resize?{...origin,width:origin.width+dx,height:(origin.width+dx)*ratio}:{...origin,x:origin.x+dx,y:origin.y+dy};
      setPlacements(list=>list.map(p=>p.id===placement.id?{...p,box:clampBox(box)}:p));setSigned(null);
    };
    const onUp=()=>{window.removeEventListener('pointermove',onMove);window.removeEventListener('pointerup',onUp)};
    window.addEventListener('pointermove',onMove);window.addEventListener('pointerup',onUp);
  }

  function keyMove(placement:Placement,event:React.KeyboardEvent){
    const step=event.shiftKey?0.05:0.01;
    const moves:Record<string,[number,number]>={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]};
    if(event.key==='Delete'||event.key==='Backspace'){event.preventDefault();setPlacements(list=>list.filter(p=>p.id!==placement.id));return}
    const grow=event.key==='+'||event.key==='='?1.05:event.key==='-'?1/1.05:0;
    if(!moves[event.key]&&!grow)return;
    event.preventDefault();
    const b=placement.box;
    const box=grow?{...b,width:b.width*grow,height:b.height*grow}:{...b,x:b.x+moves[event.key][0],y:b.y+moves[event.key][1]};
    setPlacements(list=>list.map(p=>p.id===placement.id?{...p,box:clampBox(box)}:p));setSigned(null);
  }

  async function exportPdf(){
    if(!pdf||!placements.length||busy)return;
    setProblem('');setBusy('Signing the PDF');
    const measure=beginToolAnalytics('sign-pdf');
    try{
      const {PDFDocument,degrees}=await import('pdf-lib');
      let doc;
      try{doc=await PDFDocument.load(pdf.bytes,{updateMetadata:false})}catch{throw Error('This PDF could not be edited. It may be encrypted or damaged.')}
      const images=new Map<number,Awaited<ReturnType<typeof doc.embedPng>>>();
      for(const placement of placements){
        const signature=signatures.find(s=>s.id===placement.signature);
        if(!signature)continue;
        let image=images.get(signature.id);
        if(!image){image=await doc.embedPng(signature.data);images.set(signature.id,image)}
        const target=doc.getPage(placement.page-1);
        const crop=target.getCropBox();
        const where=placeOnPage(placement.box,crop,target.getRotation().angle);
        target.drawImage(image,{x:where.x,y:where.y,width:where.width,height:where.height,rotate:degrees(where.rotate)});
      }
      const bytes=await doc.save();
      const name=renameFile(pdf.file.name,'pdf','-signed');
      downloadBlob(new Blob([bytes],{type:'application/pdf'}),name);
      setSigned({name,size:bytes.length});
      measure('completed');
    }catch(error){setProblem((error as Error).message);measure('failed')}
    finally{setBusy('')}
  }

  const onPage=placements.filter(p=>p.page===page);
  return <div className={styles.stack}>
    {!pdf&&<FileDrop accept=".pdf,application/pdf" title="Choose a PDF to sign" hint="Up to 100 MB and 300 pages. The PDF is signed on your device and never uploaded." button="Choose PDF" inputLabel="Choose a PDF to sign" onFiles={files=>void choose(files)}/>}
    {problem&&<p className={styles.error} role="alert">{problem}</p>}
    <div className={styles.splitWide}>
      {pdf&&<div className={styles.panel+' '+styles.stack}>
        <div className={styles.row} style={{justifyContent:'space-between'}}>
          <h2 className={styles.heading} style={{overflowWrap:'anywhere'}}>{pdf.file.name}</h2>
          <span className={styles.small}>{pdf.pages} {pdf.pages===1?'page':'pages'} · {formatBytes(pdf.file.size)}</span>
        </div>
        <div className={styles.row}>
          <button type="button" className={'btn btn-outline '+styles.buttonSmall} disabled={page<=1} onClick={()=>setPage(page-1)} aria-label="Previous page"><ChevronLeft size={16} aria-hidden="true"/></button>
          <label className={styles.inline}><span className={styles.small}>Page</span><select className={styles.select} style={{width:'auto'}} value={page} onChange={event=>setPage(Number(event.target.value))}>{Array.from({length:pdf.pages},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select><span className={styles.small}>of {pdf.pages}</span></label>
          <button type="button" className={'btn btn-outline '+styles.buttonSmall} disabled={page>=pdf.pages} onClick={()=>setPage(page+1)} aria-label="Next page"><ChevronRight size={16} aria-hidden="true"/></button>
        </div>
        <div data-stage="" style={{position:'relative',width:'100%',lineHeight:0,border:'1px solid #e3e6ef',borderRadius:6,overflow:'hidden',touchAction:'none'}} onPointerDown={()=>setSelected(null)}>
          <canvas ref={pageCanvas} style={{width:'100%',height:'auto',display:'block'}} role="img" aria-label={`Page ${page} of ${pdf.file.name}`}/>
          {onPage.map(placement=>{
            const signature=signatures.find(s=>s.id===placement.signature);
            if(!signature)return null;
            const b=placement.box,isSelected=selected===placement.id;
            return <div key={placement.id} role="button" tabIndex={0} aria-label="Placed signature. Drag or use the arrow keys to move it, plus and minus to resize, Delete to remove." data-testid="placed-signature" data-placement={placement.id}
              onPointerDown={event=>startMove(placement,event,false)} onKeyDown={event=>keyMove(placement,event)} onFocus={()=>setSelected(placement.id)}
              style={{position:'absolute',left:b.x*100+'%',top:b.y*100+'%',width:b.width*100+'%',height:b.height*100+'%',cursor:'move',outline:isSelected?'2px dashed #d52e43':'1px dashed #d52e4366',outlineOffset:2,touchAction:'none'}}>
              <img src={signature.data} alt="" draggable={false} style={{width:'100%',height:'100%',pointerEvents:'none',userSelect:'none'}}/>
              {isSelected&&<>
                <span role="presentation" onPointerDown={event=>startMove(placement,event,true)} style={{position:'absolute',right:-9,bottom:-9,width:18,height:18,borderRadius:4,background:'#fff',border:'2px solid #d52e43',cursor:'nwse-resize'}} data-testid="resize-handle"/>
                <button type="button" aria-label="Remove this signature" onPointerDown={event=>event.stopPropagation()} onClick={()=>setPlacements(list=>list.filter(p=>p.id!==placement.id))} style={{position:'absolute',right:-12,top:-12,width:24,height:24,borderRadius:12,border:'1px solid #d52e43',background:'#fff',color:'#a3203a',display:'grid',placeItems:'center',padding:0,lineHeight:1}}><X size={14} aria-hidden="true"/></button>
              </>}
            </div>;
          })}
        </div>
        <p className={styles.small}>{placements.length?`${placements.length} ${placements.length===1?'signature':'signatures'} placed${placements.length!==onPage.length?` (${onPage.length} on this page)`:''}.`:'Create a signature, then place it on the page.'}</p>
      </div>}
      {pdf&&<div className={styles.panel+' '+styles.stack}>
        <h2 className={styles.heading}>Your signature</h2>
        <div className={styles.choices} role="group" aria-label="Signature type">
          {([['draw','Draw'],['type','Type'],['upload','Upload']] as const).map(([value,label])=><button type="button" key={value} className={styles.choice} aria-pressed={tab===value} onClick={()=>setTab(value)}>{label}</button>)}
        </div>
        {tab!=='upload'&&<div className={styles.row}>{INKS.map(([value,label])=><button type="button" key={value} className={styles.choice} aria-pressed={ink===value} onClick={()=>setInk(value)}><span aria-hidden="true" style={{display:'inline-block',width:12,height:12,borderRadius:6,background:value,marginRight:6,verticalAlign:-1}}/>{label}</button>)}</div>}
        {tab==='draw'&&<>
          <canvas ref={pad} width={900} height={300} data-testid="signature-pad" aria-label="Signature drawing area. Draw with your mouse, finger or pen." role="img"
            style={{width:'100%',aspectRatio:'3 / 1',border:'2px dashed #e3d6dc',borderRadius:12,background:'#fff',touchAction:'none',cursor:'crosshair'}}
            onPointerDown={event=>{event.currentTarget.setPointerCapture(event.pointerId);drawing.current=[padPoint(event)];redrawPad()}}
            onPointerMove={event=>{if(drawing.current){drawing.current.push(padPoint(event));redrawPad()}}}
            onPointerUp={()=>{if(drawing.current){strokes.current.push(drawing.current);drawing.current=null;redrawPad()}}}/>
          <div className={styles.row}>
            <label className={styles.inline} style={{flex:1}}><span className={styles.small}>Pen</span><input className={styles.range} type="range" min={1} max={8} value={thickness} onChange={event=>setThickness(Number(event.target.value))} aria-label="Pen thickness"/></label>
            <button type="button" className={styles.linkButton} onClick={()=>{strokes.current.pop();redrawPad()}}><Undo2 size={15} aria-hidden="true"/> Undo</button>
            <button type="button" className={styles.linkButton} onClick={()=>{strokes.current=[];redrawPad()}}><Eraser size={15} aria-hidden="true"/> Clear</button>
          </div>
        </>}
        {tab==='type'&&<>
          <label className={styles.field}><span>Your name</span><input className={styles.input} value={typed} maxLength={60} onChange={event=>setTyped(event.target.value)} autoComplete="name"/></label>
          <div className={styles.stack} style={{gap:8}}>
            {FONTS.map(([family,label])=><button type="button" key={family} className={styles.choice} aria-pressed={font===family} onClick={()=>setFont(family)} style={{fontFamily:`"${family}", cursive`,fontSize:30,fontWeight:400,textAlign:'left',color:ink,borderRadius:12,minHeight:60}} aria-label={`Style: ${label}`}>{typed||'Your signature'}</button>)}
          </div>
        </>}
        {tab==='upload'&&<>
          <div className={styles.row}>
            <button type="button" className={'btn btn-outline '+styles.buttonSmall} onClick={()=>uploadInput.current?.click()}><FileUp size={16} aria-hidden="true"/>{upload?'Choose another image':'Choose signature image'}</button>
            {upload&&<span className={styles.small} style={{overflowWrap:'anywhere'}}>{upload.name}</span>}
            <input ref={uploadInput} type="file" accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp" hidden aria-label="Choose a signature image" onChange={event=>{void chooseUpload(event.target.files?.[0]);event.target.value=''}}/>
          </div>
          <label className={styles.check}><input type="checkbox" checked={removeWhite} onChange={event=>setRemoveWhite(event.target.checked)}/>Make the white background transparent</label>
        </>}
        <button type="button" className={'btn btn-primary '+styles.button} onClick={()=>void createSignature()}><PenLine size={17} aria-hidden="true"/>Add signature to page {page}</button>
        {signatures.length>0&&<div className={styles.stack} style={{gap:8}}>
          <span className={styles.label}>Your signatures</span>
          <div className={styles.row}>{signatures.map(signature=><button type="button" key={signature.id} className={styles.choice} aria-pressed={active===signature.id} onClick={()=>{setActive(signature.id);place(signature)}} style={{borderRadius:10,padding:6,background:'#fff'}} aria-label={`Place this signature on page ${page}`}><img src={signature.data} alt="" style={{height:36,maxWidth:140,objectFit:'contain',display:'block'}}/></button>)}</div>
          <span className={styles.small}>Select a signature to place it again on page {page}.</span>
        </div>}
        <div className={styles.row}>
          <button type="button" className={'btn btn-primary '+styles.button} disabled={!placements.length||!!busy} onClick={()=>void exportPdf()}><Download size={17} aria-hidden="true"/>{busy||'Download signed PDF'}</button>
          {placements.length>0&&<button type="button" className={styles.linkButton} onClick={()=>{setPlacements([]);setSigned(null)}}><Trash2 size={15} aria-hidden="true"/> Remove all</button>}
        </div>
        {signed&&<p className={styles.success} data-testid="signed-result">Downloaded {signed.name} ({formatBytes(signed.size)}).</p>}
        <p className={styles.small}>This adds an image of your signature. It is not a certified digital signature and does not verify identity.</p>
        <button type="button" className={styles.linkButton} style={{justifySelf:'start'}} onClick={()=>{void pdf.doc.destroy();setPdf(null);setPlacements([]);setSigned(null)}}>Choose another PDF</button>
      </div>}
    </div>
  </div>;
}
