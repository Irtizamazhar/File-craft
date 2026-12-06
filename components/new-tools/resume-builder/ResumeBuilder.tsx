'use client';
/* eslint-disable @next/next/no-img-element -- design previews are local blob: URLs, which next/image cannot optimise. */
import {memo,useCallback,useDeferredValue,useEffect,useId,useMemo,useRef,useState} from 'react';
import {ArrowDown,ArrowLeft,ArrowUp,Check,Download,FileJson,FilePlus2,FileText,Loader2,PenLine,Plus,Trash2,Upload,WandSparkles} from 'lucide-react';
import {
  ACCENTS,DESIGNS,FONTS,KIND_FIELDS,PALETTE,PAPERS,SECTION_KINDS,TEMPLATES,blankResume,buildResumePdf,dateRange,emptyItem,fileName,fontFaceName,fontFamilyCss,fontInfo,galleryResume,layoutResume,newSection,parseResume,
  resumeFonts,sampleResume,validateResume,type CustomFont,type Design,type FontFiles,type FontGroup,type FontId,type Layout,type Measure,type Op,type PaperId,type Personal,type Resume,type ResumeItem,type ResumeSection,type SectionKind,type TemplateId
} from '@/lib/new-tools/resume-builder';
import {pdfLines,resumeFromText,type PdfTextItem} from '@/lib/new-tools/resume-import';
import {moduleUrl} from '@/lib/module-url';
import {beginToolAnalytics} from '@/lib/analytics';
import {downloadBlob} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import local from './resume-builder.module.css';

const STORAGE='editgoo.resume-builder.v1';
const move=<T,>(list:T[],index:number,by:number)=>{const next=[...list];const to=index+by;if(to<0||to>=next.length)return list;[next[index],next[to]]=[next[to],next[index]];return next};
type Metrics={measure:Measure;has?:(ch:string)=>boolean};
type Fontkit=typeof import('@pdf-lib/fontkit');
let fontkitModule:Promise<unknown>|null=null;
// The package's browser build has only a default export while its typings declare named ones: accept both.
const loadFontkit=()=>fontkitModule??=import('@pdf-lib/fontkit').then(mod=>(mod as unknown as {default?:Fontkit}).default??mod);
/** A TTF font's files, fetched from this site once and registered for the preview under the font's own name. */
const fontFiles=new Map<FontId,Promise<FontFiles>>();
function loadFontFiles(id:FontId){
  let files=fontFiles.get(id);
  if(!files){
    const urls=fontInfo(id).files!;
    files=Promise.all([urls.regular,urls.bold,urls.italic].map(url=>fetch(url).then(r=>{if(!r.ok)throw Error(url);return r.arrayBuffer()})))
      .then(async([regular,bold,italic])=>{
        const family=fontFaceName(id);
        const faces=[new FontFace(family,regular.slice(0),{weight:'400',style:'normal'}),new FontFace(family,bold.slice(0),{weight:'700',style:'normal'}),new FontFace(family,italic.slice(0),{weight:'400',style:'italic'})];
        await Promise.all(faces.map(face=>face.load()));
        for(const face of faces)document.fonts.add(face);
        return {regular:new Uint8Array(regular),bold:new Uint8Array(bold),italic:new Uint8Array(italic)};
      });
    files.catch(()=>fontFiles.delete(id));
    fontFiles.set(id,files);
  }
  return files;
}
const customFont=async(id:FontId):Promise<CustomFont|undefined>=>fontInfo(id).files?{fontkit:await loadFontkit(),files:await loadFontFiles(id)}:undefined;
/** Exact text widths from pdf-lib (and, for a TTF font, its characters), so the preview wraps like the PDF. */
const fontMetrics=new Map<FontId,Promise<Metrics>>();
function loadMetrics(id:FontId){
  let metrics=fontMetrics.get(id);
  if(!metrics){
    metrics=Promise.all([import('pdf-lib'),customFont(id)]).then(([lib,custom])=>resumeFonts(lib,id,custom)).then(({measure,has})=>({measure,has}));
    metrics.catch(()=>fontMetrics.delete(id));
    fontMetrics.set(id,metrics);
  }
  return metrics;
}
const FONT_GROUPS:FontGroup[]=['Sans-serif','Serif','Monospace'];
const rgb=(c:[number,number,number])=>`rgb(${Math.round(c[0]*255)},${Math.round(c[1]*255)},${Math.round(c[2]*255)})`;

