'use client';
import {createContext,memo,useCallback,useContext,useEffect,useRef,useState} from 'react';
import {
  ReactFlow,ReactFlowProvider,Background,Controls,MiniMap,Handle,NodeResizer,MarkerType,ConnectionMode,Position,
  applyNodeChanges,applyEdgeChanges,addEdge,getSmoothStepPath,useReactFlow,
  type Node,type Edge,type NodeProps,type Connection,type NodeChange,type EdgeChange
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {Download,FileJson,Grid3x3,Maximize,Plus,Redo2,Trash2,Undo2,Upload,WandSparkles,Eraser,Link2} from 'lucide-react';
import {
  HANDLES,SHAPES,SHAPE_IDS,TEXT_COLOR,chartToJson,chartToSvg,labelWidth,makeNode,parseChart,shapeDetail,shapePath,starterChart,newId,
  type Chart,type ChartEdge,type HandleId,type Shape,type PathFor
} from '@/lib/new-tools/flowchart-maker';
import {beginToolAnalytics} from '@/lib/analytics';
import {canvasToBlob,downloadBlob} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import local from './flowchart-maker.module.css';

type FlowData={label:string;shape:Shape;fill:string;stroke:string;color:string};
type FlowNode=Node<FlowData,'shape'>;
const STORAGE='editgoo.flowchart-maker.v1';
const POS:Record<HandleId,Position>={t:Position.Top,r:Position.Right,b:Position.Bottom,l:Position.Left};
const SIDE_NAMES:Record<HandleId,string>={t:'top',r:'right',b:'bottom',l:'left'};
const MARKER={type:MarkerType.ArrowClosed,width:18,height:18,color:'#5b6475'};
const EDGE_STYLE={stroke:'#5b6475',strokeWidth:1.6};
const HISTORY_LIMIT=60;

const History=createContext<()=>void>(()=>{});

const ShapeNode=memo(function ShapeNode({data,selected,width,height}:NodeProps<FlowNode>){
  const record=useContext(History);
  const w=width??SHAPES[data.shape].width,h=height??SHAPES[data.shape].height;
  const detail=shapeDetail(data.shape,w,h);
  return <div className={local.node} style={{width:w,height:h}}>
    <NodeResizer isVisible={!!selected} minWidth={60} minHeight={36} color="#e0374c" onResizeStart={record}/>
    <svg className={local.shape} width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <path d={shapePath(data.shape,w,h)} fill={data.fill} stroke={selected?'#e0374c':data.stroke} strokeWidth={selected?2.2:1.6}/>
      {detail&&<path d={detail} fill="none" stroke={data.stroke} strokeWidth={1.2}/>}
    </svg>
    <div className={local.label} style={{color:data.color}}><span style={{maxWidth:labelWidth(data.shape,w)}}>{data.label}</span></div>
    {HANDLES.map(id=><Handle key={id} id={id} type="source" position={POS[id]} className={local.handle} aria-label={`Connect from the ${SIDE_NAMES[id]} of ${data.label||SHAPES[data.shape].name}`}/>)}
  </div>;
});
const nodeTypes={shape:ShapeNode};

function toFlow(chart:Chart):{nodes:FlowNode[];edges:Edge[]}{
  return {
    nodes:chart.nodes.map(n=>({id:n.id,type:'shape',position:{x:n.x,y:n.y},width:n.width,height:n.height,data:{label:n.label,shape:n.shape,fill:n.fill,stroke:n.stroke,color:n.color}})),
    edges:chart.edges.map(e=>flowEdge(e))
  };
}
function flowEdge(e:ChartEdge):Edge{
  return {id:e.id,source:e.source,target:e.target,sourceHandle:e.sourceHandle,targetHandle:e.targetHandle,label:e.label||undefined,type:'smoothstep',markerEnd:MARKER,style:EDGE_STYLE,
    labelBgPadding:[6,3],labelBgBorderRadius:5,labelStyle:{fontSize:13,fill:'#263046'},labelBgStyle:{fill:'#fff',stroke:'#d5d9e2'}};
}
function toChart(nodes:FlowNode[],edges:Edge[]):Chart{
  const isHandle=(h:string|null|undefined):h is HandleId=>!!h&&(HANDLES as string[]).includes(h);
  return {
    nodes:nodes.map(n=>({id:n.id,shape:n.data.shape,label:n.data.label,x:Math.round(n.position.x),y:Math.round(n.position.y),
      width:Math.round(n.width??n.measured?.width??SHAPES[n.data.shape].width),height:Math.round(n.height??n.measured?.height??SHAPES[n.data.shape].height),
      fill:n.data.fill,stroke:n.data.stroke,color:n.data.color})),
    edges:edges.filter(e=>nodes.some(n=>n.id===e.source)&&nodes.some(n=>n.id===e.target)).map(e=>({id:e.id,source:e.source,target:e.target,
      sourceHandle:isHandle(e.sourceHandle)?e.sourceHandle:'b',targetHandle:isHandle(e.targetHandle)?e.targetHandle:'t',label:typeof e.label==='string'?e.label:''}))
  };
}
const smoothStep:PathFor=g=>{const [d,labelX,labelY]=getSmoothStepPath({...g,sourcePosition:g.sourcePosition as Position,targetPosition:g.targetPosition as Position});return {d,labelX,labelY}};
function measureText(){
  const context=document.createElement('canvas').getContext('2d');
  if(!context)return undefined;
  context.font='14px Arial, Helvetica, sans-serif';
  return (text:string)=>context.measureText(text).width;
}
const typing=(target:EventTarget|null)=>!!(target as HTMLElement|null)?.closest?.('input,textarea,select,[contenteditable="true"]');

function Editor(){
  const flow=useReactFlow<FlowNode,Edge>();
  const wrapper=useRef<HTMLDivElement>(null);
  const labelField=useRef<HTMLTextAreaElement>(null);
  const fileInput=useRef<HTMLInputElement>(null);
  const [nodes,setNodes]=useState<FlowNode[]>([]);
  const [edges,setEdges]=useState<Edge[]>([]);
  const [snap,setSnap]=useState(true);
  const [ready,setReady]=useState(false);
  const [message,setMessage]=useState<{kind:'error'|'success'|'notice';text:string}|null>(null);
  const [,setVersion]=useState(0);
  const [connect,setConnect]=useState<{target:string;from:HandleId;to:HandleId;label:string}>({target:'',from:'b',to:'t',label:''});
  const latest=useRef({nodes,edges});latest.current={nodes,edges};
  const past=useRef<Chart[]>([]),future=useRef<Chart[]>([]);

  const record=useCallback(()=>{
    past.current.push(toChart(latest.current.nodes,latest.current.edges));
    if(past.current.length>HISTORY_LIMIT)past.current.shift();
    future.current=[];setVersion(v=>v+1);
  },[]);
  const load=useCallback((chart:Chart,fit=true)=>{
    const next=toFlow(chart);setNodes(next.nodes);setEdges(next.edges);
    if(fit)requestAnimationFrame(()=>requestAnimationFrame(()=>void flow.fitView({padding:0.2,maxZoom:1.2})));
  },[flow]);
  const undo=useCallback(()=>{const prev=past.current.pop();if(!prev)return;future.current.push(toChart(latest.current.nodes,latest.current.edges));load(prev,false);setVersion(v=>v+1)},[load]);
  const redo=useCallback(()=>{const next=future.current.pop();if(!next)return;past.current.push(toChart(latest.current.nodes,latest.current.edges));load(next,false);setVersion(v=>v+1)},[load]);

  // Restore the draft saved in this browser, or start with the example.
  useEffect(()=>{
    let chart=starterChart();
    try{const saved=localStorage.getItem(STORAGE);if(saved)chart=parseChart(saved)}catch{/* blocked storage or an old draft */}
    load(chart);setReady(true);
  },[load]);
  useEffect(()=>{
    if(!ready)return;
    const timer=setTimeout(()=>{try{localStorage.setItem(STORAGE,chartToJson(toChart(nodes,edges)))}catch{/* quota */}},500);
    return ()=>clearTimeout(timer);
  },[nodes,edges,ready]);
  useEffect(()=>{
    const onKey=(event:KeyboardEvent)=>{
      if(typing(event.target)||!(event.ctrlKey||event.metaKey))return;
      const key=event.key.toLowerCase();
      if(key==='z'&&!event.shiftKey){event.preventDefault();undo()}
      else if(key==='y'||(key==='z'&&event.shiftKey)){event.preventDefault();redo()}
    };
    window.addEventListener('keydown',onKey);return ()=>window.removeEventListener('keydown',onKey);
  },[undo,redo]);

  const onNodesChange=useCallback((changes:NodeChange<FlowNode>[])=>{
    if(changes.some(c=>c.type==='remove'))record();
    setNodes(n=>applyNodeChanges(changes,n));
  },[record]);
  const onEdgesChange=useCallback((changes:EdgeChange[])=>{
    if(changes.some(c=>c.type==='remove'))record();
    setEdges(e=>applyEdgeChanges(changes,e));
  },[record]);
  const onConnect=useCallback((c:Connection)=>{
    if(c.source===c.target&&c.sourceHandle===c.targetHandle)return;
    record();
    setEdges(e=>addEdge({...flowEdge({id:newId('e'),source:c.source,target:c.target,sourceHandle:(c.sourceHandle??'b') as HandleId,targetHandle:(c.targetHandle??'t') as HandleId,label:''})},e));
  },[record]);

  const selectedNodes=nodes.filter(n=>n.selected),selectedEdges=edges.filter(e=>e.selected);
  const node=selectedNodes.length===1?selectedNodes[0]:null;
  const edge=!node&&selectedEdges.length===1?selectedEdges[0]:null;

  function addShape(shape:Shape){
    record();
    const box=wrapper.current?.getBoundingClientRect();
    const center=box?flow.screenToFlowPosition({x:box.left+box.width/2,y:box.top+box.height/2}):{x:0,y:0};
    const offset=(nodes.length%5)*18;
    const made=makeNode(shape,center.x-SHAPES[shape].width/2+offset,center.y-SHAPES[shape].height/2+offset);
    const added:FlowNode={...toFlow({nodes:[made],edges:[]}).nodes[0],selected:true};
    setNodes(list=>[...list.map(n=>({...n,selected:false})),added]);
    setEdges(list=>list.map(e=>({...e,selected:false})));
  }
  function patchNode(id:string,patch:Partial<FlowData>){setNodes(list=>list.map(n=>n.id===id?{...n,data:{...n.data,...patch}}:n))}
  function patchEdgeLabel(id:string,label:string){setEdges(list=>list.map(e=>e.id===id?{...e,label:label||undefined}:e))}
  function deleteSelected(){
    if(!selectedNodes.length&&!selectedEdges.length)return;
    record();
    const removed=new Set(selectedNodes.map(n=>n.id));
    setNodes(list=>list.filter(n=>!n.selected));
    setEdges(list=>list.filter(e=>!e.selected&&!removed.has(e.source)&&!removed.has(e.target)));
  }
  function connectSelected(){
    if(!node||!connect.target)return;
    record();
    setEdges(list=>addEdge(flowEdge({id:newId('e'),source:node.id,target:connect.target,sourceHandle:connect.from,targetHandle:connect.to,label:connect.label.trim().slice(0,100)}),list));
    setConnect(c=>({...c,label:''}));
    setMessage({kind:'success',text:'Connector added.'});
  }

  async function exportAs(kind:'svg'|'png'|'json'){
    setMessage(null);
    const chart=toChart(nodes,edges);
    if(!chart.nodes.length){setMessage({kind:'error',text:'Add at least one shape before exporting.'});return}
    const measure=beginToolAnalytics('flowchart-maker');
    try{
      if(kind==='json'){downloadBlob(new Blob([chartToJson(chart)],{type:'application/json'}),'flowchart.json');measure('completed');setMessage({kind:'success',text:'Flowchart saved as JSON. Import it here to keep editing.'});return}
      const {svg,width,height}=chartToSvg(chart,{pathFor:smoothStep,measure:measureText()});
      if(kind==='svg'){downloadBlob(new Blob([svg],{type:'image/svg+xml'}),'flowchart.svg');measure('completed');setMessage({kind:'success',text:`SVG downloaded (${width} × ${height}).`});return}
      const scale=Math.max(0.5,Math.min(2,8192/Math.max(width,height)));
      const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
      try{
        const image=new Image();image.src=url;await image.decode();
        const canvas=document.createElement('canvas');canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
        const context=canvas.getContext('2d');if(!context)throw Error('canvas');
        context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);
        downloadBlob(await canvasToBlob(canvas,'image/png'),'flowchart.png');
        setMessage({kind:'success',text:`PNG downloaded (${canvas.width} × ${canvas.height} pixels).`});
      }finally{URL.revokeObjectURL(url)}
      measure('completed');
    }catch{
      measure('failed');
      setMessage({kind:'error',text:'The image could not be created in this browser. Try the SVG download instead.'});
    }
  }
  async function importJson(file:File|undefined){
    setMessage(null);
    if(!file)return;
    if(file.size>2*1024*1024){setMessage({kind:'error',text:'That file is larger than 2 MB, so it is not a flowchart exported from this tool.'});return}
    try{const chart=parseChart(await file.text());record();load(chart);setMessage({kind:'success',text:`Imported ${chart.nodes.length} shapes and ${chart.edges.length} connectors.`})}
    catch(error){setMessage({kind:'error',text:error instanceof Error?error.message:'The file could not be read.'})}
  }

  const others=node?nodes.filter(n=>n.id!==node.id):[];
  const nodeName=(n:FlowNode)=>(n.data.label.trim()||SHAPES[n.data.shape].name).slice(0,40);

  return <History.Provider value={record}>
    <div className={local.layout}>
      <div className={styles.stack}>
        <div className={local.toolbar} role="toolbar" aria-label="Flowchart tools">
          {SHAPE_IDS.map(shape=><button key={shape} type="button" className={local.tool} title={SHAPES[shape].hint} onClick={()=>addShape(shape)}>
            <svg width="26" height="18" viewBox="0 0 52 36" aria-hidden="true"><path d={shapePath(shape,50,34)} transform="translate(1 1)" fill={SHAPES[shape].fill} stroke={SHAPES[shape].stroke} strokeWidth="2"/></svg>
            <span><Plus size={12} aria-hidden="true"/>{SHAPES[shape].name}</span>
          </button>)}
        </div>
        <div className={local.toolbar} role="toolbar" aria-label="Edit">
          <button type="button" className={'btn btn-outline '+styles.buttonSmall} disabled={!past.current.length} onClick={undo}><Undo2 size={15} aria-hidden="true"/>Undo</button>
          <button type="button" className={'btn btn-outline '+styles.buttonSmall} disabled={!future.current.length} onClick={redo}><Redo2 size={15} aria-hidden="true"/>Redo</button>
          <button type="button" className={'btn btn-outline '+styles.buttonSmall} disabled={!selectedNodes.length&&!selectedEdges.length} onClick={deleteSelected}><Trash2 size={15} aria-hidden="true"/>Delete</button>
          <button type="button" className={'btn btn-outline '+styles.buttonSmall} aria-pressed={snap} onClick={()=>setSnap(s=>!s)}><Grid3x3 size={15} aria-hidden="true"/>Snap to grid {snap?'on':'off'}</button>
          <button type="button" className={'btn btn-outline '+styles.buttonSmall} onClick={()=>void flow.fitView({padding:0.2,maxZoom:1.2})}><Maximize size={15} aria-hidden="true"/>Fit view</button>
        </div>
        <div ref={wrapper} className={local.canvas} data-testid="flowchart-canvas">
          <ReactFlow<FlowNode,Edge> nodes={nodes} edges={edges} nodeTypes={nodeTypes} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect}
            onNodeDragStart={record} onNodeDoubleClick={()=>requestAnimationFrame(()=>labelField.current?.focus())}
            connectionMode={ConnectionMode.Loose} snapToGrid={snap} snapGrid={[16,16]} deleteKeyCode={['Delete','Backspace']} minZoom={0.2} maxZoom={2.5}
            defaultEdgeOptions={{type:'smoothstep',markerEnd:MARKER,style:EDGE_STYLE}} connectionLineStyle={EDGE_STYLE}
            ariaLabelConfig={{'node.a11yDescription.default':'Press Enter or Space to select. Press Delete to remove. Use the arrow keys to move the selected shape.'}}>
            <Background gap={16} color="#d9dde6"/>
            <Controls showInteractive={false}/>
            <MiniMap pannable zoomable nodeColor={n=>(n.data as FlowData).fill} nodeStrokeColor={n=>(n.data as FlowData).stroke} className={local.minimap}/>
          </ReactFlow>
        </div>
        <p className={styles.small}>Drag from a dot on a shape’s edge to another shape to connect them. Double-click a shape to edit its text. Ctrl+Z undoes, Ctrl+Y redoes, Delete removes the selection.</p>
      </div>

      <aside className={styles.stack}>
        <section className={styles.panel+' '+styles.stack} aria-labelledby="flow-selection">
          <h2 className={styles.heading} id="flow-selection">{node?'Shape':edge?'Connector':'Selection'}</h2>
          {node?<>
            <label className={styles.field}><span>Text</span>
              <textarea ref={labelField} className={styles.textarea} rows={3} maxLength={500} value={node.data.label} onFocus={record} onChange={e=>patchNode(node.id,{label:e.target.value})}/>
            </label>
            <label className={styles.field}><span>Shape</span>
              <select className={styles.select} value={node.data.shape} onChange={e=>{record();patchNode(node.id,{shape:e.target.value as Shape})}}>
                {SHAPE_IDS.map(s=><option key={s} value={s}>{SHAPES[s].name}</option>)}
              </select>
            </label>
            <div className={local.colors}>
              {([['fill','Fill'],['stroke','Border'],['color','Text']] as const).map(([key,name])=><label key={key} className={styles.field}><span>{name}</span>
                <span className={styles.color}><input type="color" value={node.data[key]} onFocus={record} onChange={e=>patchNode(node.id,{[key]:e.target.value})}/><code>{node.data[key]}</code></span>
              </label>)}
            </div>
            <button type="button" className={styles.linkButton} onClick={()=>{record();const s=SHAPES[node.data.shape];patchNode(node.id,{fill:s.fill,stroke:s.stroke,color:TEXT_COLOR})}}>Reset colours</button>
            {others.length>0&&<fieldset className={local.connect}>
              <legend><Link2 size={14} aria-hidden="true"/> Connect to another shape</legend>
              <label className={styles.field}><span>To</span>
                <select className={styles.select} value={connect.target} onChange={e=>setConnect(c=>({...c,target:e.target.value}))}>
                  <option value="">Choose a shape…</option>
                  {others.map(n=><option key={n.id} value={n.id}>{nodeName(n)}</option>)}
                </select>
              </label>
              <div className={local.colors}>
                <label className={styles.field}><span>From side</span><select className={styles.select} value={connect.from} onChange={e=>setConnect(c=>({...c,from:e.target.value as HandleId}))}>{HANDLES.map(h=><option key={h} value={h}>{SIDE_NAMES[h]}</option>)}</select></label>
                <label className={styles.field}><span>To side</span><select className={styles.select} value={connect.to} onChange={e=>setConnect(c=>({...c,to:e.target.value as HandleId}))}>{HANDLES.map(h=><option key={h} value={h}>{SIDE_NAMES[h]}</option>)}</select></label>
              </div>
              <label className={styles.field}><span>Label (optional)</span><input className={styles.input} maxLength={100} value={connect.label} placeholder="e.g. Yes" onChange={e=>setConnect(c=>({...c,label:e.target.value}))}/></label>
              <div><button type="button" className={'btn btn-outline '+styles.buttonSmall} disabled={!connect.target} onClick={connectSelected}>Add connector</button></div>
            </fieldset>}
          </>:edge?<>
            <label className={styles.field}><span>Label</span>
              <input className={styles.input} maxLength={100} value={typeof edge.label==='string'?edge.label:''} placeholder="e.g. Yes or No" onFocus={record} onChange={e=>patchEdgeLabel(edge.id,e.target.value)}/>
            </label>
            <div className={styles.choices}>
              {['Yes','No'].map(word=><button key={word} type="button" className={styles.choice} onClick={()=>{record();patchEdgeLabel(edge.id,word)}}>{word}</button>)}
              <button type="button" className={styles.choice} onClick={()=>{record();patchEdgeLabel(edge.id,'')}}>No label</button>
            </div>
          </>:<p className={styles.muted}>{selectedNodes.length+selectedEdges.length>1?`${selectedNodes.length} shapes and ${selectedEdges.length} connectors selected. Press Delete to remove them.`:'Select a shape or a connector to edit it. Add shapes with the buttons above the canvas.'}</p>}
        </section>

        <section className={styles.panel+' '+styles.stack} aria-labelledby="flow-export">
          <h2 className={styles.heading} id="flow-export">Export and save</h2>
          <div className={styles.row}>
            <button type="button" className={'btn btn-primary '+styles.button} onClick={()=>void exportAs('png')}><Download size={16} aria-hidden="true"/>PNG</button>
            <button type="button" className={'btn btn-outline '+styles.button} onClick={()=>void exportAs('svg')}><Download size={16} aria-hidden="true"/>SVG</button>
            <button type="button" className={'btn btn-outline '+styles.button} onClick={()=>void exportAs('json')}><FileJson size={16} aria-hidden="true"/>JSON</button>
          </div>
          <div className={styles.row}>
            <button type="button" className={styles.linkButton} onClick={()=>fileInput.current?.click()}><Upload size={15} aria-hidden="true"/> Import JSON</button>
            <button type="button" className={styles.linkButton} onClick={()=>{record();load(starterChart());setMessage({kind:'notice',text:'Loaded the example. Undo brings back your chart.'})}}><WandSparkles size={15} aria-hidden="true"/> Example</button>
            <button type="button" className={styles.linkButton} disabled={!nodes.length} onClick={()=>{record();load({nodes:[],edges:[]},false);setMessage({kind:'notice',text:'Canvas cleared. Undo brings it back.'})}}><Eraser size={15} aria-hidden="true"/> Clear</button>
            <input ref={fileInput} type="file" accept=".json,application/json" hidden aria-label="Import a flowchart JSON file" onChange={e=>{const file=e.target.files?.[0];e.target.value='';void importJson(file)}}/>
          </div>
          <div aria-live="polite">{message&&<p className={styles[message.kind]} role={message.kind==='error'?'alert':'status'}>{message.text}</p>}</div>
          <p className={styles.small}>{nodes.length} shapes · {edges.length} connectors. Your chart is saved in this browser only.</p>
        </section>
      </aside>
    </div>
  </History.Provider>;
}

export default function FlowchartEditor(){
  return <ReactFlowProvider><Editor/></ReactFlowProvider>;
}
