'use client';
import {useCallback,useEffect,useId,useRef,useState} from 'react';
import {ArrowDown,ArrowUp,Copy,Download,FileJson,ImagePlus,IndentDecrease,IndentIncrease,Loader2,Play,Plus,Trash2,Upload,WandSparkles,X} from 'lucide-react';
import {
  LAYOUTS,THEMES,buildPptx,deckFileName,deckToJson,indentLines,newSlide,parseDeck,sampleDeck,slideId,theme,
  type Deck,type ImageFit,type LayoutId,type PptxConstructor,type Slide,type ThemeId
} from '@/lib/new-tools/presentation-maker';
import {beginToolAnalytics} from '@/lib/analytics';
import {createCanvas,decodeImage,downloadBlob} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import {SlideView} from './SlideView';
import local from './presentation-maker.module.css';

const STORAGE='editgoo.presentation-maker.v1';
const MAX_IMAGE=10*1024*1024;
type Message={kind:'error'|'success'|'notice';text:string}|null;
const move=<T,>(list:T[],index:number,by:number)=>{const to=index+by;if(to<0||to>=list.length)return list;const next=[...list];[next[index],next[to]]=[next[to],next[index]];return next};

/** Reads an image, scales it to at most 1920 px and stores it as PNG (if it has transparency) or JPEG. */
async function readSlideImage(file:File){
  if(!/^image\/(png|jpeg|webp|gif)$/.test(file.type))throw Error('Choose a PNG, JPG, WebP or GIF image.');
  if(file.size>MAX_IMAGE)throw Error('Choose an image up to 10 MB.');
  const decoded=await decodeImage(file);
  try{
    const scale=Math.min(1,1920/Math.max(decoded.width,decoded.height));
    const {canvas,context}=createCanvas(Math.max(1,Math.round(decoded.width*scale)),Math.max(1,Math.round(decoded.height*scale)));
    context.drawImage(decoded.source,0,0,canvas.width,canvas.height);
    let alpha=false;
    if(file.type==='image/png'){const px=context.getImageData(0,0,canvas.width,canvas.height).data;for(let i=3;i<px.length;i+=16)if(px[i]<250){alpha=true;break}}
    if(!alpha){context.globalCompositeOperation='destination-over';context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height)}
    return canvas.toDataURL(alpha?'image/png':'image/jpeg',0.88);
  }finally{decoded.close()}
}

