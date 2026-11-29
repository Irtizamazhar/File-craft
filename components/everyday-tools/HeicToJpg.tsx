'use client';
/* eslint-disable @next/next/no-img-element -- previews show local blob: URLs, which next/image cannot optimise. */
import {useEffect,useRef,useState} from 'react';
import {Archive,Download,Trash2,X} from 'lucide-react';
import {formatBytes,readHeader,renameFile,sniffImage,uniqueNames} from '@/lib/everyday-tools/image-files';
import type {HeicRequest,HeicResponse} from '@/lib/everyday-tools/heic.worker';
import {beginToolAnalytics} from '@/lib/analytics';
import {canvasToBlob,createCanvas,downloadBlob,useObjectUrls} from './client-utils';
import FileDrop from './FileDrop';
import styles from './tools.module.css';

const MAX_FILES=30;
const MAX_BYTES=50*1024*1024;
const MAX_PIXELS=50_000_000;
type Item={id:number;file:File;status:'queued'|'converting'|'done'|'error';error?:string;original:string;originalPreview:boolean|null;result?:{url:string;blob:Blob;name:string;width:number;height:number;quality:number}};

function message(code:string){
  if(code==='LOAD')return 'The HEIC converter could not be loaded. Check your connection and reload the page.';
  if(code==='NO_IMAGE')return 'No image was found in this file.';
  if(code.startsWith('TOO_LARGE:')){const [w,h]=code.slice(10).split('x');return `This photo is ${w} × ${h} pixels. The converter handles photos up to 50 megapixels.`}
  if(code==='CRASH')return 'The converter stopped, probably because this photo needs more memory than this device has available.';
  return 'This file could not be decoded. It may be damaged, or it may use a HEIF feature the decoder does not support.';
}

