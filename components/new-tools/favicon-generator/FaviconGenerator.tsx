'use client';
/* eslint-disable @next/next/no-img-element -- the source preview shows a local blob: URL, which next/image cannot optimise. */
import {useEffect,useMemo,useRef,useState} from 'react';
import {Download,FileArchive,ImagePlus,Type,X} from 'lucide-react';
import {ICO_SIZES,PNG_OUTPUTS,buildIco,faviconText,fitSquare,headSnippet,isHex,readme,webManifest} from '@/lib/new-tools/favicon-generator';
import {formatBytes,readHeader,sniffImage} from '@/lib/everyday-tools/image-files';
import {beginToolAnalytics} from '@/lib/analytics';
import {canvasToBlob,decodeImage,downloadBlob,useCopy,useObjectUrls,type DecodedImage} from '@/components/everyday-tools/client-utils';
import FileDrop from '@/components/everyday-tools/FileDrop';
import styles from '@/components/everyday-tools/tools.module.css';
import local from './favicon.module.css';

type Shape='square'|'rounded'|'circle';
type Settings={mode:'image'|'text';text:string;font:string;bold:boolean;textColor:string;background:string;transparent:boolean;shape:Shape;fit:'contain'|'cover';padding:number};
type Output={name:string;blob:Blob};
const MAX_BYTES=10*1024*1024;
const MASTER=512;
const FONTS:[string,string][]=[
  ['system-ui, -apple-system, "Segoe UI", Arial, sans-serif','System sans-serif'],
  ['Georgia, "Times New Roman", serif','Serif'],
  ['"Courier New", ui-monospace, monospace','Monospace'],
  ['Impact, "Arial Black", sans-serif','Heavy display'],
  ['"Trebuchet MS", Verdana, sans-serif','Rounded sans-serif']
];
const PREVIEW_SIZES=[16,32,48,180,192];

function canvas(size:number){
  const c=document.createElement('canvas');c.width=c.height=size;
  const context=c.getContext('2d');
  if(!context)throw Error('Your browser cannot create a drawing canvas.');
  context.imageSmoothingEnabled=true;context.imageSmoothingQuality='high';
  return {canvas:c,context};
}

function shapePath(context:CanvasRenderingContext2D,size:number,shape:Shape){
  context.beginPath();
  if(shape==='circle')context.arc(size/2,size/2,size/2,0,Math.PI*2);
  else if(shape==='rounded'){
    const r=size*0.22;
    context.moveTo(r,0);context.arcTo(size,0,size,size,r);context.arcTo(size,size,0,size,r);context.arcTo(0,size,0,0,r);context.arcTo(0,0,size,0,r);context.closePath();
  }else context.rect(0,0,size,size);
}

/** The icon drawn at 512 × 512. `opaque` forces a square, filled background (Apple touch icon). */
function master(settings:Settings,source:DecodedImage|null,opaque:boolean){
  const {canvas:c,context}=canvas(MASTER);
  const shape:Shape=opaque?'square':settings.shape;
  shapePath(context,MASTER,shape);
  context.save();
  context.clip();
  if(!settings.transparent||opaque){context.fillStyle=isHex(settings.background)?settings.background:'#ffffff';context.fillRect(0,0,MASTER,MASTER)}
  if(settings.mode==='image'&&source){
    const box=fitSquare(source.width,source.height,MASTER,settings.padding/100,settings.fit);
    context.drawImage(source.source,box.x,box.y,box.width,box.height);
  }else if(settings.mode==='text'){
    const text=faviconText(settings.text);
    if(text){
      const inner=MASTER*(1-2*settings.padding/100);
      let size=inner;
      const weight=settings.bold?'800':'500';
      context.font=`${weight} ${size}px ${settings.font}`;
      const width=context.measureText(text).width;
      if(width>inner)size=size*inner/width;
      context.font=`${weight} ${size}px ${settings.font}`;
      const m=context.measureText(text);
      const ascent=m.actualBoundingBoxAscent||size*0.72,descent=m.actualBoundingBoxDescent||size*0.1;
      context.fillStyle=isHex(settings.textColor)?settings.textColor:'#000000';
      context.textAlign='center';context.textBaseline='alphabetic';
      context.fillText(text,MASTER/2,MASTER/2+(ascent-descent)/2);
    }
  }
  context.restore();
  return c;
}

