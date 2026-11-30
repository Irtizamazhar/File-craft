import type JSZip from 'jszip';
import {checkArchiveLimits} from '../archive-paths';
import {extractBlocks,headingText,type Block} from './blocks';
import {EpubError,elements,hasDrm,isDocument,parseNav,parseNcx,parsePackage,rootfilePath,type XNode} from './epub';
import type {BookImage,RenderInput} from './render';

/**
 * Reads an EPUB (already opened with JSZip) into chapters, images and metadata for renderBook. The XML/XHTML parser
 * and the image converter are passed in: the browser uses DOMParser and a canvas, tests use @xmldom/xmldom.
 */
export type ParseMarkup=(text:string,kind:'xml'|'xhtml')=>XNode;
export type ConvertImage=(bytes:Uint8Array,path:string,type:string)=>Promise<BookImage|null>;
export type ReadProgress=(stage:string,done:number,total:number)=>Promise<void>|void;
export type BookReadResult=RenderInput&{warnings:string[]};

export const EPUB_LIMITS={maxEntries:10_000,maxTotal:1024**3,maxDocument:20*1024**2,maxImage:30*1024**2,maxImages:3000,maxSpine:3000};

const sizeOf=(object:JSZip.JSZipObject)=>(object as unknown as {_data?:{uncompressedSize?:number}})._data?.uncompressedSize??0;

export async function readBook(zip:JSZip,archiveBytes:number,options:{includeCover:boolean},parse:ParseMarkup,convertImage:ConvertImage,progress:ReadProgress=()=>{}):Promise<BookReadResult>{
  const objects=Object.values(zip.files).filter(object=>!object.dir);
  const problem=checkArchiveLimits(objects.length,objects.reduce((sum,object)=>sum+sizeOf(object),0),archiveBytes,{maxEntries:EPUB_LIMITS.maxEntries,maxTotal:EPUB_LIMITS.maxTotal,maxRatio:100,ratioFloor:200*1024**2});
  if(problem)throw new EpubError(problem.replace(/archive/g,'EPUB'));
  const read=async(path:string,limit:number)=>{
    const object=zip.file(path);
    if(!object)return null;
    if(sizeOf(object)>limit)throw new EpubError(`${path} inside the EPUB is too large to convert in the browser.`);
    return object;
  };

  const encryption=zip.file('META-INF/encryption.xml');
  if(encryption&&hasDrm(parse(await encryption.async('string'),'xml')))
    throw new EpubError('This EPUB is protected with DRM (its content is encrypted), so it cannot be converted. Only DRM-free EPUB files can be converted.');
  const container=zip.file('META-INF/container.xml');
  if(!container)throw new EpubError('This file is not a valid EPUB: META-INF/container.xml is missing.');
  const opfPath=rootfilePath(parse(await container.async('string'),'xml'));
  const opfObject=await read(opfPath,EPUB_LIMITS.maxDocument);
  if(!opfObject)throw new EpubError(`The package document ${opfPath} listed in the EPUB is missing.`);
  const book=parsePackage(parse(await opfObject.async('string'),'xml'),opfPath);
  if(book.spine.length>EPUB_LIMITS.maxSpine)throw new EpubError('This EPUB has too many chapters to convert in the browser.');

  // Chapter titles from the table of contents (EPUB 3 nav first, then the EPUB 2 NCX).
  const titles=new Map<string,string>();
  for(const [path,kind] of [[book.nav,'nav'],[book.ncx,'ncx']] as const){
    if(!path||titles.size)continue;
    try{
      const object=await read(path,EPUB_LIMITS.maxDocument);
      if(!object)continue;
      const doc=parse(await object.async('string'),kind==='nav'?'xhtml':'xml');
      for(const entry of kind==='nav'?parseNav(doc,path):parseNcx(doc,path))if(!titles.has(entry.href))titles.set(entry.href,entry.title);
    }catch{/* a broken table of contents only costs the chapter titles */}
  }

  const warnings:string[]=[];
  const chapters:{title:string|null;blocks:Block[]}[]=[];
  let skipped=0;
  const documents=book.spine.filter(item=>{if(isDocument(item))return true;skipped++;return false});
  if(!documents.length)throw new EpubError('This EPUB has no text chapters to convert (it may contain only images or SVG pages).');
  for(const [index,item] of documents.entries()){
    await progress('Reading chapters…',index,documents.length);
    const object=await read(item.href,EPUB_LIMITS.maxDocument);
    if(!object){skipped++;continue}
    const doc=parse(await object.async('string'),'xhtml');
    const body=elements(doc,'body')[0]??doc;
    const blocks=extractBlocks(body,item.href);
    if(!blocks.length)continue;
    const heading=blocks.find(block=>block.kind==='heading');
    chapters.push({title:titles.get(item.href)??(heading?headingText(heading):null),blocks});
  }
  if(skipped)warnings.push(`${skipped} ${skipped===1?'part of the book was':'parts of the book were'} skipped because ${skipped===1?'it is':'they are'} not text (for example SVG-only pages) or missing from the file.`);

  // A first chapter that only shows the cover image is dropped when the cover gets its own page.
  if(options.includeCover&&book.cover&&chapters[0]&&chapters[0].blocks.every(block=>block.kind==='image')&&chapters[0].blocks.some(block=>block.kind==='image'&&block.src===book.cover))chapters.shift();
  if(!chapters.length)throw new EpubError('No readable text was found in this EPUB.');

  const wanted=new Set<string>();
  for(const chapter of chapters)for(const block of chapter.blocks)if(block.kind==='image')wanted.add(block.src);
  if(options.includeCover&&book.cover)wanted.add(book.cover);
  if(wanted.size>EPUB_LIMITS.maxImages)throw new EpubError(`This EPUB has more than ${EPUB_LIMITS.maxImages} images, which is too many to convert in the browser.`);
  const typeOf=new Map([...book.manifest.values()].map(item=>[item.href,item.type]));
  const images=new Map<string,BookImage>();
  let missingImages=0,done=0;
  for(const path of wanted){
    await progress('Reading images…',done++,wanted.size);
    try{
      const object=await read(path,EPUB_LIMITS.maxImage);
      const converted=object?await convertImage(await object.async('uint8array'),path,typeOf.get(path)??''):null;
      if(converted)images.set(path,converted);else missingImages++;
    }catch{missingImages++}
  }
  if(missingImages)warnings.push(`${missingImages} ${missingImages===1?'image was':'images were'} missing or in a format that could not be converted; ${missingImages===1?'its':'their'} description is shown instead.`);
  return {title:book.title,author:book.author,language:book.language,chapters,images,cover:book.cover,warnings};
}
