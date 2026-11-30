'use client';
/* eslint-disable @next/next/no-img-element -- previews show local blob: URLs, which next/image cannot optimise. */
import {useEffect,useRef,useState} from 'react';
import {Columns3,Download,FileSpreadsheet,ImageUp,Rows3,Square,Trash2} from 'lucide-react';
import type {Worker as OcrWorker,LoggerMessage} from 'tesseract.js';
import {beginToolAnalytics} from '@/lib/analytics';
import {OCR_LANGUAGES} from '@/lib/everyday-tools/ocr-languages';
import {formatBytes,readHeader,renameFile,sniffImage} from '@/lib/everyday-tools/image-files';
import {
  LOW_CONFIDENCE,binarize,buildTable,columnName,columnWidths,numberFormat,parseNumber,stretchContrast,toCsv,toGray,
  type ColumnSpacing,type NumberStyle,type WordBox
} from '@/lib/new-tools/image-to-excel';
import {createCanvas,decodeImage,downloadBlob,useObjectUrls} from '@/components/everyday-tools/client-utils';
import FileDrop from '@/components/everyday-tools/FileDrop';
import base from '@/components/everyday-tools/tools.module.css';
import styles from './image-to-excel.module.css';

const MAX_BYTES=20*1024*1024;
const MAX_PIXELS=50_000_000;
/** Table text is often small: images are enlarged up to 2× towards this long edge, and huge ones reduced. */
const TARGET_EDGE=2200;
const WORK_PIXELS=25_000_000;
const ENGINE='/engines/tesseract';
const ACCEPT='.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';
/** Minimal WebAssembly module using a SIMD instruction (the same check the Image to Text tool uses). */
const SIMD_TEST=new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]);

type Prep='auto'|'contrast'|'threshold';
type Layout='block'|'sparse';
type Picked={file:File;url:string;width:number;height:number};
type Phase={step:'idle'}|{step:'working';label:string;progress:number|null}|{step:'done';cells:number}|{step:'error';message:string};

function stepLabel(status:string,language:string){
  if(status.includes('core'))return 'Loading the recognition engine';
  if(status.includes('traineddata'))return `Loading ${language} language data`;
  if(status.includes('initializ'))return 'Starting the recognition engine';
  if(status.includes('recogniz'))return 'Reading the table';
  return 'Working';
}

