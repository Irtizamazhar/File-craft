/**
 * Path and name safety for the archive tools (ZIP File Creator, ZIP & RAR Extractor, Batch File Renamer).
 * Archive entry names come from untrusted files, so every path is rebuilt from cleaned segments before it is shown,
 * downloaded or written into a new ZIP: no drive letters, no absolute paths, no "." or ".." segments, no control
 * characters, no characters or names Windows refuses, and capped lengths.
 */

const INVALID=/[<>:"/\\|?*\u0000-\u001f\u007f]/g;
const RESERVED=/^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(\..*)?$/i;
export const MAX_SEGMENT=120;
export const MAX_PATH=240;
export const MAX_DEPTH=32;

/** Splits "name.ext" into base and extension (the extension keeps no dot; dotfiles have no extension). */
export function splitExtension(name:string){
  const dot=name.lastIndexOf('.');
  if(dot<=0||dot===name.length-1)return {base:name,ext:''};
  return {base:name.slice(0,dot),ext:name.slice(dot+1)};
}

/** Cleans one file or folder name. Returns '' when nothing usable is left. */
export function sanitizeSegment(name:string,max=MAX_SEGMENT){
  let clean=name.normalize('NFC').replace(INVALID,'_').replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,'').replace(/\s+/g,' ').trim();
  clean=clean.replace(/[. ]+$/,'');
  if(clean===''||/^\.+$/.test(clean))return '';
  if(RESERVED.test(clean))clean='_'+clean;
  if(clean.length>max){
    const {base,ext}=splitExtension(clean);
    clean=ext&&ext.length<=16?base.slice(0,max-ext.length-1).replace(/[. ]+$/,'')+'.'+ext:clean.slice(0,max).replace(/[. ]+$/,'');
  }
  return clean;
}

/**
 * Rebuilds an archive path from safe segments: "C:\\a\\..\\b//c.txt" → "a/b/c.txt", "/etc/passwd" → "etc/passwd".
 * ".." segments are dropped (never resolved upwards), so a path can only ever point inside the archive root.
 */
export function sanitizePath(path:string){
  const segments=path.replace(/\\/g,'/').replace(/^[a-zA-Z]:/,'').split('/')
    .filter(s=>s!==''&&s!=='.'&&s!=='..')
    .map(s=>sanitizeSegment(s)).filter(Boolean)
    .slice(-MAX_DEPTH);
  let joined=segments.join('/');
  while(joined.length>MAX_PATH&&segments.length>1){segments.shift();joined=segments.join('/')}
  if(joined.length>MAX_PATH)joined=sanitizeSegment(joined.slice(-MAX_PATH));
  return joined;
}

/** Gives every path a unique spelling (case-insensitive, as on Windows and macOS): "a.txt", "a (2).txt". */
export function uniquePaths(paths:string[]){
  const seen=new Set<string>();
  return paths.map(path=>{
    let candidate=path,count=1;
    const slash=path.lastIndexOf('/');
    const folder=slash>=0?path.slice(0,slash+1):'';
    const {base,ext}=splitExtension(path.slice(slash+1));
    while(seen.has(candidate.toLowerCase())){count++;candidate=`${folder}${base} (${count})${ext?'.'+ext:''}`}
    seen.add(candidate.toLowerCase());
    return candidate;
  });
}

/** "My files" → "My files.zip"; unsafe or empty names fall back to "archive.zip". */
export function archiveFileName(name:string,fallback='archive'){
  const base=sanitizeSegment(name.replace(/[\\/]+/g,' ').trim().replace(/\.zip$/i,'').replace(/^[.\s]+/,''),100)||fallback;
  return base+'.zip';
}

export type ArchiveKind='zip'|'rar'|'7z'|'gzip'|'bzip2'|'xz'|'tar'|'zstd';

