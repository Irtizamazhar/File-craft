/**
 * Text Difference Checker helpers. The comparison itself is done by jsdiff ("diff" package, BSD-3-Clause) in the
 * component; these pure functions count the changes and split them into the two side-by-side panes.
 */
export type DiffMode='words'|'chars'|'lines';
export type Part={value:string;added?:boolean;removed?:boolean};
export type Piece={text:string;kind:'same'|'added'|'removed'};

export const MAX_DIFF_TEXT=200_000;

const countWords=(text:string)=>text.split(/\s+/).filter(Boolean).length;
const countLines=(text:string)=>{const lines=text.split('\n');return lines.at(-1)===''?lines.length-1:lines.length};
const countChars=(text:string)=>Array.from(text).length;

export function unitCount(text:string,mode:DiffMode){
  return mode==='words'?countWords(text):mode==='lines'?countLines(text):countChars(text);
}
export const unitName=(mode:DiffMode,count:number)=>(mode==='words'?'word':mode==='lines'?'line':'character')+(count===1?'':'s');

export type DiffStats={added:number;removed:number;unchanged:number;identical:boolean;similarity:number};

/** Added, deleted and unchanged units (words, lines or characters) and a 0-100 similarity score. */
export function diffStats(parts:readonly Part[],mode:DiffMode):DiffStats{
  let added=0,removed=0,unchanged=0;
  for(const part of parts){
    const n=unitCount(part.value,mode);
    if(part.added)added+=n;else if(part.removed)removed+=n;else unchanged+=n;
  }
  const total=unchanged*2+added+removed;
  return {added,removed,unchanged,identical:added===0&&removed===0,similarity:total?Math.round(unchanged*2/total*1000)/10:100};
}

/** The original text (unchanged + deleted) and the changed text (unchanged + added), each as highlighted pieces. */
export function sideBySide(parts:readonly Part[]){
  const left:Piece[]=[],right:Piece[]=[];
  for(const part of parts){
    if(part.added)right.push({text:part.value,kind:'added'});
    else if(part.removed)left.push({text:part.value,kind:'removed'});
    else{left.push({text:part.value,kind:'same'});right.push({text:part.value,kind:'same'})}
  }
  return {left,right};
}

/** Every piece in order (deleted before added), for the single "inline" view. */
export function inline(parts:readonly Part[]):Piece[]{
  return parts.map(part=>({text:part.value,kind:part.added?'added':part.removed?'removed':'same'}));
}

/** A plain-text report in unified-diff style: "- " deleted, "+ " added, "  " unchanged lines. */
export function report(parts:readonly Part[]){
  const out:string[]=[];
  for(const part of parts){
    const prefix=part.added?'+ ':part.removed?'- ':'  ';
    const lines=part.value.split('\n');
    if(lines.at(-1)==='')lines.pop();
    for(const line of lines)out.push(prefix+line);
  }
  return out.join('\n');
}