function PagePreview({layout,index}:{layout:Layout;index:number}){
  const page=layout.pages[index];
  // No kerning: the PDF places letters by their plain widths, so the preview does the same.
  return <svg className={local.page} style={{aspectRatio:`${layout.width} / ${layout.height}`,fontKerning:'none'}} viewBox={`0 0 ${layout.width} ${layout.height}`} role="img" aria-label={`Resume preview, page ${index+1} of ${layout.pages.length}`} fontFamily={fontFamilyCss(layout.font)}>
    <rect width={layout.width} height={layout.height} fill="#fff"/>
    {page.ops.map((op:Op,i)=>op.t==='text'?<text key={i} x={op.x} y={op.y} fontSize={op.size} fontWeight={op.font==='bold'?700:400} fontStyle={op.font==='italic'?'italic':'normal'} fill={rgb(op.color)} xmlSpace="preserve">{op.text}</text>
      :op.t==='line'?<line key={i} x1={op.x1} y1={op.y1} x2={op.x2} y2={op.y2} stroke={rgb(op.color)} strokeWidth={op.width}/>
      :<rect key={i} x={op.x} y={op.y} width={op.w} height={op.h} fill={rgb(op.color)}/>)}
  </svg>;
}

const esc=(text:string)=>text.replace(/[&<>"]/g,c=>c==='&'?'&amp;':c==='<'?'&lt;':c==='>'?'&gt;':'&quot;');
const r1=(v:number)=>Math.round(v*10)/10;
/** One page of a layout as an SVG document, drawn exactly like the live preview. */
function pageSvg(layout:Layout,index=0){
  const ops=layout.pages[index].ops.map(op=>op.t==='text'
    ?`<text x="${r1(op.x)}" y="${r1(op.y)}" font-size="${op.size}"${op.font==='bold'?' font-weight="700"':op.font==='italic'?' font-style="italic"':''} fill="${rgb(op.color)}" xml:space="preserve">${esc(op.text)}</text>`
    :op.t==='line'?`<line x1="${r1(op.x1)}" y1="${r1(op.y1)}" x2="${r1(op.x2)}" y2="${r1(op.y2)}" stroke="${rgb(op.color)}" stroke-width="${op.width}"/>`
    :`<rect x="${r1(op.x)}" y="${r1(op.y)}" width="${r1(op.w)}" height="${r1(op.h)}" fill="${rgb(op.color)}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${layout.width}" height="${layout.height}" viewBox="0 0 ${layout.width} ${layout.height}" font-family="${fontFamilyCss(layout.font)}"><rect width="100%" height="100%" fill="#fff"/>${ops}</svg>`;
}
/** The gallery picture of a design: page 1 of a filled example resume in that design, made once per design and paper. */
const designImages=new Map<string,string>();
function designImage(design:Design,paper:PaperId,measure:Measure){
  const key=design.id+'|'+paper;
  let url=designImages.get(key);
  if(!url){
    url=URL.createObjectURL(new Blob([pageSvg(layoutResume(galleryResume(design,paper),measure))],{type:'image/svg+xml'}));
    designImages.set(key,url);
  }
  return url;
}

type GalleryProps={designs:Design[];paper:PaperId;measures:Partial<Record<FontId,Measure>>;selected:string;onPick:(design:Design)=>void};
/** The design gallery: a real page preview of each design. Pictures are made when a card scrolls near view. */
const DesignGallery=memo(function DesignGallery({designs,paper,measures,selected,onPick}:GalleryProps){
  const box=useRef<HTMLDivElement>(null);
  const [seen,setSeen]=useState<ReadonlySet<string>>(()=>new Set());
  useEffect(()=>{
    const root=box.current;
    if(!root)return;
    if(typeof IntersectionObserver==='undefined'){setSeen(new Set(designs.map(d=>d.id)));return}
    const observer=new IntersectionObserver(entries=>{
      const ids=entries.filter(e=>e.isIntersecting).map(e=>(e.target as HTMLElement).dataset.design??'');
      if(ids.length)setSeen(old=>{if(ids.every(id=>old.has(id)))return old;const next=new Set(old);for(const id of ids)next.add(id);return next});
    },{root,rootMargin:'320px 0px'});
    root.querySelectorAll('[data-design]').forEach(el=>observer.observe(el));
    return ()=>observer.disconnect();
  },[designs]);
  const ratio=`${PAPERS[paper].width} / ${PAPERS[paper].height}`;
  return <div ref={box} className={local.designs} role="radiogroup" aria-label={`Design, ${designs.length} shown`}>
    {designs.map(d=>{
      const measure=measures[d.font],checked=selected===d.template+'|'+d.accent;
      const src=measure&&seen.has(d.id)?designImage(d,paper,measure):'';
      const [layoutName,colourName]=d.name.split(' · ');
      return <button key={d.id} data-design={d.id} type="button" role="radio" aria-checked={checked} className={local.design} aria-label={d.name} title={d.name} onClick={()=>onPick(d)}>
        <span className={local.thumbFrame} style={{aspectRatio:ratio}}>
          {src?<img src={src} alt="" className={local.thumb} draggable={false} decoding="async"/>:<span className={local.thumbLoading}/>}
          {checked?<span className={local.check} aria-hidden="true"><Check size={15} strokeWidth={3}/></span>:<span className={local.useLabel} aria-hidden="true">Use this design</span>}
        </span>
        <span className={local.designName}><strong>{layoutName}</strong><span><i style={{background:d.accent}}/>{colourName}</span></span>
      </button>;
    })}
  </div>;
});

type ResumeSource={text:string;links:string[]};
/** Lines of a Word document from mammoth's HTML: one line per paragraph, list items as bullets; plus its links. */
function htmlResume(html:string):ResumeSource{
  const doc=new DOMParser().parseFromString(html,'text/html');
  doc.querySelectorAll('br').forEach(br=>br.replaceWith('\n'));
  const lines:string[]=[];
  doc.body.querySelectorAll('p,li,h1,h2,h3,h4,h5,h6').forEach(el=>{
    if(el.tagName!=='LI'&&el.closest('li'))return;
    const copy=el.cloneNode(true) as Element;
    copy.querySelectorAll('ul,ol').forEach(list=>list.remove());
    const text=(copy.textContent??'').split('\n').map(s=>s.trim()).filter(Boolean);
    if(!text.length)return;
    if(el.tagName==='LI')text[0]='• '+text[0];
    lines.push(...text);
  });
  const links=[...doc.querySelectorAll('a[href]')].map(a=>a.getAttribute('href')??'').filter(href=>/^(https?:|mailto:|www\.)/i.test(href));
  return {text:lines.join('\n'),links};
}

/** Text of an existing resume file (PDF text layer, Word .docx or .txt) and the web links stored in it. */
async function resumeText(file:File):Promise<ResumeSource>{
  const name=file.name.toLowerCase();
  if(name.endsWith('.txt'))return {text:await file.text(),links:[]};
  if(name.endsWith('.docx')){
    const mod:any=await import('mammoth/mammoth.browser');const mammoth=mod.default||mod;
    // Pictures (e.g. a photo) are left out: only the text and links are needed.
    const {value}=await mammoth.convertToHtml({arrayBuffer:await file.arrayBuffer()},{convertImage:mammoth.images.imgElement(()=>Promise.resolve({src:''}))});
    return htmlResume(String(value||''));
  }
  if(name.endsWith('.pdf')){
    const pdfjs=await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc=await moduleUrl('/pdf.worker.min.mjs');
    const doc=await pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),useSystemFonts:true}).promise;
    try{
      if(doc.numPages>10)throw Error('This PDF has more than 10 pages, so it does not look like a resume.');
      const out:string[]=[],links:string[]=[];
      for(let n=1;n<=doc.numPages;n++){
        const page=await doc.getPage(n);
        out.push(pdfLines((await page.getTextContent()).items as PdfTextItem[]).join('\n'));
        // Clickable links (email, LinkedIn, portfolio) often show only a word such as "LinkedIn" in the text.
        try{for(const a of await page.getAnnotations() as {subtype?:string;url?:string}[])if(a.subtype==='Link'&&typeof a.url==='string')links.push(a.url)}catch{/* links are optional */}
      }
      return {text:out.join('\n'),links};
    }finally{await doc.destroy()}
  }
  throw Error('Choose a PDF, Word (.docx), text (.txt) or JSON file.');
}

