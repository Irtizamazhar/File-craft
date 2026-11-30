/**
 * three.js scene for the Online 3D Model Viewer. Imported with import() by ModelViewer.tsx, so three.js and its loaders
 * are only downloaded on this page. Model files are read from the device; resource references inside a model are
 * resolved against the files the user selected and are never fetched from the network.
 */
import {
  AmbientLight,AnimationMixer,AxesHelper,Box3,BufferGeometry,Clock,Color,DirectionalLight,GridHelper,Group,LoadingManager,
  Material,Mesh,MeshStandardMaterial,Object3D,PMREMGenerator,PerspectiveCamera,Points,PointsMaterial,Scene,Sphere,Texture,
  Vector3,WebGLRenderer,type AnimationAction,type AnimationClip,type Line,type InstancedMesh
} from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {OBJLoader} from 'three/examples/jsm/loaders/OBJLoader.js';
import {MTLLoader} from 'three/examples/jsm/loaders/MTLLoader.js';
import {STLLoader} from 'three/examples/jsm/loaders/STLLoader.js';
import {PLYLoader} from 'three/examples/jsm/loaders/PLYLoader.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  extensionOf,fitDistance,glbJson,inspectGltfJson,isExternalReference,lightDirection,missingResources,pickModel,resourceName,triangleCount,
  type ModelInfo,type ViewSettings
} from '@/lib/new-tools/3d-model-viewer';

export type Viewer={
  load(files:File[]):Promise<ModelInfo>;
  apply(settings:ViewSettings):void;
  resetView():void;
  setPlaying(playing:boolean):void;
  screenshot():Promise<Blob>;
  dispose():void;
};

const EMPTY='data:application/octet-stream;base64,';
const FOV=45;

function disposeObject(root:Object3D){
  root.traverse(node=>{
    const item=node as Mesh;
    if(item.geometry instanceof BufferGeometry)item.geometry.dispose();
    const materials=item.material?(Array.isArray(item.material)?item.material:[item.material]):[];
    for(const material of materials){
      for(const value of Object.values(material))if(value instanceof Texture)value.dispose();
      material.dispose();
    }
  });
}
function materialsOf(node:Object3D):Material[]{
  const m=(node as Mesh).material;
  return m?(Array.isArray(m)?m:[m]):[];
}

