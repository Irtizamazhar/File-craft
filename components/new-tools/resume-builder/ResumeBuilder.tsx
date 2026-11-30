'use client';
import {useDeferredValue,useEffect,useId,useMemo,useRef,useState} from 'react';
import {ArrowDown,ArrowUp,Download,FileJson,FilePlus2,Loader2,Plus,Trash2,Upload,WandSparkles} from 'lucide-react';
import {
  ACCENTS,KIND_FIELDS,PAPERS,SECTION_KINDS,TEMPLATES,blankResume,buildResumePdf,dateRange,emptyItem,fileName,layoutResume,newSection,parseResume,
  sampleResume,standardFonts,validateResume,type FontId,type Layout,type Measure,type Op,type Personal,type Resume,type ResumeItem,type ResumeSection,type SectionKind
} from '@/lib/new-tools/resume-builder';
import {beginToolAnalytics} from '@/lib/analytics';
import {downloadBlob} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import local from './resume-builder.module.css';

const STORAGE='editgoo.resume-builder.v1';
const move=<T,>(list:T[],index:number,by:number)=>{const next=[...list];const to=index+by;if(to<0||to>=next.length)return list;[next[index],next[to]]=[next[to],next[index]];return next};
const FAMILY:Record<FontId,string>={sans:'Helvetica, Arial, sans-serif',serif:"'Times New Roman', Times, serif"};
const rgb=(c:[number,number,number])=>`rgb(${Math.round(c[0]*255)},${Math.round(c[1]*255)},${Math.round(c[2]*255)})`;

