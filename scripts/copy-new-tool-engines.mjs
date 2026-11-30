// Copies the browser engines used by the tools added 2026-11-30 (lib/new-tools) from installed packages into
// public/engines (git-ignored, like the other engines) and writes their licence notices to public/licenses.
//  - libarchive.js 2.0.2 (MIT) web worker bundle and libarchive WebAssembly build (BSD-2-Clause), used by the
//    ZIP & RAR File Extractor for RAR, 7Z and TAR archives. Served unmodified at /engines/libarchive/.
import {mkdir,copyFile,access,writeFile} from 'node:fs/promises';

const sources=['node_modules/libarchive.js/dist/worker-bundle.js','node_modules/libarchive.js/dist/libarchive.wasm','node_modules/libarchive.js/LICENSE'];
for(const path of sources){
  try{await access(path)}catch{throw Error(`${path} is missing. Run npm install before building.`)}
}
await mkdir('public/engines/libarchive',{recursive:true});
await mkdir('public/licenses',{recursive:true});
await copyFile('node_modules/libarchive.js/dist/worker-bundle.js','public/engines/libarchive/worker-bundle.js');
await copyFile('node_modules/libarchive.js/dist/libarchive.wasm','public/engines/libarchive/libarchive.wasm');
await copyFile('node_modules/libarchive.js/LICENSE','public/licenses/libarchive.js-MIT.txt');
await writeFile('public/licenses/libarchive-BSD-2-Clause.txt',[
  'libarchive (https://github.com/libarchive/libarchive), compiled to WebAssembly by libarchive.js',
  '(https://github.com/nika-begiashvili/libarchivejs) and served at /engines/libarchive/libarchive.wasm.',
  '',
  'The libarchive distribution as a whole is Copyright by Tim Kientzle and others and is licensed under the',
  'New BSD license (2-clause). Individual files may carry other permissive licences; see the COPYING file at',
  'https://github.com/libarchive/libarchive/blob/master/COPYING for the full text.',
  ''
].join('\n'));
console.log('New tool engines ready: libarchive.js worker and WebAssembly build.');
