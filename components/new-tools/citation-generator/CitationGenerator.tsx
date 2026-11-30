'use client';
import {useEffect,useMemo,useState} from 'react';
import {ClipboardCopy,Copy,Download,ListPlus,Plus,Trash2,Undo2,X} from 'lucide-react';
import {
  SOURCE_TYPES,STYLES,bibliographyHtml,emptySource,formatCitation,sortReferences,validateSource,
  type Author,type Source,type SourceType,type Style,type TitleCase
} from '@/lib/new-tools/citation-generator';
import {beginToolAnalytics} from '@/lib/analytics';
import {copyText,downloadBlob} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import css from './citation.module.css';

const STORAGE='editgoo.citations.v1';
const MAX_AUTHORS=25,MAX_ITEMS=200;
const MONTH_NAMES=['January','February','March','April','May','June','July','August','September','October','November','December'];
type Saved={id:string;source:Source};

const CONTAINER:Record<SourceType,string>={book:'',chapter:'Book title',journal:'Journal name',website:'Website name',news:'Newspaper or magazine',video:'Platform (for example YouTube)'};
const TITLE:Record<SourceType,string>={book:'Book title',chapter:'Chapter title',journal:'Article title',website:'Page title',news:'Article title',video:'Video title'};
const FIELDS:Record<SourceType,(keyof Source)[]>={
  book:['edition','publisher','place','doi','url'],
  chapter:['edition','pages','publisher','place','doi','url'],
  journal:['volume','issue','pages','doi','url'],
  website:['publisher','url','accessed'],
  news:['pages','url','accessed'],
  video:['url','accessed']
};
const FULL_DATE:SourceType[]=['website','news','video'];

function isSource(value:unknown):value is Source{
  if(!value||typeof value!=='object')return false;
  const v=value as Record<string,unknown>;
  return typeof v.title==='string'&&Array.isArray(v.authors)&&SOURCE_TYPES.some(t=>t.id===v.type);
}
function loadSaved():Saved[]{
  try{
    const raw=JSON.parse(localStorage.getItem(STORAGE)??'[]');
    if(Array.isArray(raw))return raw.filter(x=>x&&typeof x.id==='string'&&isSource(x.source)).map(x=>({id:x.id,source:{...emptySource(x.source.type),...x.source}})).slice(0,MAX_ITEMS);
  }catch{/* storage unavailable or damaged */}
  return [];
}

async function copyRich(html:string,plain:string){
  try{
    if(typeof ClipboardItem!=='undefined'&&navigator.clipboard?.write&&window.isSecureContext){
      await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([html],{type:'text/html'}),'text/plain':new Blob([plain],{type:'text/plain'})})]);
      return true;
    }
  }catch{/* fall back to plain text */}
  return copyText(plain);
}

function AuthorRows({label,list,onChange}:{label:string;list:Author[];onChange:(list:Author[])=>void}){
  const update=(i:number,value:Author)=>onChange(list.map((a,j)=>j===i?value:a));
  return <fieldset className={styles.stack} style={{border:0,padding:0,margin:0,minWidth:0}}>
    <legend className={styles.label} style={{marginBottom:8}}>{label}</legend>
    <div className={css.authors}>
      {list.map((author,i)=><div key={i} className={css.author+(author.kind==='org'?' '+css.authorOrg:'')}>
        <label className={styles.field}><span className={styles.srOnly}>{label} {i+1} type</span>
          <select className={css.kind} value={author.kind} onChange={e=>update(i,e.target.value==='org'?{kind:'org',name:author.kind==='person'?[author.first,author.last].filter(Boolean).join(' '):author.name}:{kind:'person',first:'',last:author.kind==='org'?author.name:''})}>
            <option value="person">Person</option><option value="org">Organisation</option>
          </select>
        </label>
        {author.kind==='person'?<>
          <label className={styles.field}><span>First name(s)</span><input className={styles.input} value={author.first} autoComplete="off" onChange={e=>update(i,{...author,first:e.target.value})}/></label>
          <label className={styles.field}><span>Last name</span><input className={styles.input} value={author.last} autoComplete="off" onChange={e=>update(i,{...author,last:e.target.value})}/></label>
        </>:<label className={styles.field}><span>Organisation name</span><input className={styles.input} value={author.name} autoComplete="off" onChange={e=>update(i,{...author,name:e.target.value})}/></label>}
        <button type="button" className={styles.linkButton} aria-label={`Remove ${label.toLowerCase()} ${i+1}`} onClick={()=>onChange(list.filter((_,j)=>j!==i))}><X size={16} aria-hidden="true"/></button>
      </div>)}
    </div>
    <div><button type="button" className={'btn btn-outline '+styles.buttonSmall} disabled={list.length>=MAX_AUTHORS} onClick={()=>onChange([...list,{kind:'person',first:'',last:''}])}><Plus size={15} aria-hidden="true"/>Add {label.toLowerCase().replace(/s$/,'')}</button></div>
  </fieldset>;
}

