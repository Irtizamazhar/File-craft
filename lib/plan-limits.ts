/**
 * File limits of the browser tools, by plan. Free keeps the limits Editgoo always had. Processing runs on the user's
 * device (files are never uploaded), so these limits protect the browser, not the server: Pro values stay within what
 * a desktop browser handles reliably, one file at a time per queue slot.
 */
export type FileLimits={files:number;fileBytes:number;totalBytes:number};
const MB=1048576;
export const FREE_LIMITS:FileLimits={files:12,fileBytes:15*MB,totalBytes:45*MB};
export const PRO_LIMITS:FileLimits={files:30,fileBytes:50*MB,totalBytes:200*MB};
export const limitsFor=(pro:boolean)=>pro?PRO_LIMITS:FREE_LIMITS;
export const describeLimits=(l:FileLimits)=>`${l.fileBytes/MB} MB per file · ${l.totalBytes/MB} MB per task · up to ${l.files} files`;
export const mb=(bytes:number)=>(bytes/MB).toFixed(bytes<10*MB?1:0)+' MB';

/**
 * Catalog tools that take one file and can repeat the same settings on several files ("Choose multiple files").
 * Tools that combine files (merge, images to PDF) are already multi-file; tools whose settings depend on one
 * document (page ranges, form fields, metadata values, crop boxes, comparing) stay single-file.
 */
export const BATCH_TOOLS:readonly string[]=[
  'compress-pdf','rotate-pdf','add-page-numbers','watermark-pdf','grayscale-pdf','repair-pdf','flatten-pdf','remove-blank-pages',
  'pdf-to-text','pdf-to-jpg','pdf-to-png','pdf-to-word','pdf-to-excel','pdf-to-powerpoint',
  'text-to-pdf','txt-to-docx','docx-to-pdf','docx-to-txt','docx-to-html','html-to-docx',
  'xlsx-to-pdf','xlsx-to-csv','xlsx-to-html','csv-to-xlsx','pptx-to-txt',
  'jpg-to-png','jpg-to-webp','png-to-jpg','png-to-webp','webp-to-jpg',
  'resize-image','rotate-image','compress-image','strip-image-metadata',
];

export type Rejected={name:string;reason:string};
/**
 * Splits newly chosen files into those that fit next to the files already selected and those that do not, with the
 * reason. Order is kept; a file that would break the count or total limit is refused, later smaller files may fit.
 */
export function fitSelection<T extends {name:string;size:number}>(existing:readonly T[],incoming:readonly T[],limits:FileLimits,accept:string){
  const allowed=accept.split(',').map(x=>x.trim().toLowerCase());
  const accepted:T[]=[],rejected:Rejected[]=[];
  let count=existing.length,total=existing.reduce((n,f)=>n+f.size,0);
  for(const file of incoming){
    const ext='.'+(file.name.split('.').pop()||'').toLowerCase();
    if(!allowed.includes(ext))rejected.push({name:file.name,reason:'unsupported format'});
    else if(!file.size)rejected.push({name:file.name,reason:'empty file'});
    else if(file.size>limits.fileBytes)rejected.push({name:file.name,reason:`larger than ${limits.fileBytes/MB} MB`});
    else if(count+1>limits.files)rejected.push({name:file.name,reason:`over the ${limits.files}-file limit`});
    else if(total+file.size>limits.totalBytes)rejected.push({name:file.name,reason:`over the ${limits.totalBytes/MB} MB total`});
    else{accepted.push(file);count++;total+=file.size}
  }
  return {accepted,rejected};
}

/** Runs `worker` over the items with at most `concurrency` running at once. A failed item does not stop the others. */
export async function runQueue<T>(items:readonly T[],worker:(item:T,index:number)=>Promise<void>,concurrency=2){
  let next=0;
  const lane=async()=>{while(next<items.length){const i=next++;try{await worker(items[i],i)}catch{/* reported by the worker */}}};
  await Promise.all(Array.from({length:Math.min(concurrency,items.length)},lane));
}
