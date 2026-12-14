// Word (.docx) → PDF, entirely in the browser.
//
// The document is read with its styles, numbering, fonts, symbol fonts, tables, pictures, headers, footers and notes
// (lib/word-pdf/docx.ts), laid out page by page (lib/word-pdf/render.ts) and drawn with pdf-lib. Characters are
// drawn with the font the document asks for, or a bundled metric-compatible equivalent; Symbol, Wingdings and
// Webdings characters (Word stores them as private-use codes such as U+F0B7) are decoded through their own font
// encodings. Whatever cannot be reproduced exactly is returned as a warning, never dropped silently.
import type {PDFDocument} from 'pdf-lib';
import {readDocx,type ParseEnv} from './word-pdf/docx';
import {renderDocument,type RenderEnv} from './word-pdf/render';

export type WordToPdfEnv=ParseEnv&RenderEnv;
export type WordToPdfResult={pdf:PDFDocument;warnings:string[]};

const MAX_BYTES=60*1024*1024;

/** Browser defaults: fonts from /fonts, the page's DOMParser, and a canvas to convert uncommon picture formats. */
function browserEnv():WordToPdfEnv{
  return {
    DOMParser:globalThis.DOMParser,
    load:async path=>{
      const response=await fetch(path);
      if(!response.ok)throw Error('A font needed for the conversion could not be loaded. Check your connection and try again.');
      return new Uint8Array(await response.arrayBuffer());
    },
    decodeImage:async(bytes,ext)=>{
      if(typeof createImageBitmap!=='function'||typeof document==='undefined')return null;
      const type=({gif:'image/gif',bmp:'image/bmp',webp:'image/webp',tif:'image/tiff',tiff:'image/tiff',svg:'image/svg+xml'} as Record<string,string>)[ext]??'';
      try{
        const bitmap=await createImageBitmap(new Blob([bytes as BlobPart],{type}));
        const canvas=document.createElement('canvas');
        canvas.width=bitmap.width;canvas.height=bitmap.height;
        canvas.getContext('2d')!.drawImage(bitmap,0,0);
        const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'));
        return blob?new Uint8Array(await blob.arrayBuffer()):null;
      }catch{return null}
    },
  };
}

/** Converts a .docx file to a PDF document plus a list of everything that could not be reproduced exactly. */
export async function convertWordToPdf(input:File|ArrayBuffer|Uint8Array,env:WordToPdfEnv=browserEnv()):Promise<WordToPdfResult>{
  const bytes=input instanceof Uint8Array?input:new Uint8Array(input instanceof ArrayBuffer?input:await input.arrayBuffer());
  if(bytes.length>MAX_BYTES)throw Error('The Word document is too large for browser conversion (the limit is 60 MB).');
  if(bytes[0]!==0x50||bytes[1]!==0x4b)throw Error('This is not a .docx file. Older .doc files must be saved as .docx in Word first.');
  const model=await readDocx(bytes,env);
  const lib=await import('pdf-lib');
  // The package's browser build has only a default export while its typings declare named ones: accept both.
  const mod=await import('@pdf-lib/fontkit') as unknown as {default?:unknown};
  const fontkit=(mod.default??mod) as Parameters<typeof renderDocument>[2];
  const {doc,warnings}=await renderDocument(model,lib,fontkit,env);
  doc.setProducer('Editgoo Word to PDF');
  doc.setCreator('Editgoo');
  return {pdf:doc,warnings};
}

/** Kept for callers that only need the PDF. */
export async function wordToPdf(file:File){
  return (await convertWordToPdf(file)).pdf;
}
