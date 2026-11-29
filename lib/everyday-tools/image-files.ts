/** File checks shared by the image tools. They read the file signature, so a renamed file is not accepted. */
export type ImageKind='jpeg'|'png'|'webp'|'gif'|'heic'|'heif'|'avif';

const ascii=(bytes:Uint8Array,start:number,end:number)=>String.fromCharCode(...bytes.subarray(start,end));
const HEVC_BRANDS=new Set(['heic','heix','hevc','hevx','heim','heis','hevm','hevs']);

/** Identifies an image from its first bytes (read at least 64). */
export function sniffImage(bytes:Uint8Array):ImageKind|null{
  if(bytes.length>=3&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff)return 'jpeg';
  if(bytes.length>=8&&[0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a].every((b,i)=>bytes[i]===b))return 'png';
  if(bytes.length>=12&&ascii(bytes,0,4)==='RIFF'&&ascii(bytes,8,12)==='WEBP')return 'webp';
  if(bytes.length>=6&&/^GIF8[79]a$/.test(ascii(bytes,0,6)))return 'gif';
  if(bytes.length>=16&&ascii(bytes,4,8)==='ftyp'){
    const size=Math.min(bytes.length,(bytes[0]<<24|bytes[1]<<16|bytes[2]<<8|bytes[3])>>>0||bytes.length);
    const brands=[ascii(bytes,8,12)];
    for(let i=16;i+4<=size;i+=4)brands.push(ascii(bytes,i,i+4));
    if(brands.some(b=>HEVC_BRANDS.has(b)))return 'heic';
    if(brands.some(b=>b==='avif'||b==='avis'))return 'avif';
    if(brands.some(b=>b==='mif1'||b==='msf1'))return 'heif';
  }
  return null;
}

/** True for an animated WebP (VP8X header with the animation flag set). */
export function isAnimatedWebp(bytes:Uint8Array){
  return bytes.length>=21&&ascii(bytes,12,16)==='VP8X'&&(bytes[20]&0x02)!==0;
}

export async function readHeader(file:Blob,length=64){return new Uint8Array(await file.slice(0,length).arrayBuffer())}

export function formatBytes(bytes:number){
  if(!Number.isFinite(bytes)||bytes<0)return '—';
  if(bytes<1024)return bytes+' B';
  const units=['KB','MB','GB'];
  let value=bytes/1024,unit=0;
  while(value>=1024&&unit<units.length-1){value/=1024;unit++}
  return (value<10?value.toFixed(1):Math.round(value))+' '+units[unit];
}

/** "Holiday photo.HEIC" + "jpg" → "Holiday photo.jpg". Strips characters that are not allowed in file names. */
export function renameFile(name:string,extension:string,suffix=''){
  const base=(name.replace(/\.[^./\\]{1,8}$/,'')||'image').replace(/[\\/:*?"<>|\u0000-\u001f]+/g,'-').slice(0,120).trim()||'image';
  return `${base}${suffix}.${extension}`;
}

/** Gives every name in a batch a unique spelling, so ZIP entries are not overwritten. */
export function uniqueNames(names:string[]){
  const seen=new Map<string,number>();
  return names.map(name=>{
    const key=name.toLowerCase();
    const count=seen.get(key)??0;
    seen.set(key,count+1);
    if(!count)return name;
    const dot=name.lastIndexOf('.');
    return dot>0?`${name.slice(0,dot)} (${count+1})${name.slice(dot)}`:`${name} (${count+1})`;
  });
}