/** Identifies an archive from its first bytes (read at least 262 for TAR). The file extension is not trusted. */
export function sniffArchive(bytes:Uint8Array):ArchiveKind|null{
  const at=(offset:number,...values:number[])=>values.every((v,i)=>bytes[offset+i]===v);
  if(bytes.length>=4&&at(0,0x50,0x4b)&&((bytes[2]===3&&bytes[3]===4)||(bytes[2]===5&&bytes[3]===6)||(bytes[2]===7&&bytes[3]===8)))return 'zip';
  if(bytes.length>=7&&at(0,0x52,0x61,0x72,0x21,0x1a,0x07))return 'rar';
  if(bytes.length>=6&&at(0,0x37,0x7a,0xbc,0xaf,0x27,0x1c))return '7z';
  if(bytes.length>=2&&at(0,0x1f,0x8b))return 'gzip';
  if(bytes.length>=3&&at(0,0x42,0x5a,0x68))return 'bzip2';
  if(bytes.length>=6&&at(0,0xfd,0x37,0x7a,0x58,0x5a,0x00))return 'xz';
  if(bytes.length>=4&&at(0,0x28,0xb5,0x2f,0xfd))return 'zstd';
  if(bytes.length>=262&&String.fromCharCode(...bytes.subarray(257,262))==='ustar')return 'tar';
  return null;
}

export const ARCHIVE_LABELS:Record<ArchiveKind,string>={zip:'ZIP',rar:'RAR','7z':'7-Zip',gzip:'GZIP',bzip2:'BZIP2',xz:'XZ',tar:'TAR',zstd:'Zstandard'};

export type ArchiveLimits={maxEntries:number;maxTotal:number;maxRatio:number;ratioFloor:number};
export const EXTRACT_LIMITS:ArchiveLimits={maxEntries:10_000,maxTotal:2*1024**3,maxRatio:100,ratioFloor:1024**3};

/**
 * Zip-bomb guard on the sizes an archive declares: too many entries, too much data in total, or a compression ratio
 * above maxRatio once the total passes ratioFloor (ordinary archives rarely exceed 20:1). Returns an error or null.
 */
export function checkArchiveLimits(entries:number,totalUncompressed:number,archiveBytes:number,limits=EXTRACT_LIMITS){
  if(entries>limits.maxEntries)return `This archive lists ${entries.toLocaleString('en-US')} entries. The extractor opens archives with up to ${limits.maxEntries.toLocaleString('en-US')} entries.`;
  if(totalUncompressed>limits.maxTotal)return `This archive would expand to ${(totalUncompressed/1024**3).toFixed(1)} GB. The extractor handles up to ${(limits.maxTotal/1024**3).toFixed(0)} GB of extracted data in the browser.`;
  if(totalUncompressed>limits.ratioFloor&&archiveBytes>0&&totalUncompressed/archiveBytes>limits.maxRatio)return `This archive expands more than ${limits.maxRatio} times its own size, which is typical of a "zip bomb". It was not opened.`;
  return null;
}

const IMAGE_TYPES:Record<string,string>={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',bmp:'image/bmp',avif:'image/avif',ico:'image/x-icon'};
const TEXT_EXTENSIONS=new Set(['txt','md','markdown','csv','tsv','json','xml','html','htm','xhtml','css','js','mjs','ts','tsx','jsx','log','ini','cfg','conf','yml','yaml','toml','srt','vtt','tex','sql','py','rb','php','java','c','h','cpp','hpp','cs','go','rs','sh','bat','ps1','svg','env','gitignore','properties','rtf']);

export type PreviewKind='image'|'svg'|'text'|null;
/** How a file may be previewed: raster images as <img>, SVG as an <img> data URL, text as plain text. Never as markup. */
export function previewKind(name:string):PreviewKind{
  const ext=splitExtension(name.toLowerCase()).ext||name.toLowerCase().replace(/^\./,'');
  if(ext==='svg')return 'svg';
  if(IMAGE_TYPES[ext])return 'image';
  if(TEXT_EXTENSIONS.has(ext))return 'text';
  return null;
}

/** MIME type for a downloaded or previewed entry: known images and plain text keep theirs, everything else is opaque. */
export function safeMimeType(name:string){
  const ext=splitExtension(name.toLowerCase()).ext;
  if(IMAGE_TYPES[ext])return IMAGE_TYPES[ext];
  if(['txt','csv','tsv','log','md'].includes(ext))return 'text/plain';
  return 'application/octet-stream';
}

/** True when the first bytes look like binary data (NUL bytes or many control characters). */
export function looksBinary(bytes:Uint8Array){
  const sample=bytes.subarray(0,8192);
  let control=0;
  for(const b of sample){if(b===0)return true;if(b<9||(b>13&&b<32))control++}
  return sample.length>0&&control/sample.length>0.1;
}
