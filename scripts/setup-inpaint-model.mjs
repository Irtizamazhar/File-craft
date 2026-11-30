// Downloads the MI-GAN inpainting model (MIT licence, Picsart AI Research) used by the AI Object Remover.
// Pinned to a Hugging Face revision and checked against a SHA-256 hash. Like the speech model, a failed download does
// not fail npm install or the build: the tool then shows that the model is unavailable.
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';

const revision='406830d0fa60666da0071c342ad2fbc8f30c5c64';
const base=`https://huggingface.co/andraniksargsyan/migan/resolve/${revision}/`;
const model='public/models/migan_pipeline_v2.onnx';
const sha='6f1f3530a1a2324b19752018ce756088b07973cda8d7d890034ace5c8a48c40b';

async function get(url,path,hash){
  try{
    const old=await readFile(path);
    if(!hash||createHash('sha256').update(old).digest('hex')===hash){console.log(path+' verified');return}
  }catch{/* not downloaded yet */}
  const response=await fetch(url,{signal:AbortSignal.timeout(hash?600000:30000)});
  if(!response.ok)throw Error('HTTP '+response.status+' for '+url);
  const bytes=Buffer.from(await response.arrayBuffer());
  if(hash&&createHash('sha256').update(bytes).digest('hex')!==hash)throw Error('Checksum mismatch for '+path);
  await writeFile(path,bytes);
  console.log(path+': '+bytes.length+' bytes');
}

try{
  await mkdir('public/models',{recursive:true});
  await mkdir('public/licenses',{recursive:true});
  await get(base+'LICENSE','public/licenses/MI-GAN-MIT.txt');
  await get(base+'migan_pipeline_v2.onnx',model,sha);
}catch(error){
  console.warn('MI-GAN inpainting model not installed ('+(error instanceof Error?error.message:String(error))+'). Run "npm run setup:inpaint-model" later; the AI Object Remover shows a message until then.');
}