function ItemEditor({kind,item,index,count,onChange,onMove,onRemove,idBase}:{kind:SectionKind;item:ResumeItem;index:number;count:number;onChange:(patch:Partial<ResumeItem>)=>void;onMove:(by:number)=>void;onRemove:()=>void;idBase:string}){
  const f=KIND_FIELDS[kind].fields;
  const name=item.title.trim()||`Entry ${index+1}`;
  return <div className={local.item}>
    <div className={local.itemHead}>
      <strong>{name}</strong>
      <div className={local.iconButtons}>
        <button type="button" className={styles.linkButton} aria-label={`Move ${name} up`} disabled={index===0} onClick={()=>onMove(-1)}><ArrowUp size={16} aria-hidden="true"/></button>
        <button type="button" className={styles.linkButton} aria-label={`Move ${name} down`} disabled={index===count-1} onClick={()=>onMove(1)}><ArrowDown size={16} aria-hidden="true"/></button>
        <button type="button" className={styles.linkButton} aria-label={`Remove ${name}`} onClick={onRemove}><Trash2 size={16} aria-hidden="true"/></button>
      </div>
    </div>
    <div className={styles.fields}>
      {f.title&&<label className={styles.field}><span>{f.title}</span><input className={styles.input} value={item.title} maxLength={300} onChange={e=>onChange({title:e.target.value})}/></label>}
      {f.subtitle&&<label className={styles.field}><span>{f.subtitle}</span><input className={styles.input} value={item.subtitle} maxLength={300} onChange={e=>onChange({subtitle:e.target.value})}/></label>}
      {f.location&&<label className={styles.field}><span>Location</span><input className={styles.input} value={item.location} maxLength={200} onChange={e=>onChange({location:e.target.value})}/></label>}
      {f.dates==='single'&&<label className={styles.field}><span>Date</span><input className={styles.input} value={item.end} maxLength={60} placeholder="e.g. 2024" onChange={e=>onChange({end:e.target.value})}/></label>}
      {f.dates==='range'&&<>
        <label className={styles.field}><span>Start</span><input className={styles.input} value={item.start} maxLength={60} placeholder="e.g. Mar 2022" onChange={e=>onChange({start:e.target.value})}/></label>
        <label className={styles.field}><span>End</span><input className={styles.input} value={item.current?'':item.end} maxLength={60} placeholder={item.current?'Present':'e.g. Feb 2024'} disabled={item.current} onChange={e=>onChange({end:e.target.value})}/></label>
      </>}
    </div>
    {f.dates==='range'&&<label className={styles.check}><input type="checkbox" checked={item.current} onChange={e=>onChange({current:e.target.checked})}/>I {kind==='education'?'study':'work'} here now (shows “Present”)</label>}
    {f.details&&<label className={styles.field}><span>{f.details}</span><textarea id={idBase} className={styles.textarea} value={item.details} maxLength={5000} rows={f.detailsMode==='bullets'?4:2} onChange={e=>onChange({details:e.target.value})}/></label>}
    {f.dates&&dateRange(item,f.dates)&&<p className={styles.small}>Shown as: {dateRange(item,f.dates)}</p>}
  </div>;
}

