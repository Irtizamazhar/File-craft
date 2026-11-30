'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Download,FileArchive} from 'lucide-react';
import {BARCODE_FORMATS,barcodeFileName,barcodeFormat,batchValues,validateBarcode,type BarcodeFormatId} from '@/lib/new-tools/barcode-generator';
import {contrastRatio,darkOnLight,isHexColor} from '@/lib/everyday-tools/qr-payload';
import {beginToolAnalytics} from '@/lib/analytics';
import {canvasToBlob,downloadBlob} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import local from './barcode.module.css';

type JsBarcodeFn=typeof import('jsbarcode').default;
type Options={width:number;height:number;displayValue:boolean;fontSize:number;textMargin:number;margin:number;lineColor:string;background:string};
const DEFAULTS:Options={width:2,height:100,displayValue:true,fontSize:18,textMargin:4,margin:12,lineColor:'#000000',background:'#ffffff'};
const SCALES=[1,2,3,4];
const MAX_BATCH=500;

let library:Promise<JsBarcodeFn>|null=null;
function loadBarcode(){
  library??=import('jsbarcode').then(m=>m.default).catch(error=>{library=null;throw error});
  return library;
}

function render(JsBarcode:JsBarcodeFn,target:SVGSVGElement|HTMLCanvasElement,format:BarcodeFormatId,value:string,o:Options,scale=1){
  JsBarcode(target,value,{
    format,width:o.width*scale,height:o.height*scale,displayValue:o.displayValue,fontSize:o.fontSize*scale,
    textMargin:o.textMargin*scale,margin:o.margin*scale,lineColor:o.lineColor,background:o.background,font:'monospace'
  });
}

function svgText(svg:SVGSVGElement){
  const copy=svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute('xmlns','http://www.w3.org/2000/svg');
  return '<?xml version="1.0" encoding="UTF-8"?>\n'+new XMLSerializer().serializeToString(copy);
}