export default function HeicToJpg(){
  const [items,setItems]=useState<Item[]>([]);
  const [quality,setQuality]=useState(90);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const urls=useObjectUrls();
  const worker=useRef<Worker|null>(null);
  const pending=useRef(new Map<number,(response:HeicResponse)=>void>());
  const nextId=useRef(1);
  const itemsRef=useRef(items);
  itemsRef.current=items;

  useEffect(()=>()=>{worker.current?.terminate();worker.current=null},[]);

  function getWorker(){
    if(worker.current)return worker.current;
    const created=new Worker(new URL('../../lib/everyday-tools/heic.worker.ts',import.meta.url));
    created.onmessage=(event:MessageEvent<HeicResponse>)=>{const done=pending.current.get(event.data.id);pending.current.delete(event.data.id);done?.(event.data)};
    created.onerror=event=>{
      event.preventDefault();
      created.terminate();
      if(worker.current===created)worker.current=null;
      for(const [id,done] of pending.current)done({id,ok:false,error:'CRASH'});
      pending.current.clear();
    };
    worker.current=created;
    return created;
  }

  function convert(file:File,id:number){
    return new Promise<HeicResponse>((resolve,reject)=>{
      file.arrayBuffer().then(buffer=>{
        pending.current.set(id,resolve);
        const request:HeicRequest={id,buffer,quality:quality/100,maxPixels:MAX_PIXELS};
        getWorker().postMessage(request,[buffer]);
      },reject);
    });
  }

  const update=(id:number,patch:Partial<Item>)=>setItems(list=>list.map(item=>item.id===id?{...item,...patch}:item));

  async function add(files:File[]){
    setNotice('');
    const room=MAX_FILES-itemsRef.current.length;
    const problems:string[]=[];
    if(files.length>room)problems.push(`You can convert up to ${MAX_FILES} photos at a time; ${files.length-Math.max(0,room)} were not added.`);
    const accepted:Item[]=[];
    for(const file of files.slice(0,Math.max(0,room))){
      if(!file.size){problems.push(`${file.name} is empty.`);continue}
      if(file.size>MAX_BYTES){problems.push(`${file.name} is larger than 50 MB.`);continue}
      const kind=sniffImage(await readHeader(file,256));
      if(kind!=='heic'&&kind!=='heif'){
        problems.push(kind==='avif'?`${file.name} is an AVIF image, not HEIC.`:kind?`${file.name} is already a ${kind==='jpeg'?'JPG':kind.toUpperCase()} image, not HEIC.`:`${file.name} is not a HEIC or HEIF image.`);
        continue;
      }
      accepted.push({id:nextId.current++,file,status:'queued',original:urls.create(file),originalPreview:null});
    }
    if(problems.length)setNotice(problems.join(' '));
    if(accepted.length)setItems(list=>[...list,...accepted]);
  }

  async function run(all=false){
    if(busy)return;
    const queue=itemsRef.current.filter(item=>all||item.status!=='done');
    if(!queue.length)return;
    setBusy(true);
    const measure=beginToolAnalytics('heic-to-jpg');
    let failed=0;
    for(const item of queue){
      if(!itemsRef.current.some(i=>i.id===item.id))continue;
      update(item.id,{status:'converting',error:undefined});
      try{
        const response=await convert(item.file,nextId.current++);
        if(!response.ok)throw Error(message(response.error));
        let blob=response.blob;
        if(!blob&&response.pixels){
          const {canvas,context}=createCanvas(response.width,response.height);
          const pixels=new ImageData(new Uint8ClampedArray(response.pixels),response.width,response.height);
          if(response.alpha){const layer=createCanvas(response.width,response.height);layer.context.putImageData(pixels,0,0);context.fillStyle='#ffffff';context.fillRect(0,0,response.width,response.height);context.drawImage(layer.canvas,0,0)}
          else context.putImageData(pixels,0,0);
          blob=await canvasToBlob(canvas,'image/jpeg',quality/100);
        }
        if(!blob||!blob.size)throw Error(message('DECODE'));
        if(!itemsRef.current.some(i=>i.id===item.id))continue;
        const previous=itemsRef.current.find(i=>i.id===item.id)?.result?.url;
        urls.revoke(previous);
        const name=uniqueNames([...itemsRef.current.filter(i=>i.id!==item.id&&i.result).map(i=>i.result!.name),renameFile(item.file.name,'jpg')]).pop()!;
        update(item.id,{status:'done',result:{url:urls.create(blob),blob,name,width:response.width,height:response.height,quality}});
      }catch(error){
        failed++;
        update(item.id,{status:'error',error:(error as Error).message});
      }
    }
    // Free the decoder's memory between batches.
    worker.current?.terminate();worker.current=null;
    measure(failed?'failed':'completed');
    setBusy(false);
  }

  function remove(id:number){
    const item=itemsRef.current.find(i=>i.id===id);
    if(!item||item.status==='converting')return;
    urls.revoke(item.original);urls.revoke(item.result?.url);
    setItems(list=>list.filter(i=>i.id!==id));
  }
  function clear(){
    if(busy)return;
    for(const item of itemsRef.current){urls.revoke(item.original);urls.revoke(item.result?.url)}
    setItems([]);setNotice('');
  }
  async function downloadAll(){
    const done=itemsRef.current.filter(i=>i.result);
    if(!done.length)return;
    const {default:JSZip}=await import('jszip');
    const zip=new JSZip();
    const names=uniqueNames(done.map(i=>i.result!.name));
    done.forEach((item,index)=>zip.file(names[index],item.result!.blob));
    downloadBlob(await zip.generateAsync({type:'blob',compression:'STORE'}),'heic-to-jpg.zip');
  }

  const total=items.length,finished=items.filter(i=>i.status==='done'||i.status==='error').length,converted=items.filter(i=>i.status==='done');
  const stale=converted.some(i=>i.result!.quality!==quality);
  const waiting=items.some(i=>i.status==='queued'||i.status==='error');
  return <div className={styles.stack}>
    <FileDrop accept=".heic,.heif,image/heic,image/heif" multiple disabled={busy||items.length>=MAX_FILES} title="Choose HEIC or HEIF photos" hint={`Up to ${MAX_FILES} photos, 50 MB and 50 megapixels each. Files stay on your device.`} button="Choose photos" inputLabel="Choose HEIC or HEIF photos" onFiles={files=>void add(files)}/>
    {notice&&<p className={styles.notice} role="status">{notice}</p>}
    {items.length>0&&<div className={styles.panel+' '+styles.stack}>
      <div className={styles.row} style={{justifyContent:'space-between'}}>
        <label className={styles.field} style={{flex:'1 1 260px'}}>
          <span>JPG quality: {quality}%</span>
          <input className={styles.range} type="range" min={50} max={100} step={1} value={quality} disabled={busy} onChange={event=>setQuality(Number(event.target.value))}/>
        </label>
        <div className={styles.row}>
          {(waiting||!converted.length)&&<button type="button" className={'btn btn-primary '+styles.button} disabled={busy} onClick={()=>void run()}>{busy?'Converting…':`Convert ${items.filter(i=>i.status!=='done').length} to JPG`}</button>}
          {!waiting&&stale&&!busy&&<button type="button" className={'btn btn-primary '+styles.button} onClick={()=>void run(true)}>Convert again at {quality}%</button>}
          {converted.length>1&&<button type="button" className={'btn btn-outline '+styles.button} disabled={busy} onClick={()=>void downloadAll()}><Archive size={17} aria-hidden="true"/>Download all (ZIP)</button>}
          <button type="button" className={styles.linkButton} disabled={busy} onClick={clear}><Trash2 size={15} aria-hidden="true"/> Clear all</button>
        </div>
      </div>
      {busy&&<div className={styles.stack} style={{gap:6}} role="status">
        <span className={styles.small}>Converting {Math.min(finished+1,total)} of {total}…</span>
        <progress className={styles.progress} max={total} value={finished}/>
      </div>}
      <ul className={styles.files} aria-label="Photos">
        {items.map(item=><li key={item.id} className={styles.file}>
          <div className={styles.thumbs}>
            {item.originalPreview===false?<span className={styles.thumb} title="This browser cannot display HEIC">HEIC<br/>no preview</span>
              :<img className={styles.thumb} src={item.original} alt={'Original '+item.file.name} onLoad={()=>update(item.id,{originalPreview:true})} onError={()=>update(item.id,{originalPreview:false})}/>}
            {item.result&&<img className={styles.thumb} src={item.result.url} alt={'Converted '+item.result.name}/>}
          </div>
          <div style={{minWidth:0}}>
            <p className={styles.fileName}>{item.file.name}</p>
            <p className={styles.fileMeta}>
              {formatBytes(item.file.size)}
              {item.status==='queued'&&' · Ready to convert'}
              {item.status==='converting'&&' · Converting…'}
              {item.result&&` → ${formatBytes(item.result.blob.size)} JPG, ${item.result.width} × ${item.result.height}`}
            </p>
            {item.status==='error'&&<p className={styles.error} style={{marginTop:6}}>{item.error}</p>}
          </div>
          <div className={styles.fileActions}>
            {item.result&&<a className={'btn btn-primary '+styles.buttonSmall} href={item.result.url} download={item.result.name}><Download size={15} aria-hidden="true"/>Download JPG</a>}
            <button type="button" className={styles.linkButton} disabled={item.status==='converting'} onClick={()=>remove(item.id)} aria-label={'Remove '+item.file.name}><X size={16} aria-hidden="true"/></button>
          </div>
        </li>)}
      </ul>
    </div>}
  </div>;
}
