// Downloads the Whisper base speech model used by the Audio to Text tool into public/models/whisper-base
// (git-ignored) from a pinned Hugging Face revision, verifying every file's SHA-256.
// Never fails the install or build: if the download is not possible, only the Audio to Text tool reports that its
// model is unavailable, and the rest of the site is unaffected. Re-run with `npm run setup:speech-model`.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';

const revision='27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c';
const base=`https://huggingface.co/onnx-community/whisper-base/resolve/${revision}/`;
const dir='public/models/whisper-base/';
const files=[
  ['onnx/encoder_model_quantized.onnx','encoder_model_quantized.onnx','5862993336bf33acd23736071aae2b32261d3b1b2f37780194460d4ef974dd46'],
  ['onnx/decoder_model_merged_quantized.onnx','decoder_model_merged_quantized.onnx','fa3ef9902734ce5ae6f9ef2bdb2ba9a6c4b5785b09f4f420ce036573dc9d090b'],
  ['vocab.json','vocab.json','50d6a919f0a0601d56a04eb583c780d18553aa388254ba3158eb6a00f13e2c1a'],
  ['added_tokens.json','added_tokens.json','9715fd2243b6f06a5858b5e32950d2853f73dd5bc201aafcf76f5082a2d8acd1'],
  ['generation_config.json','generation_config.json','61070cf8de25b1e9256e8e102ded49d8d24a8369ed36ef84fdf21549e68125a0'],
  ['config.json','config.json','f4d0608f7d918166da7edb3e188de5ef1bfe70d9802e785d271fd88111e9cf4b']
];
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');

try{
  await mkdir(dir,{recursive:true});
  for(const [remote,local,hash] of files){
    const path=dir+local;
    try{if(sha(await readFile(path))===hash){console.log(path+' verified');continue}}catch{/* not downloaded yet */}
    const response=await fetch(base+remote,{signal:AbortSignal.timeout(900000)});
    if(!response.ok)throw Error(`HTTP ${response.status} for ${remote}`);
    const bytes=Buffer.from(await response.arrayBuffer());
    if(sha(bytes)!==hash)throw Error(`Checksum mismatch for ${remote}`);
    await writeFile(path,bytes);
    console.log(path+': '+bytes.length+' bytes');
  }
  await writeFile('public/licenses/Whisper-MIT.txt',[
    'Audio to Text uses OpenAI Whisper (base), released under the MIT License by OpenAI (https://github.com/openai/whisper),',
    `in the ONNX export published at https://huggingface.co/onnx-community/whisper-base (revision ${revision}).`,
    '','MIT License','','Copyright (c) 2022 OpenAI','',
    'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:',
    '','The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.',
    '','THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.',''
  ].join('\n'));
  console.log('Speech model ready.');
}catch(error){
  console.warn(`Speech model not installed (${error.message}). Audio to Text will report that its model is unavailable; run "npm run setup:speech-model" to retry. The rest of the site is unaffected.`);
}
