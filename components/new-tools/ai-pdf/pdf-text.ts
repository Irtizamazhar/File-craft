import {AI_PDF_LIMITS,type PageText} from '@/lib/ai-pdf';

export class PdfTextError extends Error{}

/** Reads the text of every page in the browser (pdf.js). The file never leaves the device. */
export async function readPdfText(file:File,onPage:(done:number,total:number)=>void):Promise<PageText[]>{
  if(!file.size)throw new PdfTextError('This file is empty.');
  if(file.size>AI_PDF_LIMITS.fileBytes)throw new PdfTextError(`Choose a PDF up to ${AI_PDF_LIMITS.fileBytes/1048576} MB.`);
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(String.fromCharCode(...bytes.subarray(0,1024)).indexOf('%PDF-')<0)throw new PdfTextError('This file is not a PDF.');
  const [pdfjs,{moduleUrl}]=await Promise.all([import('pdfjs-dist'),import('@/lib/module-url')]);
  pdfjs.GlobalWorkerOptions.workerSrc=await moduleUrl('/pdf.worker.min.mjs');
  let doc;
  try{doc=await pdfjs.getDocument({data:bytes,useSystemFonts:true}).promise}
  catch(e){throw new PdfTextError((e as Error)?.name==='PasswordException'?'This PDF is password-protected. Unlock it first, then try again.':'This PDF could not be opened. It may be damaged.')}
  try{
    if(doc.numPages>AI_PDF_LIMITS.pages)throw new PdfTextError(`This PDF has ${doc.numPages} pages. Choose a PDF with up to ${AI_PDF_LIMITS.pages} pages.`);
    const pages:PageText[]=[];
    for(let n=1;n<=doc.numPages;n++){
      const page=await doc.getPage(n);
      const content=await page.getTextContent();
      let text='';
      for(const item of content.items as {str?:string;hasEOL?:boolean}[]){if(typeof item.str==='string')text+=item.str+(item.hasEOL?'\n':' ')}
      pages.push({page:n,text:text.replace(/[ \t]+\n/g,'\n').trim()});
      page.cleanup();
      onPage(n,doc.numPages);
    }
    if(pages.reduce((sum,p)=>sum+p.text.replace(/\s/g,'').length,0)<40)throw new PdfTextError('This PDF has no selectable text (it may be a scanned document), so it cannot be read.');
    return pages;
  }finally{void doc.destroy()}
}

/** POST to an AI PDF route; throws the server's message. */
export async function aiPost<T>(path:string,body:unknown,signal?:AbortSignal):Promise<T>{
  const res=await fetch('/api/ai-pdf/'+path,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal});
  const data=await res.json().catch(()=>({})) as {error?:string};
  if(!res.ok)throw new Error(data.error||'The AI request failed ('+res.status+').');
  return data as T;
}
