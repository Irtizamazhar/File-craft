'use client';
/* eslint-disable @next/next/no-img-element -- the preview shows a local blob: URL, which next/image cannot optimise. */
import {useDeferredValue,useMemo,useState} from 'react';
import {ArrowDownUp,Copy,Download,Eraser,FileDown} from 'lucide-react';
import {MAX_FILE_BYTES,MAX_TEXT_CHARS,bytesToBase64,decodeBase64,decodeToText,detectFileKind,encodeText,formatSize,type FileKind} from '@/lib/new-tools/base64-encoder-decoder';
import {beginToolAnalytics} from '@/lib/analytics';
import FileDrop from '@/components/everyday-tools/FileDrop';
import {downloadBlob,useCopy,useObjectUrls} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import own from './base64.module.css';

const PREVIEW_CHARS=20_000;

function TextMode(){
  const [encode,setEncode]=useState(true);
  const [input,setInput]=useState('');
  const [urlSafe,setUrlSafe]=useState(false);
  const [padding,setPadding]=useState(true);
  const [wrap,setWrap]=useState(false);
  const deferred=useDeferredValue(input);
  const {label,copy}=useCopy('Copy result');
  const result=useMemo(()=>{
    if(!deferred)return {ok:true as const,text:''};
    if(encode)return {ok:true as const,text:encodeText(deferred,{urlSafe,padding,wrap})};
    const decoded=decodeToText(deferred);
    return decoded.ok?{ok:true as const,text:decoded.text}:decoded;
  },[deferred,encode,urlSafe,padding,wrap]);
  const output=result.ok?result.text:'';
  function swap(){if(result.ok&&output)setInput(output);setEncode(!encode)}
  function save(){
    const done=beginToolAnalytics('base64-encoder-decoder');
    downloadBlob(new Blob([output],{type:'text/plain;charset=utf-8'}),encode?'base64.txt':'decoded.txt');
    done('completed');
  }
  return <div className={styles.stack}>
    <div className={styles.choices} role="group" aria-label="Text direction">
      <button type="button" className={styles.choice} aria-pressed={encode} onClick={()=>setEncode(true)}>Encode text</button>
      <button type="button" className={styles.choice} aria-pressed={!encode} onClick={()=>setEncode(false)}>Decode Base64</button>
    </div>
    <div className={styles.split}>
      <div className={styles.panel+' '+styles.stack}>
        <label className={styles.field}><span>{encode?'Text to encode':'Base64 to decode'}</span>
          <textarea className={styles.textarea+' '+own.box+(encode?'':' '+own.mono)} value={input} maxLength={MAX_TEXT_CHARS} spellCheck={encode} aria-invalid={!result.ok}
            placeholder={encode?'Type or paste text. Accents and emoji are encoded as UTF-8.':'Paste Base64, URL-safe Base64 or a data: URI'} onChange={event=>setInput(event.target.value)}/>
        </label>
        <div className={styles.row}>
          <button type="button" className={'btn btn-outline '+styles.button} onClick={swap}><ArrowDownUp size={17} aria-hidden="true"/>Swap</button>
          <button type="button" className={'btn btn-outline '+styles.button} disabled={!input} onClick={()=>setInput('')}><Eraser size={17} aria-hidden="true"/>Clear</button>
        </div>
        {encode&&<div className={styles.stack}>
          <label className={styles.check}><input type="checkbox" checked={urlSafe} onChange={event=>setUrlSafe(event.target.checked)}/>URL-safe alphabet (- and _ instead of + and /)</label>
          <label className={styles.check}><input type="checkbox" checked={padding} onChange={event=>setPadding(event.target.checked)}/>Add = padding at the end</label>
          <label className={styles.check}><input type="checkbox" checked={wrap} onChange={event=>setWrap(event.target.checked)}/>Wrap lines at 76 characters (MIME)</label>
        </div>}
        {!encode&&<p className={styles.small}>Spaces and line breaks are ignored, missing padding is added and URL-safe Base64 is accepted.</p>}
      </div>
      <div className={styles.panel+' '+styles.stack}>
        <div className={styles.field}>
          <span id="b64-text-output">{encode?'Base64':'Decoded text'}</span>
          {result.ok
            ?<textarea className={styles.textarea+' '+own.box+(encode?' '+own.mono:'')} value={output} readOnly aria-labelledby="b64-text-output" data-testid="b64-output" placeholder="The result appears here as you type."/>
            :<p className={styles.error} role="alert" data-testid="b64-error">{result.error}</p>}
        </div>
        {result.ok&&output&&<p className={styles.small} aria-live="polite">{output.length.toLocaleString('en-US')} characters</p>}
        <div className={styles.row}>
          <button type="button" className={'btn btn-primary '+styles.button} disabled={!output} onClick={()=>void copy(output)}><Copy size={17} aria-hidden="true"/>{label}</button>
          <button type="button" className={'btn btn-outline '+styles.button} disabled={!output} onClick={save}><Download size={17} aria-hidden="true"/>Download .txt</button>
        </div>
      </div>
    </div>
  </div>;
}

