/** Base64 encoding and decoding for text and files, with URL-safe output and file-type detection. Pure, unit tested. */
export const MAX_FILE_BYTES=10*1024*1024;
export const MAX_TEXT_CHARS=20_000_000;

/** Standard Base64 of raw bytes (chunked so large files do not overflow the call stack). */
export function bytesToBase64(bytes:Uint8Array){
  let out='';
  const chunk=0x8000-0x8000%3;
  for(let i=0;i<bytes.length;i+=chunk)out+=btoa(String.fromCharCode(...bytes.subarray(i,i+chunk)));
  return out;
}

export type EncodeOptions={urlSafe?:boolean;padding?:boolean;wrap?:boolean};

/** Applies the URL-safe alphabet, padding choice and 76-character line wrapping (as in MIME). */
export function formatBase64(base64:string,{urlSafe=false,padding=true,wrap=false}:EncodeOptions={}){
  let out=base64;
  if(urlSafe)out=out.replace(/\+/g,'-').replace(/\//g,'_');
  if(!padding)out=out.replace(/=+$/,'');
  if(wrap)out=out.replace(/(.{76})(?=.)/g,'$1\n');
  return out;
}

export function encodeText(text:string,options:EncodeOptions={}){
  return formatBase64(bytesToBase64(new TextEncoder().encode(text)),options);
}

export type Decoded={ok:true;bytes:Uint8Array;mime:string|null}|{ok:false;error:string};

const DATA_URI=/^data:([^,]*?),/i;

/**
 * Decodes standard or URL-safe Base64, or a data URI. Whitespace and line breaks are ignored and missing padding is
 * added. Invalid characters are reported with their position.
 */
export function decodeBase64(input:string):Decoded{
  let text=input.trim();
  let mime:string|null=null;
  const match=DATA_URI.exec(text);
  if(match){
    const meta=match[1].split(';');
    if(!meta.some(part=>part.toLowerCase()==='base64'))return {ok:false,error:'This data URI is not Base64-encoded (it has no “;base64” part), so there is nothing to decode.'};
    const type=meta[0].trim().toLowerCase();
    mime=/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/.test(type)?type:null;
    text=text.slice(match[0].length);
  }
  const clean=text.replace(/\s+/g,'');
  if(!clean)return {ok:false,error:'There is no Base64 to decode.'};
  const bad=/[^A-Za-z0-9+/\-_=]/.exec(clean);
  if(bad)return {ok:false,error:`“${bad[0]}” at character ${bad.index+1} is not a Base64 character. Base64 uses A–Z, a–z, 0–9, + and / (or - and _ when URL-safe), with = as padding at the end.`};
  const firstPad=clean.indexOf('=');
  if(firstPad>=0&&!/^=+$/.test(clean.slice(firstPad)))return {ok:false,error:`Padding “=” appears at character ${firstPad+1}, before the end. Padding is only allowed at the end of Base64.`};
  const body=clean.replace(/=+$/,'').replace(/-/g,'+').replace(/_/g,'/');
  if(body.length%4===1)return {ok:false,error:'The Base64 is one character too long or too short to be complete (its length leaves a single character over). Part of it may be missing.'};
  const padded=body+'='.repeat((4-body.length%4)%4);
  try{
    const binary=atob(padded);
    const bytes=new Uint8Array(binary.length);
    for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
    return {ok:true,bytes,mime};
  }catch{
    return {ok:false,error:'This Base64 could not be decoded. Check that it was copied completely.'};
  }
}

export function decodeToText(input:string):{ok:true;text:string;bytes:Uint8Array}|{ok:false;error:string}{
  const decoded=decodeBase64(input);
  if(!decoded.ok)return decoded;
  try{
    return {ok:true,text:new TextDecoder('utf-8',{fatal:true}).decode(decoded.bytes),bytes:decoded.bytes};
  }catch{
    return {ok:false,error:'The decoded data is not UTF-8 text. It is probably a file such as an image or PDF: switch to File mode to download it.'};
  }
}

export type FileKind={mime:string;extension:string;label:string;image:boolean};

const SIGNATURES:{test:(b:Uint8Array)=>boolean;kind:FileKind}[]=[
  {test:b=>b[0]===0x89&&b[1]===0x50&&b[2]===0x4e&&b[3]===0x47,kind:{mime:'image/png',extension:'png',label:'PNG image',image:true}},
  {test:b=>b[0]===0xff&&b[1]===0xd8&&b[2]===0xff,kind:{mime:'image/jpeg',extension:'jpg',label:'JPEG image',image:true}},
  {test:b=>ascii(b,0,6)==='GIF87a'||ascii(b,0,6)==='GIF89a',kind:{mime:'image/gif',extension:'gif',label:'GIF image',image:true}},
  {test:b=>ascii(b,0,4)==='RIFF'&&ascii(b,8,12)==='WEBP',kind:{mime:'image/webp',extension:'webp',label:'WebP image',image:true}},
  {test:b=>b[0]===0x42&&b[1]===0x4d&&b.length>26,kind:{mime:'image/bmp',extension:'bmp',label:'BMP image',image:true}},
  {test:b=>b[0]===0&&b[1]===0&&b[2]===1&&b[3]===0,kind:{mime:'image/x-icon',extension:'ico',label:'ICO icon',image:true}},
  {test:b=>ascii(b,0,5)==='%PDF-',kind:{mime:'application/pdf',extension:'pdf',label:'PDF document',image:false}},
  {test:b=>b[0]===0x50&&b[1]===0x4b&&(b[2]===3||b[2]===5||b[2]===7),kind:{mime:'application/zip',extension:'zip',label:'ZIP archive (also DOCX, XLSX or PPTX)',image:false}},
  {test:b=>b[0]===0x1f&&b[1]===0x8b,kind:{mime:'application/gzip',extension:'gz',label:'GZIP archive',image:false}},
  {test:b=>ascii(b,0,4)==='Rar!',kind:{mime:'application/vnd.rar',extension:'rar',label:'RAR archive',image:false}},
  {test:b=>b[0]===0x37&&b[1]===0x7a&&b[2]===0xbc&&b[3]===0xaf,kind:{mime:'application/x-7z-compressed',extension:'7z',label:'7-Zip archive',image:false}},
  {test:b=>ascii(b,0,4)==='RIFF'&&ascii(b,8,12)==='WAVE',kind:{mime:'audio/wav',extension:'wav',label:'WAV audio',image:false}},
  {test:b=>ascii(b,0,3)==='ID3'||mpegFrame(b),kind:{mime:'audio/mpeg',extension:'mp3',label:'MP3 audio',image:false}},
  {test:b=>ascii(b,0,4)==='OggS',kind:{mime:'audio/ogg',extension:'ogg',label:'Ogg audio',image:false}},
  {test:b=>ascii(b,4,8)==='ftyp',kind:{mime:'video/mp4',extension:'mp4',label:'MP4 video',image:false}},
  {test:b=>b[0]===0x1a&&b[1]===0x45&&b[2]===0xdf&&b[3]===0xa3,kind:{mime:'video/webm',extension:'webm',label:'WebM/Matroska video',image:false}},
  {test:b=>ascii(b,0,4)==='wOFF',kind:{mime:'font/woff',extension:'woff',label:'WOFF font',image:false}},
  {test:b=>ascii(b,0,4)==='wOF2',kind:{mime:'font/woff2',extension:'woff2',label:'WOFF2 font',image:false}}
];

/** An MPEG audio frame header without an ID3 tag: sync bits plus a valid version, layer, bitrate and sample rate. */
function mpegFrame(b:Uint8Array){
  return b[0]===0xff&&(b[1]&0xe0)===0xe0&&((b[1]>>3)&3)!==1&&((b[1]>>1)&3)!==0&&(b[2]>>4)!==0&&(b[2]>>4)!==15&&((b[2]>>2)&3)!==3;
}

function ascii(b:Uint8Array,from:number,to:number){
  let out='';
  for(let i=from;i<to&&i<b.length;i++)out+=String.fromCharCode(b[i]);
  return out;
}

const BY_MIME:Readonly<Record<string,FileKind>>={
  'text/plain':{mime:'text/plain',extension:'txt',label:'Text',image:false},
  'application/json':{mime:'application/json',extension:'json',label:'JSON',image:false},
  'text/html':{mime:'text/html',extension:'html',label:'HTML (downloaded, not displayed)',image:false},
  'image/svg+xml':{mime:'image/svg+xml',extension:'svg',label:'SVG image (downloaded, not displayed)',image:false},
  'text/csv':{mime:'text/csv',extension:'csv',label:'CSV',image:false},
  'application/xml':{mime:'application/xml',extension:'xml',label:'XML',image:false}
};

/** Identifies decoded bytes from their first bytes; falls back to a declared data URI type, UTF-8 text or binary. */
export function detectFileKind(bytes:Uint8Array,declared:string|null=null):FileKind{
  if(bytes.length>=4)for(const {test,kind} of SIGNATURES)if(test(bytes))return kind;
  if(declared){
    if(BY_MIME[declared])return {...BY_MIME[declared],image:false};
    const sub=declared.split('/')[1]?.replace(/^x-/,'').replace(/[^a-z0-9]/g,'').slice(0,8)||'bin';
    return {mime:declared,extension:sub,label:declared,image:false};
  }
  try{
    const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,4096));
    const start=text.trimStart().slice(0,200).toLowerCase();
    if(start.startsWith('<svg')||(start.startsWith('<?xml')&&text.toLowerCase().includes('<svg')))return BY_MIME['image/svg+xml'];
    if(start.startsWith('<!doctype html')||start.startsWith('<html'))return BY_MIME['text/html'];
    if(start.startsWith('<?xml'))return BY_MIME['application/xml'];
    if(/^[[{]/.test(start)){try{JSON.parse(new TextDecoder().decode(bytes));return BY_MIME['application/json']}catch{/* not JSON */}}
    return BY_MIME['text/plain'];
  }catch{
    return {mime:'application/octet-stream',extension:'bin',label:'Binary data',image:false};
  }
}

export function formatSize(bytes:number){
  if(bytes<1024)return bytes+' B';
  if(bytes<1048576)return (bytes/1024).toFixed(1)+' KB';
  return (bytes/1048576).toFixed(2)+' MB';
}
