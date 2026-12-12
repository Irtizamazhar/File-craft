'use client';
import {beginToolAnalytics} from '@/lib/analytics';
import {useEffect,useRef,useState} from 'react';
import {CheckCircle2,Info,Loader2,Plus,TriangleAlert} from 'lucide-react';
import {processFile,validateInput,type ProcessedFile} from '@/lib/browser-engine';
import {takeFiles} from '@/lib/file-handoff';
import type {Tool} from '@/lib/tools';
import ToolWorkspace,{OptionsPanel} from './ToolWorkspace';
import InlineDropzone from './InlineDropzone';
import FileCard from './FileCard';
import ActionButton,{type ActionMode} from './ActionButton';
import ResultPreview,{type ResultFile} from './ResultPreview';
import {niceSize} from './FileThumbnail';
import styles from './workspace.module.css';
import BatchCard,{type BatchState} from './BatchCard';
import {isPaid,useSession} from '@/lib/session-client';
import {BATCH_TOOLS,describeLimits,fitSelection,limitsFor,mb,runQueue} from '@/lib/plan-limits';
import {canSavePreset} from '@/lib/presets';

const TWO_FILES=['merge-pdf','merge-docx','compare-pdf'];
const SLOT_LABELS=['Original PDF','Changed PDF'];

/**
 * One-step workspace for the catalog tools (catalog/tools.json). The selection rules, error messages, processing
 * call, output naming and activity record are the same as components/ToolProcessor.tsx (the previous layout, kept as
 * the fallback); only where things appear has changed: files, progress and the result stay inside the upload box.
 */
