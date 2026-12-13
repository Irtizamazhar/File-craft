import type {PDFDocumentProxy,TextItem} from 'pdfjs-dist/types/src/display/api';
import type {Worker} from 'tesseract.js';
import {moduleUrl} from './module-url';

const languages:Readonly<Partial<Record<string,string>>>={
  'English scans':'eng','Arabic scans':'ara','Urdu scans':'urd',
};

async function scanWorker(language:string){
  const {createWorker,OEM}=await import('tesseract.js');
  const base=window.location.origin+'/engines/tesseract';
  const [workerPath,core]=await Promise.all([
    moduleUrl(base+'/worker.min.js'),
    moduleUrl(base+'/core/tesseract-core-lstm.wasm.js'),
  ]);
  return createWorker(language,OEM.LSTM_ONLY,{
    workerPath,corePath:core+'#core.js',langPath:base+'/lang',workerBlobURL:false,cacheMethod:'write',
  });
}

/** Keep the PDF text stream's order and only infer a space when glyph positions leave a gap. */
export async function editableWordFromPdf(source:PDFDocumentProxy,scanMode?:string){
  const d=await import('docx');
  const sections:WordSection[]=[];
  let textFound=false;
  let worker:Worker|undefined;
  let scanned=0;
  let paragraphCount=0;
  const language=scanMode?languages[scanMode]:undefined;
  try{
  for(let n=1;n<=source.numPages;n++){
    const page=await source.getPage(n);
    try{
      const {items,styles}=await page.getTextContent({disableNormalization:true});
      const children:InstanceType<typeof d.Paragraph>[]=[];
      let runs:InstanceType<typeof d.TextRun>[]=[];
      let previous:TextItem|undefined;
      const flush=()=>{
        if(!runs.length)return;
        if(++paragraphCount>20_000)throw new Error('Document is too long for browser conversion.');
        children.push(new d.Paragraph({children:runs,bidirectional:previous?.dir==='rtl'}));
        runs=[];
        previous=undefined;
      };
      for(const item of items){
        if(!('str' in item))continue;
        const [a,b,,,x,y]=item.transform;
        const size=Math.hypot(item.transform[2],item.transform[3])||Math.hypot(a,b)||10;
        if(previous){
          const dx=x-previous.transform[4],dy=y-previous.transform[5];
          const scale=Math.hypot(a,b)||1;
          const gap=(dx*a+dy*b)/scale;
          if(Math.abs((dy*a-dx*b)/scale)>size*.36)flush();
          else if(item.str&&!/\s$/u.test(previous.str)&&!/^\s/u.test(item.str)){
            const separation=previous.dir==='rtl'?-gap-item.width:gap-previous.width;
            if(item.dir===previous.dir&&separation>size*.16)runs.push(new d.TextRun(' '));
          }
        }
        if(item.str){
          if(item.str.trim())textFound=true;
          const style=styles[item.fontName];
          runs.push(new d.TextRun({text:item.str,font:style?.fontFamily,size:Math.min(3260,Math.max(2,Math.round(size*2))),rightToLeft:item.dir==='rtl'}));
          previous=item;
        }
        if(item.hasEOL)flush();
      }
      flush();
      const view=page.getViewport({scale:1});
      if(language&&!items.some(item=>'str' in item&&!!item.str.trim())){
        if(++scanned>12)throw Error('OCR supports up to 12 pages without selectable text per conversion. Split the PDF and retry.');
        const viewport=page.getViewport({scale:Math.min(2.5,Math.sqrt(4_000_000/(view.width*view.height)))});
        const canvas=document.createElement('canvas');
        canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
        try{
          await page.render({canvasContext:canvas.getContext('2d')!,viewport,background:'#fff'}).promise;
          worker??=await scanWorker(language);
          const {data}=await worker.recognize(canvas);
          for(const line of data.text.trim().split(/\r?\n/)){
            if(line.trim()){
              textFound=true;
              if(++paragraphCount>20_000)throw new Error('Document is too long for browser conversion.');
              children.push(new d.Paragraph({text:line,bidirectional:language!=='eng'}));
            }
          }
        }finally{canvas.width=canvas.height=0}
      }
      const landscape=view.width>view.height;
      sections.push({properties:{page:{size:{
        width:Math.round((landscape?view.height:view.width)*20),
        height:Math.round((landscape?view.width:view.height)*20),
        orientation:landscape?d.PageOrientation.LANDSCAPE:d.PageOrientation.PORTRAIT,
      }}},children:children.length?children:[new d.Paragraph('')]});
    }finally{page.cleanup()}
  }
  if(!textFound)throw new Error('This PDF has no selectable text. Export a scanned page to PNG and use Image to Text first.');
  return d.Packer.toBlob(new d.Document({sections}));
  }finally{await worker?.terminate()}
}

type WordSection=ConstructorParameters<typeof import('docx').Document>[0]['sections'][number];
