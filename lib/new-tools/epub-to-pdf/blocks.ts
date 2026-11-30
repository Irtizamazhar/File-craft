import {attr,kids,localName,resolveHref,type XNode} from './epub';

/** Reading blocks extracted from one EPUB chapter (XHTML). Styling is reduced to headings, bold and italic. */
export type Run={text:string;bold:boolean;italic:boolean};
export type Block=
  |{kind:'heading';level:number;runs:Run[]}
  |{kind:'para';runs:Run[];indent:number;marker?:string;quote?:boolean}
  |{kind:'pre';text:string;indent:number}
  |{kind:'hr'}
  |{kind:'image';src:string;alt:string};

const SKIP=new Set(['head','script','style','title','template','noscript','math','iframe','object','embed','audio','video','canvas','button','input','select','textarea','map','area']);
const BLOCK=new Set(['p','div','section','article','aside','header','footer','main','figure','figcaption','nav','address','center','dd','dt','dl','caption','body','html','hgroup','details','summary','form','fieldset','legend']);
const BOLD=new Set(['b','strong','th']);
const ITALIC=new Set(['i','em','cite','dfn','var']);

type Style={bold:boolean;italic:boolean};
type State={blocks:Block[];runs:Run[];indent:number;quote:number;marker:string|null};

export function headingText(block:Block){return block.kind==='heading'?block.runs.map(run=>run.text).join('').replace(/\s+/g,' ').trim():''}

function push(state:State,text:string,style:Style){
  if(!text)return;
  const last=state.runs[state.runs.length-1];
  if(last&&last.bold===style.bold&&last.italic===style.italic)last.text+=text;
  else state.runs.push({text,bold:style.bold,italic:style.italic});
}

/** Trims a run list and collapses spaces around line breaks; returns null when nothing visible is left. */
function tidy(runs:Run[]){
  const out=runs.map(run=>({...run,text:run.text.replace(/ *\n */g,'\n')}));
  while(out.length&&!out[0].text.replace(/^[ \n]+/,'')){out.shift()}
  while(out.length&&!out[out.length-1].text.replace(/[ \n]+$/,'')){out.pop()}
  if(!out.length)return null;
  out[0].text=out[0].text.replace(/^[ \n]+/,'');
  out[out.length-1].text=out[out.length-1].text.replace(/[ \n]+$/,'');
  return out;
}

function flush(state:State){
  const runs=tidy(state.runs);
  state.runs=[];
  if(!runs)return;
  const block:Block={kind:'para',runs,indent:state.indent};
  if(state.marker){block.marker=state.marker;state.marker=null}
  if(state.quote)block.quote=true;
  state.blocks.push(block);
}

function imageHref(node:XNode){return attr(node,'src')??attr(node,'href')??attr(node,'xlink:href')}

/** Converts a chapter's <body> into blocks. `chapterPath` resolves relative image paths inside the EPUB. */
export function extractBlocks(body:XNode,chapterPath:string):Block[]{
  const state:State={blocks:[],runs:[],indent:0,quote:0,marker:null};
  const walk=(node:XNode,style:Style,pre:boolean)=>{
    if(node.nodeType===3||node.nodeType===4){
      const value=node.textContent??'';
      push(state,pre?value:value.replace(/[\t\r\n\f ]+/g,' '),style);
      return;
    }
    if(node.nodeType!==1&&node.nodeType!==9&&node.nodeType!==11)return;
    const name=node.nodeType===1?localName(node):'';
    if(SKIP.has(name))return;
    const children=()=>{for(const child of kids(node))walk(child,style,pre)};
    if(/^h[1-6]$/.test(name)){
      flush(state);
      const saved=state.runs;state.runs=[];
      for(const child of kids(node))walk(child,{bold:true,italic:style.italic},pre);
      const runs=tidy(state.runs);state.runs=saved;
      if(runs)state.blocks.push({kind:'heading',level:Number(name[1]),runs});
      return;
    }
    switch(name){
      case 'br':push(state,'\n',style);return;
      case 'hr':flush(state);state.blocks.push({kind:'hr'});return;
      case 'img':case 'image':{
        const href=imageHref(node);
        const src=href?resolveHref(chapterPath,href):'';
        flush(state);
        if(src)state.blocks.push({kind:'image',src,alt:(attr(node,'alt')??'').trim()});
        return;
      }
      case 'svg':{
        // Covers are often an <svg> wrapping one <image>. Other inline SVG drawings are not converted.
        const stack=[...kids(node)];
        while(stack.length){const child=stack.shift()!;if(child.nodeType===1&&localName(child)==='image'){walk(child,style,pre);return}stack.push(...kids(child))}
        return;
      }
      case 'pre':{
        flush(state);
        const text=(node.textContent??'').replace(/\r\n?/g,'\n').replace(/^\n/,'').replace(/\s+$/,'');
        if(text)state.blocks.push({kind:'pre',text,indent:state.indent});
        return;
      }
      case 'blockquote':flush(state);state.indent++;state.quote++;children();flush(state);state.indent--;state.quote--;return;
      case 'ul':case 'ol':{
        flush(state);
        state.indent++;
        let counter=Number(attr(node,'start'))||1;
        for(const child of kids(node)){
          if(child.nodeType===1&&localName(child)==='li'){
            flush(state);
            state.marker=name==='ol'?`${counter++}.`:'•';
            for(const inner of kids(child))walk(inner,style,pre);
            flush(state);state.marker=null;
          }else walk(child,style,pre);
        }
        state.indent--;
        return;
      }
      case 'li':flush(state);state.marker=state.marker??'•';children();flush(state);return;
      case 'table':{
        flush(state);
        const rows:XNode[]=[];
        const stack=[...kids(node)];
        while(stack.length){const child=stack.shift()!;if(child.nodeType!==1)continue;const n=localName(child);if(n==='tr')rows.push(child);else if(n!=='table')stack.unshift(...kids(child))}
        for(const row of rows){
          const cells=kids(row).filter(cell=>cell.nodeType===1&&['td','th'].includes(localName(cell)));
          cells.forEach((cell,index)=>{
            if(index)push(state,'  |  ',style);
            for(const inner of kids(cell))walk(inner,{bold:style.bold||localName(cell)==='th',italic:style.italic},false);
          });
          flush(state);
        }
        return;
      }
      case 'q':push(state,'“',style);children();push(state,'”',style);return;
    }
    if(BLOCK.has(name)){flush(state);children();flush(state);return}
    if(BOLD.has(name)||ITALIC.has(name)){
      const next={bold:style.bold||BOLD.has(name),italic:style.italic||ITALIC.has(name)};
      for(const child of kids(node))walk(child,next,pre);
      return;
    }
    children();
  };
  walk(body,{bold:false,italic:false},false);
  flush(state);
  return state.blocks;
}
