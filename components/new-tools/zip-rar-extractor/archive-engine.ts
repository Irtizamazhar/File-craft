'use client';
import {ARCHIVE_LABELS,checkArchiveLimits,sanitizePath,sniffArchive,uniquePaths,type ArchiveKind} from '@/lib/new-tools/archive-paths';

/**
 * Opens archives in the browser. ZIP uses JSZip; RAR, 7-Zip and TAR (plain or gzip/bzip2/xz-compressed) use
 * libarchive.js (libarchive compiled to WebAssembly, running in a worker from /engines/libarchive/); a single
 * gzip-compressed file uses the browser's DecompressionStream. Entry paths are untrusted and are always shown and saved
 * through sanitizePath. libarchive's nested-object helpers (getFilesObject) are not used: they build objects keyed by
 * entry names, so the worker client's flat listFiles/extractSingleFile/extractFiles calls are used instead.
 */
export const MAX_ZIP_BYTES=1024**3;
export const MAX_OTHER_BYTES=500*1024**2;
export const MAX_ENTRY_PREVIEW=50*1024**2;
export const MAX_DOWNLOAD_ALL=1024**3;

export type Entry={id:number;path:string;original:string;size:number;type:'file'|'link'|'other';date:Date|null};
export type OpenedArchive={
  kind:ArchiveKind;label:string;engine:'JSZip'|'libarchive'|'browser';
  entries:Entry[];folders:number;total:number;
  /** True when entries are encrypted and cannot be read without a (working) password. */
  locked:boolean;
  /** Set when the archive is locked and a password may unlock it (ZIP only). */
  canUsePassword:boolean;
  read(entry:Entry):Promise<Uint8Array>;
  readAll(progress:(done:number,total:number)=>void):Promise<{entry:Entry;data:Uint8Array}[]>;
  unlock(password:string):Promise<void>;
  close():void;
};

export class ArchiveError extends Error{}

type RawEntry={path:string;type:string;size:number;lastModified:number;fileData?:Uint8Array;fileName?:string};
type Client={listFiles():Promise<RawEntry[]>;extractSingleFile(path:string):Promise<RawEntry|undefined>;extractFiles():Promise<RawEntry[]>;hasEncryptedData():Promise<boolean|null>;usePassword(password:string):Promise<void>};

function finish(raw:{path:string;size:number;type:Entry['type'];date:Date|null}[],folders:number){
  const unique=uniquePaths(raw.map(item=>sanitizePath(item.path)||'unnamed'));
  const entries=raw.map((item,index)=>({id:index+1,path:unique[index],original:item.path,size:Math.max(0,item.size||0),type:item.type,date:item.date}));
  return {entries,folders,total:entries.reduce((sum,entry)=>sum+(entry.type==='file'?entry.size:0),0)};
}

function guard(entries:number,total:number,bytes:number){
  const problem=checkArchiveLimits(entries,total,bytes);
  if(problem)throw new ArchiveError(problem);
}

export async function openArchive(file:File):Promise<OpenedArchive>{
  const header=new Uint8Array(await file.slice(0,512).arrayBuffer());
  const kind=sniffArchive(header);
  if(!kind)throw new ArchiveError(`${file.name} is not a supported archive. The extractor opens ZIP, RAR, 7Z and TAR files (including .tar.gz, .tar.bz2 and .tar.xz) and single .gz files.`);
  if(kind==='zstd')throw new ArchiveError('Zstandard (.zst) files are not supported. Supported formats are ZIP, RAR, 7Z, TAR and GZIP.');
  if(kind==='zip'){
    if(file.size>MAX_ZIP_BYTES)throw new ArchiveError('ZIP files up to 1 GB can be opened in the browser.');
    try{return await openZip(file)}
    catch(error){
      if(error instanceof ArchiveError)throw error;
      if(/encrypt/i.test((error as Error).message??''))return openWithLibarchive(file,kind);
      throw new ArchiveError('This ZIP file could not be read. It may be damaged or incomplete. ('+((error as Error).message||'unknown error')+')');
    }
  }
  if(file.size>MAX_OTHER_BYTES)throw new ArchiveError(`${ARCHIVE_LABELS[kind]} files up to 500 MB can be opened in the browser, because the engine keeps the whole archive in memory.`);
  return openWithLibarchive(file,kind);
}

