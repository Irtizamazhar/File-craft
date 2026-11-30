'use client';
import {createCanvas,decodeImage} from '@/components/everyday-tools/client-utils';
import {sniffImage,workingSize} from '@/lib/new-tools/cutout/geometry';

export const IMAGE_ACCEPT='.jpg,.jpeg,.png,.webp';
export const MAX_IMAGE_BYTES=25*1048576;

/**
 * Largest image, in pixels, these tools process at full size. Bigger photos are scaled down when opened (the tool says
 * so). Computers get 16 MP, phones and low-memory devices 8 MP; iOS Safari refuses canvases above 16.7 MP.
 */
export function pixelBudget(){
  const memory=(navigator as Navigator&{deviceMemory?:number}).deviceMemory;
  if(memory!==undefined)return memory>=8?16_000_000:memory>=4?12_000_000:8_000_000;
  return matchMedia('(pointer: coarse)').matches?8_000_000:16_000_000;
}

export type LoadedImage={image:ImageData;original:{width:number;height:number};scaled:boolean;name:string};

/** Checks type and size, decodes with the browser (EXIF orientation applied) and scales to the budget. */
export async function readImage(file:File,maxPixels=pixelBudget(),maxSide=4096):Promise<LoadedImage>{
  if(!file.size)throw Error(`“${file.name}” is empty.`);
  if(file.size>MAX_IMAGE_BYTES)throw Error(`“${file.name}” is larger than 25 MB. Choose a smaller image.`);
  const type=sniffImage(new Uint8Array(await file.slice(0,16).arrayBuffer()));
  if(!type)throw Error(`“${file.name}” is not a JPG, PNG or WebP image.`);
  const decoded=await decodeImage(file);
  try{
    const size=workingSize(decoded.width,decoded.height,maxPixels,maxSide);
    const {context}=createCanvas(size.width,size.height);
    context.imageSmoothingQuality='high';
    context.drawImage(decoded.source,0,0,size.width,size.height);
    return {image:context.getImageData(0,0,size.width,size.height),original:{width:decoded.width,height:decoded.height},scaled:size.scale<1,name:file.name};
  }finally{decoded.close()}
}

/** A canvas holding the given pixels. */
export function canvasOf(data:ImageData){
  const {canvas,context}=createCanvas(data.width,data.height);
  context.putImageData(data,0,0);
  return canvas;
}

/** File name without its extension, safe for downloads. */
export function baseName(name:string){
  return (name.replace(/\.[^.]+$/,'').replace(/[^\w\- ]+/g,'').trim().replace(/\s+/g,'-')||'image').slice(0,60);
}