export default function CatalogWorkspace({tool}:{tool:Tool}){
  const input=useRef<HTMLInputElement>(null),chooseButton=useRef<HTMLButtonElement>(null),urls=useRef<string[]>([]),running=useRef(false),selection=useRef(0),slotTarget=useRef<number|null>(null),focusChoose=useRef(false);
  const compare=tool.slug==='compare-pdf',ordered=tool.multi&&!compare;
  // Compare PDFs keeps two fixed slots (original, changed); every other tool keeps an ordered list.
  const [list,setList]=useState<File[]>([]),[slots,setSlots]=useState<(File|null)[]>([null,null]);
  const files=compare?slots.filter((f):f is File=>!!f):list;
  const [options,setOptions]=useState<Record<string,string>>(()=>Object.fromEntries(tool.controls.map(c=>[c.key,c.default]))),[outputName,setOutputName]=useState('');
  const [busy,setBusy]=useState(false),[checking,setChecking]=useState(false),[results,setResults]=useState<ResultFile[]>([]),[error,setError]=useState(''),[hint,setHint]=useState('');
  // Plan limits: Free keeps 15 MB per file, 45 MB per task, 12 files; Pro (from the server session) raises them.
  const session=useSession(),pro=session.status==='user'&&isPaid(session.user),limits=limitsFor(pro);
  // Batch (Pro only): tools in BATCH_TOOLS accept several files and run the same options on each, two at a time.
  // Signed-out and Free users keep the single-file tool exactly as before.
  const batchable=pro&&BATCH_TOOLS.includes(tool.slug),many=tool.multi||batchable;
  const [batch,setBatch]=useState<Map<File,BatchState>>(()=>new Map()),batchRef=useRef(new Map<File,BatchState>());
  const [zipUrl,setZipUrl]=useState(''),[skipped,setSkipped]=useState('');
  const batchMode=batchable&&(list.length>1||batch.size>0);
  const setItem=(file:File,state:BatchState|null)=>{const next=new Map(batchRef.current);if(state)next.set(file,state);else next.delete(file);batchRef.current=next;setBatch(next)};

  const resetResults=()=>{urls.current.forEach(u=>URL.revokeObjectURL(u));urls.current=[];setResults([]);batchRef.current=new Map();setBatch(new Map());setZipUrl('')};
  useEffect(()=>{
    const incoming=takeFiles(tool.slug);
    if(incoming.length){if(compare)setSlots([incoming[0]??null,incoming[1]??null]);else setList(incoming)}
    return ()=>{urls.current.forEach(u=>URL.revokeObjectURL(u))};
  },[tool.slug,compare]);
  useEffect(()=>{if(focusChoose.current&&!files.length){focusChoose.current=false;chooseButton.current?.focus()}},[files.length]);
  // Signed out (or Pro ended) while several files were listed: the single-file tool keeps only the first one.
  const wasMany=useRef(many);
  useEffect(()=>{
    if(wasMany.current&&!many&&!compare&&!running.current){urls.current.forEach(u=>URL.revokeObjectURL(u));urls.current=[];setResults([]);batchRef.current=new Map();setBatch(new Map());setZipUrl('');setSkipped('');setList(prev=>prev.slice(0,1))}
    wasMany.current=many;
  },[many,compare]);

  async function select(received:File[]){
    if(!received.length||running.current)return;
    const id=++selection.current,slot=slotTarget.current;slotTarget.current=null;
    setChecking(true);setError('');setHint('');
    try{
      if(batchable){
        // Keep every file that fits the plan limits and passes the content check; list the others with the reason.
        const fit=fitSelection(list,received,limits,tool.accept);
        const valid:File[]=[],notes=fit.rejected.map(r=>`${r.name} (${r.reason})`);
        for(const file of fit.accepted){try{await validateInput(file);valid.push(file)}catch(e){notes.push(`${file.name} (${(e as Error).message.replace(/\.$/,'')})`)}}
        if(id!==selection.current)return;
        setSkipped(notes.length?`${notes.length===1?'1 file was':notes.length+' files were'} not added: ${notes.join('; ')}.`:'');
        if(valid.length){resetResults();setList([...list,...valid])}
        return;
      }
      let nextSlots=slots,current:File[],added:File[];
      if(compare){
        nextSlots=[...slots];
        if(slot!==null)nextSlots[slot]=received[0];
        else for(const file of received){const free=nextSlots.findIndex(f=>!f);if(free<0)break;nextSlots[free]=file}
        added=nextSlots.filter((f):f is File=>!!f&&!slots.includes(f));
        if(!added.length)throw Error('Compare PDFs uses two files. Remove one before adding another.');
        current=nextSlots.filter((f):f is File=>!!f);
      }else{current=tool.multi?[...list,...received]:received.slice(0,1);added=received}
      const allowed=tool.accept.split(',');
      if(current.length>limits.files)throw Error(`Select ${limits.files} files or fewer.`);
      if(current.some(f=>!allowed.includes('.'+f.name.split('.').pop()?.toLowerCase())))throw Error('Choose a supported format: '+tool.accept);
      if(current.some(f=>!f.size||f.size>limits.fileBytes)||current.reduce((n,f)=>n+f.size,0)>limits.totalBytes)throw Error(`Use nonempty files up to ${limits.fileBytes/1048576} MB each and ${limits.totalBytes/1048576} MB in total.`);
      for(const file of added.slice(0,tool.multi?undefined:1))await validateInput(file);
      if(id===selection.current){resetResults();if(compare)setSlots(nextSlots);else setList(current)}
    }catch(e){if(id===selection.current)setError((e as Error).message)}finally{if(id===selection.current)setChecking(false)}
  }
  function browse(slot:number|null=null){if(busy||checking)return;slotTarget.current=slot;input.current?.click()}
  function move(from:number,to:number){if(to<0||to>=list.length||from===to)return;resetResults();setError('');setList(prev=>{const next=[...prev];const [item]=next.splice(from,1);next.splice(to,0,item);return next})}
  function remove(index:number){
    // In a batch that already ran, removing one file keeps the other results (the ZIP is rebuilt).
    if(batchMode&&batchRef.current.size){const file=list[index];const next=list.filter((_,n)=>n!==index);setItem(file,null);setList(next);void buildZip(next);return}
    resetResults();setError('');if(compare)setSlots(prev=>prev.map((f,n)=>n===index?null:f));else setList(prev=>prev.filter((_,n)=>n!==index))}
  function reset(){selection.current++;setChecking(false);setList([]);setSlots([null,null]);setError('');setHint('');setOutputName('');setSkipped('');resetResults();focusChoose.current=true}
  function again(){resetResults();setError('')}
  async function runOne(file:File){
    setItem(file,{status:'processing'});
    try{
      const outputs=await processFile(tool.slug,[file],options,limits);
      if(!outputs.length||outputs.some(x=>!x.blob.size))throw Error('No usable output was produced.');
      const items=outputs.map(x=>({name:x.name,size:x.blob.size,url:URL.createObjectURL(x.blob),blob:x.blob}));
      urls.current.push(...items.map(x=>x.url));
      setItem(file,{status:'done',outputs:items});
    }catch(e){setItem(file,{status:'error',error:e instanceof Error?e.message:'This file could not be processed.'})}
  }
  /** ZIP of every result in the batch (2 or more outputs), with duplicate names numbered. */
  async function buildZip(current:File[]){
    const outputs=current.flatMap(f=>batchRef.current.get(f)?.outputs??[]);
    setZipUrl(old=>{if(old)URL.revokeObjectURL(old);return ''});
    if(outputs.length<2)return;
    const {default:JSZip}=await import('jszip');
    const zip=new JSZip(),used=new Set<string>();
    for(const o of outputs){let name=o.name,n=1;while(used.has(name.toLowerCase()))name=o.name.replace(/(\.[^.]*)?$/,ext=>` (${++n})${ext}`);used.add(name.toLowerCase());zip.file(name,o.blob)}
    const url=URL.createObjectURL(await zip.generateAsync({type:'blob'}));
    urls.current.push(url);setZipUrl(url);
  }
  async function runBatch(queue:File[]){
    const measure=beginToolAnalytics(tool.slug);running.current=true;setBusy(true);setError('');setHint('');
    for(const file of queue)setItem(file,{status:'queued'});
    await runQueue(queue,file=>runOne(file),2);
    await buildZip(list);
    const failed=list.filter(f=>batchRef.current.get(f)?.status==='error').length;
    measure(failed===list.length?'failed':'completed');
    if(failed<list.length)void fetch('/api/activity',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({tool:tool.slug,status:'completed'})}).catch(()=>{});
    running.current=false;setBusy(false);
  }
  async function process(){
    if(running.current||checking)return;
    if(!files.length){setHint('Add a file first.');return}
    if(batchMode){resetResults();await runBatch(list);return}
    if(TWO_FILES.includes(tool.slug)&&files.length<2){setError('Select at least two files.');return}
    const measure=beginToolAnalytics(tool.slug);running.current=true;setBusy(true);setError('');setHint('');resetResults();
    try{
      const outputs:ProcessedFile[]=await processFile(tool.slug,files,options,limits);
      if(!outputs.length||outputs.some(x=>!x.blob.size))throw Error('No usable output was produced.');
      const cleaned=outputName.trim().replace(/[^a-zA-Z0-9_.-]/g,'_').replace(/\.[^.]+$/,'').slice(0,75);
      const items=outputs.map(x=>({name:cleaned&&outputs.length===1?cleaned+'.'+x.name.split('.').pop():x.name,size:x.blob.size,url:URL.createObjectURL(x.blob),blob:x.blob}));
      urls.current=items.map(x=>x.url);setResults(items);measure('completed');
      void fetch('/api/activity',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({tool:tool.slug,status:'completed'})}).catch(()=>{});
    }catch(e){measure('failed');setError(e instanceof Error?e.message:'This file could not be processed.')}finally{running.current=false;setBusy(false)}
  }
  // Adjusting the options (or the files) answers an error, so the button goes back to "Process N files".
  const changeOption=(key:string,value:string)=>{resetResults();setError('');setPreset(p=>p.state==='saved'?{state:'idle',stored:true}:p);setOptions(prev=>({...prev,[key]:value}))};

  // Pro: saved settings for this tool (only the tool's settings are stored, never files).
  const presetable=pro&&canSavePreset(tool.controls);
  const [preset,setPreset]=useState<{state:'idle'|'saving'|'saved'|'loaded'|'error';stored:boolean;message?:string}>({state:'idle',stored:false});
  useEffect(()=>{
    if(!presetable)return;
    let live=true;
    fetch('/api/presets/'+tool.slug,{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null).then((data:{options:Record<string,string>|null}|null)=>{
      if(!live||!data?.options)return;
      setOptions(prev=>({...prev,...data.options}));setPreset({state:'loaded',stored:true});
    }).catch(()=>{});
    return ()=>{live=false};
  },[presetable,tool.slug]);
  async function savePreset(remove=false){
    setPreset(p=>({...p,state:'saving'}));
    try{
      const res=await fetch('/api/presets/'+tool.slug,{method:remove?'DELETE':'PUT',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:remove?undefined:JSON.stringify({options})});
      const data=await res.json().catch(()=>({})) as {error?:string};
      if(!res.ok)throw Error(data.error||'Your settings could not be saved.');
      if(remove){setOptions(Object.fromEntries(tool.controls.map(c=>[c.key,c.default])));setPreset({state:'idle',stored:false,message:'Saved settings removed. The defaults are back.'})}
      else setPreset({state:'saved',stored:true});
    }catch(e){setPreset(p=>({...p,state:'error',message:(e as Error).message}))}
  }

  const disabled=busy||checking,done=results.length>0,count=files.length,noun=many?'files':'file';
  const states=list.map(f=>batch.get(f)),batchDone=batchMode&&count>0&&states.every(s=>s?.status==='done'||s?.status==='error');
  const doneCount=states.filter(s=>s?.status==='done').length,failedCount=states.filter(s=>s?.status==='error').length;
  const firstOutput=list.map(f=>batch.get(f)?.outputs?.[0]).find(Boolean);
  const totalBytes=files.reduce((n,f)=>n+f.size,0);
  const mode:ActionMode=busy?{kind:'busy',label:batchMode?`Processing ${doneCount+failedCount} of ${count}…`:'Processing…'}
    :batchDone&&zipUrl?{kind:'download',href:zipUrl,filename:`editgoo-${tool.slug}.zip`,label:'Download all as ZIP',announceFilename:false}
    :batchDone&&firstOutput?{kind:'download',href:firstOutput.url,filename:firstOutput.name,label:'Download'}
    :batchDone?{kind:'retry',label:'Try again'}
    :done?{kind:'download',href:results[0].url,filename:results[0].name,label:results[0].name.endsWith('.zip')?'Download ZIP':'Download'}
    :checking?{kind:'busy',label:'Checking files…'}
    :error&&count?{kind:'retry',label:'Try again'}
    :{kind:'idle',label:count?`Process ${count} ${count===1?'file':'files'}`:'Process files',unavailable:!count};

  const header=done
    ?<><strong><CheckCircle2 size={16} color="#15803d" aria-hidden="true" style={{verticalAlign:'-3px',marginRight:6}}/>Result</strong><span className={styles.links}><button type="button" className={styles.linkButton} onClick={again}>Change options</button><button type="button" className={styles.linkButton} onClick={reset}>Start over</button></span></>
    :<><strong>{compare?'Files to compare':'Your files'} ({count})</strong>{many&&!compare&&<span className={styles.capacity} aria-label="Selected files and remaining capacity">{count} / {limits.files} files · {mb(totalBytes)} / {limits.totalBytes/1048576} MB</span>}<span className={styles.links}>{!many&&<button type="button" className={styles.linkButton} disabled={disabled} onClick={()=>browse()}>Replace file</button>}<button type="button" className={styles.linkButton} disabled={disabled||!count} onClick={reset}>Clear all</button></span></>;

  const message=<>
    {checking&&<p role="status" className={styles.checking}><Loader2 size={16} className={styles.spin} aria-hidden="true"/> Checking file contents…</p>}
    {error&&<div role="alert" className={styles.alert}><TriangleAlert size={17} aria-hidden="true"/><span>{error} Adjust the input or options and try again.</span></div>}
    {skipped&&<div role="status" className={styles.notice}><Info size={17} aria-hidden="true"/><span>{skipped}</span></div>}
  </>;

  const filesView=compare
    ?<div className={styles.slots}>{SLOT_LABELS.map((label,slot)=>{const file=slots[slot];return <div className={styles.slot} key={label}><span>{label}</span>
      {file
        ?<ul className={styles.grid} style={{gridTemplateColumns:'minmax(0,1fr)'}}><FileCard file={file} index={slot} total={count} ordered={false} disabled={disabled} onRemove={()=>remove(slot)} onMove={move}/></ul>
        :<div className={styles.slotEmpty}><p style={{margin:0}}>Add the {label.toLowerCase()}</p><button type="button" className={styles.primaryButton} disabled={disabled} onClick={()=>browse(slot)}>Choose {label.toLowerCase()}</button></div>}
    </div>})}</div>
    :batchMode?<ul className={styles.grid} aria-label="Selected files">
      {list.map((file,i)=><BatchCard key={i+'-'+file.name+'-'+file.lastModified+'-'+file.size} file={file} state={batch.get(file)} disabled={disabled}
        onRemove={()=>remove(i)} onRetry={async()=>{if(running.current)return;running.current=true;setBusy(true);await runOne(file);await buildZip(list);running.current=false;setBusy(false)}}/>)}
      {!busy&&<li style={{listStyle:'none'}}><button type="button" className={styles.addTile} disabled={disabled} onClick={()=>browse()}><Plus size={26} aria-hidden="true"/>Add files</button></li>}
    </ul>
    :<ul className={styles.grid} aria-label="Selected files">
      {list.map((file,i)=><FileCard key={i+'-'+file.name+'-'+file.lastModified+'-'+file.size} file={file} index={i} total={count} ordered={ordered} disabled={disabled} onRemove={()=>remove(i)} onMove={move}/>)}
      {many&&<li style={{listStyle:'none'}}><button type="button" className={styles.addTile} disabled={disabled} onClick={()=>browse()}><Plus size={26} aria-hidden="true"/>{batchable?'Add more files':'Add files'}</button></li>}
    </ul>;

  const box=<InlineDropzone label={tool.name+' files'} loaded={compare||count>0} disabled={disabled} onFiles={received=>void select(received)} onBrowse={()=>browse()}
    header={header} message={message}
    overlay={busy&&!batchMode&&<div className={styles.overlay}><Loader2 size={26} className={styles.spin} aria-hidden="true"/>Processing on your device…<span className={styles.progress} aria-hidden="true"><i/></span></div>}
    empty={{title:`Drop your ${noun} here`,types:tool.accept.replaceAll(',',', '),limits:describeLimits(limits),button:batchable?'Choose Multiple Files':'Choose '+noun,buttonRef:chooseButton,
      extra:batchable?<p className={styles.limits}>Pick 1 file or several: the same options are applied to each file.</p>:undefined}}>
    {done?<ResultPreview slug={tool.slug} inputs={files} results={results}/>:filesView}
  </InlineDropzone>;

  const panel=<OptionsPanel title="Options">
    {tool.controls.map(c=><label key={c.key} className={styles.field}><span>{c.label}</span>
      {c.kind==='select'
        ?<select disabled={disabled} value={options[c.key]} onChange={e=>changeOption(c.key,e.target.value)}>{c.values?.map(v=><option key={v}>{v}</option>)}</select>
        :<input type={c.kind==='number'?'number':c.kind==='password'?'password':'text'} autoComplete="off" disabled={disabled} value={options[c.key]} onChange={e=>changeOption(c.key,e.target.value)}/>}
    </label>)}
    <label className={styles.field}><span>Output filename (optional)</span><input maxLength={75} disabled={disabled} placeholder="Let Editgoo name it" value={outputName} onChange={e=>{resetResults();setError('');setOutputName(e.target.value)}}/></label>
    {presetable&&<div className={styles.presetRow}>
      <button type="button" className={styles.linkButton} disabled={disabled||preset.state==='saving'} onClick={()=>void savePreset()}>{preset.state==='saving'?'Saving…':'Save as my default'}</button>
      {preset.stored&&<button type="button" className={styles.linkButton} disabled={disabled||preset.state==='saving'} onClick={()=>void savePreset(true)}>Forget saved settings</button>}
      <p className={styles.limits} role="status">{preset.state==='saved'?'Saved. These settings open with this tool next time.':preset.state==='loaded'?'Your saved settings are loaded.':preset.message??''}</p>
    </div>}
  </OptionsPanel>;

  const action=batchDone
    ?<div className={'results-box '+styles.done} role="status">
      <ActionButton mode={mode} onAction={process}/>
      <p className={styles.ready}><CheckCircle2 size={17} aria-hidden="true"/>{doneCount} of {count} {count===1?'file':'files'} done{failedCount?` · ${failedCount} failed`:''}.</p>
      {doneCount>0&&<p className={styles.actionMeta}>Download each result from its card{zipUrl?', or all of them as one ZIP':''}.</p>}
      <div className={styles.actionLinks}><button type="button" className={styles.linkButton} onClick={again}>Process again</button><button type="button" className={styles.linkButton} onClick={reset}>Start over</button></div>
    </div>
    :done
    ?<div className={'results-box '+styles.done} role="status">
      <ActionButton mode={mode}/>
      <p className={styles.ready}><CheckCircle2 size={17} aria-hidden="true"/>Your {results.length===1?'file is':'files are'} ready.</p>
      <p className={styles.actionMeta}><b>{results[0].name}</b> · {niceSize(results[0].size)}</p>
      {results.slice(1).map(r=><a key={r.url} className={styles.linkButton} href={r.url} download={r.name}>Download {r.name} ({niceSize(r.size)})</a>)}
      <div className={styles.actionLinks}><button type="button" className={styles.linkButton} onClick={again}>Process again</button><button type="button" className={styles.linkButton} onClick={reset}>Process another file</button></div>
    </div>
    :<><ActionButton mode={mode} onAction={process}/><p className={styles.hint} aria-live="polite">{hint}</p></>;

  return <>
    <input ref={input} hidden type="file" accept={tool.accept} multiple={many} onChange={e=>{void select(Array.from(e.target.files??[]));e.target.value=''}}/>
    <ToolWorkspace box={box} panel={panel} action={action}/>
  </>;
}