async function openZip(file:File):Promise<OpenedArchive>{
  const {default:JSZip}=await import('jszip');
  const zip=await JSZip.loadAsync(file,{createFolders:false});
  const objects:{object:import('jszip').JSZipObject;size:number;type:Entry['type']}[]=[];
  let folders=0;
  zip.forEach((_path,object)=>{
    if(object.dir){folders++;return}
    const size=(object as unknown as {_data?:{uncompressedSize?:number}})._data?.uncompressedSize??0;
    const mode=typeof object.unixPermissions==='number'?object.unixPermissions:0;
    objects.push({object,size,type:(mode&0o170000)===0o120000?'link':'file'});
  });
  const listed=finish(objects.map(item=>({path:(item.object as unknown as {unsafeOriginalName?:string}).unsafeOriginalName||item.object.name,size:item.size,type:item.type,date:item.object.date??null})),folders);
  guard(listed.entries.length+folders,listed.total,file.size);
  const byId=new Map(listed.entries.map((entry,index)=>[entry.id,objects[index].object]));
  const read=async(entry:Entry)=>{
    const object=byId.get(entry.id);
    if(!object||entry.type!=='file')throw new ArchiveError('This entry cannot be extracted.');
    const data=await object.async('uint8array');
    if(entry.size&&data.length!==entry.size)throw new ArchiveError(`${entry.path} is not the size the archive says it is. The archive may be damaged.`);
    return data;
  };
  return {kind:'zip',label:'ZIP',engine:'JSZip',...listed,locked:false,canUsePassword:false,read,
    async readAll(progress){
      const files=listed.entries.filter(entry=>entry.type==='file');
      const out:{entry:Entry;data:Uint8Array}[]=[];
      for(const [index,entry] of files.entries()){out.push({entry,data:await read(entry)});progress(index+1,files.length)}
      return out;
    },
    async unlock(){},close(){}};
}

