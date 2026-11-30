'use client';
import {useState} from 'react';
import {BookOpen,Download,X} from 'lucide-react';
import {beginToolAnalytics} from '@/lib/analytics';
import {formatBytes,sniffImage} from '@/lib/everyday-tools/image-files';
import {sanitizeSegment,sniffArchive} from '@/lib/new-tools/archive-paths';
import {EpubError,type XNode} from '@/lib/new-tools/epub-to-pdf/epub';
import type {BookImage,FontSource,PageSize} from '@/lib/new-tools/epub-to-pdf/render';
import {describeMissing} from '@/lib/new-tools/epub-to-pdf/text';
import {downloadBlob} from '@/components/everyday-tools/client-utils';
import FileDrop from '@/components/everyday-tools/FileDrop';
import base from '@/components/everyday-tools/tools.module.css';

const MAX_BYTES=100*1024*1024;
const MAX_PAGES=2000;
const MAX_IMAGE_SIDE=2000;
type FontChoice='sans'|'serif';
type Result={blob:Blob;name:string;pages:number;chapters:number;warnings:string[]};
const MARGINS={narrow:36,normal:54,wide:72} as const;

/** XML and XHTML are parsed into detached documents: nothing is added to this page and no scripts or images load. */
function parseMarkup(text:string,kind:'xml'|'xhtml'):XNode{
  const parser=new DOMParser();
  const strict=parser.parseFromString(text,kind==='xml'?'application/xml':'application/xhtml+xml');
  if(!strict.getElementsByTagName('parsererror').length)return strict as unknown as XNode;
  if(kind==='xml')throw new EpubError('A required file inside this EPUB is not valid XML, so the book cannot be read.');
  return parser.parseFromString(text,'text/html') as unknown as XNode;
}

/** JPG and PNG go into the PDF as they are; GIF, WebP, BMP and SVG are drawn on a canvas and saved as PNG. */
async function convertImage(bytes:Uint8Array,path:string,type:string):Promise<BookImage|null>{
  const kind=sniffImage(bytes.subarray(0,64));
  if(kind==='jpeg')return {bytes,format:'jpg'};
  if(kind==='png')return {bytes,format:'png'};
  const svg=type==='image/svg+xml'||/\.svg$/i.test(path);
  const mime=svg?'image/svg+xml':kind?'image/'+kind:type||'application/octet-stream';
  const url=URL.createObjectURL(new Blob([bytes as BlobPart],{type:mime}));
  try{
    const image=new Image();
    image.decoding='async';image.src=url;
    await image.decode();
    let width=image.naturalWidth||(svg?800:0),height=image.naturalHeight||(svg?600:0);
    if(!width||!height)return null;
    const scale=Math.min(1,MAX_IMAGE_SIDE/Math.max(width,height));
    width=Math.max(1,Math.round(width*scale));height=Math.max(1,Math.round(height*scale));
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const context=canvas.getContext('2d');
    if(!context)return null;
    if(svg){context.fillStyle='#fff';context.fillRect(0,0,width,height)}
    context.drawImage(image,0,0,width,height);
    const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'));
    return blob?{bytes:new Uint8Array(await blob.arrayBuffer()),format:'png'}:null;
  }catch{return null}
  finally{URL.revokeObjectURL(url)}
}

async function loadFont(choice:FontChoice):Promise<FontSource>{
  if(choice==='serif')return {kind:'times'};
  const names=['Regular','Bold','Italic','BoldItalic'];
  const [fontkit,...files]=await Promise.all([
    import('@pdf-lib/fontkit').then(module=>module.default),
    ...names.map(name=>fetch(`/fonts/LiberationSans-${name}.ttf`).then(response=>{if(!response.ok)throw new EpubError('The Liberation Sans font could not be loaded. Check your connection, or choose the Times font.');return response.arrayBuffer()}).then(buffer=>new Uint8Array(buffer)))
  ]);
  return {kind:'custom',fontkit,regular:files[0],bold:files[1],italic:files[2],boldItalic:files[3]};
}

