'use client';
import {useEffect,useRef,useState} from 'react';
import '@fontsource/dancing-script/400.css';
import '@fontsource/great-vibes/400.css';
import {Download,FileArchive,FileText,ImagePlus,Loader2,Trash2,X} from 'lucide-react';
import {beginToolAnalytics} from '@/lib/analytics';
import {MAX_NAMES,formatSize,imageFileProblem,imageSizeProblem,pagePixels,pagePoints,parseNames,safeBaseName} from '@/lib/new-tools/canvas-design/layout';
import {NAME_FONTS,TEMPLATES,certificateFileNames,nameRect,type BorderStyle,type CertificateTemplate,type NameFont} from '@/lib/new-tools/certificate-designer';
import {createCanvas,decodeImage,downloadBlob} from '@/components/everyday-tools/client-utils';
import tools from '@/components/everyday-tools/tools.module.css';
import styles from '../canvas-design/design.module.css';
import {canvasBlob,loadFont} from '../canvas-design/draw';
import {ColorField,Group,Toggle} from '../canvas-design/controls';
import {drawCertificate,drawName,type Design,type Picture} from './render';

const PREVIEW_DPI=100;
const BORDERS:[BorderStyle,string][]=[['ornate','Ornate'],['double','Double line'],['single','Single line'],['dotted','Dotted'],['none','No border']];

function initialDesign():Design{
  const t=TEMPLATES.classic;
  return {template:'classic',border:t.border,primary:t.primary,accent:t.accent,paper:t.paper,headingFont:t.headingFont,nameFont:t.nameFont,
    size:'a4',orientation:'landscape',organisation:'Your organisation',heading:'Certificate of Achievement',subheading:'Awarded for excellence',
    presented:'This certificate is proudly presented to',recipient:'Alex Morgan',
    description:'In recognition of outstanding dedication, hard work and the successful completion of the programme.',
    showDate:true,date:'',signatureCount:2,
    signatures:[{name:'Jordan Lee',title:'Programme Director',image:null},{name:'Sam Patel',title:'Head of Training',image:null}],
    logo:null,seal:true,sealText:'Award of excellence'};
}

async function readPicture(file:File):Promise<Picture>{
  const problem=imageFileProblem(file,10*1024*1024);
  if(problem)throw Error(problem);
  const decoded=await decodeImage(file);
  try{
    const sizeProblem=imageSizeProblem(decoded.width,decoded.height);
    if(sizeProblem)throw Error(sizeProblem);
    const scale=Math.min(1,1600/Math.max(decoded.width,decoded.height));
    const {canvas,context}=createCanvas(Math.max(1,Math.round(decoded.width*scale)),Math.max(1,Math.round(decoded.height*scale)));
    context.imageSmoothingQuality='high';
    context.drawImage(decoded.source,0,0,canvas.width,canvas.height);
    return {source:canvas,width:canvas.width,height:canvas.height,name:file.name};
  }finally{decoded.close()}
}

const pause=()=>new Promise(resolve=>setTimeout(resolve,0));

function PictureSlot({label,picture,onPick,onClear}:{label:string;picture:Picture|null;onPick:(file:File)=>void;onClear:()=>void}){
  const input=useRef<HTMLInputElement>(null);
  return <div className={styles.slot}>
    <button type="button" className={'btn btn-outline '+tools.buttonSmall} onClick={()=>input.current?.click()}><ImagePlus size={15} aria-hidden="true"/>{picture?'Replace':'Add'} {label.toLowerCase()}</button>
    {picture&&<><span className={styles.hint}>{picture.name}</span><button type="button" className={styles.iconButton} aria-label={`Remove ${label.toLowerCase()}`} onClick={onClear}><Trash2 size={15}/></button></>}
    <input ref={input} type="file" hidden accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp" aria-label={`Upload ${label.toLowerCase()}`}
      onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(file)onPick(file)}}/>
  </div>;
}

