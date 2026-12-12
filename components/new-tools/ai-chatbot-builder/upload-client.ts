'use client';
// Chunked, resumable upload to /api/chatbots/<id>/uploads. Each chunk is retried up to 3 times; after that the
// caller can resume with the same upload id, starting from the bytes the server confirms it holds.
type Json={error?:string;received?:number;uploadId?:string;chunkSize?:number;documentId?:string};
export class UploadFailed extends Error{constructor(message:string,public uploadId?:string,public fatal=false){super(message)}}

function send(method:string,url:string,body:Blob|string|null,onProgress?:(loaded:number)=>void,signal?:AbortSignal){
  return new Promise<{status:number;json:Json}>((resolve,reject)=>{
    const xhr=new XMLHttpRequest();
    xhr.open(method,url);
    xhr.setRequestHeader('Content-Type',typeof body==='string'?'application/json':'application/octet-stream');
    if(onProgress)xhr.upload.onprogress=e=>onProgress(e.loaded);
    xhr.onload=()=>{let json:Json={};try{json=JSON.parse(xhr.responseText)}catch{/* not JSON */}resolve({status:xhr.status,json})};
    xhr.onerror=()=>reject(new Error('Network error. Check your connection.'));
    xhr.onabort=()=>reject(new DOMException('Aborted','AbortError'));
    signal?.addEventListener('abort',()=>xhr.abort(),{once:true});
    xhr.send(body);
  });
}
const wait=(ms:number)=>new Promise(r=>setTimeout(r,ms));

export async function uploadDocument(botId:string,file:File,onProgress:(sent:number)=>void,opts:{uploadId?:string;signal?:AbortSignal}={}){
  const base='/api/chatbots/'+botId+'/uploads';
  let uploadId=opts.uploadId,chunkSize=4*1024*1024,offset=0;
  if(uploadId){
    const r=await send('GET',base+'/'+uploadId,null,undefined,opts.signal);
    if(r.status===200)offset=r.json.received||0;else uploadId=undefined;
  }
  if(!uploadId){
    const r=await send('POST',base,JSON.stringify({fileName:file.name,size:file.size,type:file.type}),undefined,opts.signal);
    if(r.status!==201||!r.json.uploadId)throw new UploadFailed(r.json.error||'The upload could not start ('+r.status+').',undefined,r.status>=400&&r.status<500);
    uploadId=r.json.uploadId;chunkSize=r.json.chunkSize||chunkSize;
  }
  onProgress(offset);
  while(offset<file.size){
    const end=Math.min(offset+chunkSize,file.size);
    let attempt=0;
    for(;;){
      try{
        const r=await send('PUT',base+'/'+uploadId+'?offset='+offset,file.slice(offset,end),loaded=>onProgress(offset+loaded),opts.signal);
        if(r.status===200){offset=r.json.received??end;break}
        if(r.status===409&&typeof r.json.received==='number'){offset=r.json.received;break}
        if(r.status<500&&r.status!==408&&r.status!==429)throw new UploadFailed(r.json.error||'Upload failed ('+r.status+').',uploadId,r.status===410||r.status===404);
        throw new Error(r.json.error||'Server error ('+r.status+').');
      }catch(e){
        if(e instanceof UploadFailed||(e instanceof DOMException&&e.name==='AbortError'))throw e;
        if(++attempt>3)throw new UploadFailed((e instanceof Error?e.message:'Upload failed.')+' Select Retry to resume.',uploadId);
        await wait(1000*2**(attempt-1));
      }
    }
    onProgress(offset);
  }
  const done=await send('POST',base+'/'+uploadId,'{}',undefined,opts.signal);
  if(done.status!==200||!done.json.documentId)throw new UploadFailed(done.json.error||'The server could not confirm the upload ('+done.status+').',uploadId,done.status===422);
  return done.json.documentId;
}
