'use client';
/* eslint-disable @next/next/no-img-element -- previews show local blob: URLs, which next/image cannot optimise. */
import {useRef,useState} from 'react';
import {Archive,Download,Trash2,X} from 'lucide-react';
import {formatBytes,isAnimatedWebp,readHeader,renameFile,sniffImage,uniqueNames} from '@/lib/everyday-tools/image-files';
import {beginToolAnalytics} from '@/lib/analytics';
import {canvasToBlob,createCanvas,decodeImage,downloadBlob,useObjectUrls} from './client-utils';
import FileDrop from './FileDrop';
import styles from './tools.module.css';

const MAX_FILES=30;
const MAX_BYTES=30*1024*1024;
const MAX_PIXELS=50_000_000;
type Item={id:number;file:File;animated:boolean;status:'queued'|'converting'|'done'|'error';error?:string;original:string;result?:{url:string;blob:Blob;name:string;width:number;height:number}};

/** Reads the width and height from a PNG's IHDR chunk. */
async function pngSize(blob:Blob){
  const bytes=new DataView(await blob.slice(0,24).arrayBuffer());
  return {width:bytes.getUint32(16),height:bytes.getUint32(20)};
}

export default function WebpToPng(){
  const [items,setItems]=useState<Item[]>([]);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const urls=useObjectUrls();
  const nextId=useRef(1);
  const itemsRef=useRef(items);
  itemsRef.current=items;
  const update=(id:number,patch:Partial<Item>)=>setItems(list=>list.map(item=>item.id===id?{...item,...patch}:item));

  async function convertOne(item:Item){
    const image=await decodeImage(item.file);
    try{
      if(image.width*image.height>MAX_PIXELS)throw Error(`This image is ${image.width} × ${image.height} pixels. The converter handles images up to 50 megapixels.`);
      const {canvas,context}=createCanvas(image.width,image.height);
      context.clearRect(0,0,image.width,image.height);
      context.drawImage(image.source,0,0);
      const blob=await canvasToBlob(canvas,'image/png');
      const size=await pngSize(blob);
      if(size.width!==image.width||size.height!==image.height)throw Error('The converted image does not have the original dimensions.');
      return {blob,...size};
    }finally{image.close()}
  }

  async function run(queue:Item[]){
    if(!queue.length)return;
    setBusy(true);
    const measure=beginToolAnalytics('webp-to-png');
    let failed=0;
    for(const item of queue){
      if(!itemsRef.current.some(i=>i.id===item.id))continue;
      update(item.id,{status:'converting',error:undefined});
      await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
      try{
        const {blob,width,height}=await convertOne(item);
        if(!itemsRef.current.some(i=>i.id===item.id))continue;
        const name=uniqueNames([...itemsRef.current.filter(i=>i.id!==item.id&&i.result).map(i=>i.result!.name),renameFile(item.file.name,'png')]).pop()!;
        update(item.id,{status:'done',result:{url:urls.create(blob),blob,name,width,height}});
      }catch(error){
        failed++;
        update(item.id,{status:'error',error:(error as Error).message});
      }
    }
    measure(failed?'failed':'completed');
    setBusy(false);
  }

  async function add(files:File[]){
    setNotice('');
    const room=MAX_FILES-itemsRef.current.length;
    const problems:string[]=[];
    if(files.length>room)problems.push(`You can convert up to ${MAX_FILES} images at a time; ${files.length-Math.max(0,room)} were not added.`);
    const accepted:Item[]=[];
    for(const file of files.slice(0,Math.max(0,room))){
      if(!file.size){problems.push(`${file.name} is empty.`);continue}
      if(file.size>MAX_BYTES){problems.push(`${file.name} is larger than 30 MB.`);continue}
      const header=await readHeader(file);
      const kind=sniffImage(header);
      if(kind!=='webp'){problems.push(kind?`${file.name} is a ${kind==='jpeg'?'JPG':kind.toUpperCase()} image, not WebP.`:`${file.name} is not a WebP image.`);continue}
      accepted.push({id:nextId.current++,file,animated:isAnimatedWebp(header),status:'queued',original:urls.create(file)});
    }
    if(problems.length)setNotice(problems.join(' '));
    if(accepted.length){setItems(list=>[...list,...accepted]);itemsRef.current=[...itemsRef.current,...accepted];if(!busy)void run(accepted)}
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
    downloadBlob(await zip.generateAsync({type:'blob',compression:'STORE'}),'webp-to-png.zip');
  }

  const converted=items.filter(i=>i.result);
  const retry=items.filter(i=>i.status==='queued'||i.status==='error');
  const finished=items.filter(i=>i.status==='done'||i.status==='error').length;
  return <div className={styles.stack}>
    <FileDrop accept=".webp,image/webp" multiple disabled={busy||items.length>=MAX_FILES} title="Choose WebP images" hint={`Up to ${MAX_FILES} images, 30 MB and 50 megapixels each. Conversion starts straight away, on your device.`} button="Choose images" inputLabel="Choose WebP images" paste onFiles={files=>void add(files)}/>
    {notice&&<p className={styles.notice} role="status">{notice}</p>}
    {items.length>0&&<div className={styles.panel+' '+styles.stack}>
      <div className={styles.row} style={{justifyContent:'space-between'}}>
        <span className={styles.muted} role="status">{busy?`Converting ${Math.min(finished+1,items.length)} of ${items.length}…`:`${converted.length} of ${items.length} converted`}</span>
        <div className={styles.row}>
          {!busy&&retry.length>0&&<button type="button" className={'btn btn-primary '+styles.button} onClick={()=>void run(retry)}>Try again</button>}
          {converted.length>1&&<button type="button" className={'btn btn-outline '+styles.button} disabled={busy} onClick={()=>void downloadAll()}><Archive size={17} aria-hidden="true"/>Download all (ZIP)</button>}
          <button type="button" className={styles.linkButton} disabled={busy} onClick={clear}><Trash2 size={15} aria-hidden="true"/> Clear all</button>
        </div>
      </div>
      {busy&&<progress className={styles.progress} max={items.length} value={finished}/>}
      <ul className={styles.files} aria-label="Images">
        {items.map(item=><li key={item.id} className={styles.file}>
          <div className={styles.thumbs}>
            <img className={styles.thumb} src={item.original} alt={'Original '+item.file.name}/>
            {item.result&&<img className={styles.thumb} src={item.result.url} alt={'Converted '+item.result.name}/>}
          </div>
          <div style={{minWidth:0}}>
            <p className={styles.fileName}>{item.file.name}</p>
            <p className={styles.fileMeta}>
              {formatBytes(item.file.size)} WebP
              {item.status==='converting'&&' · Converting…'}
              {item.result&&` → ${formatBytes(item.result.blob.size)} PNG, ${item.result.width} × ${item.result.height}`}
            </p>
            {item.animated&&<p className={styles.fileMeta}>Animated WebP: PNG holds one frame, so only the first frame is converted.</p>}
            {item.status==='error'&&<p className={styles.error} style={{marginTop:6}}>{item.error}</p>}
          </div>
          <div className={styles.fileActions}>
            {item.result&&<a className={'btn btn-primary '+styles.buttonSmall} href={item.result.url} download={item.result.name}><Download size={15} aria-hidden="true"/>Download PNG</a>}
            <button type="button" className={styles.linkButton} disabled={item.status==='converting'} onClick={()=>remove(item.id)} aria-label={'Remove '+item.file.name}><X size={16} aria-hidden="true"/></button>
          </div>
        </li>)}
      </ul>
    </div>}
  </div>;
}