export default function CitationGenerator(){
  const [style,setStyle]=useState<Style>('apa');
  const [titleCase,setTitleCase]=useState<TitleCase>('keep');
  const [source,setSource]=useState<Source>(()=>emptySource('book'));
  const [touched,setTouched]=useState(false);
  const [saved,setSaved]=useState<Saved[]>([]);
  const [loaded,setLoaded]=useState(false);
  const [removed,setRemoved]=useState<Saved[]|null>(null);
  const [status,setStatus]=useState('');

  useEffect(()=>{setSaved(loadSaved());setLoaded(true)},[]);
  useEffect(()=>{if(!loaded)return;try{localStorage.setItem(STORAGE,JSON.stringify(saved))}catch{/* storage unavailable */}},[saved,loaded]);
  useEffect(()=>{if(!status)return;const t=setTimeout(()=>setStatus(''),2500);return ()=>clearTimeout(t)},[status]);

  const set=<K extends keyof Source>(key:K,value:Source[K])=>setSource(s=>({...s,[key]:value}));
  const {errors,notes}=useMemo(()=>validateSource(source),[source]);
  const citation=useMemo(()=>formatCitation(source,style,titleCase),[source,style,titleCase]);
  const hasInput=!!source.title.trim();
  const showErrors=touched&&errors.length>0;
  const references=useMemo(()=>sortReferences(saved.map(item=>({id:item.id,...formatCitation(item.source,style,titleCase)}))),[saved,style,titleCase]);
  const listTitle=style==='mla'?'Works Cited':style==='apa'?'References':'Reference list';

  async function copyCurrent(rich:boolean){
    setTouched(true);
    if(errors.length)return;
    const measure=beginToolAnalytics('citation-generator');
    const ok=rich?await copyRich(citation.html,citation.plain):await copyText(citation.plain);
    measure(ok?'completed':'failed');
    setStatus(ok?(rich?'Copied with formatting.':'Copied as plain text.'):'Copying failed. Select the text and copy it manually.');
  }
  function addToList(){
    setTouched(true);
    if(errors.length)return;
    if(saved.length>=MAX_ITEMS){setStatus(`The list holds up to ${MAX_ITEMS} references.`);return}
    setSaved(list=>[...list,{id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),source}]);
    setStatus('Added to your reference list.');
  }
  function startNew(type:SourceType=source.type){setSource(emptySource(type));setTouched(false)}

  async function copyAll(){
    if(!references.length)return;
    const html=references.map(r=>`<p style="padding-left:.5in;text-indent:-.5in">${r.html}</p>`).join('');
    const ok=await copyRich(html,references.map(r=>r.plain).join('\n\n'));
    setStatus(ok?'Reference list copied.':'Copying failed.');
  }
  function downloadList(kind:'txt'|'html'){
    if(!references.length)return;
    const name=listTitle.toLowerCase().replace(/\s+/g,'-');
    if(kind==='txt')downloadBlob(new Blob([listTitle+'\n\n'+references.map(r=>r.plain).join('\n\n')+'\n'],{type:'text/plain;charset=utf-8'}),name+'.txt');
    else downloadBlob(new Blob([bibliographyHtml(listTitle,references.map(r=>r.html))],{type:'text/html;charset=utf-8'}),name+'.html');
  }

  const fields=FIELDS[source.type];
  const today=new Date();
  const todayIso=`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;

  return <div className={styles.stack}>
    <div className={styles.splitWide}>
      <section className={styles.panel+' '+styles.stack} aria-labelledby="cite-source-heading">
        <h2 className={styles.heading} id="cite-source-heading">Source details</h2>
        <div className={styles.stack} style={{gap:8}}>
          <span className={styles.label} id="cite-style-label">Citation style</span>
          <div className={styles.choices} role="radiogroup" aria-labelledby="cite-style-label">
            {STYLES.map(s=><button type="button" role="radio" key={s.id} aria-checked={style===s.id} className={styles.choice} onClick={()=>setStyle(s.id)}>{s.name}</button>)}
          </div>
        </div>
        <label className={styles.field}><span>Source type</span>
          <select className={styles.select} value={source.type} data-testid="cite-type" onChange={e=>setSource(s=>({...s,type:e.target.value as SourceType}))}>
            {SOURCE_TYPES.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
        <AuthorRows label={source.type==='video'?'Creators':'Authors'} list={source.authors} onChange={list=>set('authors',list)}/>
        <label className={styles.field}><span>{TITLE[source.type]} <span aria-hidden="true">*</span></span>
          <input className={styles.input} value={source.title} data-testid="cite-title" aria-required="true" aria-invalid={showErrors&&!source.title.trim()} onChange={e=>set('title',e.target.value)}/>
        </label>
        {source.type!=='book'&&<label className={styles.field}><span>{CONTAINER[source.type]}{['journal','chapter','news'].includes(source.type)?' *':''}</span>
          <input className={styles.input} value={source.container} data-testid="cite-container" onChange={e=>set('container',e.target.value)}/>
        </label>}
        {source.type==='chapter'&&<AuthorRows label="Editors" list={source.editors} onChange={list=>set('editors',list)}/>}
        <div className={css.dateRow}>
          <label className={styles.field}><span>Year</span><input className={styles.input} inputMode="numeric" maxLength={5} placeholder="2024" value={source.year} data-testid="cite-year" onChange={e=>set('year',e.target.value)}/></label>
          {FULL_DATE.includes(source.type)&&<>
            <label className={styles.field}><span>Month</span>
              <select className={styles.select} value={source.month} onChange={e=>set('month',e.target.value)}><option value="">—</option>{MONTH_NAMES.map((m,i)=><option key={m} value={String(i+1)}>{m}</option>)}</select>
            </label>
            <label className={styles.field}><span>Day</span><input className={styles.input} inputMode="numeric" maxLength={2} value={source.day} onChange={e=>set('day',e.target.value.replace(/\D/g,''))}/></label>
          </>}
        </div>
        <div className={styles.fields}>
          {fields.includes('edition')&&<label className={styles.field}><span>Edition</span><input className={styles.input} placeholder="e.g. 2" value={source.edition} onChange={e=>set('edition',e.target.value)}/></label>}
          {fields.includes('volume')&&<label className={styles.field}><span>Volume</span><input className={styles.input} value={source.volume} onChange={e=>set('volume',e.target.value)}/></label>}
          {fields.includes('issue')&&<label className={styles.field}><span>Issue</span><input className={styles.input} value={source.issue} onChange={e=>set('issue',e.target.value)}/></label>}
          {fields.includes('pages')&&<label className={styles.field}><span>Pages</span><input className={styles.input} placeholder="e.g. 45-67" value={source.pages} onChange={e=>set('pages',e.target.value)}/></label>}
          {fields.includes('publisher')&&<label className={styles.field}><span>Publisher</span><input className={styles.input} value={source.publisher} onChange={e=>set('publisher',e.target.value)}/></label>}
          {fields.includes('place')&&<label className={styles.field}><span>Place of publication (Harvard)</span><input className={styles.input} placeholder="e.g. London" value={source.place} onChange={e=>set('place',e.target.value)}/></label>}
          {fields.includes('doi')&&<label className={styles.field}><span>DOI</span><input className={styles.input} placeholder="10.1000/xyz123" value={source.doi} onChange={e=>set('doi',e.target.value)}/></label>}
          {fields.includes('url')&&<label className={styles.field}><span>URL{['website','video'].includes(source.type)?' *':''}</span><input className={styles.input} type="url" inputMode="url" placeholder="https://" value={source.url} data-testid="cite-url" onChange={e=>set('url',e.target.value)}/></label>}
          {fields.includes('accessed')&&<label className={styles.field}><span>Date accessed (MLA, Harvard)</span>
            <span className={styles.inline}><input className={styles.input} type="date" value={source.accessed} onChange={e=>set('accessed',e.target.value)}/><button type="button" className={styles.linkButton} onClick={()=>set('accessed',todayIso)}>Today</button></span>
          </label>}
        </div>
        <label className={styles.field}><span>Title capitalisation</span>
          <select className={styles.select} value={titleCase} onChange={e=>setTitleCase(e.target.value as TitleCase)}>
            <option value="keep">Keep my capitalisation</option>
            <option value="style">Convert to the style’s case (APA sentence case, MLA title case)</option>
          </select>
        </label>
        {titleCase==='style'&&style!=='harvard'&&<p className={styles.small}>Automatic case changes cannot recognise names of people, places or organisations. Check them in the result.</p>}
        <div className={styles.row}><button type="button" className={styles.linkButton} onClick={()=>startNew()}><Undo2 size={15} aria-hidden="true"/> Clear the form</button></div>
      </section>

      <section className={styles.panel+' '+styles.stack} aria-labelledby="cite-result-heading">
        <h2 className={styles.heading} id="cite-result-heading">{STYLES.find(s=>s.id===style)!.name} citation</h2>
        <div aria-live="polite" className={styles.stack}>
          {!hasInput&&!touched?<p className={styles.muted}>Fill in the source details. The citation appears here as you type.</p>
            :<>
              <p className={css.reference} data-testid="cite-output" dangerouslySetInnerHTML={{__html:citation.html}}/>
              <div className={styles.stack} style={{gap:4}}>
                <span className={styles.resultLabel}>In-text citation</span>
                <p className={css.inText} data-testid="cite-intext">{citation.inText}</p>
              </div>
            </>}
          {showErrors&&<div className={styles.error} role="alert" data-testid="cite-errors"><ul className={css.errors}>{errors.map(e=><li key={e}>{e}</li>)}</ul></div>}
          {hasInput&&notes.length>0&&<ul className={css.notes}>{notes.map(n=><li key={n}>{n}</li>)}</ul>}
        </div>
        <div className={styles.row}>
          <button type="button" className={'btn btn-primary '+styles.button} onClick={()=>void copyCurrent(true)}><ClipboardCopy size={16} aria-hidden="true"/>Copy citation</button>
          <button type="button" className={'btn btn-outline '+styles.button} onClick={()=>void copyCurrent(false)}><Copy size={16} aria-hidden="true"/>Copy as plain text</button>
          <button type="button" className={'btn btn-outline '+styles.button} onClick={addToList}><ListPlus size={16} aria-hidden="true"/>Add to list</button>
        </div>
        <p className={styles.small} role="status" aria-live="polite">{status}</p>
        <p className={styles.disclaimer}>Formatting follows the published rules for each style, but sources vary. Check the result against your institution’s guide, especially names, capitalisation and dates.</p>
      </section>
    </div>

    <section className={styles.panel+' '+styles.stack} aria-labelledby="cite-list-heading">
      <div className={styles.row} style={{justifyContent:'space-between'}}>
        <h2 className={styles.heading} id="cite-list-heading">{listTitle} ({references.length})</h2>
        <div className={styles.row}>
          <button type="button" className={'btn btn-outline '+styles.buttonSmall} disabled={!references.length} onClick={()=>void copyAll()}><Copy size={15} aria-hidden="true"/>Copy all</button>
          <button type="button" className={'btn btn-outline '+styles.buttonSmall} disabled={!references.length} onClick={()=>downloadList('txt')}><Download size={15} aria-hidden="true"/>.txt</button>
          <button type="button" className={'btn btn-outline '+styles.buttonSmall} disabled={!references.length} onClick={()=>downloadList('html')}><Download size={15} aria-hidden="true"/>.html</button>
          <button type="button" className={styles.linkButton} disabled={!references.length} onClick={()=>{setRemoved(saved);setSaved([])}}><Trash2 size={15} aria-hidden="true"/> Clear list</button>
          {removed&&<button type="button" className={styles.linkButton} onClick={()=>{setSaved(removed);setRemoved(null)}}><Undo2 size={15} aria-hidden="true"/> Undo</button>}
        </div>
      </div>
      {references.length?<ol className={css.list} data-testid="cite-list">
        {references.map(r=><li key={r.id} className={css.item}>
          <p dangerouslySetInnerHTML={{__html:r.html}}/>
          <button type="button" className={styles.linkButton} aria-label={'Remove reference: '+r.plain.slice(0,60)} onClick={()=>{setRemoved(saved);setSaved(list=>list.filter(x=>x.id!==r.id))}}><X size={15} aria-hidden="true"/></button>
        </li>)}
      </ol>:<p className={styles.muted}>References you add appear here in alphabetical order, formatted in the style you choose. The list stays in this browser only.</p>}
    </section>
  </div>;
}