function FileToBase64(){
  const [file,setFile]=useState<File|null>(null);
  const [base64,setBase64]=useState('');
  const [dataUri,setDataUri]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const {label,copy}=useCopy('Copy Base64');
  const mime=file?.type&&/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i.test(file.type)?file.type:'application/octet-stream';
  const output=base64?(dataUri?`data:${mime};base64,`:'')+base64:'';

  async function choose(files:File[]){
    const next=files[0];
    setError('');setBase64('');setFile(null);
    if(!next)return;
    if(next.size>MAX_FILE_BYTES){setError(`“${next.name}” is ${formatSize(next.size)}. Files up to ${formatSize(MAX_FILE_BYTES)} can be encoded here.`);return}
    if(next.size===0){setError(`“${next.name}” is empty.`);return}
    const done=beginToolAnalytics('base64-encoder-decoder');
    setBusy(true);
    try{
      const bytes=new Uint8Array(await next.arrayBuffer());
      setBase64(bytesToBase64(bytes));setFile(next);done('completed');
    }catch{done('failed');setError('This file could not be read. It may have been moved or your browser blocked access.')}
    finally{setBusy(false)}
  }
  return <section className={styles.panel+' '+styles.stack} aria-labelledby="b64-file-encode">
    <h2 className={styles.heading} id="b64-file-encode">File to Base64</h2>
    <FileDrop accept="" disabled={busy} title="Choose a file to encode" hint={`Any file type up to ${formatSize(MAX_FILE_BYTES)}. It is read on your device and not uploaded.`}
      button="Choose file" onFiles={files=>void choose(files)} inputLabel="File to encode as Base64"/>
    {busy&&<p className={styles.info} role="status">Reading the file…</p>}
    {error&&<p className={styles.error} role="alert">{error}</p>}
    {file&&base64&&<>
      <p className={styles.success} role="status">Encoded “{file.name}” ({formatSize(file.size)}) to {output.length.toLocaleString('en-US')} Base64 characters.</p>
      <label className={styles.check}><input type="checkbox" checked={dataUri} onChange={event=>setDataUri(event.target.checked)}/>Output as a data URI (data:{mime};base64,…)</label>
      <label className={styles.field}><span>Base64{output.length>PREVIEW_CHARS?` (first ${PREVIEW_CHARS.toLocaleString('en-US')} characters shown; copy or download for all of it)`:''}</span>
        <textarea className={styles.textarea+' '+own.box+' '+own.mono} readOnly value={output.length>PREVIEW_CHARS?output.slice(0,PREVIEW_CHARS)+'…':output} data-testid="b64-file-output"/>
      </label>
      <div className={styles.row}>
        <button type="button" className={'btn btn-primary '+styles.button} onClick={()=>void copy(output)}><Copy size={17} aria-hidden="true"/>{label}</button>
        <button type="button" className={'btn btn-outline '+styles.button} onClick={()=>downloadBlob(new Blob([output],{type:'text/plain'}),file.name.replace(/[^\w.-]+/g,'_')+'.base64.txt')}><Download size={17} aria-hidden="true"/>Download .txt</button>
      </div>
    </>}
  </section>;
}