export default function CertificateDesigner(){
  const [design,setDesign]=useState<Design>(initialDesign);
  const [dpi,setDpi]=useState(300);
  const [many,setMany]=useState(false);
  const [namesText,setNamesText]=useState('');
  const [busy,setBusy]=useState(false);
  const [progress,setProgress]=useState<{done:number;total:number}|null>(null);
  const [error,setError]=useState('');
  const [status,setStatus]=useState('');
  const [fontsReady,setFontsReady]=useState(0);
  const canvas=useRef<HTMLCanvasElement>(null);
  const cancelled=useRef(false);

  const set=<K extends keyof Design>(key:K,value:Design[K])=>setDesign(d=>({...d,[key]:value}));
  const parsed=parseNames(namesText);
  const previewName=many&&parsed.names.length?parsed.names[0]:design.recipient;
  const preview=pagePixels(design.size,design.orientation,PREVIEW_DPI);

  // The date is filled in on the device (not during server rendering) so it matches the visitor's own date.
  useEffect(()=>{setDesign(d=>d.date?d:{...d,date:new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric'}).format(new Date())})},[]);
  useEffect(()=>{
    let stop=false;
    const nf=NAME_FONTS[design.nameFont];
    void loadFont(nf.css,nf.weight,'Alex Morgan').then(()=>{if(!stop)setFontsReady(n=>n+1)});
    return ()=>{stop=true};
  },[design.nameFont]);

  useEffect(()=>{
    const element=canvas.current;
    if(!element)return;
    const frame=requestAnimationFrame(()=>{
      const ctx=element.getContext('2d');
      if(ctx)drawCertificate(ctx,element.width,element.height,{...design,recipient:previewName});
    });
    return ()=>cancelAnimationFrame(frame);
  },[design,previewName,fontsReady,preview.width,preview.height]);

  function applyTemplate(template:CertificateTemplate){
    const t=TEMPLATES[template];
    setDesign(d=>({...d,template,border:t.border,primary:t.primary,accent:t.accent,paper:t.paper,headingFont:t.headingFont,nameFont:t.nameFont}));
  }
  async function pick(file:File,apply:(picture:Picture)=>void){
    setError('');
    try{apply(await readPicture(file))}catch(e){setError((e as Error).message)}
  }
  function setSignature(index:0|1,patch:Partial<Design['signatures'][0]>){
    setDesign(d=>{const signatures=[...d.signatures] as Design['signatures'];signatures[index]={...signatures[index],...patch};return {...d,signatures}});
  }

  /** Renders the certificate at the chosen resolution. */
  async function render(name:string,includeName=true){
    const nf=NAME_FONTS[design.nameFont];
    await loadFont(nf.css,nf.weight,name||'Aa');
    const size=pagePixels(design.size,design.orientation,dpi);
    const {canvas:full,context}=createCanvas(size.width,size.height);
    drawCertificate(context,size.width,size.height,{...design,recipient:name},includeName);
    return full;
  }
  const release=(c:HTMLCanvasElement|null)=>{if(c){c.width=0;c.height=0}};
  const bytesOf=async(blob:Blob)=>new Uint8Array(await blob.arrayBuffer());

  async function run(label:string,task:()=>Promise<string>){
    const measure=beginToolAnalytics('certificate-designer');
    cancelled.current=false;
    setBusy(true);setError('');setStatus(label);
    try{setStatus(await task());measure('completed')}
    catch(e){measure('failed');setStatus('');setError((e as Error).message)}
    finally{setBusy(false);setProgress(null)}
  }

  const singleName=()=>certificateFileNames([design.recipient||'recipient'])[0].replace(/\.png$/,'');

  const downloadPng=()=>run('Creating PNG…',async()=>{
    let full:HTMLCanvasElement|null=null;
    try{
      full=await render(design.recipient);
      const blob=await canvasBlob(full,'image/png');
      const name=singleName()+'.png';
      downloadBlob(blob,name);
      return `Downloaded ${name}: ${full.width} × ${full.height} px, ${formatSize(blob.size)}.`;
    }finally{release(full)}
  });

  async function pdfDocument(){
    const {PDFDocument}=await import('pdf-lib');
    const pdf=await PDFDocument.create();
    pdf.setTitle(design.heading||'Certificate');pdf.setCreator('Editgoo Certificate Designer');pdf.setProducer('Editgoo');
    return pdf;
  }

  const downloadPdf=()=>run('Creating PDF…',async()=>{
    let full:HTMLCanvasElement|null=null;
    try{
      full=await render(design.recipient);
      const pdf=await pdfDocument();
      const points=pagePoints(design.size,design.orientation);
      const image=await pdf.embedPng(await bytesOf(await canvasBlob(full,'image/png')));
      pdf.addPage([points.width,points.height]).drawImage(image,{x:0,y:0,width:points.width,height:points.height});
      const blob=new Blob([await pdf.save()],{type:'application/pdf'});
      const name=singleName()+'.pdf';
      downloadBlob(blob,name);
      return `Downloaded ${name}: ${design.size==='a4'?'A4':'US Letter'} ${design.orientation}, ${formatSize(blob.size)}.`;
    }finally{release(full)}
  });

  /** One PDF page per name: the design without the name is embedded once and each page adds only its name. */
  const batchPdf=()=>run('Creating PDF…',async()=>{
    const names=parsed.names;
    if(!names.length)throw Error('Paste at least one name, one per line.');
    let base:HTMLCanvasElement|null=null;
    try{
      base=await render('',false);
      const W=base.width,H=base.height;
      const pdf=await pdfDocument();
      const points=pagePoints(design.size,design.orientation),scale=points.width/W;
      const background=await pdf.embedPng(await bytesOf(await canvasBlob(base,'image/png')));
      release(base);base=null;
      const rect=nameRect(W,H,design.template,design.orientation,!!design.logo);
      for(let i=0;i<names.length;i++){
        if(cancelled.current)throw Error('Stopped. No file was downloaded.');
        setProgress({done:i,total:names.length});
        const {canvas:overlay,context}=createCanvas(rect.width,rect.height);
        context.translate(-rect.x,-rect.y);
        drawName(context,W,H,{...design,recipient:names[i]},names[i]);
        const nameImage=await pdf.embedPng(await bytesOf(await canvasBlob(overlay,'image/png')));
        release(overlay);
        const page=pdf.addPage([points.width,points.height]);
        page.drawImage(background,{x:0,y:0,width:points.width,height:points.height});
        page.drawImage(nameImage,{x:rect.x*scale,y:points.height-(rect.y+rect.height)*scale,width:rect.width*scale,height:rect.height*scale});
        await pause();
      }
      setProgress({done:names.length,total:names.length});
      const blob=new Blob([await pdf.save()],{type:'application/pdf'});
      const name=safeBaseName(design.heading,'certificates').toLowerCase()+'-'+names.length+'-names.pdf';
      downloadBlob(blob,name);
      return `Downloaded ${name}: ${names.length} page${names.length===1?'':'s'}, ${formatSize(blob.size)}.`;
    }finally{release(base)}
  });

  const batchZip=()=>run('Creating PNG files…',async()=>{
    const names=parsed.names;
    if(!names.length)throw Error('Paste at least one name, one per line.');
    const {default:JSZip}=await import('jszip');
    const zip=new JSZip();
    const files=certificateFileNames(names);
    for(let i=0;i<names.length;i++){
      if(cancelled.current)throw Error('Stopped. No file was downloaded.');
      setProgress({done:i,total:names.length});
      let full:HTMLCanvasElement|null=null;
      try{full=await render(names[i]);zip.file(files[i],await canvasBlob(full,'image/png'))}
      finally{release(full)}
      await pause();
    }
    setProgress({done:names.length,total:names.length});
    const blob=await zip.generateAsync({type:'blob',compression:'STORE'});
    const name=safeBaseName(design.heading,'certificates').toLowerCase()+'-png.zip';
    downloadBlob(blob,name);
    return `Downloaded ${name}: ${names.length} PNG file${names.length===1?'':'s'}, ${formatSize(blob.size)}.`;
  });

  const field=(label:string,key:'organisation'|'heading'|'subheading'|'presented'|'recipient'|'date'|'sealText',max=120)=>
    <label className={tools.field}><span>{label}</span><input className={tools.input} value={design[key]} maxLength={max} onChange={event=>set(key,event.target.value)}/></label>;

  return <div className={styles.editor}>
    <div className={styles.stageColumn}>
      <div className={styles.stage}>
        <canvas ref={canvas} className={styles.canvas+' '+styles.canvasStatic} width={preview.width} height={preview.height} role="img"
          aria-label={`Certificate preview for ${previewName||'the recipient'}, ${design.size==='a4'?'A4':'US Letter'} ${design.orientation}.`}/>
      </div>
      <p className={styles.hint}>The preview is drawn at low resolution; downloads are rendered again at {dpi} dpi.</p>
    </div>
    <div className={tools.stack}>
      <section className={styles.panel} aria-labelledby="cd-template">
        <h2 className={styles.panelTitle} id="cd-template">Template and page</h2>
        <div className={styles.templateGrid}>
          {(Object.keys(TEMPLATES) as CertificateTemplate[]).map(id=><button key={id} type="button" className={styles.template} aria-pressed={design.template===id} onClick={()=>applyTemplate(id)}>{TEMPLATES[id].label}</button>)}
        </div>
        <div className={styles.grid2}>
          <label className={tools.field}><span>Page size</span>
            <select className={tools.select} value={design.size} onChange={event=>set('size',event.target.value as Design['size'])}><option value="a4">A4</option><option value="letter">US Letter</option></select>
          </label>
          <label className={tools.field}><span>Orientation</span>
            <select className={tools.select} value={design.orientation} onChange={event=>set('orientation',event.target.value as Design['orientation'])}><option value="landscape">Landscape</option><option value="portrait">Portrait</option></select>
          </label>
          <label className={tools.field}><span>Border</span>
            <select className={tools.select} value={design.border} onChange={event=>set('border',event.target.value as BorderStyle)}>{BORDERS.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select>
          </label>
          <label className={tools.field}><span>Name font</span>
            <select className={tools.select} value={design.nameFont} onChange={event=>set('nameFont',event.target.value as NameFont)}>{(Object.keys(NAME_FONTS) as NameFont[]).map(id=><option key={id} value={id}>{NAME_FONTS[id].label}</option>)}</select>
          </label>
          <label className={tools.field}><span>Heading font</span>
            <select className={tools.select} value={design.headingFont} onChange={event=>set('headingFont',event.target.value as Design['headingFont'])}><option value="serif">Serif (Georgia)</option><option value="sans">Sans-serif (Arial)</option></select>
          </label>
        </div>
        <div className={styles.grid2}>
          <ColorField label="Main colour" value={design.primary} onChange={v=>set('primary',v)}/>
          <ColorField label="Accent colour" value={design.accent} onChange={v=>set('accent',v)}/>
          <ColorField label="Paper colour" value={design.paper} onChange={v=>set('paper',v)}/>
        </div>
      </section>
      <section className={styles.panel} aria-labelledby="cd-text">
        <h2 className={styles.panelTitle} id="cd-text">Wording</h2>
        {field('Organisation','organisation',80)}
        {field('Heading','heading',80)}
        {field('Subheading','subheading',80)}
        {field('Presentation line','presented',100)}
        <Toggle label="Many names (one certificate per name)" checked={many} onChange={setMany}/>
        {many?<label className={tools.field}><span>Names, one per line (up to {MAX_NAMES})</span>
          <textarea className={tools.textarea} value={namesText} rows={6} onChange={event=>setNamesText(event.target.value)} placeholder={'Alex Morgan\nPriya Shah\nLuis García'}/>
          <span className={styles.hint}>{parsed.total} name{parsed.total===1?'':'s'}{parsed.truncated?` — only the first ${MAX_NAMES} are used`:''}. The preview shows the first name.</span>
        </label>:field('Recipient name','recipient',80)}
        <label className={tools.field}><span>Description</span>
          <textarea className={tools.textarea} value={design.description} maxLength={400} rows={3} onChange={event=>set('description',event.target.value)}/>
        </label>
        <Toggle label="Show the date" checked={design.showDate} onChange={v=>set('showDate',v)}/>
        {design.showDate&&field('Date','date',40)}
      </section>
      <section className={styles.panel} aria-labelledby="cd-signs">
        <h2 className={styles.panelTitle} id="cd-signs">Logo, signatures and seal</h2>
        <PictureSlot label="Logo" picture={design.logo} onPick={file=>void pick(file,p=>set('logo',p))} onClear={()=>set('logo',null)}/>
        <label className={tools.field}><span>Signature blocks</span>
          <select className={tools.select} value={design.signatureCount} onChange={event=>set('signatureCount',Number(event.target.value) as 0|1|2)}><option value={0}>None</option><option value={1}>One</option><option value={2}>Two</option></select>
        </label>
        {([0,1] as const).slice(0,design.signatureCount).map(i=><Group key={i} title={`Signature ${i+1}`} open={i===0}>
          <label className={tools.field}><span>Name</span><input className={tools.input} value={design.signatures[i].name} maxLength={60} onChange={event=>setSignature(i,{name:event.target.value})}/></label>
          <label className={tools.field}><span>Title</span><input className={tools.input} value={design.signatures[i].title} maxLength={60} onChange={event=>setSignature(i,{title:event.target.value})}/></label>
          <PictureSlot label={`Signature image ${i+1}`} picture={design.signatures[i].image} onPick={file=>void pick(file,p=>setSignature(i,{image:p}))} onClear={()=>setSignature(i,{image:null})}/>
          <p className={styles.hint}>A signature on a transparent PNG looks best.</p>
        </Group>)}
        <Toggle label="Seal" checked={design.seal} onChange={v=>set('seal',v)}/>
        {design.seal&&field('Seal text','sealText',30)}
      </section>
      <section className={styles.panel} aria-labelledby="cd-export">
        <h2 className={styles.panelTitle} id="cd-export">Download</h2>
        <div className={tools.choices} role="radiogroup" aria-label="Resolution">
          <button type="button" role="radio" className={tools.choice} aria-checked={dpi===300} onClick={()=>setDpi(300)}>Print (300 dpi)</button>
          <button type="button" role="radio" className={tools.choice} aria-checked={dpi===150} onClick={()=>setDpi(150)}>Screen (150 dpi)</button>
        </div>
        <p className={styles.hint}>{(()=>{const p=pagePixels(design.size,design.orientation,dpi);return `${p.width} × ${p.height} pixels.`})()} The PDF page is exactly {design.size==='a4'?'A4 (297 × 210 mm)':'US Letter (11 × 8.5 in)'}{design.orientation==='portrait'?', portrait':''}.</p>
        {many?<div className={styles.toolbar}>
          <button type="button" className={'btn btn-primary '+tools.button} disabled={busy||!parsed.names.length} onClick={()=>void batchPdf()}><FileText size={17} aria-hidden="true"/>PDF ({parsed.names.length} pages)</button>
          <button type="button" className={'btn btn-outline '+tools.button} disabled={busy||!parsed.names.length} onClick={()=>void batchZip()}><FileArchive size={17} aria-hidden="true"/>ZIP of PNGs</button>
        </div>:<div className={styles.toolbar}>
          <button type="button" className={'btn btn-primary '+tools.button} disabled={busy} onClick={()=>void downloadPdf()}><FileText size={17} aria-hidden="true"/>Download PDF</button>
          <button type="button" className={'btn btn-outline '+tools.button} disabled={busy} onClick={()=>void downloadPng()}><Download size={17} aria-hidden="true"/>Download PNG</button>
        </div>}
        {busy&&<div className={tools.stack} role="status">
          <span className={styles.progressText}><Loader2 size={15} className="spin" aria-hidden="true"/> {progress?`Certificate ${Math.min(progress.done+1,progress.total)} of ${progress.total}…`:status}</span>
          {progress&&<progress className={tools.progress} max={progress.total} value={progress.done}/>}
          {progress&&<button type="button" className={tools.linkButton} onClick={()=>{cancelled.current=true}}><X size={15} aria-hidden="true"/> Stop</button>}
        </div>}
      </section>
      {error&&<p className={tools.error} role="alert">{error}</p>}
      {status&&!busy&&!error&&<p className={tools.success} role="status">{status}</p>}
    </div>
  </div>;
}