function PagePreview({layout,index}:{layout:Layout;index:number}){
  const page=layout.pages[index];
  return <svg className={local.page} viewBox={`0 0 ${layout.width} ${layout.height}`} role="img" aria-label={`Resume preview, page ${index+1} of ${layout.pages.length}`} fontFamily={FAMILY[layout.font]}>
    <rect width={layout.width} height={layout.height} fill="#fff"/>
    {page.ops.map((op:Op,i)=>op.t==='text'?<text key={i} x={op.x} y={op.y} fontSize={op.size} fontWeight={op.font==='bold'?700:400} fontStyle={op.font==='italic'?'italic':'normal'} fill={rgb(op.color)} xmlSpace="preserve">{op.text}</text>
      :op.t==='line'?<line key={i} x1={op.x1} y1={op.y1} x2={op.x2} y2={op.y2} stroke={rgb(op.color)} strokeWidth={op.width}/>
      :<rect key={i} x={op.x} y={op.y} width={op.w} height={op.h} fill={rgb(op.color)}/>)}
  </svg>;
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
  const [measures,setMeasures]=useState<Partial<Record<FontId,Measure>>>({});
  const [loadError,setLoadError]=useState('');
  const [message,setMessage]=useState<{kind:'error'|'success'|'notice';text:string}|null>(null);
  const [busy,setBusy]=useState(false);
  const [restored,setRestored]=useState(false);
  const [addKind,setAddKind]=useState<SectionKind>('projects');
  const [touched,setTouched]=useState(false);
  const fileInput=useRef<HTMLInputElement>(null);
  const deferred=useDeferredValue(resume);

  // Restore the draft saved on this device (a convenience; the resume is never uploaded).
  useEffect(()=>{
    try{const saved=localStorage.getItem(STORAGE);if(saved){setResume(parseResume(saved));setMessage({kind:'notice',text:'Your saved draft was restored from this browser.'})}}catch{/* storage blocked or old draft */}
    setRestored(true);
  },[]);
  useEffect(()=>{
    if(!restored)return;
    const timer=setTimeout(()=>{try{localStorage.setItem(STORAGE,JSON.stringify(resume))}catch{/* quota or private mode */}},400);
    return ()=>clearTimeout(timer);
  },[resume,restored]);
  // Exact font metrics from pdf-lib, so the preview wraps lines exactly like the PDF.
  useEffect(()=>{
    if(measures[resume.font])return;
    let live=true;
    import('pdf-lib').then(lib=>standardFonts(lib,resume.font)).then(({measure})=>{if(live)setMeasures(m=>({...m,[resume.font]:measure}))})
      .catch(()=>{if(live)setLoadError('The preview could not be prepared. Check your connection and reload the page.')});
    return ()=>{live=false};
  },[resume.font,measures]);

  const measure=measures[deferred.font];
  const layout=useMemo(()=>measure?layoutResume(deferred,measure):null,[deferred,measure]);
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
      const lib=await import('pdf-lib');
      const {bytes,layout:drawn}=await buildResumePdf(lib,resume);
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

  const usedKinds=new Set(resume.sections.map(s=>s.kind));
  const addable=SECTION_KINDS.filter(k=>k==='custom'||!usedKinds.has(k));

  return <div className={local.layout}>
    <div className={styles.stack}>
      <section className={styles.panel+' '+styles.stack} aria-labelledby={baseId+'-design'}>
        <h2 className={styles.heading} id={baseId+'-design'}>Design</h2>
        <div className={local.templates} role="radiogroup" aria-label="Template">
          {TEMPLATES.map(t=><button key={t.id} type="button" role="radio" aria-checked={resume.template===t.id} className={local.template} onClick={()=>update({template:t.id})}>
            <strong>{t.name}</strong><span>{t.description}</span>
          </button>)}
        </div>
        <div className={styles.fields}>
          <div className={styles.field}>
            <span className={styles.label}>Accent colour</span>
            <div className={styles.row}>
              {ACCENTS.map(c=><button key={c} type="button" className={local.swatch} style={{background:c}} aria-label={'Accent colour '+c} aria-pressed={resume.accent===c} onClick={()=>update({accent:c})}/>)}
              <input type="color" className={local.colorInput} value={resume.accent} aria-label="Custom accent colour" onChange={e=>update({accent:e.target.value})}/>
            </div>
          </div>
          <label className={styles.field}><span>Font</span>
            <select className={styles.select} value={resume.font} onChange={e=>update({font:e.target.value as FontId})}><option value="sans">Sans-serif (Helvetica)</option><option value="serif">Serif (Times)</option></select>
          </label>
          <label className={styles.field}><span>Paper size</span>
            <select className={styles.select} value={resume.paper} onChange={e=>update({paper:e.target.value as Resume['paper']})}><option value="a4">A4</option><option value="letter">US Letter</option></select>
          </label>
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
          <button type="button" className={'btn btn-primary '+styles.button} disabled={busy||!measure} onClick={()=>void downloadPdf()}>{busy?<Loader2 size={17} className={local.spin} aria-hidden="true"/>:<Download size={17} aria-hidden="true"/>}{busy?'Creating PDF…':'Download PDF'}</button>
          <button type="button" className={'btn btn-outline '+styles.button} onClick={exportJson}><FileJson size={17} aria-hidden="true"/>Save as JSON</button>
          <button type="button" className={'btn btn-outline '+styles.button} onClick={()=>fileInput.current?.click()}><Upload size={17} aria-hidden="true"/>Import JSON</button>
          <input ref={fileInput} type="file" accept=".json,application/json" hidden aria-label="Import a resume JSON file" onChange={e=>{const file=e.target.files?.[0];e.target.value='';void importJson(file)}}/>
        </div>
        <div className={styles.row}>
          <button type="button" className={styles.linkButton} onClick={()=>reset(blankResume(),'Started a blank resume. Your previous draft was replaced.')}><FilePlus2 size={15} aria-hidden="true"/> Start blank</button>
          <button type="button" className={styles.linkButton} onClick={()=>reset(sampleResume(),'Loaded the example resume.')}><WandSparkles size={15} aria-hidden="true"/> Load example</button>
        </div>
        <div aria-live="polite">
          {message&&<p className={styles[message.kind]} role={message.kind==='error'?'alert':'status'}>{message.text}</p>}
        </div>
        {layout&&layout.missing.length>0&&<p className={styles.notice}>The PDF fonts cannot show these characters, so they appear as “?”: <strong>{layout.missing.join(' ')}</strong>. Letters with accents that the fonts lack are shown without the accent.</p>}
        {loadError&&<p className={styles.error}>{loadError}</p>}
        <div className={local.pages} data-testid="resume-preview">
          {layout?layout.pages.map((_,i)=><PagePreview key={i} layout={layout} index={i}/>):!loadError&&<p className={styles.muted}><Loader2 size={16} className={local.spin} aria-hidden="true"/> Preparing the preview…</p>}
        </div>
        <p className={styles.small}>Your draft is saved in this browser only. Nothing is uploaded.</p>
      </section>
    </div>
  </div>;
}