/** Creates the renderer inside `host`. Throws when WebGL is unavailable. */
export function createViewer(host:HTMLElement,initial:ViewSettings,onContextLost:()=>void):Viewer{
  let renderer:WebGLRenderer;
  try{
    renderer=new WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  }catch{
    throw Error('WebGL is not available, so 3D models cannot be shown. Turn on hardware acceleration in your browser settings or try another browser.');
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.setSize(Math.max(1,host.clientWidth),Math.max(1,host.clientHeight));
  renderer.domElement.style.touchAction='none';
  renderer.domElement.setAttribute('aria-label','3D model view. Drag to rotate, scroll or pinch to zoom, right-drag or two-finger drag to pan.');
  renderer.domElement.setAttribute('role','img');
  host.append(renderer.domElement);
  const lost=(event:Event)=>{event.preventDefault();onContextLost()};
  renderer.domElement.addEventListener('webglcontextlost',lost);

  const scene=new Scene();
  const camera=new PerspectiveCamera(FOV,1,.01,1000);
  camera.position.set(3,2,3);
  const controls=new OrbitControls(camera,renderer.domElement);
  controls.enableDamping=true;controls.dampingFactor=.08;controls.autoRotateSpeed=1.5;
  const ambient=new AmbientLight(0xffffff,initial.ambient);
  const key=new DirectionalLight(0xffffff,initial.directional);
  scene.add(ambient,key,key.target);
  const root=new Group();scene.add(root);
  const pmrem=new PMREMGenerator(renderer);
  let environment:Texture|null=null;

  let model:Object3D|null=null,helpers:Object3D[]=[],mixer:AnimationMixer|null=null,action:AnimationAction|null=null,playing=true;
  let radius=1,home={position:new Vector3(3,2,3),target:new Vector3()};
  let stl:{mesh:Mesh;flat:BufferGeometry;smooth:BufferGeometry|null}|null=null;
  let urls:string[]=[];
  let settings={...initial};
  const clock=new Clock();

  const resize=()=>{
    const width=Math.max(1,host.clientWidth),height=Math.max(1,host.clientHeight);
    renderer.setSize(width,height);camera.aspect=width/height;camera.updateProjectionMatrix();
  };
  const observer=new ResizeObserver(resize);observer.observe(host);
  renderer.setAnimationLoop(()=>{
    const delta=clock.getDelta();
    if(mixer&&playing)mixer.update(delta);
    controls.update();
    renderer.render(scene,camera);
  });

  function placeLight(){
    const d=lightDirection(settings.azimuth,settings.elevation);
    key.position.set(d.x*radius*4,d.y*radius*4,d.z*radius*4);key.target.position.set(0,0,0);
  }
  function smoothGeometry(){
    if(!stl)return;
    if(settings.smooth&&!stl.smooth){
      const copy=stl.flat.clone();copy.deleteAttribute('normal');
      const merged=mergeVertices(copy,1e-4);copy.dispose();
      merged.computeVertexNormals();stl.smooth=merged;
    }
    stl.mesh.geometry=settings.smooth&&stl.smooth?stl.smooth:stl.flat;
    for(const m of materialsOf(stl.mesh)){(m as MeshStandardMaterial).flatShading=!settings.smooth;m.needsUpdate=true}
  }
  function apply(next:ViewSettings){
    settings={...next};
    ambient.intensity=settings.ambient;key.intensity=settings.directional;placeLight();
    controls.autoRotate=settings.autoRotate;
    scene.background=new Color(/^#[0-9a-f]{6}$/i.test(settings.background)?settings.background:'#eef0f4');
    if(settings.environment&&!environment)environment=pmrem.fromScene(new RoomEnvironment(),.04).texture;
    scene.environment=settings.environment?environment:null;
    model?.traverse(node=>{for(const m of materialsOf(node))if('wireframe' in m)(m as MeshStandardMaterial).wireframe=settings.wireframe});
    for(const h of helpers)h.visible=h instanceof GridHelper?settings.grid:settings.axes;
    smoothGeometry();
  }

  function clear(){
    if(mixer){mixer.stopAllAction();mixer=null;action=null}
    if(model){root.remove(model);disposeObject(model);model=null}
    if(stl){stl.flat.dispose();stl.smooth?.dispose();stl=null}
    for(const h of helpers){scene.remove(h);disposeObject(h)}
    helpers=[];
    urls.forEach(u=>URL.revokeObjectURL(u));urls=[];
  }

  function frame(object:Object3D){
    object.updateMatrixWorld(true);
    const box=new Box3().setFromObject(object);
    if(box.isEmpty())throw Error('The model contains no visible geometry.');
    const center=box.getCenter(new Vector3()),size=box.getSize(new Vector3());
    object.position.sub(center);
    radius=Math.max(box.getBoundingSphere(new Sphere()).radius,1e-6);
    camera.near=radius/200;camera.far=radius*200;camera.updateProjectionMatrix();
    const distance=fitDistance(radius,FOV,camera.aspect||1);
    const direction=new Vector3(1,.65,1).normalize();
    home={position:direction.multiplyScalar(distance),target:new Vector3()};
    camera.position.copy(home.position);controls.target.copy(home.target);
    controls.minDistance=radius*.05;controls.maxDistance=radius*30;controls.update();
    const span=Math.max(size.x,size.z,radius)*2.2;
    const grid=new GridHelper(span,20,0x9aa0ab,0xd5d9e2);grid.position.y=-size.y/2;
    const axes=new AxesHelper(radius*1.2);
    helpers=[grid,axes];scene.add(grid,axes);
    return size;
  }

  async function load(files:File[]):Promise<ModelInfo>{
    const selection=pickModel(files);
    const {model:file,format,companions}=selection;
    const warnings:string[]=selection.ignored.length?[`Ignored files that are not models, textures, .bin or .mtl: ${selection.ignored.join(', ')}.`]:[];
    clear();
    const byName=new Map<string,string>();
    for(const c of companions){const url=URL.createObjectURL(c);urls.push(url);byName.set(c.name.toLowerCase(),url)}
    const missing=new Set<string>(),blocked=new Set<string>();
    const manager=new LoadingManager();
    manager.setURLModifier(url=>{
      if(/^(data|blob):/i.test(url))return url;
      if(isExternalReference(url)){blocked.add(url);return EMPTY}
      const hit=byName.get(resourceName(url).toLowerCase());
      if(hit)return hit;
      missing.add(resourceName(url));return EMPTY;
    });

    let object:Object3D,clips:AnimationClip[]=[],points=false;
    if(format==='glb'||format==='gltf'){
      const data=format==='glb'?await file.arrayBuffer():await file.text();
      let json:unknown;
      if(typeof data==='string'){try{json=JSON.parse(data)}catch{throw Error('This .gltf file is not valid JSON. It may be damaged.')}}
      else json=glbJson(data);
      const info=inspectGltfJson(json);
      if(info.unsupported.length)throw Error(`This model uses ${info.unsupported.join(' and ')}, which this viewer cannot decode. Export it again without that compression (for example from Blender with compression turned off).`);
      const absent=missingResources(info,companions.map(c=>c.name));
      const absentBuffers=info.buffers.filter(b=>!isExternalReference(b)&&absent.includes(resourceName(b)));
      if(absentBuffers.length)throw Error(`This glTF needs ${absentBuffers.join(', ')}. Choose the .gltf file together with its .bin and texture files.`);
      const loader=new GLTFLoader(manager);
      if(info.meshopt)loader.setMeshoptDecoder(MeshoptDecoder);
      const gltf=await loader.parseAsync(data,'');
      object=gltf.scene;clips=gltf.animations??[];
    }else if(format==='obj'){
      const text=await file.text();
      const loader=new OBJLoader(manager);
      const mtl=companions.find(c=>extensionOf(c.name)==='mtl');
      const wanted=/^\s*mtllib\s+(.+?)\s*$/m.exec(text)?.[1];
      if(mtl){
        const materials=new MTLLoader(manager).parse(await mtl.text(),'');
        materials.preload();loader.setMaterials(materials);
      }else if(wanted)warnings.push(`The OBJ refers to the material file ${resourceName(wanted)}. Select it together with the OBJ (and its textures) to see the original colours; a plain material is shown instead.`);
      object=loader.parse(text);
    }else if(format==='stl'){
      const geometry=new STLLoader().parse(await file.arrayBuffer()) as BufferGeometry&{hasColors?:boolean};
      if(!geometry.attributes.position?.count)throw Error('This STL file contains no triangles.');
      const material=new MeshStandardMaterial({color:geometry.hasColors?0xffffff:0xb9bec9,metalness:.1,roughness:.55,vertexColors:!!geometry.hasColors});
      const mesh=new Mesh(geometry,material);
      stl={mesh,flat:geometry,smooth:null};object=mesh;
    }else{
      const geometry=new PLYLoader().parse(await file.arrayBuffer());
      if(!geometry.attributes.position?.count)throw Error('This PLY file contains no vertices.');
      const colors=!!geometry.attributes.color;
      if(geometry.index){
        if(!geometry.attributes.normal)geometry.computeVertexNormals();
        object=new Mesh(geometry,new MeshStandardMaterial({color:colors?0xffffff:0xb9bec9,metalness:.1,roughness:.6,vertexColors:colors}));
      }else{
        geometry.computeBoundingSphere();
        const r=geometry.boundingSphere?.radius??1;
        object=new Points(geometry,new PointsMaterial({size:r/250,color:colors?0xffffff:0x5b6475,vertexColors:colors}));
        points=true;
      }
    }

    model=object;root.add(object);
    let size:Vector3;
    try{size=frame(object)}catch(error){clear();throw error}
    if(clips.length){mixer=new AnimationMixer(object);action=mixer.clipAction(clips[0]);action.play();playing=true}
    apply(settings);

    let vertices=0,triangles=0,meshes=0;
    const materialIds=new Set<string>(),textureIds=new Set<string>();
    object.traverse(node=>{
      const geometry=(node as Mesh).geometry;
      if(!(geometry instanceof BufferGeometry))return;
      const count=geometry.attributes.position?.count??0;
      const instances=(node as InstancedMesh).isInstancedMesh?(node as InstancedMesh).count:1;
      if((node as Mesh).isMesh){meshes++;vertices+=count*instances;triangles+=triangleCount(geometry.index?.count??null,count,instances)}
      else if((node as Points).isPoints||(node as Line).isLine){vertices+=count}
      for(const m of materialsOf(node)){materialIds.add(m.uuid);for(const value of Object.values(m))if(value instanceof Texture)textureIds.add(value.uuid)}
    });
    if(missing.size)warnings.push(`Not found among the selected files: ${[...missing].join(', ')}. Select the model together with these files to see them.`);
    if(blocked.size)warnings.push(`${blocked.size} external web address${blocked.size===1?' was':'es were'} not loaded: the viewer only uses files from your device.`);
    if(clips.length>1)warnings.push(`This model has ${clips.length} animations; the first one (“${clips[0].name||'untitled'}”) is playing.`);
    return {name:file.name,format,vertices,triangles,meshes,materials:materialIds.size,textures:textureIds.size,size:{x:size.x,y:size.y,z:size.z},animations:clips.length,points,warnings};
  }

  return {
    load,apply,
    resetView(){camera.position.copy(home.position);controls.target.copy(home.target);controls.update()},
    setPlaying(value){playing=value;if(action)action.paused=!value},
    screenshot(){
      renderer.render(scene,camera);
      return new Promise<Blob>((resolve,reject)=>{
        try{renderer.domElement.toBlob(blob=>blob?resolve(blob):reject(Error('The screenshot could not be created.')),'image/png')}
        catch{reject(Error('The screenshot could not be created.'))}
      });
    },
    dispose(){
      renderer.setAnimationLoop(null);
      observer.disconnect();
      clear();
      controls.dispose();
      environment?.dispose();pmrem.dispose();
      renderer.domElement.removeEventListener('webglcontextlost',lost);
      renderer.dispose();renderer.forceContextLoss();
      renderer.domElement.remove();
    }
  };
}