/** Downscales in halving steps, which keeps small icons sharper than one large step. */
function downscale(source:HTMLCanvasElement,size:number){
  let current=source;
  while(current.width/2>=size){
    const half=canvas(Math.round(current.width/2));
    half.context.drawImage(current,0,0,half.canvas.width,half.canvas.height);
    current=half.canvas;
  }
  if(current.width===size)return current;
  const out=canvas(size);
  out.context.drawImage(current,0,0,size,size);
  return out.canvas;
}

async function sourceFromFile(file:File){
  if(!file.size)throw Error('This file is empty.');
  if(file.size>MAX_BYTES)throw Error(`This file is ${formatBytes(file.size)}. Choose an image up to 10 MB.`);
  const kind=sniffImage(await readHeader(file));
  if(kind==='jpeg'||kind==='png'||kind==='webp'){
    const image=await decodeImage(file);
    if(image.width*image.height>50_000_000){image.close();throw Error('This image is larger than 50 megapixels. Use a smaller image.')}
    return image;
  }
  const head=await file.slice(0,4096).text();
  if(/<svg[\s>]/i.test(head)&&!/<!doctype\s+html/i.test(head)){
    // Rendered by the browser as an image: scripts and external resources inside an SVG do not run in <img>.
    const image=await decodeImage(new Blob([file],{type:'image/svg+xml'}));
    return {...image,width:image.width||MASTER,height:image.height||MASTER};
  }
  throw Error('Choose a PNG, JPG, WebP or SVG image.');
}