export default function ResumeBuilder(){
  const baseId=useId();
  const [resume,setResume]=useState<Resume>(sampleResume);
  const [metrics,setMetrics]=useState<Partial<Record<FontId,Metrics>>>({});
  const [fontError,setFontError]=useState<FontId|null>(null);
  const requested=useRef(new Set<FontId>());
  const [loadError,setLoadError]=useState('');
  const [message,setMessage]=useState<{kind:'error'|'success'|'notice';text:string}|null>(null);
  const [busy,setBusy]=useState(false);
  const [restored,setRestored]=useState(false);
  const [addKind,setAddKind]=useState<SectionKind>('projects');
  const [touched,setTouched]=useState(false);
  // Start screen: update an existing resume (upload) or create a custom one; then the editor.
  const [stage,setStage]=useState<'start'|'upload'|'edit'>('start');
  const [hasDraft,setHasDraft]=useState(false);
  const [importing,setImporting]=useState(false);
  const [dragging,setDragging]=useState(false);
  const [designFilter,setDesignFilter]=useState<TemplateId|'all'>('all');
  // What an upload filled in: read out by screen readers, not shown on the page.
  const [announce,setAnnounce]=useState('');
  const fileInput=useRef<HTMLInputElement>(null),resumeInput=useRef<HTMLInputElement>(null);
  const deferred=useDeferredValue(resume);

  // Restore the draft saved on this device (a convenience; the resume is never uploaded).
  useEffect(()=>{
    try{const saved=localStorage.getItem(STORAGE);if(saved){setResume(parseResume(saved));setHasDraft(true)}}catch{/* storage blocked or old draft */}
    setRestored(true);
  },[]);
  useEffect(()=>{
    if(!restored||stage!=='edit')return;
    const timer=setTimeout(()=>{try{localStorage.setItem(STORAGE,JSON.stringify(resume))}catch{/* quota or private mode */}},400);
    return ()=>clearTimeout(timer);
  },[resume,restored,stage]);
  // Font metrics: Helvetica and Times for the design gallery, plus the resume's font. A TTF font is fetched (about
  // 0.2-1.7 MB) the first time it is chosen.
  useEffect(()=>{
    for(const font of new Set<FontId>(['sans','serif',resume.font])){
      if(requested.current.has(font))continue;
      requested.current.add(font);
      if(font===resume.font)setFontError(null);
      loadMetrics(font).then(m=>setMetrics(old=>({...old,[font]:m})),()=>{
        requested.current.delete(font);
        if(fontInfo(font).files)setFontError(font);
        else setLoadError('The preview could not be prepared. Check your connection and reload the page.');
      });
    }
  },[resume.font]);

  const metric=metrics[deferred.font];
  const computed=useMemo(()=>metric?layoutResume(deferred,metric.measure,metric.has):null,[deferred,metric]);
  // While a newly chosen font loads, the preview keeps showing the last layout.
  const lastLayout=useRef<Layout|null>(null);
  if(computed)lastLayout.current=computed;
  const layout=computed??lastLayout.current;
  const fontReady=!!metrics[resume.font];
  const galleryMeasures=useMemo(()=>({sans:metrics.sans?.measure,serif:metrics.serif?.measure}),[metrics.sans,metrics.serif]);
  const errors=validateResume(resume);
  const errorFor=(field:string)=>touched||resume.personal[field as keyof Personal]?errors.find(e=>e.field===field)?.message:undefined;

  const update=(patch:Partial<Resume>)=>setResume(r=>({...r,...patch}));
  const setPersonal=(patch:Partial<Personal>)=>setResume(r=>({...r,personal:{...r.personal,...patch}}));
  const setSection=(id:string,patch:Partial<ResumeSection>)=>setResume(r=>({...r,sections:r.sections.map(s=>s.id===id?{...s,...patch}:s)}));
  const setItems=(id:string,fn:(items:ResumeItem[])=>ResumeItem[])=>setResume(r=>({...r,sections:r.sections.map(s=>s.id===id?{...s,items:fn(s.items)}:s)}));

  async function downloadPdf(){
    setTouched(true);setMessage(null);
    if(errors.length){setMessage({kind:'error',text:errors.map(e=>e.message).join(' ')});return}
    const measureEvent=beginToolAnalytics('resume-builder');
    setBusy(true);
    try{
      const [lib,custom]=await Promise.all([import('pdf-lib'),customFont(resume.font)]);
      const {bytes,layout:drawn}=await buildResumePdf(lib,resume,custom);
      downloadBlob(new Blob([bytes as BlobPart],{type:'application/pdf'}),fileName(resume,'pdf'));
      measureEvent('completed');
      setMessage({kind:'success',text:`PDF ready: ${drawn.pages.length} page${drawn.pages.length>1?'s':''}, ${PAPERS[resume.paper].name}. Open it to check before you send it.`});
    }catch{
      measureEvent('failed');
      setMessage({kind:'error',text:'The PDF could not be created in this browser. Try again, or reload the page.'});
    }finally{setBusy(false)}
  }
  function exportJson(){
    downloadBlob(new Blob([JSON.stringify(resume,null,2)],{type:'application/json'}),fileName(resume,'json'));
    setMessage({kind:'success',text:'Resume saved as a JSON file. Import it here later to keep editing.'});
  }
  async function importJson(file:File|undefined){
    setMessage(null);
    if(!file)return;
    if(file.size>2*1024*1024){setMessage({kind:'error',text:'That file is larger than 2 MB, so it is not a resume exported from this tool.'});return}
    try{setResume(parseResume(await file.text()));setMessage({kind:'success',text:`Imported ${file.name}.`})}
    catch(error){setMessage({kind:'error',text:error instanceof Error?error.message:'The file could not be read.'})}
  }
  function reset(next:Resume,text:string){setResume(next);setTouched(false);setMessage({kind:'notice',text})}
  /** Keeps the chosen design (layout, colour, font, paper) when the content is replaced. */
  const withDesign=(next:Resume,from:Resume):Resume=>({...next,template:from.template,accent:from.accent,font:from.font,paper:from.paper});
  function startCustom(){setResume(r=>withDesign(blankResume(),r));setTouched(false);setMessage({kind:'notice',text:'Started a new resume. Pick a design, then fill in your details.'});setStage('edit')}
  async function importExisting(file:File|undefined){
    setMessage(null);setAnnounce('');
    if(!file)return;
    if(file.size>10*1024*1024){setMessage({kind:'error',text:'That file is larger than 10 MB. Choose your resume file (PDF, Word or text).'});return}
    const name=file.name.toLowerCase();
    if(name.endsWith('.doc'))return setMessage({kind:'error',text:'Old Word (.doc) files cannot be read here. Save it as .docx or PDF in Word, then upload that.'});
    setImporting(true);
    try{
      if(name.endsWith('.json')){const next=parseResume(await file.text());setResume(next);setTouched(false);setAnnounce(`Imported ${file.name}.`);setStage('edit');return}
      const {text,links}=await resumeText(file);
      if(text.replace(/\s/g,'').length<30)throw Error('No text was found in this file. A scanned (image-only) PDF has no text to read: upload the Word file instead, or create a custom resume.');
      const found=resumeFromText(text,links);
      const base=blankResume();
      setResume(r=>withDesign({...base,personal:found.personal,sections:found.sections.length?found.sections:base.sections},r));
      setTouched(true);
      const count=found.sections.length,names=found.sections.map(s=>s.heading).join(', ');
      if(count)setAnnounce(`Filled in from ${file.name}: your details and ${count} section${count>1?'s':''} (${names}). Check every field, then pick a design and download.`);
      else setMessage({kind:'notice',text:`Your details were read from ${file.name}, but no sections were recognised. Fill them in below.`});
      setStage('edit');
    }catch(error){setMessage({kind:'error',text:error instanceof Error&&error.message?error.message:'The file could not be read. Try a PDF or Word (.docx) file.'})}
    finally{setImporting(false)}
  }
  const shownDesigns=useMemo<Design[]>(()=>designFilter==='all'?DESIGNS:DESIGNS.filter(d=>d.template===designFilter),[designFilter]);
  const pickDesign=useCallback((d:Design)=>setResume(r=>({...r,template:d.template,accent:d.accent,font:d.font})),[]);
  const currentTemplate=TEMPLATES.find(t=>t.id===resume.template);

  const usedKinds=new Set(resume.sections.map(s=>s.kind));
  const addable=SECTION_KINDS.filter(k=>k==='custom'||!usedKinds.has(k));

  const status=<div aria-live="polite">{message&&<p className={styles[message.kind]} role={message.kind==='error'?'alert':'status'}>{message.text}</p>}</div>;
  // Kept in the same place on every screen, so the announcement is read when the editor opens.
  const announcer=<p className={styles.srOnly} role="status" aria-live="polite">{announce}</p>;
  if(stage==='start')return <>{announcer}<section className={styles.panel+' '+styles.stack} aria-labelledby={baseId+'-start'}>
    <h2 className={styles.heading} id={baseId+'-start'}>How do you want to start?</h2>
    <div className={local.startCards}>
      <button type="button" className={local.startCard} onClick={()=>{setMessage(null);setStage('upload')}}>
        <span className={local.startIcon}><Upload size={26} aria-hidden="true"/></span>
        <strong>Update existing resume</strong>
        <span>Upload your current resume (PDF, Word or text). Your details are filled in for you to edit and restyle.</span>
      </button>
      <button type="button" className={local.startCard} onClick={startCustom}>
        <span className={local.startIcon}><PenLine size={26} aria-hidden="true"/></span>
        <strong>Create custom resume</strong>
        <span>Start from scratch: choose one of {DESIGNS.length} designs and fill in your details.</span>
      </button>
    </div>
    {hasDraft&&<div><button type="button" className={styles.linkButton} onClick={()=>{setMessage({kind:'notice',text:'Your saved draft was restored from this browser.'});setStage('edit')}}><FileText size={15} aria-hidden="true"/> Continue your saved draft</button></div>}
    {loadError&&<p className={styles.error}>{loadError}</p>}
  </section></>;
  if(stage==='upload')return <>{announcer}<section className={styles.panel+' '+styles.stack} aria-labelledby={baseId+'-upload'}>
    <div><button type="button" className={styles.linkButton} onClick={()=>{setMessage(null);setStage('start')}}><ArrowLeft size={15} aria-hidden="true"/> Back</button></div>
    <h2 className={styles.heading} id={baseId+'-upload'}>Upload your existing resume</h2>
    <div className={local.drop+(dragging?' '+local.dropActive:'')} onDragOver={e=>{e.preventDefault();setDragging(true)}} onDragLeave={()=>setDragging(false)}
      onDrop={e=>{e.preventDefault();setDragging(false);void importExisting(e.dataTransfer.files[0])}}>
      {importing?<Loader2 size={34} className={local.spin} aria-hidden="true"/>:<FileText size={34} aria-hidden="true"/>}
      <strong>{importing?'Reading your resume…':'Drop your resume here'}</strong>
      <span>PDF, Word (.docx), text (.txt), or a JSON file saved from this tool · up to 10 MB</span>
      <button type="button" className={'btn btn-primary '+styles.button} disabled={importing} onClick={()=>resumeInput.current?.click()}><Upload size={17} aria-hidden="true"/>Choose file</button>
      <input ref={resumeInput} type="file" hidden accept=".pdf,.docx,.txt,.json,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,application/json" aria-label="Choose your resume file" onChange={e=>{const file=e.target.files?.[0];e.target.value='';void importExisting(file)}}/>
    </div>
    {status}
    <p className={styles.small}>Your file is read in this browser and is not uploaded. The details are filled in as a best guess, so check each field afterwards. Scanned (image-only) PDFs have no text to read.</p>
  </section></>;

  return <>{announcer}<div className={local.layout}>
    <div className={styles.stack}>
      <section className={styles.panel+' '+styles.stack} aria-labelledby={baseId+'-design'}>
        <h2 className={styles.heading} id={baseId+'-design'}>Design</h2>
        <div className={local.filters} role="group" aria-label="Show designs by layout">
          <button type="button" className={local.filter} aria-pressed={designFilter==='all'} onClick={()=>setDesignFilter('all')}>All ({DESIGNS.length})</button>
          {TEMPLATES.map(t=><button key={t.id} type="button" className={local.filter} aria-pressed={designFilter===t.id} onClick={()=>setDesignFilter(t.id)}>{t.name}</button>)}
        </div>
        <DesignGallery designs={shownDesigns} paper={resume.paper} measures={galleryMeasures} selected={resume.template+'|'+resume.accent.toLowerCase()} onPick={pickDesign}/>
        {currentTemplate&&<p className={styles.small}><strong>{currentTemplate.name}:</strong> {currentTemplate.description}</p>}
        <div className={styles.fields}>
          <div className={styles.field}>
            <span className={styles.label}>Accent colour</span>
            <div className={styles.row}>
              {ACCENTS.map(c=><button key={c} type="button" className={local.swatch} style={{background:c}} aria-label={'Accent colour '+(PALETTE.find(p=>p.hex===c)?.name??c)} aria-pressed={resume.accent===c} onClick={()=>update({accent:c})}/>)}
              <input type="color" className={local.colorInput} value={resume.accent} aria-label="Custom accent colour" onChange={e=>update({accent:e.target.value})}/>
            </div>
          </div>
          <label className={styles.field}><span>Font ({FONTS.length})</span>
            <select className={styles.select} value={resume.font} onChange={e=>update({font:e.target.value as FontId})}>
              {FONT_GROUPS.map(group=><optgroup key={group} label={group}>{FONTS.filter(f=>f.group===group).map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</optgroup>)}
            </select>
          </label>
          <label className={styles.field}><span>Paper size</span>
            <select className={styles.select} value={resume.paper} onChange={e=>update({paper:e.target.value as Resume['paper']})}><option value="a4">A4</option><option value="letter">US Letter</option></select>
          </label>
        </div>
        <div aria-live="polite">
          {fontError===resume.font?<p className={styles.error}>The {fontInfo(resume.font).name} font could not be loaded. Check your connection, or choose another font.</p>
            :!fontReady&&fontInfo(resume.font).files?<p className={styles.small}><Loader2 size={14} className={local.spin} aria-hidden="true"/> Loading the {fontInfo(resume.font).name} font…</p>:null}
        </div>
      </section>

      <section className={styles.panel+' '+styles.stack} aria-labelledby={baseId+'-personal'}>
        <h2 className={styles.heading} id={baseId+'-personal'}>Personal details</h2>
        <div className={styles.fields}>
          <label className={styles.field}><span>Full name (required)</span>
            <input className={styles.input} value={resume.personal.name} maxLength={200} autoComplete="name" aria-invalid={!!errorFor('name')} aria-describedby={errorFor('name')?baseId+'-name-err':undefined} onChange={e=>setPersonal({name:e.target.value})}/>
            {errorFor('name')&&<span id={baseId+'-name-err'} className={local.fieldError}>{errorFor('name')}</span>}
          </label>
          <label className={styles.field}><span>Job title</span><input className={styles.input} value={resume.personal.jobTitle} maxLength={200} autoComplete="organization-title" onChange={e=>setPersonal({jobTitle:e.target.value})}/></label>
          <label className={styles.field}><span>Email</span>
            <input className={styles.input} type="email" value={resume.personal.email} maxLength={200} autoComplete="email" aria-invalid={!!errorFor('email')} aria-describedby={errorFor('email')?baseId+'-email-err':undefined} onChange={e=>setPersonal({email:e.target.value})}/>
            {errorFor('email')&&<span id={baseId+'-email-err'} className={local.fieldError}>{errorFor('email')}</span>}
          </label>
          <label className={styles.field}><span>Phone</span><input className={styles.input} type="tel" value={resume.personal.phone} maxLength={100} autoComplete="tel" onChange={e=>setPersonal({phone:e.target.value})}/></label>
          <label className={styles.field}><span>Location</span><input className={styles.input} value={resume.personal.location} maxLength={200} placeholder="City, Country" onChange={e=>setPersonal({location:e.target.value})}/></label>
        </div>
        <label className={styles.field}><span>Links (one per line, e.g. your portfolio or profile)</span>
          <textarea className={styles.textarea} rows={2} value={resume.personal.links} maxLength={2000} onChange={e=>setPersonal({links:e.target.value})}/>
        </label>
      </section>

      {resume.sections.map((section,index)=>{
        const cfg=KIND_FIELDS[section.kind];
        const label=section.heading||cfg.heading;
        return <section key={section.id} className={styles.panel+' '+styles.stack} aria-label={label+' section'}>
          <div className={local.sectionHead}>
            <label className={styles.field+' '+local.grow}><span>{cfg.label} heading</span><input className={styles.input} value={section.heading} maxLength={120} onChange={e=>setSection(section.id,{heading:e.target.value})}/></label>
            <div className={local.iconButtons}>
              <button type="button" className={styles.linkButton} aria-label={`Move ${label} section up`} disabled={index===0} onClick={()=>update({sections:move(resume.sections,index,-1)})}><ArrowUp size={17} aria-hidden="true"/></button>
              <button type="button" className={styles.linkButton} aria-label={`Move ${label} section down`} disabled={index===resume.sections.length-1} onClick={()=>update({sections:move(resume.sections,index,1)})}><ArrowDown size={17} aria-hidden="true"/></button>
              <button type="button" className={styles.linkButton} aria-label={`Remove ${label} section`} onClick={()=>update({sections:resume.sections.filter(s=>s.id!==section.id)})}><Trash2 size={17} aria-hidden="true"/></button>
            </div>
          </div>
          {section.kind==='summary'?<label className={styles.field}><span>A few sentences about you</span><textarea className={styles.textarea} rows={4} maxLength={5000} value={section.text} onChange={e=>setSection(section.id,{text:e.target.value})}/></label>
            :<>
              {section.items.map((item,i)=><ItemEditor key={item.id} idBase={`${baseId}-${section.id}-${item.id}`} kind={section.kind} item={item} index={i} count={section.items.length}
                onChange={patch=>setItems(section.id,items=>items.map(it=>it.id===item.id?{...it,...patch}:it))}
                onMove={by=>setItems(section.id,items=>move(items,i,by))} onRemove={()=>setItems(section.id,items=>items.filter(it=>it.id!==item.id))}/>)}
              <div><button type="button" className={'btn btn-outline '+styles.buttonSmall} disabled={section.items.length>=60} onClick={()=>setItems(section.id,items=>[...items,emptyItem()])}><Plus size={15} aria-hidden="true"/>{cfg.add}</button></div>
            </>}
        </section>;
      })}

      <section className={styles.panel+' '+styles.row} aria-label="Add a section">
        <label className={styles.field+' '+local.grow}><span>Add a section</span>
          <select className={styles.select} value={addable.includes(addKind)?addKind:addable[0]} onChange={e=>setAddKind(e.target.value as SectionKind)}>
            {addable.map(k=><option key={k} value={k}>{KIND_FIELDS[k].label}</option>)}
          </select>
        </label>
        <button type="button" className={'btn btn-outline '+styles.button+' '+local.alignEnd} disabled={resume.sections.length>=30} onClick={()=>{const kind=addable.includes(addKind)?addKind:addable[0];update({sections:[...resume.sections,newSection(kind)]})}}><Plus size={16} aria-hidden="true"/>Add section</button>
      </section>
    </div>

    <div className={local.previewColumn}>
      <section className={styles.panel+' '+styles.stack} aria-labelledby={baseId+'-preview'}>
        <div className={styles.row} style={{justifyContent:'space-between'}}>
          <h2 className={styles.heading} id={baseId+'-preview'}>Preview</h2>
          <span className={styles.small}>{layout?`${layout.pages.length} page${layout.pages.length>1?'s':''} · ${PAPERS[resume.paper].name}`:''}</span>
        </div>
        <div className={styles.row}>
          <button type="button" className={'btn btn-primary '+styles.button} disabled={busy||!fontReady} onClick={()=>void downloadPdf()}>{busy?<Loader2 size={17} className={local.spin} aria-hidden="true"/>:<Download size={17} aria-hidden="true"/>}{busy?'Creating PDF…':'Download PDF'}</button>
          <button type="button" className={'btn btn-outline '+styles.button} onClick={exportJson}><FileJson size={17} aria-hidden="true"/>Save as JSON</button>
          <button type="button" className={'btn btn-outline '+styles.button} onClick={()=>fileInput.current?.click()}><Upload size={17} aria-hidden="true"/>Import JSON</button>
          <input ref={fileInput} type="file" accept=".json,application/json" hidden aria-label="Import a resume JSON file" onChange={e=>{const file=e.target.files?.[0];e.target.value='';void importJson(file)}}/>
        </div>
        <div className={styles.row}>
          <button type="button" className={styles.linkButton} onClick={()=>reset(blankResume(),'Started a blank resume. Your previous draft was replaced.')}><FilePlus2 size={15} aria-hidden="true"/> Start blank</button>
          <button type="button" className={styles.linkButton} onClick={()=>reset(withDesign(sampleResume(),resume),'Loaded the example resume.')}><WandSparkles size={15} aria-hidden="true"/> Load example</button>
          <button type="button" className={styles.linkButton} onClick={()=>{setMessage(null);setStage('upload')}}><Upload size={15} aria-hidden="true"/> Upload another resume</button>
        </div>
        {status}
        {layout&&layout.missing.length>0&&<p className={styles.notice}>The PDF fonts cannot show these characters, so they appear as “?”: <strong>{layout.missing.join(' ')}</strong>. Letters with accents that the fonts lack are shown without the accent.</p>}
        {loadError&&<p className={styles.error}>{loadError}</p>}
        <div className={local.pages} data-testid="resume-preview">
          {layout?layout.pages.map((_,i)=><PagePreview key={i} layout={layout} index={i}/>):!loadError&&<p className={styles.muted}><Loader2 size={16} className={local.spin} aria-hidden="true"/> Preparing the preview…</p>}
        </div>
        <p className={styles.small}>Your draft is saved in this browser only. Nothing is uploaded.</p>
      </section>
    </div>
  </div></>;
}
