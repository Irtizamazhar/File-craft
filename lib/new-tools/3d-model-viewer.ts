/**
 * Online 3D Model Viewer: file selection rules, glTF inspection and number formatting.
 * Rendering lives in components/new-tools/3d-model-viewer/engine.ts (three.js, loaded on demand).
 */
export type ModelFormat='glb'|'gltf'|'obj'|'stl'|'ply';
export const MODEL_EXTENSIONS:readonly ModelFormat[]=['glb','gltf','obj','stl','ply'];
/** Companion files that may be chosen together with a model (buffers, materials, textures). */
export const COMPANION_EXTENSIONS=['bin','mtl','png','jpg','jpeg','webp','gif','bmp','ktx2','tga'] as const;
export const MAX_FILE_BYTES=200*1024*1024;
export const MAX_TOTAL_BYTES=300*1024*1024;
export const ACCEPT='.glb,.gltf,.obj,.stl,.ply,.bin,.mtl,.png,.jpg,.jpeg,.webp';

export type ViewSettings={
  autoRotate:boolean;ambient:number;directional:number;azimuth:number;elevation:number;environment:boolean;
  background:string;wireframe:boolean;grid:boolean;axes:boolean;smooth:boolean;
};
export const DEFAULT_VIEW:ViewSettings={autoRotate:false,ambient:.6,directional:1.6,azimuth:45,elevation:40,environment:true,background:'#eef0f4',wireframe:false,grid:true,axes:false,smooth:true};
export type ModelInfo={
  name:string;format:ModelFormat;vertices:number;triangles:number;meshes:number;materials:number;textures:number;
  size:{x:number;y:number;z:number};animations:number;points:boolean;warnings:string[];
};

export const extensionOf=(name:string)=>{const m=/\.([a-z0-9]+)$/i.exec(name);return m?m[1].toLowerCase():''};
export const formatLabel:Record<ModelFormat,string>={glb:'glTF binary (GLB)',gltf:'glTF',obj:'Wavefront OBJ',stl:'STL',ply:'PLY'};

type NamedFile={name:string;size:number};
export type Selection<T extends NamedFile>={model:T;format:ModelFormat;companions:T[];ignored:string[]};

/** Picks the model to open from the selected files (GLB > glTF > OBJ > STL > PLY) and validates sizes. */
export function pickModel<T extends NamedFile>(files:readonly T[]):Selection<T>{
  if(!files.length)throw Error('Choose a 3D model file.');
  let total=0;
  for(const f of files){
    if(!f.size)throw Error(`${f.name} is empty.`);
    if(f.size>MAX_FILE_BYTES)throw Error(`${f.name} is larger than 200 MB. Choose a smaller model.`);
    total+=f.size;
  }
  if(total>MAX_TOTAL_BYTES)throw Error('The selected files add up to more than 300 MB. Choose fewer or smaller files.');
  for(const format of MODEL_EXTENSIONS){
    const model=files.find(f=>extensionOf(f.name)===format);
    if(model){
      const companions=files.filter(f=>f!==model&&(COMPANION_EXTENSIONS as readonly string[]).includes(extensionOf(f.name)));
      const ignored=files.filter(f=>f!==model&&!companions.includes(f)).map(f=>f.name);
      return {model,format,companions,ignored};
    }
  }
  const names=files.map(f=>f.name).join(', ');
  if(files.some(f=>['fbx','dae','3ds','blend','usdz','usd','3mf','max','c4d','skp'].includes(extensionOf(f.name))))
    throw Error(`${names}: this format is not supported. Export the model as GLB, glTF, OBJ, STL or PLY and try again.`);
  throw Error('No GLB, glTF, OBJ, STL or PLY file was selected. Textures, .bin and .mtl files must be chosen together with their model.');
}

