/**
 * Flowchart Maker: shapes, JSON import/export with validation and a self-contained SVG export.
 * The editor (React Flow) and the export share the shape outlines and handle positions defined here.
 * No imports, so tests can load the file directly.
 */
export type Shape='terminal'|'process'|'decision'|'io'|'document'|'note';
export type HandleId='t'|'r'|'b'|'l';
export type ChartNode={id:string;shape:Shape;label:string;x:number;y:number;width:number;height:number;fill:string;stroke:string;color:string};
export type ChartEdge={id:string;source:string;target:string;sourceHandle:HandleId;targetHandle:HandleId;label:string};
export type Chart={nodes:ChartNode[];edges:ChartEdge[]};

export const SHAPES:Record<Shape,{name:string;hint:string;width:number;height:number;fill:string;stroke:string}>={
  terminal:{name:'Start / end',hint:'Where the process begins or finishes',width:150,height:56,fill:'#e8f5ee',stroke:'#2f855a'},
  process:{name:'Process',hint:'A step or action',width:170,height:64,fill:'#eef3fd',stroke:'#3b5bdb'},
  decision:{name:'Decision',hint:'A yes/no question',width:160,height:110,fill:'#fff6e5',stroke:'#c47f00'},
  io:{name:'Input / output',hint:'Data in or out',width:180,height:64,fill:'#f4efff',stroke:'#7c3aed'},
  document:{name:'Document',hint:'A report or file',width:170,height:76,fill:'#ffffff',stroke:'#475569'},
  note:{name:'Note',hint:'A comment',width:170,height:80,fill:'#fff9c4',stroke:'#b59f00'}
};
export const SHAPE_IDS=Object.keys(SHAPES) as Shape[];
export const HANDLES:HandleId[]=['t','r','b','l'];
export const TEXT_COLOR='#151d30';
export const FONT_SIZE=14,LINE_HEIGHT=18;

const ioSkew=(w:number)=>Math.min(22,w*0.15);
/** Outline of a shape in a w × h box, as SVG path data. */
export function shapePath(shape:Shape,w:number,h:number){
  const r=(n:number)=>Math.round(n*100)/100;
  switch(shape){
    case 'terminal':{const rad=Math.min(h/2,w/2);return `M${r(rad)} 0H${r(w-rad)}A${r(rad)} ${r(rad)} 0 0 1 ${r(w-rad)} ${r(h)}H${r(rad)}A${r(rad)} ${r(rad)} 0 0 1 ${r(rad)} 0Z`}
    case 'decision':return `M${r(w/2)} 0L${r(w)} ${r(h/2)}L${r(w/2)} ${r(h)}L0 ${r(h/2)}Z`;
    case 'io':{const s=ioSkew(w);return `M${r(s)} 0H${r(w)}L${r(w-s)} ${r(h)}H0Z`}
    case 'document':{const b=h-Math.min(10,h*0.14);return `M0 0H${r(w)}V${r(b)}Q${r(w*0.75)} ${r(b-12)} ${r(w/2)} ${r(b)}T0 ${r(b)}Z`}
    case 'note':{const f=Math.min(16,w/4,h/4);return `M0 0H${r(w-f)}L${r(w)} ${r(f)}V${r(h)}H0Z`}
    default:return `M4 0H${r(w-4)}Q${r(w)} 0 ${r(w)} 4V${r(h-4)}Q${r(w)} ${r(h)} ${r(w-4)} ${r(h)}H4Q0 ${r(h)} 0 ${r(h-4)}V4Q0 0 4 0Z`;
  }
}
/** Extra lines drawn on top of a shape (the folded corner of a note). */
export function shapeDetail(shape:Shape,w:number,h:number){
  if(shape!=='note')return '';
  const f=Math.min(16,w/4,h/4);
  return `M${w-f} 0V${f}H${w}`;
}
/** Width available for the label inside the shape. */
export function labelWidth(shape:Shape,w:number){
  return shape==='decision'?w*0.62:shape==='io'?w-2*ioSkew(w)-12:shape==='terminal'?w-24:w-16;
}
export function handlePoint(node:Pick<ChartNode,'x'|'y'|'width'|'height'>,handle:HandleId){
  const {x,y,width:w,height:h}=node;
  return handle==='t'?{x:x+w/2,y}:handle==='r'?{x:x+w,y:y+h/2}:handle==='b'?{x:x+w/2,y:y+h}:{x,y:y+h/2};
}
export const POSITION:Record<HandleId,'top'|'right'|'bottom'|'left'>={t:'top',r:'right',b:'bottom',l:'left'};