export default function FaviconGenerator(){
  const [settings,setSettings]=useState<Settings>({mode:'text',text:'E',font:FONTS[0][0],bold:true,textColor:'#ffffff',background:'#d52e43',transparent:false,shape:'rounded',fit:'contain',padding:8});
  const [source,setSource]=useState<(DecodedImage&{name:string;url:string;size:number})|null>(null);
  const [siteName,setSiteName]=useState('My website');
  const [shortName,setShortName]=useState('');
  const [themeColor,setThemeColor]=useState('#ffffff');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [outputs,setOutputs]=useState<Output[]|null>(null);
  const previews=useRef<Map<number,HTMLCanvasElement>>(new Map());
  const tabIcon=useRef<HTMLCanvasElement>(null);
  const urls=useObjectUrls();
  const snippet=useCopy('Copy HTML');
  const set=<K extends keyof Settings>(key:K,value:Settings[K])=>{setSettings(s=>({...s,[key]:value}));setOutputs(null)};
  const ready=settings.mode==='text'?!!faviconText(settings.text):!!source;
  const colorsOk=isHex(settings.background)&&isHex(settings.textColor)&&isHex(themeColor);

  useEffect(()=>()=>source?.close(),[source]);

  useEffect(()=>{
    if(!ready||!colorsOk)return;
    const frame=requestAnimationFrame(()=>{
      try{
        const big=master(settings,source,false),opaque=master(settings,source,true);
        for(const size of PREVIEW_SIZES){
          const target=previews.current.get(size);
          if(!target)continue;
          const icon=downscale(size===180?opaque:big,size);
          target.width=target.height=size;
          const context=target.getContext('2d');
          context?.clearRect(0,0,size,size);context?.drawImage(icon,0,0);
        }
        if(tabIcon.current){
          const icon=downscale(big,32);
          tabIcon.current.width=tabIcon.current.height=32;
          const context=tabIcon.current.getContext('2d');
          context?.clearRect(0,0,32,32);context?.drawImage(icon,0,0);
        }
      }catch(e){setError((e as Error).message)}
    });
    return ()=>cancelAnimationFrame(frame);
  },[settings,source,ready,colorsOk]);

  async function choose(files:File[]){
    const file=files[0];if(!file)return;
    setError('');setOutputs(null);
    try{
      const image=await sourceFromFile(file);
      if(source)urls.revoke(source.url);
      setSource({...image,name:file.name,size:file.size,url:urls.create(file)});
      setSettings(s=>({...s,mode:'image',transparent:true}));
    }catch(e){setError((e as Error).message||'This image could not be opened.')}
  }

  async function generate(){
    if(!ready||!colorsOk||busy)return;
    const measure=beginToolAnalytics('favicon-generator');
    setBusy(true);setError('');
    try{
      const big=master(settings,source,false),opaque=master(settings,source,true);
      const files:Output[]=[];
      const icoImages=[];
      for(const size of ICO_SIZES){
        const blob=await canvasToBlob(downscale(big,size),'image/png');
        icoImages.push({size,png:new Uint8Array(await blob.arrayBuffer())});
      }
      files.push({name:'favicon.ico',blob:new Blob([buildIco(icoImages)],{type:'image/x-icon'})});
      for(const output of PNG_OUTPUTS)files.push({name:output.name,blob:await canvasToBlob(downscale(output.opaque?opaque:big,output.size),'image/png')});
      files.push({name:'site.webmanifest',blob:new Blob([webManifest({name:siteName,shortName,themeColor,backgroundColor:settings.transparent?'#ffffff':settings.background})],{type:'application/manifest+json'})});
      files.push({name:'README.txt',blob:new Blob([readme(themeColor)],{type:'text/plain'})});
      setOutputs(files);
      measure('completed');
    }catch(e){measure('failed');setError((e as Error).message||'The favicons could not be created.')}
    finally{setBusy(false)}
  }

  async function downloadZip(){
    if(!outputs)return;
    try{
      const {default:JSZip}=await import('jszip');
      const zip=new JSZip();
      for(const file of outputs)zip.file(file.name,file.blob);
      downloadBlob(await zip.generateAsync({type:'blob'}),'favicon-package.zip');
    }catch{setError('The ZIP file could not be created. Download the files one by one instead.')}
  }

  const html=useMemo(()=>headSnippet(themeColor),[themeColor]);
  const color=(value:string,onChange:(v:string)=>void,label:string,disabled=false)=><label className={styles.field}>
    <span>{label}</span>
    <span className={styles.color}><input type="color" value={isHex(value)?value:'#000000'} disabled={disabled} onChange={e=>onChange(e.target.value)} aria-label={label+' picker'}/>
      <input className={styles.input} style={{border:0,minHeight:34,padding:'4px 6px'}} value={value} maxLength={7} disabled={disabled} aria-invalid={!isHex(value)} aria-label={label+' hex code'} onChange={e=>onChange(e.target.value.trim())}/></span>
  </label>;

  return <div className={styles.split}>
    <div className={styles.panel+' '+styles.stack}>
      <div className={styles.choices} role="group" aria-label="Favicon source">
        <button type="button" className={styles.choice} aria-pressed={settings.mode==='text'} onClick={()=>set('mode','text')}><Type size={15} aria-hidden="true"/> Letters or emoji</button>
        <button type="button" className={styles.choice} aria-pressed={settings.mode==='image'} onClick={()=>set('mode','image')}><ImagePlus size={15} aria-hidden="true"/> Image</button>
      </div>
      {settings.mode==='image'?<>
        {!source?<FileDrop accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml" title="Choose your logo or image" hint="PNG, JPG, WebP or SVG up to 10 MB. A square image with some empty space around the logo works best." button="Choose image" onFiles={files=>void choose(files)} paste inputLabel="Logo or image for the favicon"/>
          :<div className={styles.stack} style={{gap:8}}>
            <img className={local.source} src={source.url} alt="Your source image"/>
            <div className={styles.row} style={{justifyContent:'space-between'}}>
              <span className={styles.small}>{source.name} · {source.width} × {source.height} · {formatBytes(source.size)}</span>
              <button type="button" className={styles.linkButton} onClick={()=>{urls.revoke(source.url);setSource(null);setOutputs(null)}}><X size={15} aria-hidden="true"/> Remove</button>
            </div>
          </div>}
        <div className={styles.fields}>
          <label className={styles.field}><span>Fit</span><select className={styles.select} value={settings.fit} onChange={e=>set('fit',e.target.value as Settings['fit'])}><option value="contain">Fit inside (keep everything)</option><option value="cover">Fill (crop the edges)</option></select></label>
        </div>
      </>:<div className={styles.fields}>
        <label className={styles.field}><span>Letters or emoji (1–2)</span><input className={styles.input} value={settings.text} maxLength={16} aria-invalid={!faviconText(settings.text)} onChange={e=>set('text',e.target.value)}/></label>
        <label className={styles.field}><span>Font</span><select className={styles.select} value={settings.font} onChange={e=>set('font',e.target.value)}>{FONTS.map(([v,l])=><option key={l} value={v}>{l}</option>)}</select></label>
        {color(settings.textColor,v=>set('textColor',v),'Text colour')}
      </div>}
      {settings.mode==='text'&&<label className={styles.check}><input type="checkbox" checked={settings.bold} onChange={e=>set('bold',e.target.checked)}/>Bold letters</label>}
      <div className={styles.fields}>
        <label className={styles.field}><span>Shape</span><select className={styles.select} value={settings.shape} onChange={e=>set('shape',e.target.value as Shape)}><option value="square">Square</option><option value="rounded">Rounded square</option><option value="circle">Circle</option></select></label>
        <label className={styles.field}><span>Padding: {settings.padding}%</span><input className={styles.range} type="range" min={0} max={30} value={settings.padding} onChange={e=>set('padding',Number(e.target.value))}/></label>
        {color(settings.background,v=>set('background',v),'Background colour')}
      </div>
      <label className={styles.check}><input type="checkbox" checked={settings.transparent} onChange={e=>set('transparent',e.target.checked)}/>Transparent background</label>
      <details>
        <summary className={styles.label} style={{cursor:'pointer'}}>Web app manifest details</summary>
        <div className={styles.fields} style={{marginTop:10}}>
          <label className={styles.field}><span>Site name</span><input className={styles.input} value={siteName} maxLength={80} onChange={e=>{setSiteName(e.target.value);setOutputs(null)}}/></label>
          <label className={styles.field}><span>Short name (home screen)</span><input className={styles.input} value={shortName} maxLength={30} placeholder="Optional" onChange={e=>{setShortName(e.target.value);setOutputs(null)}}/></label>
          {color(themeColor,v=>{setThemeColor(v);setOutputs(null)},'Theme colour')}
        </div>
      </details>
      {!colorsOk&&<p className={styles.error}>Enter colours as six-digit hex codes, for example #d52e43.</p>}
      {error&&<p className={styles.error} role="alert">{error}</p>}
      <div className={styles.row}>
        <button type="button" className={'btn btn-primary '+styles.button} disabled={!ready||!colorsOk||busy} onClick={()=>void generate()}>{busy?'Creating favicons…':'Create favicon package'}</button>
      </div>
      {!ready&&<p className={styles.small}>{settings.mode==='image'?'Choose an image to start.':'Type one or two letters or an emoji.'}</p>}
    </div>

    <div className={styles.panel+' '+styles.stack}>
      <h2 className={styles.heading}>Preview</h2>
      {ready&&colorsOk?<>
        <div>
          <div className={local.tabBar}><div className={local.tab}><canvas ref={tabIcon} aria-hidden="true"/><span>{siteName||'My website'}</span></div></div>
          <div className={local.tabUrl}>Browser tab preview at 16 px</div>
        </div>
        <div className={local.sizes} aria-label="Favicon sizes">
          {PREVIEW_SIZES.map(size=><div className={local.size} key={size}>
            <canvas ref={el=>{if(el)previews.current.set(size,el);else previews.current.delete(size)}} style={size>64?{width:size/2,height:size/2}:undefined} aria-label={`${size} × ${size} pixel icon`} role="img"/>
            <span>{size}{size===180?' Apple':''}</span>
          </div>)}
        </div>
        <p className={styles.small}>The Apple touch icon is always a filled square, because iPhones and iPads add their own rounded corners and do not support transparency.</p>
      </>:<p className={styles.muted}>Your favicon preview appears here.</p>}
      {outputs&&<div className={styles.stack} aria-live="polite">
        <p className={styles.success} role="status">Your favicon package is ready: {outputs.length} files.</p>
        <button type="button" className={'btn btn-primary '+styles.button} onClick={()=>void downloadZip()}><FileArchive size={17} aria-hidden="true"/>Download ZIP</button>
        <ul className={local.files}>{outputs.map(file=><li key={file.name}><span>{file.name} · {formatBytes(file.blob.size)}</span>
          <button type="button" className={styles.linkButton} onClick={()=>downloadBlob(file.blob,file.name)} aria-label={'Download '+file.name}><Download size={15} aria-hidden="true"/> Download</button></li>)}</ul>
        <div className={styles.field}>
          <span className={styles.label}>Add this to the &lt;head&gt; of your pages</span>
          <pre className={local.code}>{html}</pre>
        </div>
        <div><button type="button" className={'btn btn-outline '+styles.button} onClick={()=>void snippet.copy(html)}>{snippet.label}</button></div>
      </div>}
    </div>
  </div>;
}