/** Last path segment of a resource reference, URL-decoded, for matching against the selected files. */
export function resourceName(uri:string){
  const clean=uri.split(/[?#]/)[0].replace(/\\/g,'/');
  const last=clean.slice(clean.lastIndexOf('/')+1);
  try{return decodeURIComponent(last)}catch{return last}
}
/**
 * True for references the viewer must never fetch: a URL scheme other than data: or blob: (http:, https:, file:…)
 * or a protocol-relative //host path. Windows paths such as C:\textures\a.png are local names, matched by file name.
 */
export function isExternalReference(uri:string){
  return (/^[a-z][a-z0-9+.-]+:/i.test(uri)&&!/^(data|blob):/i.test(uri))||uri.startsWith('//');
}

const UNSUPPORTED_EXTENSIONS:Record<string,string>={
  KHR_draco_mesh_compression:'Draco mesh compression',
  KHR_texture_basisu:'Basis Universal (KTX2) textures'
};
export type GltfInfo={extensionsUsed:string[];unsupported:string[];buffers:string[];images:string[];meshopt:boolean};

/** Reads the extensions and external resources a glTF file needs. */
export function inspectGltfJson(json:unknown):GltfInfo{
  if(!json||typeof json!=='object')throw Error('This glTF file is not valid JSON.');
  const doc=json as {asset?:{version?:string};extensionsUsed?:unknown;extensionsRequired?:unknown;buffers?:{uri?:string}[];images?:{uri?:string}[]};
  if(!doc.asset||typeof doc.asset.version!=='string')throw Error('This file is not a glTF 2.0 model (the asset version is missing).');
  if(!doc.asset.version.startsWith('2'))throw Error(`This is a glTF ${doc.asset.version} file. Only glTF 2.0 is supported; convert it with a current exporter.`);
  const list=(v:unknown)=>Array.isArray(v)?v.filter((x):x is string=>typeof x==='string'):[];
  const extensionsUsed=[...new Set([...list(doc.extensionsUsed),...list(doc.extensionsRequired)])];
  const unsupported=extensionsUsed.filter(e=>e in UNSUPPORTED_EXTENSIONS).map(e=>UNSUPPORTED_EXTENSIONS[e]);
  const uris=(items:{uri?:string}[]|undefined)=>(items??[]).map(i=>i.uri).filter((u):u is string=>typeof u==='string'&&!u.startsWith('data:'));
  return {extensionsUsed,unsupported,buffers:uris(doc.buffers),images:uris(doc.images),meshopt:extensionsUsed.includes('EXT_meshopt_compression')||extensionsUsed.includes('KHR_meshopt_compression')};
}

/** Extracts the JSON chunk of a GLB container (binary glTF). */
export function glbJson(buffer:ArrayBuffer):unknown{
  if(buffer.byteLength<20)throw Error('This GLB file is too short to be valid.');
  const view=new DataView(buffer);
  if(view.getUint32(0,true)!==0x46546c67)throw Error('This file does not start with a GLB header. It may be damaged or not a GLB model.');
  const version=view.getUint32(4,true);
  if(version!==2)throw Error(`This is a GLB version ${version} file. Only glTF 2.0 (GLB version 2) is supported.`);
  const length=view.getUint32(12,true),type=view.getUint32(16,true);
  if(type!==0x4e4f534a||20+length>buffer.byteLength)throw Error('The GLB file is damaged: its JSON chunk is missing.');
  try{return JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,length)))}
  catch{throw Error('The GLB file is damaged: its JSON chunk cannot be read.')}
}

/** Required companion files that are not among the selected files. */
export function missingResources(info:GltfInfo,selected:readonly string[]){
  const names=new Set(selected.map(n=>n.toLowerCase()));
  return [...info.buffers,...info.images].filter(uri=>!isExternalReference(uri)&&!names.has(resourceName(uri).toLowerCase())).map(resourceName);
}

/** Triangle count of a geometry drawn as triangles: indexed geometries use the index, others the vertex count. */
export function triangleCount(indexCount:number|null,vertexCount:number,instances=1){
  return Math.floor((indexCount??vertexCount)/3)*Math.max(1,instances);
}

/** Readable model size: 3 significant figures, no trailing zeros. */
export function formatDimension(value:number){
  if(!Number.isFinite(value))return '—';
  if(value===0)return '0';
  const abs=Math.abs(value);
  const digits=abs>=100?0:abs>=10?1:abs>=1?2:Math.min(6,2-Math.floor(Math.log10(abs)));
  return Number(value.toFixed(digits)).toLocaleString('en-US',{maximumFractionDigits:digits});
}

/** Camera distance that fits a sphere of the given radius in a perspective view (vertical FOV in degrees). */
export function fitDistance(radius:number,fovDegrees:number,aspect:number){
  const vertical=fovDegrees*Math.PI/180;
  const horizontal=2*Math.atan(Math.tan(vertical/2)*Math.max(.1,aspect));
  const limiting=Math.min(vertical,horizontal);
  return Math.max(radius,1e-6)/Math.sin(limiting/2)*1.15;
}

/** Direction of the key light from azimuth/elevation in degrees (y up). */
export function lightDirection(azimuth:number,elevation:number){
  const a=azimuth*Math.PI/180,e=elevation*Math.PI/180;
  return {x:Math.cos(e)*Math.sin(a),y:Math.sin(e),z:Math.cos(e)*Math.cos(a)};
}