export default function BarcodeGenerator(){
  const [format,setFormat]=useState<BarcodeFormatId>('CODE128');
  const [value,setValue]=useState('EDITGOO-2026');
  const [options,setOptions]=useState<Options>(DEFAULTS);
  const [scale,setScale]=useState(2);
  const [mode,setMode]=useState<'single'|'batch'>('single');
  const [batchText,setBatchText]=useState('');
  const [renderError,setRenderError]=useState('');
  const [loadError,setLoadError]=useState('');
  const [ready,setReady]=useState(false);
  const [busy,setBusy]=useState('');
  const [message,setMessage]=useState('');
  const svg=useRef<SVGSVGElement>(null);
  const info=barcodeFormat(format)!;
  const check=useMemo(()=>validateBarcode(format,value),[format,value]);
  const colorsValid=isHexColor(options.lineColor)&&isHexColor(options.background);
  const ratio=colorsValid?contrastRatio(options.lineColor,options.background):0;
  const inverted=colorsValid&&!darkOnLight(options.lineColor,options.background);
  const set=<K extends keyof Options>(key:K,v:Options[K])=>{setOptions(o=>({...o,[key]:v}));setMessage('')};

  useEffect(()=>{let live=true;loadBarcode().then(()=>{if(live)setReady(true)},()=>{if(live)setLoadError('The barcode engine could not be loaded. Check your connection and reload the page.')});return ()=>{live=false}},[]);

  useEffect(()=>{
    if(!ready||mode!=='single'||!svg.current||!check.ok)return;
    let live=true;
    loadBarcode().then(JsBarcode=>{
      if(!live||!svg.current)return;
      try{render(JsBarcode,svg.current,format,check.value,options);setRenderError('')}
      catch{setRenderError('This value cannot be encoded in the chosen format.')}
    });
    return ()=>{live=false};
  },[ready,check,format,options,mode]);

  const canDownload=ready&&check.ok&&!renderError&&colorsValid&&mode==='single';
  const baseName=check.ok?barcodeFileName(check.text):'barcode';

  async function downloadSvg(){
    if(!svg.current||!canDownload)return;
    const measure=beginToolAnalytics('barcode-generator');
    downloadBlob(new Blob([svgText(svg.current)],{type:'image/svg+xml'}),baseName+'.svg');
    measure('completed');setMessage('SVG downloaded.');
  }
  async function pngBlob(JsBarcode:JsBarcodeFn,code:string){
    const canvas=document.createElement('canvas');
    render(JsBarcode,canvas,format,code,options,scale);
    return canvasToBlob(canvas,'image/png');
  }
  async function downloadPng(){
    if(!canDownload||!check.ok)return;
    const measure=beginToolAnalytics('barcode-generator');
    try{setBusy('png');downloadBlob(await pngBlob(await loadBarcode(),check.value),baseName+'.png');measure('completed');setMessage(`PNG downloaded at ${scale}× scale.`)}
    catch(error){measure('failed');setMessage('');setRenderError((error as Error).message||'The PNG could not be created.')}
    finally{setBusy('')}
  }

  const batch=useMemo(()=>{
    const {values,skipped}=batchValues(batchText,MAX_BATCH);
    const results=values.map((v,i)=>({line:i+1,input:v,result:validateBarcode(format,v)}));
    return {results,skipped,invalid:results.filter(r=>!r.result.ok)};
  },[batchText,format]);

  async function downloadBatch(kind:'png'|'svg'){
    const good=batch.results.filter(r=>r.result.ok);
    if(!good.length||!colorsValid)return;
    const measure=beginToolAnalytics('barcode-generator');
    setBusy('batch');setMessage('');
    try{
      const [JsBarcode,{default:JSZip}]=await Promise.all([loadBarcode(),import('jszip')]);
      const zip=new JSZip();
      const names=new Set<string>();
      for(const [i,{result}] of good.entries()){
        if(!result.ok)continue;
        let name=barcodeFileName(result.text,i);
        while(names.has(name))name+='-x';
        names.add(name);
        if(kind==='svg'){
          const el=document.createElementNS('http://www.w3.org/2000/svg','svg');
          render(JsBarcode,el,format,result.value,options);
          zip.file(name+'.svg',svgText(el));
        }else zip.file(name+'.png',await pngBlob(JsBarcode,result.value));
        if(i%25===0)await new Promise(r=>setTimeout(r));
      }
      downloadBlob(await zip.generateAsync({type:'blob'}),`barcodes-${kind}.zip`);
      measure('completed');
      setMessage(`${good.length} barcode${good.length===1?'':'s'} saved as ${kind.toUpperCase()} in a ZIP file.`+(batch.invalid.length?` ${batch.invalid.length} invalid line${batch.invalid.length===1?' was':'s were'} skipped.`:''));
    }catch(error){measure('failed');setRenderError('The ZIP file could not be created: '+((error as Error).message||'unknown error'))}
    finally{setBusy('')}
  }

  const colorField=(key:'lineColor'|'background',label:string)=><label className={styles.field}>
    <span>{label}</span>
    <span className={styles.color}><input type="color" value={isHexColor(options[key])?options[key]:'#000000'} onChange={e=>set(key,e.target.value)} aria-label={label+' picker'}/>
      <input className={styles.input} style={{border:0,minHeight:34,padding:'4px 6px'}} value={options[key]} maxLength={7} aria-invalid={!isHexColor(options[key])} aria-label={label+' hex code'} onChange={e=>set(key,e.target.value.trim())}/></span>
  </label>;

  return <div className={styles.splitWide}>
    <div className={styles.panel+' '+styles.stack}>
      <div className={styles.choices} role="group" aria-label="Mode">
        <button type="button" className={styles.choice} aria-pressed={mode==='single'} onClick={()=>{setMode('single');setMessage('')}}>One barcode</button>
        <button type="button" className={styles.choice} aria-pressed={mode==='batch'} onClick={()=>{setMode('batch');setMessage('')}}>Batch (one per line)</button>
      </div>
      <label className={styles.field}>
        <span>Barcode format</span>
        <select className={styles.select} value={format} onChange={e=>{const id=e.target.value as BarcodeFormatId;setFormat(id);if(mode==='single')setValue(barcodeFormat(id)!.example);setMessage('')}}>
          {BARCODE_FORMATS.map(f=><option key={f.id} value={f.id}>{f.label}</option>)}
        </select>
      </label>
      <p className={styles.small}>{info.hint}</p>
      {mode==='single'?<label className={styles.field}>
        <span>Value to encode</span>
        <input className={styles.input+' '+local.mono} value={value} inputMode={info.numeric?'numeric':'text'} autoComplete="off" spellCheck={false} maxLength={120} aria-invalid={!check.ok} aria-describedby="barcode-status"
          onChange={e=>{setValue(e.target.value);setMessage('')}}/>
      </label>:<label className={styles.field}>
        <span>Values, one per line (up to {MAX_BATCH})</span>
        <textarea className={styles.textarea+' '+local.mono} value={batchText} rows={8} spellCheck={false} placeholder={info.example+'\n'+info.example} onChange={e=>{setBatchText(e.target.value);setMessage('')}}/>
      </label>}
      <div className={styles.fields}>
        <label className={styles.field}><span>Bar width: {options.width} px</span><input className={styles.range} type="range" min={1} max={4} step={0.5} value={options.width} onChange={e=>set('width',Number(e.target.value))}/></label>
        <label className={styles.field}><span>Height: {options.height} px</span><input className={styles.range} type="range" min={30} max={200} step={5} value={options.height} onChange={e=>set('height',Number(e.target.value))}/></label>
        <label className={styles.field}><span>Quiet zone: {options.margin} px</span><input className={styles.range} type="range" min={0} max={40} value={options.margin} onChange={e=>set('margin',Number(e.target.value))}/></label>
        <label className={styles.field}><span>Text size: {options.fontSize} px</span><input className={styles.range} type="range" min={10} max={36} value={options.fontSize} disabled={!options.displayValue} onChange={e=>set('fontSize',Number(e.target.value))}/></label>
        <label className={styles.field}><span>Text gap: {options.textMargin} px</span><input className={styles.range} type="range" min={0} max={20} value={options.textMargin} disabled={!options.displayValue} onChange={e=>set('textMargin',Number(e.target.value))}/></label>
        <label className={styles.field}><span>PNG scale</span>
          <select className={styles.select} value={scale} onChange={e=>setScale(Number(e.target.value))}>{SCALES.map(s=><option key={s} value={s}>{s}× {s===1?'(screen)':s>=3?'(print)':''}</option>)}</select></label>
        {colorField('lineColor','Bar colour')}
        {colorField('background','Background')}
      </div>
      <label className={styles.check}><input type="checkbox" checked={options.displayValue} onChange={e=>set('displayValue',e.target.checked)}/>Show the human-readable text under the bars</label>
      {!colorsValid&&<p className={styles.error}>Enter colours as six-digit hex codes, for example #000000.</p>}
      {colorsValid&&inverted&&<p className={styles.notice}>The bars are lighter than the background. Many scanners cannot read inverted barcodes, so use dark bars on a light background.</p>}
      {colorsValid&&!inverted&&ratio<4.5&&<p className={styles.notice}>Low contrast ({ratio.toFixed(1)}:1). Scanners need strong contrast: black bars on white are the safest choice.</p>}
      {options.margin<10&&<p className={styles.small}>Tip: scanners need a clear quiet zone around the bars. Keep the margin at least 10 px (about ten bar widths) for printed labels.</p>}
    </div>

    <div className={styles.panel+' '+styles.stack}>
      <h2 className={styles.heading}>{mode==='single'?'Your barcode':'Batch'}</h2>
      {loadError&&<p className={styles.error} role="alert">{loadError}</p>}
      {mode==='single'&&<>
        <div className={local.preview} data-testid="barcode-preview" hidden={!check.ok||!!renderError}>
          <svg ref={svg} role="img" aria-label={check.ok?`${info.label} barcode for ${check.text}`:'Barcode preview'}/>
        </div>
        <div id="barcode-status" aria-live="polite">
          {!check.ok?<p className={styles.error} role="alert">{check.error}</p>
            :renderError?<p className={styles.error} role="alert">{renderError}</p>
            :!ready?<p className={styles.info}>Loading the barcode engine…</p>
            :<div className={styles.stack} style={{gap:8}}>
              <p className={styles.success}>Ready: {info.label} encoding <span className={local.mono}>{check.text}</span>.</p>
              {check.checkDigit&&<p className={local.check+' '+styles.small}>Check digit: <strong>{check.checkDigit.digit}</strong> {check.checkDigit.added?'(calculated and added)':'(verified)'}</p>}
              {check.note&&<p className={styles.small}>{check.note}</p>}
            </div>}
        </div>
        <div className={styles.row}>
          <button type="button" className={'btn btn-primary '+styles.button} disabled={!canDownload} onClick={()=>void downloadSvg()}><Download size={17} aria-hidden="true"/>Download SVG</button>
          <button type="button" className={'btn btn-outline '+styles.button} disabled={!canDownload||!!busy} onClick={()=>void downloadPng()}><Download size={17} aria-hidden="true"/>{busy==='png'?'Creating PNG…':'Download PNG'}</button>
        </div>
      </>}
      {mode==='batch'&&<>
        <p className={styles.muted}>{batch.results.length?`${batch.results.length-batch.invalid.length} valid of ${batch.results.length} value${batch.results.length===1?'':'s'}.`:'Enter one value per line to create many barcodes at once.'}</p>
        {batch.skipped>0&&<p className={styles.notice}>Only the first {MAX_BATCH} lines are used; {batch.skipped} more were ignored.</p>}
        {batch.invalid.length>0&&<><p className={styles.error} role="alert">{batch.invalid.length} line{batch.invalid.length===1?' has':'s have'} a problem and will be skipped:</p>
          <ul className={local.batchList}>{batch.invalid.slice(0,50).map(r=><li key={r.line}>Line {r.line} ({r.input.slice(0,40)}): {!r.result.ok&&r.result.error}</li>)}</ul></>}
        <div className={styles.row}>
          <button type="button" className={'btn btn-primary '+styles.button} disabled={!ready||!colorsValid||!!busy||batch.invalid.length===batch.results.length} onClick={()=>void downloadBatch('png')}><FileArchive size={17} aria-hidden="true"/>{busy==='batch'?'Creating ZIP…':'Download PNGs (ZIP)'}</button>
          <button type="button" className={'btn btn-outline '+styles.button} disabled={!ready||!colorsValid||!!busy||batch.invalid.length===batch.results.length} onClick={()=>void downloadBatch('svg')}><FileArchive size={17} aria-hidden="true"/>Download SVGs (ZIP)</button>
        </div>
      </>}
      {message&&<p className={styles.success} role="status">{message}</p>}
      <p className={styles.disclaimer}>Retail codes (EAN, UPC) only work in shops when the number is registered to your company with GS1. Always test a printed sample with a scanner before printing in bulk.</p>
    </div>
  </div>;
}
