import {unicodeTextPdf} from './unicode-text-pdf';

const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const child=(node:Element|undefined,name:string)=>Array.from(node?.children??[]).find(el=>el.namespaceURI===W&&el.localName===name);
const attr=(node:Element|undefined,name='val')=>node?.getAttributeNS(W,name)??undefined;
const nodes=(node:Document|Element,name:string)=>Array.from(node.getElementsByTagNameNS(W,name));
const limit=(value:number,min:number,max:number)=>Math.min(max,Math.max(min,value));
const twips=(value:string|undefined,fallback:number)=>value!==undefined&&Number.isFinite(Number(value))?Number(value)/20:fallback;

function ordinal(n:number,style:string|undefined){
  if(style==='lowerLetter'||style==='upperLetter'){
    let out='';
    for(let i=n;i>0;i=Math.floor((i-1)/26))out=String.fromCharCode(65+(i-1)%26)+out;
    return style==='lowerLetter'?out.toLowerCase():out;
  }
  if(style==='lowerRoman'||style==='upperRoman'){
    let out='';
    if(n<1||n>3999)return String(n);
    for(const [value,glyph] of [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']] as const){
      while(n>=value){out+=glyph;n-=value}
    }
    return style==='lowerRoman'?out.toLowerCase():out;
  }
  if(style==='decimalZero')return String(n).padStart(2,'0');
  if(!style||style==='decimal')return String(n);
  throw Error('This Word list uses an unsupported numbering format: '+style+'.');
}

function listLabels(numbering:Document|undefined){
  const abstracts=new Map(numbering?nodes(numbering,'abstractNum').map(el=>[attr(el,'abstractNumId'),el]):[]);
  const instances=new Map(numbering?nodes(numbering,'num').map(el=>[attr(el,'numId'),el]):[]);
  const counts=new Map<string,number[]>();
  return (properties:Element|undefined)=>{
    const id=attr(child(properties,'numId'));
    if(!id||id==='0')return '';
    const depth=limit(Number(attr(child(properties,'ilvl')))||0,0,8);
    const instance=instances.get(id);
    const abstract=abstracts.get(attr(child(instance,'abstractNumId')));
    const find=(el:Element|undefined,tag:string,index:number)=>Array.from(el?.children??[])
      .find(candidate=>candidate.namespaceURI===W&&candidate.localName===tag&&attr(candidate,'ilvl')===String(index));
    const level=(i:number)=>child(find(instance,'lvlOverride',i),'lvl')??find(abstract,'lvl',i);
    const start=(i:number)=>Number(attr(child(find(instance,'lvlOverride',i),'startOverride'))??attr(child(level(i),'start'))??1);
    const info=level(depth);
    if(!info)throw Error('The numbering definition for a Word list is missing.');
    const pattern=attr(child(info,'lvlText'))??'';
    const format=attr(child(info,'numFmt'));
    if(format==='none')return '';
    if(format==='bullet')return pattern;
    const current=counts.get(id)??[];
    current[depth]=(current[depth]??start(depth)-1)+1;
    current.length=depth+1;
    counts.set(id,current);
    return pattern.replace(/%([1-9])/g,(_,number)=>{
      const i=Number(number)-1;
      return ordinal(current[i]??start(i),attr(child(level(i),'numFmt')));
    });
  };
}

function entries(paragraph:Element){
  const pieces=[''];
  let before=false;
  function walk(el:Element){
    if(el.namespaceURI===W){
      switch(el.localName){
        case 'del':case 'moveFrom':case 'pPr':case 'drawing':case 'pict':return;
        case 't':pieces[pieces.length-1]+=el.textContent??'';return;
        case 'tab':pieces[pieces.length-1]+='\t';return;
        case 'sym':{
          const code=attr(el,'char');
          if(!code||!/^[0-9a-f]{1,6}$/i.test(code))throw Error('A Word symbol has no valid character code.');
          pieces[pieces.length-1]+=String.fromCodePoint(parseInt(code,16));return;
        }
        case 'br':case 'cr':
          if(attr(el,'type')==='page'){
            if(pieces.length===1&&!pieces[0])before=true;
            else pieces.push('\f');
          }else pieces.push('');
          return;
      }
    }
    for(const node of Array.from(el.children))walk(node);
  }
  walk(paragraph);
  return pieces.map((text,i)=>({text:text.startsWith('\f')?text.slice(1):text,pageBreak:i===0&&before||text.startsWith('\f')}));
}

export async function wordToPdf(file:File){
  const {default:JSZip}=await import('jszip');
  const archive=await JSZip.loadAsync(await file.arrayBuffer());
  async function xml(path:string){
    const entry=archive.file(path);
    if(!entry)return undefined;
    const source=await entry.async('string');
    if(source.length>16_000_000)throw Error('The Word document is too large for browser conversion.');
    const document=new DOMParser().parseFromString(source,'application/xml');
    if(document.querySelector('parsererror'))throw Error('The Word document contains invalid XML.');
    return document;
  }
  const [document,numbering,styles]=await Promise.all([xml('word/document.xml'),xml('word/numbering.xml'),xml('word/styles.xml')]);
  const body=document&&nodes(document,'body')[0];
  if(!body)throw Error('The Word document body is missing.');
  const label=listLabels(numbering);
  const styleMap=new Map(styles?nodes(styles,'style').map(el=>[attr(el,'styleId'),el]):[]);
  type Line={text:string;indent:number;align?:string;pageBreak?:boolean};
  let lines:Line[]=[];
  let lineCount=0;
  const sections:NonNullable<Parameters<typeof unicodeTextPdf>[1]>[number][]=[];
  function push(line:Line){
    if(++lineCount>20_000)throw Error('Document is too long for browser conversion.');
    lines.push(line);
  }
  function finish(properties:Element|undefined){
    const size=child(properties,'pgSz'),margins=child(properties,'pgMar');
    const width=limit(twips(attr(size,'w'),595),72,3000),height=limit(twips(attr(size,'h'),842),72,3000);
    sections.push({page:[width,height],left:limit(twips(attr(margins,'left'),45),0,width/3),
      right:limit(twips(attr(margins,'right'),45),0,width/3),top:limit(twips(attr(margins,'top'),52),0,height/3),
      bottom:limit(twips(attr(margins,'bottom'),45),0,height/3),lines});
    lines=[];
  }
  function paragraph(el:Element){
    const props=child(el,'pPr');
    const cascade=[props];
    const seen=new Set<string>();
    for(let id=attr(child(props,'pStyle'));id&&!seen.has(id);){
      seen.add(id);
      const style=styleMap.get(id);
      cascade.push(child(style,'pPr'));
      id=attr(child(style,'basedOn'));
    }
    const resolve=(key:string)=>cascade.map(p=>child(p,key)).find(Boolean);
    const numbering=resolve('numPr');
    const mark=label(numbering);
    const indent=limit(twips(attr(resolve('ind'),'left'),mark?18*(1+(Number(attr(child(numbering,'ilvl')))||0)):0),0,200);
    const align=attr(resolve('jc'));
    const breakBefore=resolve('pageBreakBefore');
    entries(el).forEach((line,i)=>push({
      text:i===0&&mark?mark+' '+line.text:line.text,indent,align,
      pageBreak:line.pageBreak||i===0&&!!breakBefore&&!['0','false','off'].includes(attr(breakBefore)??''),
    }));
    const section=child(props,'sectPr');
    if(section)finish(section);
  }
  for(const block of Array.from(body.children)){
    if(block.namespaceURI!==W)continue;
    if(block.localName==='p')paragraph(block);
    if(block.localName==='tbl')for(const row of nodes(block,'tr')){
      const cells=Array.from(row.children).filter(el=>el.namespaceURI===W&&el.localName==='tc');
      push({text:cells.map(cell=>Array.from(cell.children).filter(el=>el.namespaceURI===W&&el.localName==='p')
        .flatMap(entries).map(line=>line.text).join(' ')).join('\t'),indent:0});
    }
  }
  finish(child(body,'sectPr'));
  if(!sections.some(section=>section.lines.some(line=>line.text.trim())))throw Error('This Word document has no supported text to export.');
  return unicodeTextPdf('',sections);
}