export type Measure=(text:string)=>number;
/** Rough width of 14 px Arial/Helvetica text, used when no canvas is available. */
export const approxMeasure:Measure=text=>{
  let width=0;
  for(const ch of text)width+=/[ilj.,:;'|!]/.test(ch)?3.6:/[mwMW@]/.test(ch)?11.7:/[A-Z0-9]/.test(ch)?9.3:/\s/.test(ch)?3.9:7.6;
  return width;
};
export function wrapLabel(text:string,maxWidth:number,measure:Measure=approxMeasure){
  const lines:string[]=[];
  for(const paragraph of text.split(/\r?\n/)){
    let current='';
    for(const word of paragraph.split(/\s+/).filter(Boolean)){
      const next=current?current+' '+word:word;
      if(measure(next)<=maxWidth){current=next;continue}
      if(current)lines.push(current);
      let piece=word;
      while(measure(piece)>maxWidth&&piece.length>1){let n=piece.length;while(n>1&&measure(piece.slice(0,n))>maxWidth)n--;lines.push(piece.slice(0,n));piece=piece.slice(n)}
      current=piece;
    }
    lines.push(current);
  }
  while(lines.length>1&&lines[lines.length-1]==='')lines.pop();
  return lines;
}
export function escapeXml(text:string){
  return text.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
    // Characters that are not allowed in XML 1.0 documents.
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g,'');
}

export type EdgeGeometry={sourceX:number;sourceY:number;targetX:number;targetY:number;sourcePosition:'top'|'right'|'bottom'|'left';targetPosition:'top'|'right'|'bottom'|'left'};
export type PathFor=(g:EdgeGeometry)=>{d:string;labelX:number;labelY:number};
export const straightPath:PathFor=g=>({d:`M${g.sourceX} ${g.sourceY}L${g.targetX} ${g.targetY}`,labelX:(g.sourceX+g.targetX)/2,labelY:(g.sourceY+g.targetY)/2});

export function edgeGeometry(chart:Chart,edge:ChartEdge):EdgeGeometry|null{
  const s=chart.nodes.find(n=>n.id===edge.source),t=chart.nodes.find(n=>n.id===edge.target);
  if(!s||!t)return null;
  const a=handlePoint(s,edge.sourceHandle),b=handlePoint(t,edge.targetHandle);
  return {sourceX:a.x,sourceY:a.y,targetX:b.x,targetY:b.y,sourcePosition:POSITION[edge.sourceHandle],targetPosition:POSITION[edge.targetHandle]};
}