async function openWithLibarchive(file:File,kind:ArchiveKind):Promise<OpenedArchive>{
  const {Archive}=await import('libarchive.js');
  Archive.init({workerUrl:'/engines/libarchive/worker-bundle.js'});
  let reader:Awaited<ReturnType<typeof Archive.open>>;
  try{reader=await Archive.open(file)}
  catch{throw new ArchiveError('The archive engine could not start in this browser. Try a current version of Chrome, Edge, Firefox or Safari.')}
  const client=(reader as unknown as {client:Client}).client;
  const close=()=>{void reader.close().catch(()=>{})};
  try{
    let encrypted:boolean|null=null;
    try{encrypted=await client.hasEncryptedData()}catch{encrypted=null}
    const raw=await client.listFiles();
    if(!raw.length){
      close();
      if(kind==='gzip')return openGzip(file);
      if(kind==='bzip2'||kind==='xz')throw new ArchiveError(`This looks like a single ${ARCHIVE_LABELS[kind]}-compressed file rather than a TAR archive. Single .bz2 and .xz files are not supported; .tar.bz2 and .tar.xz archives are.`);
      throw new ArchiveError(encrypted||kind==='7z'
        ?`This ${ARCHIVE_LABELS[kind]} archive could not be listed. It may be damaged, or its file names may be encrypted with a password, which the browser engine cannot decrypt.`
        :`This ${ARCHIVE_LABELS[kind]} archive could not be read. It may be damaged, incomplete or use a feature the browser engine does not support.`);
    }
    const files=raw.filter(item=>item.type!=='DIR');
    const folders=raw.length-files.length;
    const listed=finish(files.map(item=>({path:item.path,size:item.size,type:item.type==='FILE'?'file':item.type==='SYMBOLIC_LINK'?'link':'other',date:item.lastModified?new Date(item.lastModified>1e14?item.lastModified/1e6:item.lastModified*1000):null})),folders);
    guard(raw.length,listed.total,file.size);
    const zipPassword=kind==='zip';
    let locked=!!encrypted;
    const read=async(entry:Entry)=>{
      if(entry.type!=='file')throw new ArchiveError('Links and special entries are not extracted.');
      let result:RawEntry|undefined;
      try{result=await client.extractSingleFile(entry.original)}
      catch(error){throw new ArchiveError(locked?'This entry is encrypted. '+(zipPassword?'Enter the correct password.':'The browser engine cannot decrypt RAR or 7-Zip encryption.'):'This file could not be extracted: '+((error as Error).message||'unknown error'))}
      if(!result?.fileData)throw new ArchiveError('This file could not be extracted from the archive.');
      return result.fileData;
    };
    return {kind,label:ARCHIVE_LABELS[kind],engine:'libarchive',...listed,
      get locked(){return locked},
      canUsePassword:zipPassword,
      read,
      async readAll(progress){
        const all=await client.extractFiles();
        const byPath=new Map<string,Uint8Array>();
        for(const item of all)if(item.type==='FILE'&&item.fileData&&!byPath.has(item.path))byPath.set(item.path,item.fileData);
        const out:{entry:Entry;data:Uint8Array}[]=[];
        const wanted=listed.entries.filter(entry=>entry.type==='file');
        for(const [index,entry] of wanted.entries()){const data=byPath.get(entry.original);if(data)out.push({entry,data});progress(index+1,wanted.length)}
        if(!out.length&&wanted.length)throw new ArchiveError('No files could be extracted. The archive may be encrypted or damaged.');
        return out;
      },
      async unlock(password){
        await client.usePassword(password);
        const smallest=[...listed.entries].filter(entry=>entry.type==='file').sort((a,b)=>a.size-b.size)[0];
        if(!smallest){locked=false;return}
        try{const test=await client.extractSingleFile(smallest.original);if(!test?.fileData)throw Error('no data')}
        catch{throw new ArchiveError('That password did not work, or the archive uses an encryption method the browser engine cannot read.')}
        locked=false;
      },
      close};
  }catch(error){close();throw error instanceof ArchiveError?error:new ArchiveError('This archive could not be read: '+((error as Error).message||'unknown error'))}
}

/** A single gzip-compressed file (not a TAR archive), decompressed with the browser's DecompressionStream. */
async function openGzip(file:File):Promise<OpenedArchive>{
  if(typeof DecompressionStream==='undefined')throw new ArchiveError('Your browser cannot decompress GZIP files. Try a current version of Chrome, Edge, Firefox or Safari.');
  const name=file.name.replace(/\.(gz|gzip)$/i,'')||'decompressed';
  const listed=finish([{path:name,size:0,type:'file',date:file.lastModified?new Date(file.lastModified):null}],0);
  let cached:Uint8Array|null=null;
  const read=async()=>{
    if(cached)return cached;
    const stream=file.stream().pipeThrough(new DecompressionStream('gzip'));
    const reader=stream.getReader();
    const chunks:Uint8Array[]=[];let size=0;
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.length;
      const problem=checkArchiveLimits(1,size,file.size);
      if(problem){await reader.cancel();throw new ArchiveError(problem)}
      chunks.push(value);
    }
    const data=new Uint8Array(size);let offset=0;
    for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.length}
    listed.entries[0].size=size;
    cached=data;
    return data;
  };
  try{await read()}catch(error){throw error instanceof ArchiveError?error:new ArchiveError('This GZIP file could not be decompressed. It may be damaged or incomplete.')}
  listed.total=listed.entries[0].size;
  return {kind:'gzip',label:'GZIP',engine:'browser',...listed,locked:false,canUsePassword:false,read,
    async readAll(progress){const data=await read();progress(1,1);return [{entry:listed.entries[0],data}]},
    async unlock(){},close(){cached=null}};
}