export default function PresentationMaker(){
  const baseId=useId();
  const [deck,setDeck]=useState<Deck>(sampleDeck);
  const [current,setCurrent]=useState(0);
  const [message,setMessage]=useState<Message>(null);
  const [busy,setBusy]=useState<string>('');
  const [presenting,setPresenting]=useState<number|null>(null);
  const [restored,setRestored]=useState(false);
  const bodyRef=useRef<HTMLTextAreaElement>(null);
  const imageInput=useRef<HTMLInputElement>(null);
  const jsonInput=useRef<HTMLInputElement>(null);
  const stage=useRef<HTMLDivElement>(null);
  const swipe=useRef<number|null>(null);
  const slide=deck.slides[Math.min(current,deck.slides.length-1)];
  const layout=LAYOUTS.find(l=>l.id===slide.layout)!;

  // Restore the draft saved in this browser (a convenience; nothing is uploaded).
  useEffect(()=>{
    try{const saved=localStorage.getItem(STORAGE);if(saved){setDeck(parseDeck(saved));setMessage({kind:'notice',text:'Your saved draft was restored from this browser.'})}}catch{/* blocked storage or old draft */}
    setRestored(true);
  },[]);
  useEffect(()=>{
    if(!restored)return;
    const timer=setTimeout(()=>{
      try{localStorage.setItem(STORAGE,deckToJson(deck))}
      catch{
        try{localStorage.setItem(STORAGE,deckToJson(deck,false));setMessage({kind:'notice',text:'Your browser storage is full, so the auto-saved draft does not include images. Use Save as JSON to keep everything.'})}catch{/* storage unavailable */}
      }
    },600);
    return ()=>clearTimeout(timer);
  },[deck,restored]);

  const setSlides=(fn:(slides:Slide[])=>Slide[])=>setDeck(d=>({...d,slides:fn(d.slides)}));
  const patch=(p:Partial<Slide>)=>setSlides(list=>list.map(s=>s.id===slide.id?{...s,...p}:s));
  function add(id:LayoutId){setSlides(list=>{const next=[...list];next.splice(current+1,0,newSlide(id));return next});setCurrent(current+1)}
  function duplicate(){setSlides(list=>{const next=[...list];next.splice(current+1,0,{...slide,id:slideId()});return next});setCurrent(current+1)}
  function remove(){if(deck.slides.length<=1)return;setSlides(list=>list.filter(s=>s.id!==slide.id));setCurrent(Math.max(0,current-1))}
  function shift(by:number){const to=current+by;if(to<0||to>=deck.slides.length)return;setSlides(list=>move(list,current,by));setCurrent(to)}
  function indent(by:1|-1){
    const area=bodyRef.current;if(!area)return;
    const out=indentLines(slide.body,area.selectionStart,area.selectionEnd,by);
    patch({body:out.text});
    requestAnimationFrame(()=>{area.focus();area.setSelectionRange(out.start,out.end)});
  }
  async function chooseImage(file:File|undefined){
    if(!file)return;
    setMessage(null);setBusy('image');
    try{patch({image:await readSlideImage(file)})}
    catch(error){setMessage({kind:'error',text:error instanceof Error?error.message:'The image could not be read.'})}
    finally{setBusy('')}
  }

  async function exportPptx(){
    setMessage(null);setBusy('pptx');
    const measure=beginToolAnalytics('presentation-maker');
    try{
      const mod=await import('pptxgenjs') as unknown as {default?:PptxConstructor};
      const Pptx=(mod.default??mod) as PptxConstructor;
      const blob=await buildPptx(Pptx,deck).write({outputType:'blob'});
      downloadBlob(blob instanceof Blob?blob:new Blob([blob as BlobPart],{type:'application/vnd.openxmlformats-officedocument.presentationml.presentation'}),deckFileName(deck,'pptx'));
      measure('completed');setMessage({kind:'success',text:`PPTX downloaded with ${deck.slides.length} slides. Fonts may look slightly different if your computer does not have ${theme(deck.theme).headingFont}.`});
    }catch{measure('failed');setMessage({kind:'error',text:'The PPTX file could not be created in this browser. Try again, or reload the page.'})}
    finally{setBusy('')}
  }
  async function exportPdf(){
    setMessage(null);setBusy('pdf');
    const measure=beginToolAnalytics('presentation-maker');
    try{
      const {buildPdf}=await import('./slide-render');
      const bytes=await buildPdf(deck,done=>setBusy('pdf:'+done));
      downloadBlob(new Blob([bytes as BlobPart],{type:'application/pdf'}),deckFileName(deck,'pdf'));
      measure('completed');setMessage({kind:'success',text:`PDF downloaded with ${deck.slides.length} pages.`});
    }catch{measure('failed');setMessage({kind:'error',text:'The PDF could not be created in this browser. Large images need more memory; try fewer or smaller images.'})}
    finally{setBusy('')}
  }
  function exportJson(){
    const json=deckToJson(deck);
    downloadBlob(new Blob([json],{type:'application/json'}),deckFileName(deck,'json'));
    const mb=json.length/1048576;
    setMessage({kind:'success',text:`Presentation saved as JSON${mb>5?` (${mb.toFixed(1)} MB, because images are stored inside the file)`:''}. Import it here to keep editing.`});
  }
  async function importJson(file:File|undefined){
    if(!file)return;
    setMessage(null);
    if(file.size>60*1024*1024){setMessage({kind:'error',text:'That file is larger than 60 MB.'});return}
    try{const next=parseDeck(await file.text());setDeck(next);setCurrent(0);setMessage({kind:'success',text:`Imported ${next.slides.length} slides from ${file.name}.`})}
    catch(error){setMessage({kind:'error',text:error instanceof Error?error.message:'The file could not be read.'})}
  }

  // ---------- present mode ----------
  const exitPresent=useCallback(()=>{setPresenting(null);if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{})},[]);
  async function present(from:number){
    setPresenting(from);
    requestAnimationFrame(()=>{const el=stage.current;if(el?.requestFullscreen)el.requestFullscreen().catch(()=>{/* the overlay still covers the page */});el?.focus()});
  }
  useEffect(()=>{
    if(presenting===null)return;
    const count=deck.slides.length;
    const onKey=(event:KeyboardEvent)=>{
      if(['ArrowRight','PageDown',' ','Enter'].includes(event.key)){event.preventDefault();setPresenting(p=>p===null?p:Math.min(count-1,p+1))}
      else if(['ArrowLeft','PageUp','Backspace'].includes(event.key)){event.preventDefault();setPresenting(p=>p===null?p:Math.max(0,p-1))}
      else if(event.key==='Home'){event.preventDefault();setPresenting(0)}
      else if(event.key==='End'){event.preventDefault();setPresenting(count-1)}
      else if(event.key==='Escape')exitPresent();
    };
    const onFullscreen=()=>{if(!document.fullscreenElement)setPresenting(null)};
    window.addEventListener('keydown',onKey);document.addEventListener('fullscreenchange',onFullscreen);
    return ()=>{window.removeEventListener('keydown',onKey);document.removeEventListener('fullscreenchange',onFullscreen)};
  },[presenting,deck.slides.length,exitPresent]);

  const working=busy!==''&&busy!=='image';
  const t=theme(deck.theme);

  return <div className={local.layout}>
    <nav className={styles.panel+' '+local.sidebar} aria-label="Slides">
      <div className={styles.row} style={{justifyContent:'space-between'}}><h2 className={styles.heading}>Slides</h2><span className={styles.small}>{deck.slides.length}</span></div>
      <ol className={local.thumbs}>
        {deck.slides.map((s,i)=><li key={s.id}>
          <button type="button" className={local.thumb} aria-current={i===current?'true':undefined} aria-label={`Slide ${i+1}: ${s.title||LAYOUTS.find(l=>l.id===s.layout)!.name}`} onClick={()=>setCurrent(i)}
            onKeyDown={e=>{if(e.altKey&&(e.key==='ArrowUp'||e.key==='ArrowDown')&&i===current){e.preventDefault();shift(e.key==='ArrowUp'?-1:1)}}}>
            <span className={local.thumbNumber}>{i+1}</span>
            <span className={local.thumbFrame}><SlideView slide={s} deck={deck}/></span>
          </button>
        </li>)}
      </ol>
      <p className={styles.small}>Tip: Alt + ↑/↓ moves the selected slide.</p>
    </nav>

    <div className={styles.stack}>
      <div className={styles.panel+' '+styles.stack}>
        <div className={local.toolbar} role="toolbar" aria-label="Slide actions">
          <label className={local.addSlide}><span className={styles.srOnly}>Layout of the new slide</span>
            <select className={styles.select} defaultValue="" onChange={e=>{if(e.target.value){add(e.target.value as LayoutId);e.target.value=''}}}>
              <option value="" disabled>+ Add slide…</option>
              {LAYOUTS.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </label>
          <button type="button" className={'btn btn-outline '+styles.buttonSmall} onClick={duplicate}><Copy size={15} aria-hidden="true"/>Duplicate</button>
          <button type="button" className={'btn btn-outline '+styles.buttonSmall} disabled={current===0} onClick={()=>shift(-1)} aria-label="Move slide up"><ArrowUp size={15} aria-hidden="true"/>Up</button>
          <button type="button" className={'btn btn-outline '+styles.buttonSmall} disabled={current>=deck.slides.length-1} onClick={()=>shift(1)} aria-label="Move slide down"><ArrowDown size={15} aria-hidden="true"/>Down</button>
          <button type="button" className={'btn btn-outline '+styles.buttonSmall} disabled={deck.slides.length<=1} onClick={remove}><Trash2 size={15} aria-hidden="true"/>Delete</button>
          <button type="button" className={'btn btn-primary '+styles.buttonSmall} onClick={()=>void present(current)}><Play size={15} aria-hidden="true"/>Present</button>
        </div>
        <div className={local.preview} data-testid="slide-preview"><SlideView slide={slide} deck={deck} label={`Preview of slide ${current+1}`}/></div>
      </div>

      <div className={local.editors}>
        <section className={styles.panel+' '+styles.stack} aria-labelledby={baseId+'-slide'}>
          <h2 className={styles.heading} id={baseId+'-slide'}>Slide {current+1}</h2>
          <div className={styles.choices} role="radiogroup" aria-label="Layout">
            {LAYOUTS.map(l=><button key={l.id} type="button" role="radio" aria-checked={slide.layout===l.id} className={styles.choice} onClick={()=>patch({layout:l.id})}>{l.name}</button>)}
          </div>
          {slide.layout!=='quote'&&<label className={styles.field}><span>{slide.layout==='image-only'?'Caption (optional)':'Title'}</span><input className={styles.input} maxLength={500} value={slide.title} onChange={e=>patch({title:e.target.value})}/></label>}
          {layout.fields.body&&<div className={styles.field}>
            <label htmlFor={baseId+'-body'} className={styles.label}>{layout.fields.body}</label>
            {slide.layout!=='quote'&&<div className={styles.row}>
              <button type="button" className={styles.linkButton} onClick={()=>indent(1)}><IndentIncrease size={15} aria-hidden="true"/> Indent</button>
              <button type="button" className={styles.linkButton} onClick={()=>indent(-1)}><IndentDecrease size={15} aria-hidden="true"/> Outdent</button>
            </div>}
            <textarea ref={bodyRef} id={baseId+'-body'} className={styles.textarea} rows={6} maxLength={5000} value={slide.body} aria-describedby={baseId+'-body-hint'} onChange={e=>patch({body:e.target.value})}/>
            <span id={baseId+'-body-hint'} className={styles.small}>{slide.layout==='quote'?'The quote text.':'One point per line. Start a line with two spaces (or use Indent) for a sub-point.'}</span>
          </div>}
          {layout.fields.body2&&<label className={styles.field}><span>{layout.fields.body2}</span><textarea className={styles.textarea} rows={6} maxLength={5000} value={slide.body2} onChange={e=>patch({body2:e.target.value})}/></label>}
          {layout.fields.subtitle&&<label className={styles.field}><span>{layout.fields.subtitle}</span><input className={styles.input} maxLength={500} value={slide.subtitle} onChange={e=>patch({subtitle:e.target.value})}/></label>}
          {layout.fields.image&&<div className={styles.stack}>
            <div className={styles.row}>
              <button type="button" className={'btn btn-outline '+styles.button} disabled={busy==='image'} onClick={()=>imageInput.current?.click()}>{busy==='image'?<Loader2 size={16} className={local.spin} aria-hidden="true"/>:<ImagePlus size={16} aria-hidden="true"/>}{slide.image?'Replace image':'Add image'}</button>
              {slide.image&&<button type="button" className={styles.linkButton} onClick={()=>patch({image:null})}><X size={15} aria-hidden="true"/> Remove image</button>}
              <input ref={imageInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden aria-label="Choose a slide image" onChange={e=>{const f=e.target.files?.[0];e.target.value='';void chooseImage(f)}}/>
            </div>
            <label className={styles.field}><span>Image fit</span>
              <select className={styles.select} value={slide.imageFit} onChange={e=>patch({imageFit:e.target.value as ImageFit})}><option value="contain">Fit (show the whole image)</option><option value="cover">Fill (crop to fill the space)</option></select>
            </label>
            <span className={styles.small}>PNG, JPG, WebP or GIF up to 10 MB. Large images are scaled to 1920 pixels.</span>
          </div>}
          <label className={styles.field}><span>Speaker notes</span><textarea className={styles.textarea} rows={3} maxLength={10000} value={slide.notes} placeholder="Only you see these; they are included in the PPTX." onChange={e=>patch({notes:e.target.value})}/></label>
        </section>

        <section className={styles.panel+' '+styles.stack} aria-labelledby={baseId+'-deck'}>
          <h2 className={styles.heading} id={baseId+'-deck'}>Presentation</h2>
          <label className={styles.field}><span>Title (used for file names)</span><input className={styles.input} maxLength={200} value={deck.title} onChange={e=>setDeck(d=>({...d,title:e.target.value}))}/></label>
          <div className={styles.field}><span className={styles.label}>Theme</span>
            <div className={local.themes} role="radiogroup" aria-label="Theme">
              {THEMES.map(th=><button key={th.id} type="button" role="radio" aria-checked={deck.theme===th.id} className={local.theme} onClick={()=>setDeck(d=>({...d,theme:th.id as ThemeId,accent:th.accent}))}>
                <span className={local.themeSwatch} style={{background:'#'+th.background,color:'#'+th.title,fontFamily:`"${th.headingFont}"`,borderColor:th.accent}}>Aa</span>{th.name}
              </button>)}
            </div>
          </div>
          <label className={styles.field}><span>Accent colour</span>
            <span className={styles.color}><input type="color" value={deck.accent} onChange={e=>setDeck(d=>({...d,accent:e.target.value}))}/><code>{deck.accent}</code></span>
          </label>
          <p className={styles.small}>Fonts: {t.headingFont}{t.bodyFont!==t.headingFont?' and '+t.bodyFont:''}.</p>
          <div className={styles.row}>
            <button type="button" className={'btn btn-primary '+styles.button} disabled={working} onClick={()=>void exportPptx()}>{busy==='pptx'?<Loader2 size={16} className={local.spin} aria-hidden="true"/>:<Download size={16} aria-hidden="true"/>}PPTX</button>
            <button type="button" className={'btn btn-outline '+styles.button} disabled={working} onClick={()=>void exportPdf()}>{busy.startsWith('pdf')?<Loader2 size={16} className={local.spin} aria-hidden="true"/>:<Download size={16} aria-hidden="true"/>}{busy.startsWith('pdf:')?`PDF ${busy.slice(4)}/${deck.slides.length}`:'PDF'}</button>
            <button type="button" className={'btn btn-outline '+styles.button} onClick={exportJson}><FileJson size={16} aria-hidden="true"/>Save JSON</button>
          </div>
          <div className={styles.row}>
            <button type="button" className={styles.linkButton} onClick={()=>jsonInput.current?.click()}><Upload size={15} aria-hidden="true"/> Import JSON</button>
            <button type="button" className={styles.linkButton} onClick={()=>{setDeck(sampleDeck());setCurrent(0);setMessage({kind:'notice',text:'Loaded the example presentation. Your previous draft was replaced.'})}}><WandSparkles size={15} aria-hidden="true"/> Example</button>
            <button type="button" className={styles.linkButton} onClick={()=>{setDeck({version:1,title:'',theme:deck.theme,accent:deck.accent,slides:[newSlide('title',{title:'',subtitle:''})]});setCurrent(0);setMessage({kind:'notice',text:'Started a new presentation.'})}}><Plus size={15} aria-hidden="true"/> New</button>
            <input ref={jsonInput} type="file" accept=".json,application/json" hidden aria-label="Import a presentation JSON file" onChange={e=>{const f=e.target.files?.[0];e.target.value='';void importJson(f)}}/>
          </div>
          <div aria-live="polite">{message&&<p className={styles[message.kind]} role={message.kind==='error'?'alert':'status'}>{message.text}</p>}</div>
          <p className={styles.small}>Everything stays in your browser. The draft is saved on this device only.</p>
        </section>
      </div>
    </div>

    {presenting!==null&&<div ref={stage} className={local.stage} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Presenting slide ${presenting+1} of ${deck.slides.length}`}
      onClick={e=>{if((e.target as HTMLElement).closest('button'))return;setPresenting(p=>p===null?p:Math.min(deck.slides.length-1,p+1))}}
      onPointerDown={e=>{swipe.current=e.clientX}}
      onPointerUp={e=>{const start=swipe.current;swipe.current=null;if(start===null)return;const dx=e.clientX-start;if(Math.abs(dx)>60){e.stopPropagation();setPresenting(p=>p===null?p:dx<0?Math.min(deck.slides.length-1,p+1):Math.max(0,p-1))}}}>
      <div className={local.stageSlide}><SlideView slide={deck.slides[presenting]} deck={deck} label={`Slide ${presenting+1}`}/></div>
      <div className={local.stageBar}>
        <button type="button" onClick={()=>setPresenting(p=>p===null?p:Math.max(0,p-1))} disabled={presenting===0} aria-label="Previous slide">‹</button>
        <span>{presenting+1} / {deck.slides.length}</span>
        <button type="button" onClick={()=>setPresenting(p=>p===null?p:Math.min(deck.slides.length-1,p+1))} disabled={presenting>=deck.slides.length-1} aria-label="Next slide">›</button>
        <button type="button" onClick={exitPresent} aria-label="Exit presentation (Esc)"><X size={18} aria-hidden="true"/></button>
      </div>
    </div>}
  </div>;
}