function Base64ToFile(){
  const [input,setInput]=useState('');
  const [result,setResult]=useState<{bytes:Uint8Array;kind:FileKind;preview:string|null}|null>(null);
  const [name,setName]=useState('decoded');
  const [error,setError]=useState('');
  const urls=useObjectUrls();

  function decode(){
    setError('');
    if(result?.preview)urls.revoke(result.preview);
    setResult(null);
    const done=beginToolAnalytics('base64-encoder-decoder');
    const decoded=decodeBase64(input);
    if(!decoded.ok){done('failed');setError(decoded.error);return}
    if(!decoded.bytes.length){done('failed');setError('The Base64 decodes to an empty file.');return}
    const kind=detectFileKind(decoded.bytes,decoded.mime);
    // Only raster images whose bytes match their format are previewed, inside <img>. HTML and SVG are never displayed.
    const preview=kind.image?urls.create(new Blob([decoded.bytes as BlobPart],{type:kind.mime})):null;
    setResult({bytes:decoded.bytes,kind,preview});
    done('completed');
  }
  const safeName=(name.trim().replace(/[\\/:*?"<>|\u0000-\u001f]+/g,'_').replace(/^\.+/,'')||'decoded').slice(0,120);
  return <section className={styles.panel+' '+styles.stack} aria-labelledby="b64-file-decode">
    <h2 className={styles.heading} id="b64-file-decode">Base64 to file</h2>
    <label className={styles.field}><span>Base64 or data URI</span>
      <textarea className={styles.textarea+' '+own.mono} value={input} maxLength={MAX_TEXT_CHARS} spellCheck={false} placeholder="data:image/png;base64,iVBORw0KGgo… or plain Base64"
        onChange={event=>{setInput(event.target.value);setError('')}}/>
    </label>
    <div className={styles.row}>
      <button type="button" className={'btn btn-primary '+styles.button} disabled={!input.trim()} onClick={decode}><FileDown size={17} aria-hidden="true"/>Decode to file</button>
      <button type="button" className={'btn btn-outline '+styles.button} disabled={!input} onClick={()=>{setInput('');setResult(null);setError('')}}><Eraser size={17} aria-hidden="true"/>Clear</button>
    </div>
    {error&&<p className={styles.error} role="alert" data-testid="b64-file-error">{error}</p>}
    {result&&<div className={styles.stack} data-testid="b64-file-result">
      <p className={styles.success} role="status">Decoded {formatSize(result.bytes.length)} · detected type: {result.kind.label}</p>
      {result.preview&&<img className={styles.preview} src={result.preview} alt="Preview of the decoded image"/>}
      <label className={styles.field}><span>File name</span>
        <div className={styles.inline}><input className={styles.input} value={name} maxLength={120} onChange={event=>setName(event.target.value)}/><span className={styles.unit}>.{result.kind.extension}</span></div>
      </label>
      <div className={styles.row}>
        <button type="button" className={'btn btn-primary '+styles.button} onClick={()=>downloadBlob(new Blob([result.bytes as BlobPart],{type:'application/octet-stream'}),safeName+'.'+result.kind.extension)}><Download size={17} aria-hidden="true"/>Download file</button>
      </div>
    </div>}
  </section>;
}

export default function Base64Tool(){
  const [mode,setMode]=useState<'text'|'file'>('text');
  return <div className={styles.stack}>
    <div className={styles.choices} role="group" aria-label="What to convert">
      <button type="button" className={styles.choice} aria-pressed={mode==='text'} onClick={()=>setMode('text')}>Text</button>
      <button type="button" className={styles.choice} aria-pressed={mode==='file'} onClick={()=>setMode('file')}>File</button>
    </div>
    {mode==='text'?<TextMode/>:<div className={styles.split}><FileToBase64/><Base64ToFile/></div>}
  </div>;
}

