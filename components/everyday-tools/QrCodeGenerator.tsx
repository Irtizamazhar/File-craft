'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Download,ImagePlus,X} from 'lucide-react';
import {buildPayload,contrastRatio,darkOnLight,isHexColor,type QrFields,type QrType} from '@/lib/everyday-tools/qr-payload';
import {readHeader,sniffImage} from '@/lib/everyday-tools/image-files';
import {canvasToBlob,createCanvas,decodeImage,downloadBlob} from './client-utils';
import {drawQr,qrSvg,type Design,type Logo,type Matrix} from './qr-render';
import styles from './tools.module.css';

type Level='L'|'M'|'Q'|'H';
type Field={key:string;label:string;kind?:'text'|'textarea'|'select'|'checkbox'|'password';placeholder?:string;options?:[string,string][];inputMode?:'url'|'tel'|'email'|'decimal';autoComplete?:string};

const TYPES:{id:QrType;label:string;fields:Field[]}[]=[
  {id:'url',label:'URL',fields:[{key:'url',label:'Web address',placeholder:'https://example.com',inputMode:'url',autoComplete:'url'}]},
  {id:'text',label:'Text',fields:[{key:'text',label:'Text',kind:'textarea',placeholder:'Any text, up to 2,000 characters'}]},
  {id:'phone',label:'Phone',fields:[{key:'phone',label:'Phone number',placeholder:'+1 202 555 0123',inputMode:'tel',autoComplete:'tel'}]},
  {id:'email',label:'Email',fields:[{key:'email',label:'Email address',placeholder:'name@example.com',inputMode:'email',autoComplete:'email'},{key:'subject',label:'Subject (optional)'},{key:'body',label:'Message (optional)',kind:'textarea'}]},
  {id:'wifi',label:'Wi-Fi',fields:[{key:'ssid',label:'Network name (SSID)',autoComplete:'off'},{key:'security',label:'Security',kind:'select',options:[['WPA','WPA / WPA2 / WPA3'],['WEP','WEP'],['nopass','None (open network)']]},{key:'password',label:'Password',kind:'password'},{key:'hidden',label:'This is a hidden network',kind:'checkbox'}]},
  {id:'vcard',label:'vCard',fields:[{key:'firstName',label:'First name',autoComplete:'given-name'},{key:'lastName',label:'Last name',autoComplete:'family-name'},{key:'organization',label:'Organization',autoComplete:'organization'},{key:'title',label:'Job title',autoComplete:'organization-title'},{key:'phone',label:'Phone',inputMode:'tel',autoComplete:'tel'},{key:'email',label:'Email',inputMode:'email',autoComplete:'email'},{key:'website',label:'Website',inputMode:'url',autoComplete:'url'},{key:'street',label:'Street address',autoComplete:'street-address'},{key:'city',label:'City',autoComplete:'address-level2'},{key:'region',label:'State or region',autoComplete:'address-level1'},{key:'postcode',label:'Postal code',autoComplete:'postal-code'},{key:'country',label:'Country',autoComplete:'country-name'},{key:'note',label:'Note',kind:'textarea'}]},
  {id:'sms',label:'SMS',fields:[{key:'phone',label:'Phone number',placeholder:'+1 202 555 0123',inputMode:'tel'},{key:'message',label:'Message (optional)',kind:'textarea'}]},
  {id:'whatsapp',label:'WhatsApp',fields:[{key:'phone',label:'WhatsApp number with country code',placeholder:'+1 202 555 0123',inputMode:'tel'},{key:'message',label:'Pre-filled message (optional)',kind:'textarea'}]},
  {id:'location',label:'Location',fields:[{key:'latitude',label:'Latitude',placeholder:'51.5007',inputMode:'decimal'},{key:'longitude',label:'Longitude',placeholder:'-0.1246',inputMode:'decimal'},{key:'format',label:'Opens as',kind:'select',options:[['maps','Google Maps link (works on all phones)'],['geo','geo: location (map app on Android)']]}]}
];
const SIZES=[128,256,512,1024];
const LEVELS:[Level,string][]=[['L','Low (7%)'],['M','Medium (15%)'],['Q','Quartile (25%)'],['H','High (30%)']];
const DEFAULTS:Partial<Record<QrType,QrFields>>={wifi:{security:'WPA'},location:{format:'maps'}};
const NO_FIELDS:QrFields={};

