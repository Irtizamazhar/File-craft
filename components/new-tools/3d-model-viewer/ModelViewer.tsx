'use client';
import {useEffect,useRef,useState} from 'react';
import {Camera,Expand,FolderOpen,Pause,Play,RotateCcw,Shrink} from 'lucide-react';
import {beginToolAnalytics} from '@/lib/analytics';
import {renameFile} from '@/lib/everyday-tools/image-files';
import {ACCEPT,DEFAULT_VIEW,formatDimension,formatLabel,pickModel,type ModelInfo,type ViewSettings} from '@/lib/new-tools/3d-model-viewer';
import {downloadBlob} from '@/components/everyday-tools/client-utils';
import FileDrop from '@/components/everyday-tools/FileDrop';
import type {Viewer} from './engine';
import base from '@/components/everyday-tools/tools.module.css';
import styles from './model-viewer.module.css';

type Phase='idle'|'loading'|'ready'|'error';
const number=new Intl.NumberFormat('en-US');

function Slider({label,value,min,max,step,unit='',onChange}:{label:string;value:number;min:number;max:number;step:number;unit?:string;onChange:(v:number)=>void}){
  return <label className={base.field}>
    <span className={styles.rangeRow}><span>{label}</span><output>{value}{unit}</output></span>
    <input type="range" className={base.range} min={min} max={max} step={step} value={value} onChange={event=>onChange(Number(event.target.value))}/>
  </label>;
}