export default function EpubToPdf(){
  const [file,setFile]=useState<File|null>(null);
  const [pageSize,setPageSize]=useState<PageSize>('a4');
  const [font,setFont]=useState<FontChoice>('sans');
  const [fontSize,setFontSize]=useState(11);
  const [margin,setMargin]=useState<keyof typeof MARGINS>('normal');
  const [includeCover,setIncludeCover]=useState(true);
  const [includeToc,setIncludeToc]=useState(true);
  const [busy,setBusy]=useState(false);
  const [stage,setStage]=useState<{text:string;done:number;total:number}|null>(null);
  const [error,setError]=useState('');
  const [result,setResult]=useState<Result|null>(null);

  async function choose(files:File[]){
    const next=files[0];
    if(!next)return;
    setError('');setResult(null);
    if(next.size>MAX_BYTES){setError(`${next.name} is ${formatBytes(next.size)}. EPUB files up to 100 MB can be converted in the browser.`);return}
    if(!next.size){setError(`${next.name} is empty.`);return}
    const header=new Uint8Array(await next.slice(0,512).arrayBuffer());
    if(sniffArchive(header)!=='zip'){setError(`${next.name} is not an EPUB file. An EPUB is a ZIP package; this file is not. (Kindle AZW/MOBI and PDF files are not EPUBs.)`);return}
    setFile(next);
  }

  async function convert(){
    if(!file||busy)return;
    setBusy(true);setError('');setResult(null);
    const measure=beginToolAnalytics('epub-to-pdf');
    const progress=async(text:string,done:number,total:number)=>{setStage({text,done,total});await new Promise(resolve=>setTimeout(resolve,0))};
    try{
      await progress('Opening the EPUB…',0,1);
      const [{default:JSZip},lib,{readBook},{renderBook}]=await Promise.all([import('jszip'),import('pdf-lib'),import('@/lib/new-tools/epub-to-pdf/book'),import('@/lib/new-tools/epub-to-pdf/render')]);
      let zip;
      try{zip=await JSZip.loadAsync(file)}catch{throw new EpubError('This EPUB could not be opened. The file may be damaged or incomplete.')}
      const book=await readBook(zip,file.size,{includeCover},parseMarkup,convertImage,progress);
      const fontSource=await loadFont(font);
      const output=await renderBook(lib,book,{pageSize,margin:MARGINS[margin],fontSize,includeCover,includeToc,maxPages:MAX_PAGES},fontSource,progress);
      const warnings=[...book.warnings];
      const missing=describeMissing(output.missing);
      if(missing.distinct)warnings.push(`${missing.count.toLocaleString('en-US')} ${missing.count===1?'character':'characters'} could not be shown with the ${font==='sans'?'Liberation Sans':'Times'} font and ${missing.count===1?'appears':'appear'} as “?”: ${missing.shown.join(', ')}${missing.more?` and ${missing.more} more`:''}.${font==='serif'?' The Liberation Sans option covers more alphabets (Greek and Cyrillic).':' Scripts such as Chinese, Japanese, Arabic and emoji are not included in this font.'}`);
      if(output.skippedImages)warnings.push(`${output.skippedImages} ${output.skippedImages===1?'image':'images'} could not be added to the PDF.`);
      const name=(sanitizeSegment(book.title,90)||sanitizeSegment(file.name.replace(/\.epub$/i,''),90)||'book')+'.pdf';
      setResult({blob:new Blob([output.bytes as BlobPart],{type:'application/pdf'}),name,pages:output.pages,chapters:output.chapters,warnings});
      measure('completed');
    }catch(reason){
      measure('failed');
      const text=reason instanceof Error?reason.message:String(reason);
      setError(reason instanceof EpubError||(reason as Error)?.name==='LayoutError'||/pages|EPUB/.test(text)?text:/memory|allocation/i.test(text)?'Your browser ran out of memory. Try a smaller page count (larger page size or smaller font) or a computer with more memory.':'The EPUB could not be converted: '+text);
    }finally{setBusy(false);setStage(null)}
  }

  return <div className={base.stack}>
    {!file?<FileDrop accept=".epub,application/epub+zip" disabled={busy} title="Choose an EPUB ebook" hint="DRM-free EPUB 2 or EPUB 3 files up to 100 MB. The book is converted on your device and never uploaded." button="Choose EPUB" inputLabel="Choose an EPUB file" onFiles={files=>void choose(files)}/>
    :<div className={base.split}>
      <section className={base.panel+' '+base.stack} aria-labelledby="epub-options">
        <div className={base.row} style={{justifyContent:'space-between'}}>
          <div className={base.row} style={{minWidth:0}}><BookOpen size={20} aria-hidden="true"/><div style={{minWidth:0}}><p className={base.fileName}>{file.name}</p><p className={base.small}>{formatBytes(file.size)}</p></div></div>
          <button type="button" className={base.linkButton} disabled={busy} onClick={()=>{setFile(null);setResult(null);setError('')}}><X size={15} aria-hidden="true"/> Choose another</button>
        </div>
        <h2 className={base.heading} id="epub-options">PDF settings</h2>
        <div className={base.fields}>
          <label className={base.field}><span>Page size</span><select className={base.select} value={pageSize} disabled={busy} onChange={event=>{const size=event.target.value as PageSize;setPageSize(size);if(size==='a5'&&fontSize>10)setFontSize(10);setResult(null)}}><option value="a4">A4 (210 × 297 mm)</option><option value="letter">US Letter (8.5 × 11 in)</option><option value="a5">A5 (148 × 210 mm)</option></select></label>
          <label className={base.field}><span>Font</span><select className={base.select} value={font} disabled={busy} onChange={event=>{setFont(event.target.value as FontChoice);setResult(null)}}><option value="sans">Liberation Sans (Latin, Greek, Cyrillic)</option><option value="serif">Times (Western European only)</option></select></label>
          <label className={base.field}><span>Text size: {fontSize} pt</span><input className={base.range} type="range" min={9} max={16} step={0.5} value={fontSize} disabled={busy} onChange={event=>{setFontSize(Number(event.target.value));setResult(null)}}/></label>
          <label className={base.field}><span>Margins</span><select className={base.select} value={margin} disabled={busy} onChange={event=>{setMargin(event.target.value as keyof typeof MARGINS);setResult(null)}}><option value="narrow">Narrow (0.5 in)</option><option value="normal">Normal (0.75 in)</option><option value="wide">Wide (1 in)</option></select></label>
        </div>
        <label className={base.check}><input type="checkbox" checked={includeCover} disabled={busy} onChange={event=>{setIncludeCover(event.target.checked);setResult(null)}}/>Start with the cover (or a title page if the book has no cover image)</label>
        <label className={base.check}><input type="checkbox" checked={includeToc} disabled={busy} onChange={event=>{setIncludeToc(event.target.checked);setResult(null)}}/>Add a contents page with links to each chapter</label>
        <button type="button" className={'btn btn-primary '+base.button} disabled={busy} onClick={()=>void convert()}>{busy?'Converting…':'Convert to PDF'}</button>
        {stage&&<div className={base.stack} style={{gap:6}} role="status">
          <progress className={base.progress} max={stage.total||1} value={stage.done} aria-label="Conversion progress"/>
          <p className={base.small}>{stage.text}{stage.total>1?` ${stage.done} of ${stage.total}`:''}</p>
        </div>}
        {error&&<p className={base.error} role="alert">{error}</p>}
      </section>
      <section className={base.panel+' '+base.stack} aria-labelledby="epub-result" aria-live="polite">
        <h2 className={base.heading} id="epub-result">Your PDF</h2>
        {!result&&<p className={base.muted}>Choose your settings and select <strong>Convert to PDF</strong>. Text is reflowed onto the pages you pick, so the page count depends on the page size and text size.</p>}
        {result&&<div className={base.result}>
          <span className={base.resultLabel}>PDF ready</span>
          <span className={base.fileName}>{result.name}</span>
          <p className={base.explain}>{result.pages.toLocaleString('en-US')} pages · {result.chapters} {result.chapters===1?'chapter':'chapters'} · {formatBytes(result.blob.size)}</p>
          {result.warnings.map(warning=><p key={warning} className={base.notice}>{warning}</p>)}
          <button type="button" className={'btn btn-primary '+base.button} onClick={()=>downloadBlob(result.blob,result.name)}><Download size={17} aria-hidden="true"/>Download PDF</button>
        </div>}
      </section>
    </div>}
    {!file&&error&&<p className={base.error} role="alert">{error}</p>}
  </div>;
}
