'use client';
import {formatMinor,type Currency,type LineItem,type Totals} from '@/lib/everyday-tools/invoice';

export type Template='classic'|'modern'|'minimal';
export type InvoiceData={
  template:Template;accent:string;logo:string|null;
  business:{name:string;address:string;email:string;phone:string;taxId:string};
  client:{name:string;address:string;email:string};
  number:string;date:string;due:string;currency:Currency;items:LineItem[];totals:Totals;
  taxRate:string;discountLabel:string;notes:string;payment:string;
};

const hex=(color:string)=>{const v=parseInt(color.slice(1),16);return [(v>>16&255)/255,(v>>8&255)/255,(v&255)/255] as const};
export function formatDate(iso:string){
  const [y,m,d]=iso.split('-').map(Number);
  if(!y||!m||!d)return iso;
  return `${d} ${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][m-1]} ${y}`;
}

/** A4 invoice built with pdf-lib and the standard Helvetica fonts. */
export async function buildInvoicePdf(data:InvoiceData):Promise<Uint8Array>{
  const {PDFDocument,StandardFonts,rgb}=await import('pdf-lib');
  const doc=await PDFDocument.create();
  doc.setTitle(`Invoice ${data.number}`);doc.setCreator('Editgoo Invoice Generator');doc.setProducer('Editgoo');
  const regular=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
  const [ar,ag,ab]=hex(data.accent),accent=rgb(ar,ag,ab),ink=rgb(0.08,0.11,0.19),muted=rgb(0.36,0.39,0.46),line=rgb(0.87,0.88,0.91);
  const W=595.28,H=841.89,M=48;
  const money=(minor:number)=>data.currency.pdfSymbol+formatMinor(minor,data.currency.decimals);
  let logo:Awaited<ReturnType<typeof doc.embedPng>>|null=null;
  if(data.logo){try{logo=data.logo.startsWith('data:image/png')?await doc.embedPng(data.logo):await doc.embedJpg(data.logo)}catch{logo=null}}

  const wrap=(text:string,size:number,width:number,font=regular)=>{
    const out:string[]=[];
    for(const paragraph of text.split(/\r?\n/)){
      let current='';
      for(const word of paragraph.split(/\s+/).filter(Boolean)){
        const next=current?current+' '+word:word;
        if(font.widthOfTextAtSize(next,size)<=width){current=next;continue}
        if(current)out.push(current);
        let piece=word;
        while(font.widthOfTextAtSize(piece,size)>width){let n=piece.length;while(n>1&&font.widthOfTextAtSize(piece.slice(0,n),size)>width)n--;out.push(piece.slice(0,n));piece=piece.slice(n)}
        current=piece;
      }
      out.push(current);
    }
    return out;
  };

  let pdfPage=doc.addPage([W,H]);
  let y=H-M;
  const text=(value:string,x:number,top:number,size=10,font=regular,color=ink)=>pdfPage.drawText(value,{x,y:top,size,font,color});
  const right=(value:string,x:number,top:number,size=10,font=regular,color=ink)=>text(value,x-font.widthOfTextAtSize(value,size),top,size,font,color);

  // Header: business details on the left (after the logo), the title and number on the right.
  const businessLines=[...wrap(data.business.address,9,230),data.business.email,data.business.phone,data.business.taxId?`Tax ID: ${data.business.taxId}`:''].filter(Boolean);
  const headerBottom=Math.min(y-30-businessLines.length*12,y-60);
  if(data.template==='modern'){const band=H-headerBottom+18;pdfPage.drawRectangle({x:0,y:H-band,width:W,height:band,color:accent})}
  if(data.template==='classic'){pdfPage.drawRectangle({x:0,y:H-8,width:W,height:8,color:accent})}
  const headColor=data.template==='modern'?rgb(1,1,1):ink;
  const subColor=data.template==='modern'?rgb(0.95,0.95,0.97):muted;
  let leftX=M;
  if(logo){
    const scale=Math.min(110/logo.width,56/logo.height);
    pdfPage.drawImage(logo,{x:M,y:H-M-56+(56-logo.height*scale)/2,width:logo.width*scale,height:logo.height*scale});
    leftX=M+logo.width*scale+14;
  }
  text(data.business.name||'Your business',leftX,y-14,16,bold,headColor);
  businessLines.forEach((lineText,i)=>text(lineText,leftX,y-30-i*12,9,regular,subColor));
  right('INVOICE',W-M,y-18,24,bold,data.template==='modern'?rgb(1,1,1):data.template==='minimal'?ink:accent);
  right(`No. ${data.number}`,W-M,y-36,10,regular,subColor);
  y=headerBottom-(data.template==='modern'?40:24);

  // Bill to and dates
  text('BILL TO',M,y,8,bold,muted);
  let cy=y-14;
  text(data.client.name||'Client name',M,cy,11,bold);cy-=14;
  for(const lineText of [...wrap(data.client.address,9,260),data.client.email].filter(Boolean)){text(lineText,M,cy,9,regular,muted);cy-=12}
  const dates:[string,string][]=[['Invoice date',formatDate(data.date)],['Due date',formatDate(data.due)],['Amount due',money(data.totals.total)]];
  dates.forEach(([label,value],i)=>{right(label,W-M-130,y-i*16,9,regular,muted);right(value,W-M,y-i*16,9,i===2?bold:regular)});
  y=Math.min(cy,y-3*16)-22;

  // Items table
  const cols={desc:M,qty:W-M-210,price:W-M-110,total:W-M};
  const header=()=>{
    if(data.template==='minimal'){pdfPage.drawLine({start:{x:M,y:y+4},end:{x:W-M,y:y+4},thickness:1,color:ink})}
    else pdfPage.drawRectangle({x:M-6,y:y-6,width:W-2*M+12,height:20,color:data.template==='classic'?accent:rgb(0.95,0.95,0.97)});
    const color=data.template==='classic'?rgb(1,1,1):ink;
    text('DESCRIPTION',cols.desc,y,8,bold,color);right('QTY',cols.qty,y,8,bold,color);right('UNIT PRICE',cols.price,y,8,bold,color);right('AMOUNT',cols.total,y,8,bold,color);
    y-=24;
  };
  header();
  data.items.forEach((item,i)=>{
    const lines=wrap(item.description||'Item',9.5,cols.qty-cols.desc-70);
    const height=lines.length*12+8;
    if(y-height<M+150){pdfPage=doc.addPage([W,H]);y=H-M;header()}
    lines.forEach((lineText,j)=>text(lineText,cols.desc,y-j*12,9.5));
    right(item.quantity||'0',cols.qty,y,9.5);right(money(Math.round((Number(item.price.replace(/,/g,''))||0)*10**data.currency.decimals)),cols.price,y,9.5);right(money(data.totals.lines[i]),cols.total,y,9.5,bold);
    y-=height;
    pdfPage.drawLine({start:{x:M,y:y+6},end:{x:W-M,y:y+6},thickness:0.5,color:line});
  });

  // Totals
  if(y<M+170){pdfPage=doc.addPage([W,H]);y=H-M}
  y-=8;
  const rows:[string,string,boolean][]=[['Subtotal',money(data.totals.subtotal),false]];
  if(data.totals.discount)rows.push([data.discountLabel,'-'+money(data.totals.discount),false]);
  if(data.totals.tax||Number(data.taxRate))rows.push([`Tax (${data.taxRate||0}%)`,money(data.totals.tax),false]);
  if(data.totals.shipping)rows.push(['Shipping',money(data.totals.shipping),false]);
  rows.push(['Total',money(data.totals.total),true]);
  for(const [label,value,strong] of rows){
    if(strong){pdfPage.drawRectangle({x:W-M-230,y:y-7,width:236,height:22,color:data.template==='minimal'?rgb(0.95,0.95,0.97):accent});}
    const color=strong&&data.template!=='minimal'?rgb(1,1,1):ink;
    right(label,W-M-110,y,strong?11:9.5,strong?bold:regular,strong?color:muted);right(value,W-M,y,strong?11:9.5,strong?bold:regular,color);
    y-=strong?28:16;
  }

  // Notes and payment instructions
  for(const [label,body] of [['PAYMENT INSTRUCTIONS',data.payment],['NOTES',data.notes]] as const){
    if(!body.trim())continue;
    const lines=wrap(body,9,W-2*M);
    if(y-lines.length*12-24<M){pdfPage=doc.addPage([W,H]);y=H-M}
    y-=10;text(label,M,y,8,bold,muted);y-=14;
    for(const lineText of lines){text(lineText,M,y,9,regular,ink);y-=12}
  }
  const pages=doc.getPages();
  pages.forEach((p,i)=>{if(pages.length>1)p.drawText(`Page ${i+1} of ${pages.length}`,{x:W-M-60,y:24,size:8,font:regular,color:muted})});
  return doc.save();
}