export default function ModelViewer(){
  const stage=useRef<HTMLDivElement>(null);
  const host=useRef<HTMLDivElement>(null);
  const viewer=useRef<Viewer|null>(null);
  const another=useRef<HTMLInputElement>(null);
  const job=useRef(0);
  const [settings,setSettings]=useState<ViewSettings>(DEFAULT_VIEW);
  const [info,setInfo]=useState<ModelInfo|null>(null);
  const [phase,setPhase]=useState<Phase>('idle');
  const [error,setError]=useState('');
  const [playing,setPlaying]=useState(true);
  const [fullscreen,setFullscreen]=useState(false);
  const [shot,setShot]=useState('');

  useEffect(()=>()=>{job.current++;viewer.current?.dispose();viewer.current=null},[]);
  useEffect(()=>{viewer.current?.apply(settings)},[settings]);
  useEffect(()=>{
    const change=()=>setFullscreen(!!stage.current&&document.fullscreenElement===stage.current);
    document.addEventListener('fullscreenchange',change);
    return ()=>document.removeEventListener('fullscreenchange',change);
  },[]);

  const set=(next:Partial<ViewSettings>)=>setSettings(s=>({...s,...next}));

  async function open(files:File[]){
    if(phase==='loading'||!files.length)return;
    setError('');setShot('');
    try{pickModel(files)}catch(e){setError((e as Error).message);return}
    const id=++job.current;
    const measure=beginToolAnalytics('3d-model-viewer');
    setPhase('loading');
    try{
      if(!viewer.current){
        const {createViewer}=await import('./engine');
        if(!host.current)throw Error('The viewer could not start. Reload the page and try again.');
        viewer.current=createViewer(host.current,settings,()=>{
          viewer.current?.dispose();viewer.current=null;setInfo(null);setPhase('error');
          setError('The 3D graphics context was lost (the graphics driver reset or ran out of memory). Open the model again, or try a smaller model.');
        });
      }
      const result=await viewer.current.load(files);
      if(job.current!==id)return;
      setInfo(result);setPlaying(true);setPhase('ready');
      measure('completed');
    }catch(e){
      if(job.current!==id)return;
      const message=e instanceof Error?e.message:String(e);
      setInfo(null);setPhase('error');
      setError(/WebGL/.test(message)?message:'This model could not be opened. '+message.slice(0,300));
      measure('failed');
    }
  }

  async function screenshot(){
    if(!viewer.current||!info)return;
    try{
      const blob=await viewer.current.screenshot();
      downloadBlob(blob,renameFile(info.name,'png','-3d-view'));
      setShot('Screenshot saved as a PNG image.');
    }catch(e){setError((e as Error).message)}
  }
  function toggleFullscreen(){
    if(document.fullscreenElement)void document.exitFullscreen();
    else void stage.current?.requestFullscreen?.().catch(()=>setError('Full screen is not available in this browser.'));
  }

  const loading=phase==='loading';
  const showStage=loading||!!info;
  const smoothable=info&&(info.format==='stl'||(info.format==='ply'&&!info.points));
  return <div className={base.stack}>
    {!info&&!loading&&<FileDrop accept={ACCEPT} multiple title="Open a 3D model" hint="GLB, glTF, OBJ, STL or PLY, up to 200 MB. For a glTF with separate .bin and texture files, or an OBJ with .mtl, select them all together. Files are opened on your device and never uploaded." button="Choose model files" inputLabel="Choose 3D model files" onFiles={files=>void open(files)}/>}
    {error&&<p className={base.error} role="alert">{error}</p>}
    <div className={styles.layout} hidden={!showStage}>
      <div className={styles.stageWrap}>
        <div className={styles.stage} ref={stage} data-testid="model-stage">
          <div className={styles.canvasHost} ref={host}/>
          {loading&&<div className={styles.overlay} role="status"><span>Opening the model…</span><progress className={base.progress} style={{width:'min(240px,70%)'}}/></div>}
        </div>
        {info&&<div className={styles.toolbar}>
          <button type="button" className={'btn btn-outline '+base.buttonSmall} onClick={()=>viewer.current?.resetView()}><RotateCcw size={15} aria-hidden="true"/>Reset view</button>
          <button type="button" className={'btn btn-outline '+base.buttonSmall} aria-pressed={settings.autoRotate} onClick={()=>set({autoRotate:!settings.autoRotate})}><RotateCcw size={15} aria-hidden="true" style={{transform:'scaleX(-1)'}}/>{settings.autoRotate?'Stop rotating':'Auto-rotate'}</button>
          {info.animations>0&&<button type="button" className={'btn btn-outline '+base.buttonSmall} onClick={()=>{const next=!playing;setPlaying(next);viewer.current?.setPlaying(next)}}>{playing?<Pause size={15} aria-hidden="true"/>:<Play size={15} aria-hidden="true"/>}{playing?'Pause animation':'Play animation'}</button>}
          <button type="button" className={'btn btn-outline '+base.buttonSmall} onClick={toggleFullscreen}>{fullscreen?<Shrink size={15} aria-hidden="true"/>:<Expand size={15} aria-hidden="true"/>}{fullscreen?'Exit full screen':'Full screen'}</button>
          <button type="button" className={'btn btn-primary '+base.buttonSmall} onClick={()=>void screenshot()}><Camera size={15} aria-hidden="true"/>Download screenshot</button>
          <button type="button" className={'btn btn-outline '+base.buttonSmall} onClick={()=>another.current?.click()}><FolderOpen size={15} aria-hidden="true"/>Open another model</button>
        </div>}
        <input ref={another} type="file" accept={ACCEPT} multiple hidden aria-label="Open another 3D model" onChange={event=>{const files=Array.from(event.target.files??[]);event.target.value='';void open(files)}}/>
        <p className={base.small}>Drag to rotate, scroll or pinch to zoom, and right-drag or drag with two fingers to pan.</p>
        <div aria-live="polite">{shot&&<p className={base.success}>{shot}</p>}</div>
        {info?.warnings.map(w=><p key={w} className={base.notice}>{w}</p>)}
      </div>
      {info&&<div className={base.stack}>
        <section className={base.panel+' '+base.stack} aria-labelledby="model-info">
          <h2 className={base.heading} id="model-info">Model</h2>
          <dl className={styles.info} data-testid="model-info">
            <dt>File</dt><dd>{info.name}</dd>
            <dt>Format</dt><dd>{formatLabel[info.format]}</dd>
            <dt>Meshes</dt><dd>{number.format(info.meshes)}</dd>
            <dt>Vertices</dt><dd>{number.format(info.vertices)}</dd>
            <dt>{info.points?'Points':'Triangles'}</dt><dd>{number.format(info.points?info.vertices:info.triangles)}</dd>
            <dt>Materials</dt><dd>{info.materials}</dd>
            <dt>Textures</dt><dd>{info.textures}</dd>
            {info.animations>0&&<><dt>Animations</dt><dd>{info.animations}</dd></>}
            <dt>Size (W × H × D)</dt><dd>{formatDimension(info.size.x)} × {formatDimension(info.size.y)} × {formatDimension(info.size.z)}</dd>
          </dl>
          <p className={base.small}>Sizes are in the model’s own units: usually metres for glTF and millimetres for STL files made for 3D printing.</p>
        </section>
        <section className={base.panel+' '+base.stack} aria-labelledby="model-light">
          <h2 className={base.heading} id="model-light">Lighting and display</h2>
          <Slider label="Ambient light" value={settings.ambient} min={0} max={3} step={.05} onChange={v=>set({ambient:v})}/>
          <Slider label="Key light" value={settings.directional} min={0} max={5} step={.05} onChange={v=>set({directional:v})}/>
          <Slider label="Light direction" value={settings.azimuth} min={0} max={360} step={5} unit="°" onChange={v=>set({azimuth:v})}/>
          <Slider label="Light height" value={settings.elevation} min={-10} max={90} step={5} unit="°" onChange={v=>set({elevation:v})}/>
          <label className={base.check}><input type="checkbox" checked={settings.environment} onChange={event=>set({environment:event.target.checked})}/>Studio reflections (environment lighting)</label>
          <label className={base.check}><input type="checkbox" checked={settings.wireframe} onChange={event=>set({wireframe:event.target.checked})}/>Wireframe</label>
          <label className={base.check}><input type="checkbox" checked={settings.grid} onChange={event=>set({grid:event.target.checked})}/>Show floor grid</label>
          <label className={base.check}><input type="checkbox" checked={settings.axes} onChange={event=>set({axes:event.target.checked})}/>Show axes (X red, Y green, Z blue)</label>
          {smoothable&&<label className={base.check}><input type="checkbox" checked={settings.smooth} onChange={event=>set({smooth:event.target.checked})}/>Smooth shading</label>}
          <label className={base.field}>
            <span>Background colour</span>
            <span className={base.color}><input type="color" value={settings.background} onChange={event=>set({background:event.target.value})} aria-label="Background colour"/><code>{settings.background}</code></span>
          </label>
          <div><button type="button" className={base.linkButton} onClick={()=>setSettings(s=>({...DEFAULT_VIEW,autoRotate:s.autoRotate}))}>Reset lighting and display</button></div>
        </section>
      </div>}
    </div>
  </div>;
}