export default function ImageToExcel(){
  const [picked,setPicked]=useState<Picked|null>(null);
  const [language,setLanguage]=useState('eng');
  const [prep,setPrep]=useState<Prep>('auto');
  const [layout,setLayout]=useState<Layout>('block');
  const [spacing,setSpacing]=useState<ColumnSpacing>('normal');
  const [numberStyle,setNumberStyle]=useState<NumberStyle>('dot');
  const [numbers,setNumbers]=useState(true);
  const [header,setHeader]=useState(true);
  const [grid,setGrid]=useState<string[][]>([]);
  const [conf,setConf]=useState<(number|null)[][]>([]);
  const [builtWith,setBuiltWith]=useState<ColumnSpacing>('normal');
  const [selected,setSelected]=useState({r:0,c:0});
  const [phase,setPhase]=useState<Phase>({step:'idle'});
  const [problem,setProblem]=useState('');
  const [saved,setSaved]=useState('');
  const urls=useObjectUrls();
  const worker=useRef<{instance:OcrWorker;language:string}|null>(null);
  const words=useRef<WordBox[]>([]);
  const job=useRef(0);
  const another=useRef<HTMLInputElement>(null);
  const progress=useRef<(message:LoggerMessage)=>void>(()=>{});
  const languageName=OCR_LANGUAGES.find(l=>l.code===language)?.label??language;

  useEffect(()=>()=>{job.current++;void worker.current?.instance.terminate();worker.current=null},[]);

  async function choose(files:File[]){
    setProblem('');
    const file=files[0];
    if(!file)return;
    if(files.length>1)setProblem('One image at a time: the first file was used.');
    try{
      if(!file.size)throw Error('This file is empty.');
      if(file.size>MAX_BYTES)throw Error('Choose an image up to 20 MB.');
      const kind=sniffImage(await readHeader(file));
      if(kind!=='jpeg'&&kind!=='png'&&kind!=='webp')throw Error(kind==='heic'||kind==='heif'?'HEIC photos are not supported here. Convert the photo to JPG first with the HEIC to JPG tool.':'Choose a JPG, PNG or WebP image of a table. For a PDF, use PDF to Excel instead.');
      const decoded=await decodeImage(file);
      const {width,height}=decoded;decoded.close();
      if(width<20||height<20)throw Error('This image is too small to contain a readable table.');
      if(width*height>MAX_PIXELS)throw Error(`This image is ${width} × ${height} pixels. Choose an image up to 50 megapixels.`);
      cancel();
      if(picked)urls.revoke(picked.url);
      setPicked({file,url:urls.create(file),width,height});
      setGrid([]);setConf([]);words.current=[];setPhase({step:'idle'});setSaved('');
    }catch(error){setProblem((error as Error).message)}
  }

  async function engine(code:string){
    const [{createWorker,OEM},{moduleUrl}]=await Promise.all([import('tesseract.js'),import('@/lib/module-url')]);
    const origin=window.location.origin;
    if(!worker.current){
      // Same self-hosted engine files as the Image to Text tool (served from /engines/tesseract, never a CDN).
      const core=WebAssembly.validate(SIMD_TEST)?'tesseract-core-simd-lstm.wasm.js':'tesseract-core-lstm.wasm.js';
      const [workerPath,coreUrl]=await Promise.all([moduleUrl(origin+ENGINE+'/worker.min.js'),moduleUrl(origin+ENGINE+'/core/'+core)]);
      const instance=await createWorker(code,OEM.LSTM_ONLY,{
        workerPath,corePath:coreUrl+'#'+core,langPath:origin+ENGINE+'/lang',
        workerBlobURL:false,cacheMethod:'write',logger:message=>progress.current(message)
      });
      worker.current={instance,language:code};
    }else if(worker.current.language!==code){
      await worker.current.instance.reinitialize(code,OEM.LSTM_ONLY);
      worker.current.language=code;
    }
    return worker.current.instance;
  }

  /** Upright image at a size that suits recognition, cleaned up as chosen. */
  async function prepare(file:File){
    const decoded=await decodeImage(file);
    try{
      const longest=Math.max(decoded.width,decoded.height);
      let scale=longest<TARGET_EDGE?Math.min(2,TARGET_EDGE/longest):1;
      if(decoded.width*decoded.height*scale*scale>WORK_PIXELS)scale=Math.sqrt(WORK_PIXELS/(decoded.width*decoded.height));
      const width=Math.max(1,Math.round(decoded.width*scale)),height=Math.max(1,Math.round(decoded.height*scale));
      const {canvas,context}=createCanvas(width,height);
      context.fillStyle='#ffffff';context.fillRect(0,0,width,height);
      context.imageSmoothingQuality='high';
      context.drawImage(decoded.source,0,0,width,height);
      const image=context.getImageData(0,0,width,height);
      toGray(image.data);
      if(prep==='contrast')stretchContrast(image.data);
      if(prep==='threshold')binarize(image.data);
      context.putImageData(image,0,0);
      return canvas;
    }finally{decoded.close()}
  }

  function show(table:ReturnType<typeof buildTable>){
    setGrid(table.rows.map(r=>r.map(c=>c.text)));
    setConf(table.rows.map(r=>r.map(c=>c.conf)));
    setSelected({r:0,c:0});setBuiltWith(spacing);setSaved('');
    setPhase({step:'done',cells:table.rows.reduce((n,r)=>n+r.filter(c=>c.text).length,0)});
  }

  async function extract(){
    if(!picked||phase.step==='working')return;
    const id=++job.current;
    const measure=beginToolAnalytics('image-to-excel');
    setProblem('');setSaved('');
    setPhase({step:'working',label:'Preparing the image',progress:null});
    progress.current=message=>{if(job.current===id)setPhase({step:'working',label:stepLabel(message.status,languageName),progress:typeof message.progress==='number'?message.progress:null})};
    try{
      const canvas=await prepare(picked.file);
      const instance=await engine(language);
      const {PSM}=await import('tesseract.js');
      await instance.setParameters({tessedit_pageseg_mode:layout==='sparse'?PSM.SPARSE_TEXT:PSM.SINGLE_BLOCK,preserve_interword_spaces:'1'});
      const {data}=await instance.recognize(canvas,{},{blocks:true,text:true});
      if(job.current!==id)return;
      words.current=(data.blocks??[]).flatMap(b=>b.paragraphs.flatMap(p=>p.lines.flatMap(l=>l.words.map(w=>({text:w.text,conf:w.confidence,x0:w.bbox.x0,y0:w.bbox.y0,x1:w.bbox.x1,y1:w.bbox.y1})))));
      show(buildTable(words.current,spacing));
      measure('completed');
    }catch(error){
      if(job.current!==id)return;
      const reason=error instanceof Error?error.message:String(error);
      setPhase({step:'error',message:/fetch|network|load|traineddata|importScripts|NetworkError/i.test(reason)?'The recognition engine or language data could not be loaded. Check your connection and try again.':'The table could not be read. Try a sharper image or another clean-up option. ('+reason.slice(0,120)+')'});
      void worker.current?.instance.terminate();worker.current=null;
      measure('failed');
    }finally{progress.current=()=>{}}
  }

  function cancel(){
    job.current++;
    void worker.current?.instance.terminate();worker.current=null;
    setPhase(p=>p.step==='working'?{step:'idle'}:p);
  }

  // ---------- grid editing ----------
  const columns=grid[0]?.length??0;
  function edit(r:number,c:number,value:string){
    setGrid(g=>g.map((row,i)=>i===r?row.map((v,j)=>j===c?value:v):row));
    setConf(g=>g.map((row,i)=>i===r?row.map((v,j)=>j===c?null:v):row));
    setSaved('');
  }
  function insertRow(){
    const at=Math.min(selected.r+1,grid.length);
    setGrid(g=>[...g.slice(0,at),Array<string>(Math.max(1,columns)).fill(''),...g.slice(at)]);
    setConf(g=>[...g.slice(0,at),Array<number|null>(Math.max(1,columns)).fill(null),...g.slice(at)]);
    setSelected({r:at,c:selected.c});
  }
  function deleteRow(){
    if(grid.length<=1)return;
    const at=Math.min(selected.r,grid.length-1);
    setGrid(g=>g.filter((_,i)=>i!==at));setConf(g=>g.filter((_,i)=>i!==at));
    setSelected({r:Math.max(0,at-1),c:selected.c});
  }
  function insertColumn(){
    const at=Math.min(selected.c+1,columns);
    setGrid(g=>g.map(row=>[...row.slice(0,at),'',...row.slice(at)]));
    setConf(g=>g.map(row=>[...row.slice(0,at),null,...row.slice(at)]));
    setSelected({r:selected.r,c:at});
  }
  function deleteColumn(){
    if(columns<=1)return;
    const at=Math.min(selected.c,columns-1);
    setGrid(g=>g.map(row=>row.filter((_,j)=>j!==at)));setConf(g=>g.map(row=>row.filter((_,j)=>j!==at)));
    setSelected({r:selected.r,c:Math.max(0,at-1)});
  }

  // ---------- export ----------
  async function downloadXlsx(){
    if(!picked||!grid.length)return;
    try{
      const mod=await import('exceljs/dist/exceljs.min.js');
      const ExcelJS=(mod.default??mod) as typeof import('exceljs');
      const workbook=new ExcelJS.Workbook();
      workbook.creator='Editgoo Image to Excel';
      const sheet=workbook.addWorksheet('Table');
      grid.forEach((row,r)=>{
        const isHeader=header&&r===0;
        const parsed=row.map(text=>numbers&&!isHeader?parseNumber(text,numberStyle):null);
        // Text cells are written as plain strings (never formulas), so "=…" from an image is not executed.
        const added=sheet.addRow(row.map((text,c)=>parsed[c]?.value??text));
        parsed.forEach((p,c)=>{if(p)added.getCell(c+1).numFmt=numberFormat(p)});
        if(isHeader)added.font={bold:true};
      });
      columnWidths(grid).forEach((width,i)=>{sheet.getColumn(i+1).width=width});
      if(header&&grid.length>1)sheet.views=[{state:'frozen',ySplit:1}];
      const buffer=await workbook.xlsx.writeBuffer();
      downloadBlob(new Blob([buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),renameFile(picked.file.name,'xlsx'));
      setSaved('Excel file created. Open it and check the values against the image.');
    }catch{setProblem('The Excel file could not be created in this browser. Try the CSV download instead.')}
  }
  function downloadCsv(){
    if(!picked||!grid.length)return;
    // The byte order mark makes Excel open the UTF-8 text with the right characters.
    downloadBlob(new Blob(['﻿'+toCsv(grid,numberStyle)],{type:'text/csv;charset=utf-8'}),renameFile(picked.file.name,'csv'));
    setSaved('CSV file created.');
  }

  const working=phase.step==='working';
  const lowCells=conf.reduce((n,row)=>n+row.filter(v=>v!==null&&v<LOW_CONFIDENCE).length,0);
  return <div className={base.stack}>
    {!picked&&<FileDrop accept={ACCEPT} title="Choose an image of a table" hint="A photo, scan or screenshot in JPG, PNG or WebP, up to 20 MB. The image is read on your device and never uploaded." button="Choose image" inputLabel="Choose an image of a table" paste onFiles={files=>void choose(files)}/>}
    {problem&&<p className={base.error} role="alert">{problem}</p>}
    {picked&&<div className={base.split}>
      <div className={base.panel+' '+base.stack}>
        <h2 className={base.heading}>Image</h2>
        <img className={base.preview} src={picked.url} alt={'Selected table image: '+picked.file.name}/>
        <p className={base.small} style={{overflowWrap:'anywhere'}}>{picked.file.name} · {picked.width} × {picked.height} px · {formatBytes(picked.file.size)}</p>
        <div className={base.row}>
          <button type="button" className={'btn btn-outline '+base.button} disabled={working} onClick={()=>another.current?.click()}><ImageUp size={17} aria-hidden="true"/>Choose another image</button>
          <input ref={another} type="file" accept={ACCEPT} hidden aria-label="Choose another image" onChange={event=>{const files=Array.from(event.target.files??[]);event.target.value='';void choose(files)}}/>
        </div>
      </div>
      <div className={base.panel+' '+base.stack}>
        <h2 className={base.heading}>Settings</h2>
        <div className={base.fields}>
          <label className={base.field}>
            <span>Language of the text</span>
            <select className={base.select} value={language} disabled={working} onChange={event=>setLanguage(event.target.value)}>
              {OCR_LANGUAGES.map(l=><option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
          </label>
          <label className={base.field}>
            <span>Image clean-up</span>
            <select className={base.select} value={prep} disabled={working} onChange={event=>setPrep(event.target.value as Prep)}>
              <option value="auto">Automatic (grey, enlarge small text)</option>
              <option value="contrast">Boost contrast (faded or grey photos)</option>
              <option value="threshold">Black and white (shadows, coloured rows)</option>
            </select>
          </label>
          <label className={base.field}>
            <span>Table layout</span>
            <select className={base.select} value={layout} disabled={working} onChange={event=>setLayout(event.target.value as Layout)}>
              <option value="block">Regular table</option>
              <option value="sparse">Sparse table (cells far apart)</option>
            </select>
          </label>
          <label className={base.field}>
            <span>Column spacing</span>
            <select className={base.select} value={spacing} disabled={working} onChange={event=>setSpacing(event.target.value as ColumnSpacing)}>
              <option value="narrow">Narrow gaps (split more)</option>
              <option value="normal">Normal</option>
              <option value="wide">Wide gaps (split less)</option>
            </select>
          </label>
          <label className={base.field}>
            <span>Number format in the image</span>
            <select className={base.select} value={numberStyle} onChange={event=>setNumberStyle(event.target.value as NumberStyle)}>
              <option value="dot">1,234.56</option>
              <option value="comma">1.234,56</option>
            </select>
          </label>
        </div>
        <div className={base.row}>
          {working
            ?<button type="button" className={'btn btn-outline '+base.button} onClick={cancel}><Square size={16} aria-hidden="true"/>Cancel</button>
            :<button type="button" className={'btn btn-primary '+base.button} onClick={()=>void extract()}><FileSpreadsheet size={17} aria-hidden="true"/>{grid.length?'Read the table again':'Convert to Excel'}</button>}
          {!working&&grid.length>0&&spacing!==builtWith&&<button type="button" className={'btn btn-outline '+base.button} onClick={()=>show(buildTable(words.current,spacing))}>Apply column spacing</button>}
        </div>
        {!working&&grid.length>0&&spacing!==builtWith&&<p className={base.small}>Applying the new spacing rebuilds the table from the recognised words and replaces your edits.</p>}
        <div aria-live="polite" className={base.stack} style={{gap:8}}>
          {working&&<div className={base.stack} style={{gap:6}} role="status">
            <span className={base.small}>{phase.label}{phase.progress!==null?` (${Math.round(phase.progress*100)}%)`:''}…</span>
            <progress className={base.progress} max={1} value={phase.progress??undefined}/>
          </div>}
          {phase.step==='error'&&<p className={base.error}>{phase.message}</p>}
          {phase.step==='done'&&!grid.length&&<p className={base.notice}>No text was found in this image. Try a sharper, well-lit image cropped to the table, another clean-up option, or the language the table is written in.</p>}
        </div>
      </div>
    </div>}
    {picked&&grid.length>0&&<section className={base.panel+' '+base.stack} aria-labelledby="table-heading">
      <h2 className={base.heading} id="table-heading">Table ({grid.length} row{grid.length===1?'':'s'} × {columns} column{columns===1?'':'s'})</h2>
      <div aria-live="polite" className={base.stack} style={{gap:8}}>
        {phase.step==='done'&&<p className={base.success}>Table recognised: {phase.cells} filled cell{phase.cells===1?'':'s'}. Check it against the image and fix any cells before downloading.</p>}
        {lowCells>0&&<p className={base.notice}><span className={styles.legend} aria-hidden="true"/>{lowCells} cell{lowCells===1?' was':'s were'} read with low confidence and {lowCells===1?'is':'are'} highlighted. Editing a cell removes its highlight.</p>}
        {saved&&<p className={base.success}>{saved}</p>}
      </div>
      <div className={base.row}>
        <button type="button" className={'btn btn-outline '+base.buttonSmall} onClick={insertRow}><Rows3 size={15} aria-hidden="true"/>Insert row below</button>
        <button type="button" className={'btn btn-outline '+base.buttonSmall} disabled={grid.length<=1} onClick={deleteRow}><Trash2 size={15} aria-hidden="true"/>Delete row</button>
        <button type="button" className={'btn btn-outline '+base.buttonSmall} onClick={insertColumn}><Columns3 size={15} aria-hidden="true"/>Insert column right</button>
        <button type="button" className={'btn btn-outline '+base.buttonSmall} disabled={columns<=1} onClick={deleteColumn}><Trash2 size={15} aria-hidden="true"/>Delete column</button>
      </div>
      <p className={base.small}>Selected cell: {columnName(selected.c)}{selected.r+1}. Rows and columns are inserted next to it.</p>
      <div className={styles.tableWrap}>
        <table className={styles.grid} data-testid="excel-grid">
          <thead><tr><th scope="col"><span className={base.srOnly}>Row</span></th>{Array.from({length:columns},(_,c)=><th key={c} scope="col">{columnName(c)}</th>)}</tr></thead>
          <tbody>{grid.map((row,r)=><tr key={r} className={header&&r===0?styles.header:undefined}>
            <td className={styles.rowHead}>{r+1}</td>
            {row.map((value,c)=>{
              const score=conf[r]?.[c];
              return <td key={c} className={score!==null&&score!==undefined&&score<LOW_CONFIDENCE?styles.low:undefined}>
                <input value={value} aria-label={`Cell ${columnName(c)}${r+1}`} dir="auto" onFocus={()=>setSelected({r,c})} onChange={event=>edit(r,c,event.target.value)}/>
              </td>;
            })}
          </tr>)}</tbody>
        </table>
      </div>
      <div className={base.row}>
        <label className={base.check}><input type="checkbox" checked={header} onChange={event=>setHeader(event.target.checked)}/>First row is a header (bold, frozen)</label>
        <label className={base.check}><input type="checkbox" checked={numbers} onChange={event=>setNumbers(event.target.checked)}/>Save numbers as numbers</label>
      </div>
      <div className={base.row}>
        <button type="button" className={'btn btn-primary '+base.button} onClick={()=>void downloadXlsx()}><Download size={17} aria-hidden="true"/>Download Excel (XLSX)</button>
        <button type="button" className={'btn btn-outline '+base.button} onClick={downloadCsv}><Download size={17} aria-hidden="true"/>Download CSV</button>
      </div>
      <p className={base.small}>Merged cells, handwriting, rotated text and tables without clear gaps between columns usually need a few manual fixes here before you download.</p>
    </section>}
  </div>;
}