/** Standalone SVG of the chart, cropped to its contents with a margin. */
export function chartToSvg(chart:Chart,options:{pathFor?:PathFor;measure?:Measure;background?:string|null;padding?:number}={}){
  const pathFor=options.pathFor??straightPath,measure=options.measure??approxMeasure,pad=options.padding??24;
  const edges=chart.edges.map(edge=>{const g=edgeGeometry(chart,edge);return g?{edge,...pathFor(g)}:null}).filter((e):e is NonNullable<typeof e>=>!!e);
  const xs:number[]=[],ys:number[]=[];
  for(const n of chart.nodes){xs.push(n.x,n.x+n.width);ys.push(n.y,n.y+n.height)}
  for(const e of edges){
    const nums=[...e.d.matchAll(/-?\d+(?:\.\d+)?/g)].map(m=>Number(m[0]));
    for(let i=0;i+1<nums.length;i+=2){xs.push(nums[i]);ys.push(nums[i+1])}
    if(e.edge.label.trim()){const w=measure(e.edge.label)+12;xs.push(e.labelX-w/2,e.labelX+w/2);ys.push(e.labelY-12,e.labelY+12)}
  }
  if(!xs.length){xs.push(0,200);ys.push(0,100)}
  const minX=Math.floor(Math.min(...xs)-pad),minY=Math.floor(Math.min(...ys)-pad);
  const width=Math.ceil(Math.max(...xs)+pad-minX),height=Math.ceil(Math.max(...ys)+pad-minY);
  const out:string[]=[];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${minX} ${minY} ${width} ${height}" font-family="Arial, Helvetica, sans-serif" font-size="${FONT_SIZE}">`);
  out.push('<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="#5b6475"/></marker></defs>');
  if(options.background!==null)out.push(`<rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="${escapeXml(options.background??'#ffffff')}"/>`);
  for(const e of edges)out.push(`<path d="${e.d}" fill="none" stroke="#5b6475" stroke-width="1.6" marker-end="url(#arrow)"/>`);
  for(const n of chart.nodes){
    const detail=shapeDetail(n.shape,n.width,n.height);
    out.push(`<g transform="translate(${n.x} ${n.y})"><path d="${shapePath(n.shape,n.width,n.height)}" fill="${escapeXml(n.fill)}" stroke="${escapeXml(n.stroke)}" stroke-width="1.6"/>${detail?`<path d="${detail}" fill="none" stroke="${escapeXml(n.stroke)}" stroke-width="1.2"/>`:''}`);
    const lines=wrapLabel(n.label,labelWidth(n.shape,n.width),measure);
    const top=n.height/2-(lines.length*LINE_HEIGHT)/2+LINE_HEIGHT*0.72;
    out.push(`<text x="${n.width/2}" y="${top}" text-anchor="middle" fill="${escapeXml(n.color)}">${lines.map((line,i)=>`<tspan x="${n.width/2}" dy="${i?LINE_HEIGHT:0}">${escapeXml(line)||' '}</tspan>`).join('')}</text></g>`);
  }
  for(const e of edges){
    const label=e.edge.label.trim();if(!label)continue;
    const w=measure(label)+12;
    out.push(`<rect x="${e.labelX-w/2}" y="${e.labelY-11}" width="${w}" height="22" rx="5" fill="#ffffff" stroke="#d5d9e2"/><text x="${e.labelX}" y="${e.labelY+5}" text-anchor="middle" font-size="13" fill="#263046">${escapeXml(label)}</text>`);
  }
  out.push('</svg>');
  return {svg:out.join(''),width,height};
}

