'use client';
/** A file chosen by the user together with its folder path relative to what they picked ("photos/2026/a.jpg"). */
export type PickedFile={file:File;path:string};

type Entry={isFile:boolean;isDirectory:boolean;name:string;fullPath:string};
type FileEntry=Entry & {file(success:(file:File)=>void,failure?:(error:unknown)=>void):void};
type DirectoryEntry=Entry & {createReader():{readEntries(success:(entries:Entry[])=>void,failure?:(error:unknown)=>void):void}};

/** Files from an <input type="file"> (with or without webkitdirectory), keeping each file's relative folder path. */
export function filesFromInput(list:FileList|null):PickedFile[]{
  return Array.from(list??[]).map(file=>({file,path:(file as File & {webkitRelativePath?:string}).webkitRelativePath||file.name}));
}

/**
 * Reads dropped files and folders. Folder entries must be taken from the DataTransfer synchronously inside the drop
 * handler, so call this before the first await. Stops after `limit` files.
 */
export function filesFromDrop(transfer:DataTransfer,limit:number):Promise<PickedFile[]>{
  const entries=Array.from(transfer.items??[]).filter(item=>item.kind==='file')
    .map(item=>(item as DataTransferItem & {webkitGetAsEntry?:()=>Entry|null}).webkitGetAsEntry?.()??null);
  const plain=Array.from(transfer.files??[]);
  if(!entries.length||entries.some(entry=>!entry))return Promise.resolve(plain.map(file=>({file,path:file.name})));
  return walk(entries as Entry[],limit);
}

async function walk(roots:Entry[],limit:number){
  const out:PickedFile[]=[];
  const queue=[...roots];
  while(queue.length&&out.length<=limit){
    const entry=queue.shift()!;
    if(entry.isFile){
      const file=await new Promise<File|null>(resolve=>(entry as FileEntry).file(resolve,()=>resolve(null)));
      if(file)out.push({file,path:entry.fullPath.replace(/^\/+/,'')||file.name});
    }else if(entry.isDirectory){
      const reader=(entry as DirectoryEntry).createReader();
      // readEntries returns the folder contents in batches (about 100 at a time in Chrome) until it returns none.
      for(;;){
        const batch=await new Promise<Entry[]>(resolve=>reader.readEntries(resolve,()=>resolve([])));
        if(!batch.length)break;
        queue.push(...batch);
        if(out.length+queue.length>limit*4)break;
      }
    }
  }
  return out;
}

const COMPRESSED=/\.(jpe?g|png|gif|webp|avif|heic|heif|mp3|m4a|aac|ogg|opus|flac|mp4|m4v|mov|webm|mkv|avi|zip|rar|7z|gz|tgz|bz2|xz|zst|docx|xlsx|pptx|odt|ods|odp|epub|jar|apk|pdf|woff2?)$/i;
/** True for formats that are already compressed, where DEFLATE gains almost nothing. */
export function alreadyCompressed(name:string){return COMPRESSED.test(name)}