type Result={state:'empty'}|{state:'error';message:string}|{state:'ready';payload:string;version:number;check:'ok'|'small'|'fail';modules:number};
/** A result is only shown, and downloads only enabled, for the exact inputs it was drawn from. */
type Status=Result&{inputs:unknown};

function sameBytes(a:ArrayLike<number>,b:ArrayLike<number>){if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true}

export default function QrCodeGenerator(){
  const [type,setType]=useState<QrType>('url');
  const [fields,setFields]=useState<Partial<Record<QrType,QrFields>>>(DEFAULTS);
  const [fg,setFg]=useState('#000000');
  const [bg,setBg]=useState('#ffffff');
  const [size,setSize]=useState(512);
  const [margin,setMargin]=useState(4);
  const [level,setLevel]=useState<Level>('M');
  const [logo,setLogo]=useState<(Logo&{name:string})|null>(null);
  const [logoError,setLogoError]=useState('');
  const [levelNote,setLevelNote]=useState('');
  const [status,setStatus]=useState<Status>({state:'empty',inputs:null});
  const [downloadError,setDownloadError]=useState('');
  const canvas=useRef<HTMLCanvasElement>(null);
  const matrixRef=useRef<{matrix:Matrix;design:Design}|null>(null);
  const logoInput=useRef<HTMLInputElement>(null);
  const current=fields[type]??NO_FIELDS;
  const definition=TYPES.find(t=>t.id===type)!;
  const inverted=!darkOnLight(fg,bg);
  const inputs=useMemo(()=>({type,current,fg,bg,size,margin,level,logo}),[type,current,fg,bg,size,margin,level,logo]);
  const fresh=status.inputs===inputs;

  useEffect(()=>{
    let cancelled=false;
    const {type,current,fg,bg,size,margin,level,logo}=inputs;
    const finish=(result:Result)=>{if(!cancelled)setStatus({...result,inputs})};
    const timer=setTimeout(async()=>{
      const payload=buildPayload(type,current);
      const hasInput=Object.entries(current).some(([key,value])=>!['security','format','hidden'].includes(key)&&value.trim());
      if(!payload.ok){matrixRef.current=null;finish(hasInput?{state:'error',message:payload.error}:{state:'empty'});return}
      const contrast=contrastRatio(fg,bg);
      if(contrast<3){matrixRef.current=null;finish({state:'error',message:`The colours are too similar to scan reliably (contrast ${contrast.toFixed(1)}:1). Choose a darker foreground or a lighter background.`});return}
      try{
        const [{create},{default:jsQR}]=await Promise.all([import('qrcode'),import('jsqr')]);
        if(cancelled)return;
        const code=create(payload.data,{errorCorrectionLevel:level});
        const matrix:Matrix=code.modules;
        const design:Design={pixels:size,margin,fg,bg,logo};
        const target=canvas.current;
        if(!target)return;
        target.width=size;target.height=size;
        drawQr(target.getContext('2d')!,matrix,design);
        matrixRef.current={matrix,design};
        // Scan the output with an independent decoder before offering downloads.
        const bytes=new TextEncoder().encode(payload.data);
        const scans=(source:HTMLCanvasElement,pixels:number,quiet:number)=>{
          const padded=Math.round(pixels+quiet*2);
          const {canvas:test,context}=createCanvas(padded,padded);
          context.fillStyle=bg;context.fillRect(0,0,padded,padded);
          context.drawImage(source,Math.round(quiet),Math.round(quiet),pixels,pixels);
          const image=context.getImageData(0,0,padded,padded);
          const found=jsQR(image.data,padded,padded,{inversionAttempts:'attemptBoth'});
          return !!found&&(sameBytes(found.binaryData,bytes)||found.data===payload.data);
        };
        const unit=size/(matrix.size+margin*2);
        let check:'ok'|'small'|'fail'=scans(target,size,Math.max(0,4-margin)*unit)?'ok':'fail';
        if(check==='fail'){
          const bigMargin=Math.max(margin,4),bigPixels=(matrix.size+bigMargin*2)*8;
          const {canvas:big,context}=createCanvas(bigPixels,bigPixels);
          drawQr(context,matrix,{...design,pixels:bigPixels,margin:bigMargin});
          if(scans(big,bigPixels,0))check='small';
        }
        finish({state:'ready',payload:payload.data,version:code.version,check,modules:matrix.size});
      }catch(error){
        matrixRef.current=null;
        const message=(error as Error).message||'';
        finish({state:'error',message:/too big|amount of data/i.test(message)?'There is too much content for a QR code at this error correction level. Shorten the content or choose a lower error correction level.':'The QR code could not be created. '+message});
      }
    },150);
    return ()=>{cancelled=true;clearTimeout(timer)};
  },[inputs]);

  function setField(key:string,value:string){setFields(all=>({...all,[type]:{...(all[type]??{}),[key]:value}}))}

  async function chooseLogo(file:File|undefined){
    setLogoError('');
    if(!file)return;
    try{
      if(file.size>5*1024*1024)throw Error('Choose a logo up to 5 MB.');
      const kind=sniffImage(await readHeader(file));
      if(kind!=='png'&&kind!=='jpeg'&&kind!=='webp')throw Error('Choose a PNG, JPG or WebP image for the logo.');
      const decoded=await decodeImage(file);
      try{
        const scale=Math.min(1,512/Math.max(decoded.width,decoded.height));
        const w=Math.max(1,Math.round(decoded.width*scale)),h=Math.max(1,Math.round(decoded.height*scale));
        const {canvas:image,context}=createCanvas(w,h);
        context.imageSmoothingQuality='high';
        context.drawImage(decoded.source,0,0,w,h);
        setLogo({image,width:w,height:h,dataUrl:image.toDataURL('image/png'),name:file.name});
        if(level==='L'||level==='M'){setLevel('H');setLevelNote('Error correction is now High (H), so the code still scans with part of it covered by the logo.')}
      }finally{decoded.close()}
    }catch(error){setLogoError((error as Error).message)}
  }

  async function download(format:'png'|'jpg'|'svg'){
    setDownloadError('');
    const latest=matrixRef.current;
    if(!latest||!canvas.current||!fresh||status.state!=='ready'||status.check==='fail')return;
    const name=`qr-code-${type}-${size}px.${format}`;
    try{
      if(format==='svg')downloadBlob(new Blob([qrSvg(latest.matrix,latest.design)],{type:'image/svg+xml'}),name);
      else downloadBlob(await canvasToBlob(canvas.current,format==='png'?'image/png':'image/jpeg',format==='jpg'?0.95:undefined),name);
    }catch(error){setDownloadError((error as Error).message)}
  }

  const ready=fresh&&status.state==='ready'&&status.check!=='fail';
  return <div className={styles.splitWide}>
    <div className={styles.panel+' '+styles.stack}>
      <div className={styles.field}>
        <span className={styles.label} id="qr-type">Content type</span>
        <div className={styles.choices} role="group" aria-labelledby="qr-type">
          {TYPES.map(t=><button type="button" key={t.id} className={styles.choice} aria-pressed={type===t.id} onClick={()=>setType(t.id)}>{t.label}</button>)}
        </div>
      </div>
      <div className={styles.fields}>
        {definition.fields.map(field=>{
          const id=`qr-${type}-${field.key}`;
          const value=current[field.key]??'';
          if(field.kind==='checkbox')return <label key={id} className={styles.check} style={{gridColumn:'1/-1'}}><input type="checkbox" checked={value==='true'} onChange={event=>setField(field.key,event.target.checked?'true':'')}/>{field.label}</label>;
          if(field.key==='password'&&current.security==='nopass')return null;
          return <label key={id} className={styles.field} style={field.kind==='textarea'?{gridColumn:'1/-1'}:undefined}>
            <span>{field.label}</span>
            {field.kind==='textarea'?<textarea className={styles.textarea} value={value} placeholder={field.placeholder} maxLength={2000} onChange={event=>setField(field.key,event.target.value)}/>
              :field.kind==='select'?<select className={styles.select} value={value||field.options![0][0]} onChange={event=>setField(field.key,event.target.value)}>{field.options!.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>
              :<input className={styles.input} type="text" value={value} placeholder={field.placeholder} inputMode={field.inputMode} autoComplete={field.autoComplete??'off'} spellCheck={false} maxLength={2000} onChange={event=>setField(field.key,event.target.value)}/>}
          </label>;
        })}
      </div>

      <h2 className={styles.heading}>Design</h2>
      <div className={styles.fields}>
        <label className={styles.field}><span>Foreground colour</span><span className={styles.color}><input type="color" value={fg} onChange={event=>isHexColor(event.target.value)&&setFg(event.target.value)}/><code>{fg.toUpperCase()}</code></span></label>
        <label className={styles.field}><span>Background colour</span><span className={styles.color}><input type="color" value={bg} onChange={event=>isHexColor(event.target.value)&&setBg(event.target.value)}/><code>{bg.toUpperCase()}</code></span></label>
        <label className={styles.field}><span>Margin (modules)</span><select className={styles.select} value={margin} onChange={event=>setMargin(Number(event.target.value))}>{Array.from({length:11},(_,i)=><option key={i} value={i}>{i}{i===4?' (recommended)':''}</option>)}</select></label>
        <label className={styles.field}><span>Error correction</span><select className={styles.select} value={level} onChange={event=>{setLevel(event.target.value as Level);setLevelNote('')}}>{LEVELS.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
      </div>
      <div className={styles.field}>
        <span className={styles.label} id="qr-size">Size</span>
        <div className={styles.choices} role="group" aria-labelledby="qr-size">{SIZES.map(s=><button type="button" key={s} className={styles.choice} aria-pressed={size===s} onClick={()=>setSize(s)}>{s} px</button>)}</div>
      </div>
      <div className={styles.field}>
        <span className={styles.label}>Centre logo (optional)</span>
        <div className={styles.row}>
          <button type="button" className={'btn btn-outline '+styles.buttonSmall} onClick={()=>logoInput.current?.click()}><ImagePlus size={16} aria-hidden="true"/>{logo?'Change logo':'Upload logo'}</button>
          {logo&&<><span className={styles.small} style={{overflowWrap:'anywhere'}}>{logo.name}</span><button type="button" className={styles.linkButton} onClick={()=>{setLogo(null);setLevelNote('')}}><X size={15} aria-hidden="true"/> Remove logo</button></>}
          <input ref={logoInput} type="file" accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp" hidden aria-label="Upload a logo" onChange={event=>{void chooseLogo(event.target.files?.[0]);event.target.value=''}}/>
        </div>
        <p className={styles.small}>PNG, JPG or WebP up to 5 MB.</p>
        {logoError&&<p className={styles.error} role="alert">{logoError}</p>}
        {levelNote&&<p className={styles.info}>{levelNote}</p>}
      </div>
    </div>

    <div className={styles.panel+' '+styles.stack}>
      <h2 className={styles.heading}>Preview</h2>
      <div className={styles.qrPreview}>
        <canvas ref={canvas} role="img" aria-label={status.state==='ready'?'QR code preview':'QR code preview, empty'} style={{visibility:status.state==='ready'?'visible':'hidden'}} data-testid="qr-canvas"/>
      </div>
      <div aria-live="polite" className={styles.stack} style={{gap:10}}>
        {(fresh||status.inputs===null)&&status.state==='empty'&&<p className={styles.muted}>Enter your content to create a QR code.</p>}
        {!fresh&&status.inputs!==null&&<p className={styles.muted}>Updating the preview…</p>}
        {fresh&&status.state==='error'&&<p className={styles.error}>{status.message}</p>}
        {fresh&&status.state==='ready'&&status.check==='ok'&&<p className={styles.success} data-testid="qr-verified">Checked: this QR code scans and contains exactly your content.</p>}
        {fresh&&status.state==='ready'&&status.check==='small'&&<p className={styles.notice}>The design scans, but at {size} px each module is very small. Choose a larger size for printing or sharing.</p>}
        {fresh&&status.state==='ready'&&status.check==='fail'&&<p className={styles.error}>This design did not scan in our check, so downloads are turned off. Try a higher error correction level, removing the logo, a larger margin or more contrast.</p>}
        {fresh&&status.state==='ready'&&inverted&&<p className={styles.notice}>Light codes on a dark background cannot be read by some older scanner apps. Dark on light is the safest choice.</p>}
        {fresh&&status.state==='ready'&&margin<4&&<p className={styles.info}>Leave empty space around the code when you place it: scanners need a quiet zone, ideally 4 modules wide.</p>}
      </div>
      <div className={styles.row}>
        <button type="button" className={'btn btn-primary '+styles.button} disabled={!ready} onClick={()=>void download('png')}><Download size={17} aria-hidden="true"/>PNG</button>
        <button type="button" className={'btn btn-outline '+styles.button} disabled={!ready} onClick={()=>void download('svg')}><Download size={17} aria-hidden="true"/>SVG</button>
        <button type="button" className={'btn btn-outline '+styles.button} disabled={!ready} onClick={()=>void download('jpg')}><Download size={17} aria-hidden="true"/>JPG</button>
      </div>
      {downloadError&&<p className={styles.error} role="alert">{downloadError}</p>}
    </div>
  </div>;
}
