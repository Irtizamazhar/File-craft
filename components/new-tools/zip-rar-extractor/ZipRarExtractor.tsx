'use client';
/* eslint-disable @next/next/no-img-element -- previews show local blob:/data: URLs, which next/image cannot optimise. */
import {useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {Archive,ChevronRight,Download,Eye,File as FileIcon,Folder,KeyRound,Link2,Lock,X} from 'lucide-react';
import {beginToolAnalytics} from '@/lib/analytics';
import {formatBytes} from '@/lib/everyday-tools/image-files';
import {archiveFileName,looksBinary,previewKind,safeMimeType} from '@/lib/new-tools/archive-paths';
import {downloadBlob} from '@/components/everyday-tools/client-utils';
import FileDrop from '@/components/everyday-tools/FileDrop';
import {ArchiveError,MAX_DOWNLOAD_ALL,MAX_ENTRY_PREVIEW,openArchive,type Entry,type OpenedArchive} from './archive-engine';
import base from '@/components/everyday-tools/tools.module.css';
import styles from './extractor.module.css';

const TEXT_PREVIEW=200*1024;
const SVG_PREVIEW=2*1024*1024;
type Preview={entry:Entry;image?:string;text?:string;truncated?:boolean;message?:string};
type Node={name:string;path:string;folders:Map<string,Node>;files:Entry[];count:number;size:number};

function buildTree(entries:Entry[]){
  const root:Node={name:'',path:'',folders:new Map(),files:[],count:0,size:0};
  for(const entry of entries){
    const parts=entry.path.split('/');
    let node=root;
    node.count++;node.size+=entry.size;
    for(const part of parts.slice(0,-1)){
      let next=node.folders.get(part);
      if(!next){next={name:part,path:node.path?node.path+'/'+part:part,folders:new Map(),files:[],count:0,size:0};node.folders.set(part,next)}
      node=next;node.count++;node.size+=entry.size;
    }
    node.files.push(entry);
  }
  return root;
}

function toBase64(bytes:Uint8Array){
  let binary='';
  for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
  return btoa(binary);
}
const fileName=(entry:Entry)=>entry.path.split('/').pop()||'file';
const message=(error:unknown)=>error instanceof ArchiveError?error.message:'Something went wrong: '+((error as Error)?.message||'unknown error');

export default function ZipRarExtractor(){
  const [archive,setArchive]=useState<OpenedArchive|null>(null);
  const [source,setSource]=useState<File|null>(null);
  const [opening,setOpening]=useState(false);
  const [error,setError]=useState('');
  const [preview,setPreview]=useState<Preview|null>(null);
  const [working,setWorking]=useState<number|null>(null);
  const [password,setPassword]=useState('');
  const [unlocking,setUnlocking]=useState(false);
  const [allProgress,setAllProgress]=useState<{done:number;total:number;stage:string}|null>(null);
  const [filter,setFilter]=useState('');
  const [locked,setLocked]=useState(false);
  const archiveRef=useRef<OpenedArchive|null>(null);
  const previewUrl=useRef<string|null>(null);

  const releasePreview=()=>{if(previewUrl.current){URL.revokeObjectURL(previewUrl.current);previewUrl.current=null}};
  useEffect(()=>()=>{releasePreview();archiveRef.current?.close()},[]);

  async function open(files:File[]){
    const file=files[0];
    if(!file||opening)return;
    setError('');setPreview(null);releasePreview();setFilter('');setPassword('');
    archiveRef.current?.close();archiveRef.current=null;setArchive(null);setSource(file);
    if(!file.size){setError(`${file.name} is empty.`);return}
    setOpening(true);
    const measure=beginToolAnalytics('zip-rar-extractor');
    try{
      const opened=await openArchive(file);
      archiveRef.current=opened;setArchive(opened);setLocked(opened.locked);
      measure('completed');
    }catch(reason){measure('failed');setError(message(reason))}
    finally{setOpening(false)}
  }

  async function unlock(){
    if(!archive||!password)return;
    setUnlocking(true);setError('');
    try{await archive.unlock(password);setLocked(false)}
    catch(reason){setError(message(reason))}
    finally{setUnlocking(false)}
  }

  async function download(entry:Entry){
    if(!archive)return;
    setWorking(entry.id);setError('');
    try{
      const data=await archive.read(entry);
      downloadBlob(new Blob([data as BlobPart],{type:safeMimeType(fileName(entry))}),fileName(entry));
    }catch(reason){setError(message(reason))}
    finally{setWorking(null)}
  }

  async function show(entry:Entry){
    if(!archive)return;
    releasePreview();
    if(entry.size>MAX_ENTRY_PREVIEW){setPreview({entry,message:`This file is ${formatBytes(entry.size)}. Files up to 50 MB can be previewed; download it instead.`});return}
    setWorking(entry.id);setError('');
    try{
      const data=await archive.read(entry);
      const kind=previewKind(fileName(entry));
      if(kind==='image'){
        previewUrl.current=URL.createObjectURL(new Blob([data as BlobPart],{type:safeMimeType(fileName(entry))}));
        setPreview({entry,image:previewUrl.current});
      }else if(kind==='svg'){
        // SVG is shown through <img> as a data: URL, so any script inside it cannot run or reach this page.
        setPreview(data.length>SVG_PREVIEW?{entry,message:'This SVG is too large to preview. Download it instead.'}:{entry,image:'data:image/svg+xml;base64,'+toBase64(data)});
      }else if(kind==='text'||!looksBinary(data)){
        const text=new TextDecoder('utf-8').decode(data.subarray(0,TEXT_PREVIEW));
        setPreview({entry,text,truncated:data.length>TEXT_PREVIEW});
      }else setPreview({entry,message:'This is a binary file, so there is no preview. Download it to open it with the right program.'});
    }catch(reason){setError(message(reason))}
    finally{setWorking(null)}
  }

  async function downloadAll(){
    if(!archive||!source)return;
    setError('');setAllProgress({done:0,total:archive.entries.length,stage:'Extracting files…'});
    try{
      const files=await archive.readAll((done,total)=>setAllProgress({done,total,stage:'Extracting files…'}));
      const {default:JSZip}=await import('jszip');
      const zip=new JSZip();
      for(const {entry,data} of files)zip.file(entry.path,data,{date:entry.date&&!Number.isNaN(entry.date.getTime())?entry.date:new Date()});
      setAllProgress({done:0,total:100,stage:'Building the ZIP…'});
      const blob=await zip.generateAsync({type:'blob',mimeType:'application/zip',compression:'DEFLATE',compressionOptions:{level:6},streamFiles:true},meta=>setAllProgress({done:Math.floor(meta.percent),total:100,stage:'Building the ZIP…'}));
      downloadBlob(blob,archiveFileName(source.name.replace(/\.(zip|rar|7z|tar|gz|tgz|bz2|tbz2?|xz|txz)$/gi,'')+'-extracted','extracted'));
    }catch(reason){setError(message(reason))}
    finally{setAllProgress(null)}
  }

  const visible=useMemo(()=>{
    if(!archive)return [];
    const query=filter.trim().toLowerCase();
    return query?archive.entries.filter(entry=>entry.path.toLowerCase().includes(query)):archive.entries;
  },[archive,filter]);
  const tree=useMemo(()=>buildTree(visible),[visible]);
  const openAll=visible.length<=200||!!filter;
  const extractable=archive?archive.entries.filter(entry=>entry.type==='file'):[];
  const busy=opening||unlocking||!!allProgress;

  function renderEntry(entry:Entry){
    const usable=entry.type==='file'&&!locked;
    return <div key={entry.id} className={styles.entry} data-active={preview?.entry.id===entry.id}>
      {entry.type==='link'?<Link2 size={17} aria-hidden="true"/>:<FileIcon size={17} aria-hidden="true"/>}
      <div style={{minWidth:0}}>
        <p className={styles.entryName}>{fileName(entry)}</p>
        <p className={styles.entryMeta}>{entry.type==='file'?formatBytes(entry.size):entry.type==='link'?'Symbolic link (not extracted)':'Special entry (not extracted)'}{entry.path!==entry.original?' · renamed for safety':''}</p>
      </div>
      <div className={styles.entryActions}>
        <button type="button" className={styles.iconButton} disabled={!usable||busy||working!==null} aria-label={'Preview '+entry.path} onClick={()=>void show(entry)}><Eye size={17}/></button>
        <button type="button" className={styles.iconButton} disabled={!usable||busy||working!==null} aria-label={'Download '+entry.path} onClick={()=>void download(entry)}><Download size={17}/></button>
      </div>
    </div>;
  }
  function renderNode(node:Node):ReactNode{
    return <>
      {[...node.folders.values()].sort((a,b)=>a.name.localeCompare(b.name)).map(folder=><details key={folder.path} className={styles.folder} open={openAll||undefined}>
        <summary><ChevronRight size={15} className={styles.chevron} aria-hidden="true"/><Folder size={17} aria-hidden="true"/><span style={{overflowWrap:'anywhere'}}>{folder.name}</span><span className={styles.entryMeta}>{folder.count} · {formatBytes(folder.size)}</span></summary>
        <div className={styles.children}>{renderNode(folder)}</div>
      </details>)}
      {node.files.map(renderEntry)}
    </>;
  }

  return <div className={base.stack}>
    <FileDrop accept=".zip,.rar,.7z,.tar,.gz,.tgz,.bz2,.tbz2,.xz,.txz,application/zip,application/x-rar-compressed,application/vnd.rar,application/x-7z-compressed,application/x-tar,application/gzip"
      disabled={busy} title="Open an archive" hint="ZIP up to 1 GB; RAR, 7Z and TAR (including .tar.gz, .tar.bz2, .tar.xz) up to 500 MB; single .gz files. The archive is opened on your device and never uploaded."
      button="Choose archive" inputLabel="Choose an archive to extract" onFiles={files=>void open(files)}/>
    {opening&&<p className={base.info} role="status">Opening {source?.name}… Large archives can take a moment.</p>}
    {error&&<p className={base.error} role="alert">{error}</p>}
    {archive&&source&&<div className={base.splitWide}>
      <section className={base.panel+' '+base.stack} aria-labelledby="archive-contents">
        <div className={base.row} style={{justifyContent:'space-between'}}>
          <h2 className={base.heading} id="archive-contents">Contents of {source.name}</h2>
          <button type="button" className={base.linkButton} disabled={busy} onClick={()=>{archive.close();archiveRef.current=null;setArchive(null);setSource(null);setPreview(null);releasePreview()}}><X size={15} aria-hidden="true"/> Close</button>
        </div>
        <p className={styles.facts}>
          <span><strong>{archive.label}</strong> archive</span>
          <span><strong>{extractable.length.toLocaleString('en-US')}</strong> {extractable.length===1?'file':'files'}{archive.folders?`, ${archive.folders} folders`:''}</span>
          <span><strong>{formatBytes(archive.total)}</strong> extracted ({formatBytes(source.size)} packed)</span>
        </p>
        {locked&&archive.canUsePassword&&<form className={base.stack} onSubmit={event=>{event.preventDefault();void unlock()}}>
          <p className={base.notice}><Lock size={15} aria-hidden="true"/> This ZIP is password-protected. Enter the password to extract files. It stays in this browser tab.</p>
          <div className={base.inline}>
            <input className={base.input} type="password" autoComplete="off" aria-label="Archive password" placeholder="Password" value={password} onChange={event=>setPassword(event.target.value)}/>
            <button type="submit" className={'btn btn-primary '+base.button} disabled={!password||unlocking}><KeyRound size={17} aria-hidden="true"/>{unlocking?'Checking…':'Unlock'}</button>
          </div>
        </form>}
        {locked&&!archive.canUsePassword&&<p className={base.notice}><Lock size={15} aria-hidden="true"/> This {archive.label} archive is password-protected. The browser engine (libarchive) can list it but cannot decrypt {archive.label} encryption, so files cannot be extracted here. Use desktop software such as 7-Zip.</p>}
        {archive.entries.length>20&&<label className={base.field}><span>Filter files</span><input className={base.input} value={filter} placeholder="Type part of a name" onChange={event=>setFilter(event.target.value)}/></label>}
        <div className={styles.tree} role="group" aria-label="Archive contents">
          {visible.length?renderNode(tree):<p className={base.muted}>No files match “{filter}”.</p>}
        </div>
        <div className={base.row}>
          <button type="button" className={'btn btn-primary '+base.button} disabled={busy||locked||!extractable.length||archive.total>MAX_DOWNLOAD_ALL} onClick={()=>void downloadAll()}><Archive size={17} aria-hidden="true"/>Download all as ZIP</button>
          {archive.total>MAX_DOWNLOAD_ALL&&<span className={base.small}>Over 1 GB: download files one at a time.</span>}
        </div>
        {allProgress&&<div className={base.stack} style={{gap:6}} role="status">
          <progress className={base.progress} max={allProgress.total||1} value={allProgress.done} aria-label="Extraction progress"/>
          <p className={base.small}>{allProgress.stage} {allProgress.total===100&&allProgress.stage.startsWith('Building')?allProgress.done+'%':`${allProgress.done} of ${allProgress.total}`}</p>
        </div>}
      </section>
      <section className={base.panel+' '+base.stack} aria-labelledby="archive-preview" aria-live="polite">
        <h2 className={base.heading} id="archive-preview">Preview</h2>
        {working!==null&&<p className={base.info}>Extracting…</p>}
        {!preview&&working===null&&<p className={base.muted}>Select the eye icon next to a file to preview images and text files. Other files can be downloaded.</p>}
        {preview&&<>
          <p className={base.fileName}>{preview.entry.path}</p>
          {preview.image&&<img className={styles.imagePreview} src={preview.image} alt={'Preview of '+fileName(preview.entry)}/>}
          {preview.text!==undefined&&<pre className={styles.textPreview}>{preview.text||'(empty file)'}</pre>}
          {preview.truncated&&<p className={base.small}>Showing the first 200 KB.</p>}
          {preview.message&&<p className={base.info}>{preview.message}</p>}
          <div><button type="button" className={'btn btn-outline '+base.button} disabled={busy||working!==null} onClick={()=>void download(preview.entry)}><Download size={17} aria-hidden="true"/>Download {fileName(preview.entry)}</button></div>
        </>}
      </section>
    </div>}
  </div>;
}
