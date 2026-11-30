'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowDown,ArrowUp,Check,CloudUpload,Download,FolderInput,FolderPlus,Pencil,Trash2,X} from 'lucide-react';
import {beginToolAnalytics} from '@/lib/analytics';
import {formatBytes} from '@/lib/everyday-tools/image-files';
import {archiveFileName,sanitizePath,sanitizeSegment,uniquePaths} from '@/lib/new-tools/archive-paths';
import {downloadBlob} from '@/components/everyday-tools/client-utils';
import {alreadyCompressed,filesFromDrop,filesFromInput,type PickedFile} from './picked-files';
import base from '@/components/everyday-tools/tools.module.css';
import styles from './zip.module.css';

const MAX_FILES=2000;
const MAX_TOTAL=1024**3;
const MOBILE_WARNING=500*1024**2;
type Level='store'|'normal'|'max';
const LEVELS:{id:Level;label:string;hint:string}[]=[
  {id:'store',label:'Store',hint:'No compression, fastest'},
  {id:'normal',label:'Normal',hint:'DEFLATE level 6'},
  {id:'max',label:'Maximum',hint:'DEFLATE level 9, slowest'}
];
type Item={id:number;file:File;path:string};
type Result={blob:Blob;name:string;files:number;original:number};

export default function ZipFileCreator(){
  const [items,setItems]=useState<Item[]>([]);
  const [selected,setSelected]=useState<Set<number>>(new Set());
  const [editing,setEditing]=useState<{id:number;value:string}|null>(null);
  const [folder,setFolder]=useState('');
  const [name,setName]=useState('archive');
  const [level,setLevel]=useState<Level>('normal');
  const [storeCompressed,setStoreCompressed]=useState(true);
  const [busy,setBusy]=useState(false);
  const [progress,setProgress]=useState<{percent:number;file:string}|null>(null);
  const [result,setResult]=useState<Result|null>(null);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [dragging,setDragging]=useState(false);
  const [coarse,setCoarse]=useState(false);
  const fileInput=useRef<HTMLInputElement>(null);
  const folderInput=useRef<HTMLInputElement>(null);
  const nextId=useRef(1);
  const itemsRef=useRef(items);
  itemsRef.current=items;

  useEffect(()=>{
    folderInput.current?.setAttribute('webkitdirectory','');
    folderInput.current?.setAttribute('directory','');
    setCoarse(window.matchMedia?.('(pointer:coarse)').matches??false);
  },[]);

  const total=useMemo(()=>items.reduce((sum,item)=>sum+item.file.size,0),[items]);
  const finalPaths=useMemo(()=>uniquePaths(items.map(item=>sanitizePath(item.path)||'file')),[items]);
  const renamed=items.filter((item,i)=>finalPaths[i]!==item.path).length;

  function change(next:Item[]){setItems(next);itemsRef.current=next;setResult(null);setError('')}

  function add(picked:PickedFile[]){
    setNotice('');setError('');
    const current=itemsRef.current;
    const problems:string[]=[];
    let size=current.reduce((sum,item)=>sum+item.file.size,0);
    const accepted:Item[]=[];
    for(const {file,path} of picked){
      if(current.length+accepted.length>=MAX_FILES){problems.push(`A ZIP can hold up to ${MAX_FILES.toLocaleString('en-US')} files here; ${picked.length-accepted.length} were not added.`);break}
      if(size+file.size>MAX_TOTAL){problems.push(`${file.name} was not added: the files would be larger than 1 GB in total, which is the browser limit for this tool.`);continue}
      size+=file.size;
      accepted.push({id:nextId.current++,file,path:path.replace(/\\/g,'/')});
    }
    if(!picked.length)problems.push('No files were found. Empty folders are not added to the archive.');
    if(problems.length)setNotice(problems.join(' '));
    if(accepted.length)change([...current,...accepted]);
  }

  function move(index:number,delta:number){
    const next=[...itemsRef.current];const target=index+delta;
    if(target<0||target>=next.length)return;
    [next[index],next[target]]=[next[target],next[index]];
    change(next);
  }
  function remove(ids:Set<number>){
    change(itemsRef.current.filter(item=>!ids.has(item.id)));
    setSelected(new Set());
  }
  function saveEdit(){
    if(!editing)return;
    const clean=sanitizePath(editing.value);
    if(!clean){setError('Enter a file name. Folders can be added with a slash, for example docs/report.pdf.');return}
    change(itemsRef.current.map(item=>item.id===editing.id?{...item,path:clean}:item));
    setEditing(null);
  }
  function moveToFolder(){
    const target=sanitizePath(folder);
    const ids=selected.size?selected:new Set(itemsRef.current.map(item=>item.id));
    change(itemsRef.current.map(item=>{
      if(!ids.has(item.id))return item;
      const fileName=item.path.split('/').pop()||item.file.name;
      return {...item,path:target?target+'/'+fileName:fileName};
    }));
  }

  async function create(){
    if(!items.length||busy)return;
    setBusy(true);setError('');setResult(null);setProgress({percent:0,file:''});
    const measure=beginToolAnalytics('zip-file-creator');
    try{
      const {default:JSZip}=await import('jszip');
      const zip=new JSZip();
      const compression=level==='store'?'STORE':'DEFLATE';
      const compressionOptions={level:level==='max'?9:6};
      items.forEach((item,index)=>{
        const own=storeCompressed&&alreadyCompressed(item.path)?'STORE':compression;
        zip.file(finalPaths[index],item.file,{date:new Date(item.file.lastModified||Date.now()),compression:own,compressionOptions});
      });
      let last=-1;
      const blob=await zip.generateAsync({type:'blob',mimeType:'application/zip',compression,compressionOptions,streamFiles:true},meta=>{
        const percent=Math.floor(meta.percent);
        if(percent!==last){last=percent;setProgress({percent,file:meta.currentFile??''})}
      });
      setResult({blob,name:archiveFileName(name),files:items.length,original:total});
      measure('completed');
    }catch(reason){
      measure('failed');
      const message=reason instanceof Error?reason.message:String(reason);
      setError(/allocation|memory|too large|NotReadable/i.test(message)
        ?'Your browser ran out of memory or could not read one of the files. Try fewer or smaller files.'
        :'The ZIP file could not be created: '+message);
    }finally{setBusy(false);setProgress(null)}
  }

  const allSelected=items.length>0&&selected.size===items.length;
  return <div className={base.stack}>
    <div className={base.drop+(dragging?' '+base.dragging:'')}
      onDragEnter={event=>{if(event.dataTransfer.types.includes('Files')&&!busy){event.preventDefault();setDragging(true)}}}
      onDragOver={event=>{if(event.dataTransfer.types.includes('Files')&&!busy){event.preventDefault();event.dataTransfer.dropEffect='copy'}}}
      onDragLeave={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node|null))setDragging(false)}}
      onDrop={event=>{if(!event.dataTransfer.types.includes('Files'))return;event.preventDefault();setDragging(false);if(busy)return;void filesFromDrop(event.dataTransfer,MAX_FILES).then(add)}}>
      <CloudUpload size={42} aria-hidden="true"/>
      <h2>Add files and folders</h2>
      <p>Up to {MAX_FILES.toLocaleString('en-US')} files and 1 GB in total. Folders keep their structure inside the ZIP. Nothing is uploaded.</p>
      <div className={base.row} style={{justifyContent:'center'}}>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={()=>fileInput.current?.click()}>Choose files</button>
        <button type="button" className="btn btn-outline" disabled={busy} onClick={()=>folderInput.current?.click()}><FolderPlus size={17} aria-hidden="true"/>Choose a folder</button>
      </div>
      <p>Or drag files and folders here.</p>
      <input ref={fileInput} type="file" multiple hidden aria-label="Choose files to add to the ZIP" onChange={event=>{add(filesFromInput(event.target.files));event.target.value=''}}/>
      <input ref={folderInput} type="file" multiple hidden aria-label="Choose a folder to add to the ZIP" onChange={event=>{add(filesFromInput(event.target.files));event.target.value=''}}/>
    </div>
    {notice&&<p className={base.notice} role="status">{notice}</p>}
    {items.length>0&&<div className={base.splitWide}>
      <section className={base.panel+' '+base.stack} aria-labelledby="zip-files">
        <div className={styles.toolbar}>
          <div>
            <h2 className={base.heading} id="zip-files">Files in the ZIP</h2>
            <p className={base.small}>{items.length} {items.length===1?'file':'files'} · {formatBytes(total)}</p>
          </div>
          <div className={base.row}>
            <label className={base.check}><input type="checkbox" checked={allSelected} onChange={()=>setSelected(allSelected?new Set():new Set(items.map(item=>item.id)))}/>Select all</label>
            <button type="button" className={base.linkButton} disabled={busy||!selected.size} onClick={()=>remove(selected)}><Trash2 size={15} aria-hidden="true"/> Remove selected</button>
            <button type="button" className={base.linkButton} disabled={busy} onClick={()=>{change([]);setSelected(new Set());setNotice('')}}>Clear all</button>
          </div>
        </div>
        <div className={base.inline}>
          <label className={base.field} style={{flex:1}}>
            <span>Put {selected.size?`the ${selected.size} selected`:'all'} files in a folder</span>
            <input className={base.input} value={folder} placeholder="Folder name, e.g. photos/2026 (empty = top level)" onChange={event=>setFolder(event.target.value)} disabled={busy}/>
          </label>
          <button type="button" className={'btn btn-outline '+base.button} style={{alignSelf:'end'}} disabled={busy} onClick={moveToFolder}><FolderInput size={17} aria-hidden="true"/>Move</button>
        </div>
        {renamed>0&&<p className={base.notice}>{renamed} {renamed===1?'name was':'names were'} adjusted so every path is unique and safe (for example “report (2).pdf”). The highlighted rows show the final names.</p>}
        <ul className={styles.list} aria-label="Files in the ZIP">
          {items.map((item,index)=>{
            const final=finalPaths[index];
            const slash=final.lastIndexOf('/');
            return <li key={item.id} className={styles.item} data-dup={final!==item.path}>
              <input type="checkbox" aria-label={'Select '+final} checked={selected.has(item.id)} onChange={()=>{const next=new Set(selected);if(next.has(item.id))next.delete(item.id);else next.add(item.id);setSelected(next)}}/>
              {editing?.id===item.id
                ?<form className={styles.editRow} onSubmit={event=>{event.preventDefault();saveEdit()}}>
                  <input className={base.input} autoFocus aria-label={'New path for '+item.file.name} value={editing.value} onChange={event=>setEditing({id:item.id,value:event.target.value})}/>
                  <button type="submit" className={styles.iconButton} aria-label="Save name"><Check size={18}/></button>
                  <button type="button" className={styles.iconButton} aria-label="Cancel" onClick={()=>setEditing(null)}><X size={18}/></button>
                </form>
                :<div style={{minWidth:0}}>
                  <p className={styles.path}>{slash>=0&&<span>{final.slice(0,slash+1)}</span>}{final.slice(slash+1)}</p>
                  <p className={styles.meta}>{formatBytes(item.file.size)}{final!==item.path?` · from “${item.path}”`:''}</p>
                </div>}
              <div className={styles.actions}>
                <button type="button" className={styles.iconButton} disabled={busy||index===0} aria-label={'Move '+final+' up'} onClick={()=>move(index,-1)}><ArrowUp size={17}/></button>
                <button type="button" className={styles.iconButton} disabled={busy||index===items.length-1} aria-label={'Move '+final+' down'} onClick={()=>move(index,1)}><ArrowDown size={17}/></button>
                <button type="button" className={styles.iconButton} disabled={busy} aria-label={'Rename '+final} onClick={()=>setEditing({id:item.id,value:item.path})}><Pencil size={16}/></button>
                <button type="button" className={styles.iconButton} disabled={busy} aria-label={'Remove '+final} onClick={()=>remove(new Set([item.id]))}><X size={18}/></button>
              </div>
            </li>;
          })}
        </ul>
      </section>
      <section className={base.panel+' '+base.stack} aria-labelledby="zip-settings">
        <h2 className={base.heading} id="zip-settings">ZIP settings</h2>
        <label className={base.field}>
          <span>Archive name</span>
          <div className={base.inline}><input className={base.input} value={name} maxLength={100} onChange={event=>{setName(event.target.value);setResult(null)}} disabled={busy}/><span className={base.unit}>.zip</span></div>
        </label>
        <fieldset className={base.field} style={{border:0,padding:0,margin:0}}>
          <legend className={base.label}>Compression</legend>
          <div className={base.choices} role="radiogroup" aria-label="Compression">
            {LEVELS.map(option=><button key={option.id} type="button" role="radio" aria-checked={level===option.id} className={base.choice} disabled={busy} title={option.hint} onClick={()=>{setLevel(option.id);setResult(null)}}>{option.label}</button>)}
          </div>
          <p className={base.small}>{LEVELS.find(option=>option.id===level)!.hint}.</p>
        </fieldset>
        <label className={base.check}><input type="checkbox" checked={storeCompressed} disabled={busy||level==='store'} onChange={event=>{setStoreCompressed(event.target.checked);setResult(null)}}/>Store photos, videos and archives without recompressing (faster, same size)</label>
        {coarse&&total>MOBILE_WARNING&&<p className={base.notice}>These files add up to {formatBytes(total)}. Phones and tablets may run out of memory above about 500 MB; a computer is more reliable.</p>}
        <button type="button" className={'btn btn-primary '+base.button} disabled={busy||!items.length} onClick={()=>void create()}>{busy?'Creating ZIP…':'Create ZIP'}</button>
        {progress&&<div className={base.stack} style={{gap:6}} role="status">
          <progress className={base.progress} max={100} value={progress.percent} aria-label="ZIP progress"/>
          <p className={base.small}>{progress.percent}%{progress.file?` · ${sanitizeSegment(progress.file.split('/').pop()??'')}`:''}</p>
        </div>}
        {error&&<p className={base.error} role="alert">{error}</p>}
        {result&&<div className={base.result} role="status">
          <span className={base.resultLabel}>ZIP ready</span>
          <span className={base.fileName}>{result.name}</span>
          <div className={styles.summary}>
            <span><strong>{formatBytes(result.blob.size)}</strong> ZIP</span>
            <span>{result.files} {result.files===1?'file':'files'}, {formatBytes(result.original)} before</span>
            <span>{result.original>0?(result.blob.size<result.original?`${Math.round((1-result.blob.size/result.original)*100)}% smaller`:'No size saving (already-compressed files)'):'Empty files only'}</span>
          </div>
          <button type="button" className={'btn btn-primary '+base.button} onClick={()=>downloadBlob(result.blob,result.name)}><Download size={17} aria-hidden="true"/>Download ZIP</button>
        </div>}
      </section>
    </div>}
  </div>;
}
