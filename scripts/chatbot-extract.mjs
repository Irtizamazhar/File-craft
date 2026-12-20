// Extracts plain text from one chatbot document (AI Chatbot Builder). Run by lib/chatbot/server/documents.ts in a
// separate Node process so a large PDF cannot exhaust the web server's memory.
// Usage: node scripts/chatbot-extract.mjs <pdf|docx|txt> <input path> <output path> <max characters>
import {createReadStream} from 'node:fs';
import {open,readFile,writeFile} from 'node:fs/promises';

const [kind,input,output,maxArg]=process.argv.slice(2);
const max=Number(maxArg)||3000000;

function fail(message){process.stderr.write(JSON.stringify({error:message}));process.exit(1)}

async function head(bytes){
  const file=await open(input,'r');
  try{const buf=Buffer.alloc(bytes);const {bytesRead}=await file.read(buf,0,bytes,0);return buf.subarray(0,bytesRead)}finally{await file.close()}
}

async function pdfText(){
  const start=await head(1024);
  if(!start.toString('latin1').includes('%PDF-'))fail('This file is not a valid PDF.');
  const pdfjs=await import('pdfjs-dist/legacy/build/pdf.mjs');
  const data=new Uint8Array(await readFile(input));
  let doc;
  try{doc=await pdfjs.getDocument({data,disableFontFace:true,useSystemFonts:false,isEvalSupported:false,verbosity:0,stopAtErrors:false}).promise}
  catch(e){fail(e?.name==='PasswordException'?'This PDF is password protected.':'This PDF could not be read.')}
  let text='';
  for(let n=1;n<=doc.numPages&&text.length<max;n++){
    const page=await doc.getPage(n);
    const content=await page.getTextContent();
    text+=content.items.map(item=>('str' in item?item.str+(item.hasEOL?'\n':' '):'')).join('')+'\n\n';
    page.cleanup();
  }
  await doc.destroy();
  return text;
}

async function docxText(){
  const start=await head(4);
  if(start.length<4||start[0]!==0x50||start[1]!==0x4b)fail('This file is not a valid DOCX document.');
  const mammoth=(await import('mammoth')).default;
  try{return (await mammoth.extractRawText({path:input})).value}catch{fail('This DOCX document could not be read.')}
}

async function txtText(){
  const start=await head(65536);
  if(start.includes(0))fail('This file is not a plain text file.');
  const decoder=new TextDecoder('utf-8');
  let text='';
  for await(const chunk of createReadStream(input,{highWaterMark:1<<20})){
    text+=decoder.decode(chunk,{stream:true});
    if(text.length>=max)break;
  }
  return text;
}

try{
  const text=kind==='pdf'?await pdfText():kind==='docx'?await docxText():kind==='txt'?await txtText():fail('Unknown file type.');
  await writeFile(output,String(text).slice(0,max),'utf8');
}catch(e){fail(e instanceof Error?e.message.slice(0,200):'Text extraction failed.')}
