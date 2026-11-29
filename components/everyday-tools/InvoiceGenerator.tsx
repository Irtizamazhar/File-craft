'use client';
/* eslint-disable @next/next/no-img-element -- the logo preview is a local data URL, which next/image cannot optimise. */
import {useEffect,useMemo,useRef,useState} from 'react';
import {Download,ImagePlus,Plus,Printer,Trash2,X} from 'lucide-react';
import {CURRENCIES,addDays,computeTotals,formatMinor,unsupportedPdfCharacters,type LineItem} from '@/lib/everyday-tools/invoice';
import {readHeader,sniffImage} from '@/lib/everyday-tools/image-files';
import {beginToolAnalytics} from '@/lib/analytics';
import {createCanvas,decodeImage,downloadBlob} from './client-utils';
import {buildInvoicePdf,formatDate,type InvoiceData,type Template} from './invoice-pdf';
import styles from './tools.module.css';

const TEMPLATES:[Template,string][]=[['classic','Classic'],['modern','Modern'],['minimal','Minimal']];
const ACCENTS=['#d52e43','#1d4ed8','#0f766e','#7c3aed','#111827'];
const esc=(text:string)=>text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

export default function InvoiceGenerator(){
  const [business,setBusiness]=useState({name:'',address:'',email:'',phone:'',taxId:''});
  const [client,setClient]=useState({name:'',address:'',email:''});
  const [number,setNumber]=useState('INV-0001');
  const [date,setDate]=useState('');
  const [due,setDue]=useState('');
  const [currencyCode,setCurrencyCode]=useState('USD');
  const [items,setItems]=useState<LineItem[]>([{description:'',quantity:'1',price:''}]);
  const [discountType,setDiscountType]=useState<'percent'|'amount'>('percent');
  const [discount,setDiscount]=useState('');
  const [taxRate,setTaxRate]=useState('');
  const [shipping,setShipping]=useState('');
  const [notes,setNotes]=useState('Thank you for your business.');
  const [payment,setPayment]=useState('');
  const [template,setTemplate]=useState<Template>('classic');
  const [accent,setAccent]=useState(ACCENTS[0]);
  const [logo,setLogo]=useState<string|null>(null);
  const [problem,setProblem]=useState('');
  const [busy,setBusy]=useState(false);
  const preview=useRef<HTMLDivElement>(null);
  const frame=useRef<HTMLDivElement>(null);
  const logoInput=useRef<HTMLInputElement>(null);
  const [zoom,setZoom]=useState(1);

  // Dates come from the visitor's calendar after hydration.
  useEffect(()=>{const now=new Date();const today=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;setDate(today);setDue(addDays(today,14))},[]);
  useEffect(()=>{
    const element=frame.current;if(!element)return;
    const observer=new ResizeObserver(()=>setZoom(Math.min(1,element.clientWidth/794)));
    observer.observe(element);return ()=>observer.disconnect();
  },[]);

  const currency=CURRENCIES.find(c=>c.code===currencyCode)!;
  const totals=useMemo(()=>computeTotals(items,{discountType,discount,taxRate,shipping},currency.decimals),[items,discountType,discount,taxRate,shipping,currency.decimals]);
  const money=(minor:number)=>currency.symbol+(currency.symbol.length>1&&!currency.symbol.endsWith('$')?' ':'')+formatMinor(minor,currency.decimals);
  const discountLabel=discountType==='percent'?`Discount (${discount||0}%)`:'Discount';
  const dateError=date&&due&&due<date?'The due date is before the invoice date.':'';

  function setItem(index:number,patch:Partial<LineItem>){setItems(list=>list.map((item,i)=>i===index?{...item,...patch}:item))}

  async function chooseLogo(file:File|undefined){
    setProblem('');
    if(!file)return;
    try{
      if(file.size>3*1024*1024)throw Error('Choose a logo up to 3 MB.');
      const kind=sniffImage(await readHeader(file));
      if(kind!=='png'&&kind!=='jpeg'&&kind!=='webp')throw Error('Choose a PNG, JPG or WebP logo.');
      const image=await decodeImage(file);
      const scale=Math.min(1,400/Math.max(image.width,image.height));
      const {canvas,context}=createCanvas(Math.max(1,Math.round(image.width*scale)),Math.max(1,Math.round(image.height*scale)));
      context.drawImage(image.source,0,0,canvas.width,canvas.height);image.close();
      setLogo(canvas.toDataURL('image/png'));
    }catch(error){setProblem((error as Error).message)}
  }

  function check(){
    const fields=[business.name,business.address,business.email,business.phone,business.taxId,client.name,client.address,client.email,number,notes,payment,...items.map(i=>i.description)];
    const bad=unsupportedPdfCharacters(fields.join('\n'));
    if(bad.length)return `The PDF uses the standard Helvetica font, which covers English and Western European letters. Replace these characters: ${bad.slice(0,8).join(' ')}`;
    if(totals.errors.length)return totals.errors[0];
    if(dateError)return dateError;
    if(!items.some(i=>i.description.trim()))return 'Add at least one item with a description.';
    return '';
  }

  async function download(){
    const issue=check();
    setProblem(issue);
    if(issue||busy)return;
    setBusy(true);
    const measure=beginToolAnalytics('invoice-generator');
    try{
      const data:InvoiceData={template,accent,logo,business,client,number:number.trim()||'INV-0001',date,due,currency,items:items.filter(i=>i.description.trim()||i.price),totals:computeTotals(items.filter(i=>i.description.trim()||i.price),{discountType,discount,taxRate,shipping},currency.decimals),taxRate,discountLabel,notes,payment};
      const bytes=await buildInvoicePdf(data);
      downloadBlob(new Blob([bytes],{type:'application/pdf'}),`invoice-${(number.trim()||'INV-0001').replace(/[^\w.-]+/g,'-')}.pdf`);
      measure('completed');
    }catch(error){setProblem('The PDF could not be created. ('+(error as Error).message+')');measure('failed')}
    finally{setBusy(false)}
  }

  function print(){
    const issue=totals.errors[0]||dateError;
    setProblem(issue);
    if(issue||!preview.current)return;
    const iframe=document.createElement('iframe');
    Object.assign(iframe.style,{position:'fixed',right:'0',bottom:'0',width:'0',height:'0',border:'0'});
    iframe.title='Invoice for printing';
    document.body.append(iframe);
    const doc=iframe.contentDocument!;
    doc.open();
    doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${esc(number)}</title><style>@page{size:A4;margin:12mm}body{margin:0;font-family:Inter,'Segoe UI',Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head><body>${preview.current.innerHTML}</body></html>`);
    doc.close();
    const run=()=>{iframe.contentWindow?.focus();iframe.contentWindow?.print();setTimeout(()=>iframe.remove(),1000)};
    if(doc.readyState==='complete')setTimeout(run,100);else iframe.onload=run;
  }

  const shown=items.map((item,i)=>({...item,total:totals.lines[i]}));
  const band=template==='modern';
  const head={color:band?'#fff':'#151d30'},sub={color:band?'#f1f1f5':'#5b6475'};
  return <div className={styles.stack}>
    <div className={styles.splitWide}>
      <div className={styles.panel+' '+styles.stack}>
        <h2 className={styles.heading}>Your business</h2>
        <div className={styles.fields}>
          <label className={styles.field}><span>Business name</span><input className={styles.input} value={business.name} onChange={e=>setBusiness({...business,name:e.target.value})} autoComplete="organization"/></label>
          <label className={styles.field}><span>Email</span><input className={styles.input} value={business.email} onChange={e=>setBusiness({...business,email:e.target.value})} inputMode="email" autoComplete="email"/></label>
          <label className={styles.field}><span>Phone</span><input className={styles.input} value={business.phone} onChange={e=>setBusiness({...business,phone:e.target.value})} inputMode="tel" autoComplete="tel"/></label>
          <label className={styles.field}><span>Tax or VAT ID (optional)</span><input className={styles.input} value={business.taxId} onChange={e=>setBusiness({...business,taxId:e.target.value})}/></label>
          <label className={styles.field} style={{gridColumn:'1/-1'}}><span>Address</span><textarea className={styles.textarea} style={{minHeight:72}} value={business.address} onChange={e=>setBusiness({...business,address:e.target.value})} autoComplete="street-address"/></label>
        </div>
        <div className={styles.row}>
          <button type="button" className={'btn btn-outline '+styles.buttonSmall} onClick={()=>logoInput.current?.click()}><ImagePlus size={16} aria-hidden="true"/>{logo?'Change logo':'Add logo'}</button>
          {logo&&<button type="button" className={styles.linkButton} onClick={()=>setLogo(null)}><X size={15} aria-hidden="true"/> Remove logo</button>}
          <input ref={logoInput} type="file" accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp" hidden aria-label="Choose a logo" onChange={e=>{void chooseLogo(e.target.files?.[0]);e.target.value=''}}/>
        </div>
        <h2 className={styles.heading}>Bill to</h2>
        <div className={styles.fields}>
          <label className={styles.field}><span>Client name</span><input className={styles.input} value={client.name} onChange={e=>setClient({...client,name:e.target.value})}/></label>
          <label className={styles.field}><span>Client email</span><input className={styles.input} value={client.email} onChange={e=>setClient({...client,email:e.target.value})} inputMode="email"/></label>
          <label className={styles.field} style={{gridColumn:'1/-1'}}><span>Client address</span><textarea className={styles.textarea} style={{minHeight:72}} value={client.address} onChange={e=>setClient({...client,address:e.target.value})}/></label>
        </div>
        <h2 className={styles.heading}>Invoice details</h2>
        <div className={styles.fields}>
          <label className={styles.field}><span>Invoice number</span><input className={styles.input} value={number} maxLength={40} onChange={e=>setNumber(e.target.value)}/></label>
          <label className={styles.field}><span>Invoice date</span><input className={styles.input} type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>
          <label className={styles.field}><span>Due date</span><input className={styles.input} type="date" value={due} aria-invalid={!!dateError} onChange={e=>setDue(e.target.value)}/></label>
          <label className={styles.field}><span>Currency</span><select className={styles.select} value={currencyCode} onChange={e=>setCurrencyCode(e.target.value)}>{CURRENCIES.map(c=><option key={c.code} value={c.code}>{c.code} ({c.symbol})</option>)}</select></label>
        </div>
        {dateError&&<p className={styles.error}>{dateError}</p>}
        <h2 className={styles.heading}>Items</h2>
        <div className={styles.stack} style={{gap:10}}>
          {items.map((item,index)=><div key={index} className={styles.fields} style={{gridTemplateColumns:'minmax(0,3fr) minmax(70px,1fr) minmax(90px,1.2fr) auto',alignItems:'end',gap:8}} data-testid="invoice-item">
            <label className={styles.field}><span>{index===0?'Description':<span className={styles.srOnly}>Description</span>}</span><input className={styles.input} value={item.description} placeholder="Service or product" onChange={e=>setItem(index,{description:e.target.value})} aria-label={`Item ${index+1} description`}/></label>
            <label className={styles.field}><span>{index===0?'Qty':<span className={styles.srOnly}>Quantity</span>}</span><input className={styles.input} value={item.quantity} inputMode="decimal" onChange={e=>setItem(index,{quantity:e.target.value})} aria-label={`Item ${index+1} quantity`}/></label>
            <label className={styles.field}><span>{index===0?'Unit price':<span className={styles.srOnly}>Unit price</span>}</span><input className={styles.input} value={item.price} inputMode="decimal" placeholder="0.00" onChange={e=>setItem(index,{price:e.target.value})} aria-label={`Item ${index+1} unit price`}/></label>
            <button type="button" className={styles.linkButton} style={{minHeight:46}} disabled={items.length===1} onClick={()=>setItems(list=>list.filter((_,i)=>i!==index))} aria-label={`Remove item ${index+1}`}><Trash2 size={16} aria-hidden="true"/></button>
          </div>)}
          <button type="button" className={'btn btn-outline '+styles.buttonSmall} style={{justifySelf:'start'}} disabled={items.length>=60} onClick={()=>setItems(list=>[...list,{description:'',quantity:'1',price:''}])}><Plus size={16} aria-hidden="true"/>Add item</button>
        </div>
        <div className={styles.fields}>
          <div className={styles.field}><span className={styles.label} id="invoice-discount">Discount</span><div className={styles.inline}><input className={styles.input} value={discount} inputMode="decimal" placeholder="0" aria-labelledby="invoice-discount" onChange={e=>setDiscount(e.target.value)}/><select className={styles.select} style={{width:'auto'}} value={discountType} onChange={e=>setDiscountType(e.target.value as 'percent'|'amount')} aria-label="Discount type"><option value="percent">%</option><option value="amount">{currency.code}</option></select></div></div>
          <label className={styles.field}><span>Tax rate (%)</span><input className={styles.input} value={taxRate} inputMode="decimal" placeholder="0" onChange={e=>setTaxRate(e.target.value)}/></label>
          <label className={styles.field}><span>Shipping</span><input className={styles.input} value={shipping} inputMode="decimal" placeholder="0.00" onChange={e=>setShipping(e.target.value)}/></label>
        </div>
        <label className={styles.field}><span>Payment instructions</span><textarea className={styles.textarea} style={{minHeight:72}} value={payment} placeholder="Bank account, payment link or accepted methods" onChange={e=>setPayment(e.target.value)}/></label>
        <label className={styles.field}><span>Notes</span><textarea className={styles.textarea} style={{minHeight:72}} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
      </div>

      <div className={styles.stack}>
        <div className={styles.panel+' '+styles.stack}>
          <div className={styles.field}>
            <span className={styles.label} id="invoice-template">Template</span>
            <div className={styles.choices} role="group" aria-labelledby="invoice-template">{TEMPLATES.map(([value,label])=><button type="button" key={value} className={styles.choice} aria-pressed={template===value} onClick={()=>setTemplate(value)}>{label}</button>)}</div>
          </div>
          <div className={styles.row} role="group" aria-label="Accent colour">{ACCENTS.map(color=><button type="button" key={color} aria-pressed={accent===color} aria-label={`Accent colour ${color}`} onClick={()=>setAccent(color)} style={{width:32,height:32,borderRadius:16,background:color,border:accent===color?'3px solid #fff':'0',boxShadow:accent===color?`0 0 0 2px ${color}`:'none',cursor:'pointer'}}/>)}</div>
          {totals.errors.length>0&&<p className={styles.error}>{totals.errors[0]}</p>}
          <div className={styles.row}>
            <button type="button" className={'btn btn-primary '+styles.button} disabled={busy} onClick={()=>void download()}><Download size={17} aria-hidden="true"/>{busy?'Creating PDF…':'Download PDF'}</button>
            <button type="button" className={'btn btn-outline '+styles.button} onClick={print}><Printer size={17} aria-hidden="true"/>Print</button>
          </div>
          {problem&&<p className={styles.error} role="alert">{problem}</p>}
        </div>
        <div ref={frame} style={{width:'100%',height:Math.ceil(1123*zoom),overflow:'hidden',border:'1px solid #e3e6ef',borderRadius:8,background:'#fff',boxShadow:'0 12px 28px #34223d0f'}} role="region" aria-label="Invoice preview">
          <div ref={preview} style={{width:794,minHeight:1123,transform:`scale(${zoom})`,transformOrigin:'top left',fontFamily:"Inter,'Segoe UI',Arial,sans-serif",color:'#151d30',fontSize:13,lineHeight:1.45,boxSizing:'border-box',background:'#fff'}} data-testid="invoice-preview">
            <div style={{background:band?accent:'transparent',borderTop:template==='classic'?`8px solid ${accent}`:'0',padding:'40px 48px 28px',display:'flex',justifyContent:'space-between',gap:24}}>
              <div style={{display:'flex',gap:14,alignItems:'flex-start',minWidth:0}}>
                {logo&&<img src={logo} alt="" style={{maxWidth:110,maxHeight:56,objectFit:'contain'}}/>}
                <div style={{minWidth:0}}>
                  <div style={{...head,fontSize:20,fontWeight:700}}>{business.name||'Your business'}</div>
                  <div style={{...sub,fontSize:12,whiteSpace:'pre-line',overflowWrap:'anywhere'}}>{[business.address,business.email,business.phone,business.taxId&&`Tax ID: ${business.taxId}`].filter(Boolean).join('\n')}</div>
                </div>
              </div>
              <div style={{textAlign:'right'}}>
                <div style={{fontSize:30,fontWeight:800,letterSpacing:'.04em',color:band?'#fff':template==='minimal'?'#151d30':accent}}>INVOICE</div>
                <div style={{...sub,fontSize:13}}>No. {number}</div>
              </div>
            </div>
            <div style={{padding:'8px 48px 0',display:'flex',justifyContent:'space-between',gap:24}}>
              <div style={{minWidth:0}}>
                <div style={{fontSize:10,fontWeight:700,color:'#5b6475',letterSpacing:'.08em'}}>BILL TO</div>
                <div style={{fontWeight:700,fontSize:15}}>{client.name||'Client name'}</div>
                <div style={{color:'#5b6475',fontSize:12,whiteSpace:'pre-line',overflowWrap:'anywhere'}}>{[client.address,client.email].filter(Boolean).join('\n')}</div>
              </div>
              <table style={{fontSize:12,borderCollapse:'collapse',alignSelf:'flex-start'}}><tbody>
                {[['Invoice date',date?formatDate(date):''],['Due date',due?formatDate(due):''],['Amount due',money(totals.total)]].map(([label,value],i)=><tr key={label}><td style={{color:'#5b6475',paddingRight:16,textAlign:'right'}}>{label}</td><td style={{textAlign:'right',fontWeight:i===2?700:400}} data-testid={i===2?'invoice-amount-due':undefined}>{value}</td></tr>)}
              </tbody></table>
            </div>
            <table style={{width:'calc(100% - 96px)',margin:'26px 48px 0',borderCollapse:'collapse',fontSize:12.5}}>
              <thead><tr style={{background:template==='classic'?accent:template==='modern'?'#f2f2f6':'transparent',color:template==='classic'?'#fff':'#151d30',borderTop:template==='minimal'?'1.5px solid #151d30':'0'}}>
                {['Description','Qty','Unit price','Amount'].map((h,i)=><th key={h} style={{padding:'8px 6px',textAlign:i?'right':'left',fontSize:10,letterSpacing:'.08em',textTransform:'uppercase'}}>{h}</th>)}
              </tr></thead>
              <tbody>{shown.map((item,i)=><tr key={i} style={{borderBottom:'1px solid #e5e7ec'}}>
                <td style={{padding:'8px 6px',whiteSpace:'pre-line',overflowWrap:'anywhere'}}>{item.description||'Item'}</td>
                <td style={{padding:'8px 6px',textAlign:'right'}}>{item.quantity}</td>
                <td style={{padding:'8px 6px',textAlign:'right'}}>{item.price?money(Math.round((Number(item.price.replace(/,/g,''))||0)*10**currency.decimals)):'—'}</td>
                <td style={{padding:'8px 6px',textAlign:'right',fontWeight:600}}>{money(item.total)}</td>
              </tr>)}</tbody>
            </table>
            <table style={{margin:'14px 48px 0 auto',borderCollapse:'collapse',fontSize:13,minWidth:280}}><tbody>
              <tr><td style={{padding:'4px 12px',color:'#5b6475',textAlign:'right'}}>Subtotal</td><td style={{padding:'4px 6px',textAlign:'right'}} data-testid="invoice-subtotal">{money(totals.subtotal)}</td></tr>
              {totals.discount>0&&<tr><td style={{padding:'4px 12px',color:'#5b6475',textAlign:'right'}}>{discountLabel}</td><td style={{padding:'4px 6px',textAlign:'right'}}>-{money(totals.discount)}</td></tr>}
              {(totals.tax>0||Number(taxRate)>0)&&<tr><td style={{padding:'4px 12px',color:'#5b6475',textAlign:'right'}}>Tax ({taxRate||0}%)</td><td style={{padding:'4px 6px',textAlign:'right'}} data-testid="invoice-tax">{money(totals.tax)}</td></tr>}
              {totals.shipping>0&&<tr><td style={{padding:'4px 12px',color:'#5b6475',textAlign:'right'}}>Shipping</td><td style={{padding:'4px 6px',textAlign:'right'}}>{money(totals.shipping)}</td></tr>}
              <tr style={{background:template==='minimal'?'#f2f2f6':accent,color:template==='minimal'?'#151d30':'#fff',fontWeight:700,fontSize:15}}><td style={{padding:'8px 12px',textAlign:'right'}}>Total</td><td style={{padding:'8px 6px',textAlign:'right'}} data-testid="invoice-total">{money(totals.total)}</td></tr>
            </tbody></table>
            {[['PAYMENT INSTRUCTIONS',payment],['NOTES',notes]].filter(([,body])=>body.trim()).map(([label,body])=><div key={label} style={{padding:'22px 48px 0'}}>
              <div style={{fontSize:10,fontWeight:700,color:'#5b6475',letterSpacing:'.08em'}}>{label}</div>
              <div style={{fontSize:12.5,whiteSpace:'pre-line',overflowWrap:'anywhere'}}>{body}</div>
            </div>)}
          </div>
        </div>
      </div>
    </div>
  </div>;
}
