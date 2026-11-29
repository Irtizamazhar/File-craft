'use client';
import {useCallback,useEffect,useRef,useState} from 'react';

/** Copies text with the Clipboard API, falling back to a hidden textarea where the API is unavailable. */
export async function copyText(text:string){
  try{
    if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(text);return true}
  }catch{/* fall back below */}
  try{
    const area=document.createElement('textarea');
    area.value=text;area.setAttribute('readonly','');
    Object.assign(area.style,{position:'fixed',top:'0',left:'0',opacity:'0'});
    document.body.append(area);area.select();
    const copied=document.execCommand('copy');
    area.remove();
    return copied;
  }catch{return false}
}

/** Returns a label that reads "Copied" (or "Copy failed") for two seconds after copying. */
export function useCopy(idle='Copy'){
  const [label,setLabel]=useState(idle);
  const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  useEffect(()=>()=>clearTimeout(timer.current),[]);
  const copy=useCallback(async(text:string)=>{
    const done=await copyText(text);
    setLabel(done?'Copied':'Copy failed');
    clearTimeout(timer.current);
    timer.current=setTimeout(()=>setLabel(idle),2000);
    return done;
  },[idle]);
  return {label,copy};
}

/** Saves a blob through a temporary link. The object URL is released after the download has started. */
export function downloadBlob(blob:Blob,name:string){
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');
  link.href=url;link.download=name;link.rel='noopener';
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60_000);
}

/** Keeps track of object URLs created by a component and revokes any that are left when it unmounts. */
export function useObjectUrls(){
  const urls=useRef(new Set<string>());
  useEffect(()=>{const set=urls.current;return ()=>{set.forEach(url=>URL.revokeObjectURL(url));set.clear()}},[]);
  return {
    create:useCallback((blob:Blob)=>{const url=URL.createObjectURL(blob);urls.current.add(url);return url},[]),
    revoke:useCallback((url?:string|null)=>{if(url&&urls.current.delete(url))URL.revokeObjectURL(url)},[])
  };
}

export type DecodedImage={source:CanvasImageSource;width:number;height:number;close():void};

/** Decodes an image file with the browser's own decoder, applying the EXIF orientation. */
export async function decodeImage(file:Blob):Promise<DecodedImage>{
  if(typeof createImageBitmap==='function'){
    for(const options of [{imageOrientation:'from-image',premultiplyAlpha:'none'} as ImageBitmapOptions,undefined]){
      try{const bitmap=await createImageBitmap(file,options);return {source:bitmap,width:bitmap.width,height:bitmap.height,close:()=>bitmap.close()}}catch{/* try the next way */}
    }
  }
  const url=URL.createObjectURL(file);
  try{
    const image=new Image();
    image.decoding='async';
    image.src=url;
    await image.decode();
    return {source:image,width:image.naturalWidth,height:image.naturalHeight,close:()=>{}};
  }catch{
    throw Error('This image could not be opened. The file may be damaged or in a format your browser cannot read.');
  }finally{URL.revokeObjectURL(url)}
}

export function canvasToBlob(canvas:HTMLCanvasElement,type:'image/png'|'image/jpeg',quality?:number){
  return new Promise<Blob>((resolve,reject)=>{
    try{
      canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Your browser could not create the image. It may be too large for this device; try a smaller image.')),type,quality);
    }catch{reject(Error('Your browser could not create the image. It may be too large for this device; try a smaller image.'))}
  });
}

/** A 2D canvas of the given size, or a clear error when the device cannot allocate it. */
export function createCanvas(width:number,height:number){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const context=canvas.getContext('2d');
  if(!context||canvas.width!==width||canvas.height!==height)throw Error('This image is too large for your browser to process. Try a smaller image.');
  return {canvas,context};
}