// ---------- JSON ----------
export function chartToJson(chart:Chart){
  return JSON.stringify({format:'editgoo-flowchart',version:1,nodes:chart.nodes,edges:chart.edges},null,2);
}
const COLOR=/^#[0-9a-f]{6}$/i;
const ID=/^[A-Za-z0-9_-]{1,64}$/;
/** Reads an exported flowchart; throws an Error with a clear message when the file is not one. */
export function parseChart(text:string):Chart{
  let data:unknown;
  try{data=JSON.parse(text)}catch{throw Error('This file is not valid JSON. Choose a flowchart exported from this tool.')}
  if(!data||typeof data!=='object'||Array.isArray(data))throw Error('This JSON file does not contain a flowchart.');
  const d=data as Record<string,unknown>;
  if(d.format!=='editgoo-flowchart'||d.version!==1||!Array.isArray(d.nodes)||!Array.isArray(d.edges))throw Error('This JSON file is not a flowchart exported from the Editgoo Flowchart Maker.');
  if(d.nodes.length>500)throw Error('The flowchart has more than 500 shapes.');
  if(d.edges.length>1000)throw Error('The flowchart has more than 1,000 connectors.');
  const ids=new Set<string>();
  const num=(v:unknown,what:string,min:number,max:number)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)throw Error(`${what} must be a number between ${min} and ${max}.`);return Math.round(v*100)/100};
  const nodes=d.nodes.map((raw,i):ChartNode=>{
    const n=(raw&&typeof raw==='object'?raw:{}) as Record<string,unknown>,at=`Shape ${i+1}`;
    if(typeof n.id!=='string'||!ID.test(n.id)||ids.has(n.id))throw Error(`${at} has a missing or duplicate id.`);
    ids.add(n.id);
    if(!SHAPE_IDS.includes(n.shape as Shape))throw Error(`${at} has an unknown shape.`);
    if(typeof n.label!=='string'||n.label.length>500)throw Error(`${at} needs a text label of at most 500 characters.`);
    for(const key of ['fill','stroke','color'] as const)if(typeof n[key]!=='string'||!COLOR.test(n[key] as string))throw Error(`${at} has an invalid ${key} colour.`);
    return {id:n.id,shape:n.shape as Shape,label:n.label,x:num(n.x,at+' x',-100000,100000),y:num(n.y,at+' y',-100000,100000),width:num(n.width,at+' width',40,2000),height:num(n.height,at+' height',30,2000),
      fill:n.fill as string,stroke:n.stroke as string,color:n.color as string};
  });
  const edgeIds=new Set<string>();
  const edges=d.edges.map((raw,i):ChartEdge=>{
    const e=(raw&&typeof raw==='object'?raw:{}) as Record<string,unknown>,at=`Connector ${i+1}`;
    if(typeof e.id!=='string'||!ID.test(e.id)||edgeIds.has(e.id))throw Error(`${at} has a missing or duplicate id.`);
    edgeIds.add(e.id);
    if(typeof e.source!=='string'||!ids.has(e.source)||typeof e.target!=='string'||!ids.has(e.target))throw Error(`${at} connects to a shape that does not exist.`);
    if(!HANDLES.includes(e.sourceHandle as HandleId)||!HANDLES.includes(e.targetHandle as HandleId))throw Error(`${at} has an invalid connection point.`);
    const label=e.label===undefined?'':e.label;
    if(typeof label!=='string'||label.length>100)throw Error(`${at} label must be text of at most 100 characters.`);
    return {id:e.id,source:e.source,target:e.target,sourceHandle:e.sourceHandle as HandleId,targetHandle:e.targetHandle as HandleId,label};
  });
  return {nodes,edges};
}

let counter=0;
export function newId(prefix:string){counter=(counter+1)%1e6;return prefix+'-'+Date.now().toString(36)+counter.toString(36)}
export function makeNode(shape:Shape,x:number,y:number,label=SHAPES[shape].name,id=newId('n')):ChartNode{
  const s=SHAPES[shape];
  return {id,shape,label,x:Math.round(x),y:Math.round(y),width:s.width,height:s.height,fill:s.fill,stroke:s.stroke,color:TEXT_COLOR};
}
/** The example chart shown on first visit. */
export function starterChart():Chart{
  const nodes=[
    makeNode('terminal',225,0,'Start','start'),
    makeNode('io',210,100,'Receive order','order'),
    makeNode('decision',230,210,'In stock?','stock'),
    makeNode('process',220,380,'Pack and ship the order','ship'),
    makeNode('process',470,233,'Order from supplier','supplier'),
    makeNode('document',220,490,'Send invoice','invoice'),
    makeNode('terminal',235,620,'End','end')
  ];
  const e=(id:string,source:string,sourceHandle:HandleId,target:string,targetHandle:HandleId,label=''):ChartEdge=>({id,source,target,sourceHandle,targetHandle,label});
  return {nodes,edges:[
    e('e1','start','b','order','t'),e('e2','order','b','stock','t'),e('e3','stock','b','ship','t','Yes'),
    e('e4','stock','r','supplier','l','No'),e('e5','supplier','t','order','r'),e('e6','ship','b','invoice','t'),e('e7','invoice','b','end','t')
  ]};
}
