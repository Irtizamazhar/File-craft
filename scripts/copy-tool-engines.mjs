// Copies the browser engines used by the standalone image tools from installed packages into public/engines
// (git-ignored, like the other engines) and writes their licence notices to public/licenses.
//  - Tesseract.js worker + LSTM WebAssembly cores and 4.0.0_best_int language data (Image to Text).
//  - libheif WebAssembly build from libheif-js, served unmodified so the LGPL library stays replaceable (HEIC to JPG).
import {mkdir,copyFile,readFile,writeFile,access} from 'node:fs/promises';

const languages=[...(await readFile('lib/everyday-tools/ocr-languages.ts','utf8')).matchAll(/code:'([a-z_]+)'/g)].map(match=>match[1]);
if(!languages.length)throw Error('No OCR languages found in lib/everyday-tools/ocr-languages.ts.');

const missing=async path=>access(path).then(()=>false,()=>true);
const sources=[
  'node_modules/tesseract.js/dist/worker.min.js',
  'node_modules/libheif-js/libheif-wasm/libheif.js',
  ...languages.map(code=>`node_modules/@tesseract.js-data/${code}/4.0.0_best_int/${code}.traineddata.gz`)
];
for(const path of sources)if(await missing(path))throw Error(`${path} is missing. Run npm install before building.`);

await mkdir('public/engines/tesseract/core',{recursive:true});
await mkdir('public/engines/tesseract/lang',{recursive:true});
await mkdir('public/engines/libheif',{recursive:true});
await mkdir('public/licenses',{recursive:true});

await copyFile('node_modules/tesseract.js/dist/worker.min.js','public/engines/tesseract/worker.min.js');
// The tool runs Tesseract with OEM.LSTM_ONLY and picks the SIMD or plain LSTM build itself.
for(const core of ['tesseract-core-lstm.wasm.js','tesseract-core-simd-lstm.wasm.js'])
  await copyFile('node_modules/tesseract.js-core/'+core,'public/engines/tesseract/core/'+core);
for(const code of languages)
  await copyFile(`node_modules/@tesseract.js-data/${code}/4.0.0_best_int/${code}.traineddata.gz`,`public/engines/tesseract/lang/${code}.traineddata.gz`);
for(const file of ['libheif.js','libheif.wasm'])
  await copyFile('node_modules/libheif-js/libheif-wasm/'+file,'public/engines/libheif/'+file);

await copyFile('node_modules/tesseract.js/LICENSE.md','public/licenses/Tesseract.js-Apache-2.0.txt');
await copyFile('node_modules/tesseract.js-core/LICENSE','public/licenses/Tesseract-OCR-Apache-2.0.txt');
await copyFile('node_modules/libheif-js/libheif-wasm/LICENSE','public/licenses/libheif-LGPL-3.0.txt');
const heifVersion=JSON.parse(await readFile('node_modules/libheif-js/package.json','utf8')).version;
await writeFile('public/licenses/THIRD-PARTY-ENGINES.txt',[
  'Engines used by the Editgoo Image to Text and HEIC to JPG tools.',
  '',
  'Tesseract.js and Tesseract OCR (Apache License 2.0): /engines/tesseract/worker.min.js and /engines/tesseract/core/.',
  'See Tesseract.js-Apache-2.0.txt and Tesseract-OCR-Apache-2.0.txt.',
  `Tesseract language data (${languages.join(', ')}) from the tesseract-ocr tessdata project, distributed in the`,
  '@tesseract.js-data packages, licensed under the Apache License 2.0: /engines/tesseract/lang/.',
  '',
  `libheif (https://github.com/strukturag/libheif) compiled to WebAssembly by libheif-js ${heifVersion}`,
  '(https://github.com/catdad-experiments/libheif-js), licensed under the GNU Lesser General Public License v3.0.',
  'It is served unmodified as separate files at /engines/libheif/libheif.js and /engines/libheif/libheif.wasm and can be',
  'replaced with another build of the same interface. Source code is available at the addresses above. See libheif-LGPL-3.0.txt.',
  ''
].join('\n'));
console.log(`Image tool engines ready: Tesseract.js (${languages.length} languages) and libheif ${heifVersion}.`);

// LAME (LGPL) is compiled into @mediabunny/mp3-encoder, which MP4 to MP3 and Audio Cutter use for MP3 output.
await copyFile('node_modules/@mediabunny/mp3-encoder/licenses/lame/COPYING','public/licenses/LAME-LGPL.txt');
console.log('LAME licence copied for the MP3 encoder.');
