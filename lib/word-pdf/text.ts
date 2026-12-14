// Text helpers for the Word → PDF renderer: bidirectional classes, break opportunities, the visual order of a line
// (a compact form of the Unicode bidi algorithm) and Arabic shaping with fontkit.
import type {RunProps} from './docx';
import type {Face} from './fonts';

/** Bidi class of a character, reduced to what line layout needs. */
export type Dir='L'|'R'|'EN'|'AN'|'N'|'WS';

const isRtlLetter=(cp:number)=>(cp>=0x590&&cp<=0x8ff&&!(cp>=0x660&&cp<=0x669)&&!(cp>=0x6f0&&cp<=0x6f9)&&cp!==0x60c&&cp!==0x66b&&cp!==0x66c)
  ||(cp>=0xfb1d&&cp<=0xfdff)||(cp>=0xfe70&&cp<=0xfefe)||(cp>=0x10800&&cp<=0x10fff)||(cp>=0x1e800&&cp<=0x1efff)||cp===0x200f;
const MARK=/\p{M}/u,LETTER=/\p{L}/u;

export function charDir(ch:string):Dir{
  const cp=ch.codePointAt(0)!;
  if(ch===' '||ch==='　'||(cp>=0x2000&&cp<=0x200a))return 'WS';
  if(isRtlLetter(cp))return 'R';
  if((cp>=0x660&&cp<=0x669)||(cp>=0x6f0&&cp<=0x6f9)||cp===0x66b||cp===0x66c)return 'AN';
  if(cp>=0x30&&cp<=0x39)return 'EN';
  if(cp===0x200e||LETTER.test(ch))return 'L';
  return 'N';
}

/** A run of text that keeps one direction class and one break behaviour: the unit of line layout. */
export type Token={text:string;dir:Dir;breakAfter:boolean};

/**
 * Splits text into tokens: spaces are separate tokens (a line may break after them); a hyphen or dash ends a token
 * that may break after it; a change of direction class starts a new token. Marks and joiners stay with what they
 * follow, so shaping sees whole words.
 */
export function tokenize(text:string):Token[]{
  const out:Token[]=[];
  let cur='',dir:Dir|null=null;
  // A line may break after spaces, and after a hyphen or dash that follows a word (well-|known), as in Word.
  const flush=()=>{
    if(!cur)return;
    const prev=out[out.length-1];
    const dash=/[-‐‒–—]$/.test(cur)&&(cur.length>1||!!prev&&/[\p{L}\p{N}]$/u.test(prev.text));
    out.push({text:cur,dir:dir!,breakAfter:dir==='WS'||dash||cur.endsWith('​')});
    cur='';dir=null;
  };
  for(const ch of text){
    const cp=ch.codePointAt(0)!;
    let d=charDir(ch);
    if((MARK.test(ch)||cp===0x200c||cp===0x200d||cp===0x640)&&dir&&dir!=='WS')d=dir;// marks, joiners, tatweel follow the base
    if(d==='N'&&dir==='EN'&&/[.,:\/]/.test(ch))d='EN';// 3.5, 1,000, 12:30 keep together (bidi rule W4, simplified)
    if(dir!==null&&d!==dir)flush();
    if(dir===null)dir=d;
    cur+=ch;
    if(cp===0x200b||d!=='WS'&&/[‐‒–—]/.test(ch))flush();
  }
  flush();
  return out;
}

/** Word's complex-script properties apply to right-to-left text. */
export function effectiveProps(props:RunProps,dir:Dir):RunProps{
  if(dir!=='R'&&dir!=='AN'&&!props.rtl&&!props.cs)return props;
  return {...props,font:props.csFont??props.font,size:props.csSize??props.size,bold:props.csBold??false,italic:props.csItalic??false};
}

/** Text as Word shows it: all caps / small caps change only the drawn letters. */
export function displayText(text:string,props:RunProps){
  return props.caps||props.smallCaps?text.toUpperCase():text;
}

// ---------------------------------------------------------------- bidi
export const MIRROR:Record<string,string>={'(':')',')':'(','[':']',']':'[','{':'}','}':'{','<':'>','>':'<','«':'»','»':'«','‹':'›','›':'‹',
  '⁅':'⁆','⁆':'⁅','≤':'≥','≥':'≤'};

/**
 * Embedding levels for a line's items in logical order (rules W1–W7, N1–N2, I1–I2 of the bidi algorithm, applied to
 * tokens). `dirs` gives each item's class; returns one level per item.
 */
export function bidiLevels(dirs:Dir[],rtl:boolean):number[]{
  type T='L'|'R'|'EN'|'AN'|'N';
  let strong:'L'|'R'=rtl?'R':'L';
  const types:T[]=dirs.map(d=>{
    if(d==='R'){strong='R';return 'R'}
    if(d==='L'){strong='L';return 'L'}
    if(d==='EN')return strong==='L'?'L':'EN';
    if(d==='AN')return 'AN';
    return 'N';
  });
  const side=(t:T|undefined):'L'|'R'=>t===undefined?(rtl?'R':'L'):t==='L'?'L':'R';
  for(let i=0;i<types.length;i++){
    if(types[i]!=='N')continue;
    let j=i;while(j<types.length&&types[j]==='N')j++;
    const before=side(types[i-1]),after=side(types[j]);
    const dir:T=before===after?before:(rtl?'R':'L');
    for(let k=i;k<j;k++)types[k]=dir;
    i=j-1;
  }
  return types.map(t=>rtl?(t==='R'?1:2):(t==='R'?1:t==='EN'||t==='AN'?2:0));
}

/** Visual order (rule L2): indices of the items from left to right. */
export function visualOrder(levels:number[]):number[]{
  const order=levels.map((level,i)=>({level,i}));
  const max=Math.max(0,...levels);
  for(let level=max;level>=1;level--){
    for(let i=0;i<order.length;i++){
      if(order[i].level<level)continue;
      let j=i;while(j<order.length&&order[j].level>=level)j++;
      const run=order.slice(i,j).reverse();order.splice(i,j-i,...run);i=j-1;
    }
  }
  return order.map(o=>o.i);
}

// ---------------------------------------------------------------- shaping
export type Shaped={glyphs:{id:number;codePoints:number[];path?:{toSVG():string}}[];positions:{xAdvance:number;xOffset:number;yOffset:number}[];
  units:number;upm:number;
  /** The characters each glyph stands for ('' for dots and marks created by shaping alone). */
  texts:string[]};
type LayoutFont={layout(s:string,f?:unknown,script?:string,lang?:string,dir?:string):{glyphs:Shaped['glyphs'];positions:Shaped['positions']}};
const shapeCache=new WeakMap<Face,Map<string,Shaped>>();

/**
 * The text of each glyph. fontkit reports how many characters a glyph stands for reliably, but not always which ones
 * (a decomposed medial ی can come back as ت), so the characters are taken from the source string in logical order.
 */
function glyphTexts(text:string,glyphs:Shaped['glyphs'],ltr:boolean):string[]{
  const chars=[...text];
  const order=glyphs.map((_,i)=>i);
  if(!ltr)order.reverse();
  const out:string[]=new Array(glyphs.length).fill('');
  let at=0;
  for(const i of order){
    const n=glyphs[i].codePoints.length;
    out[i]=chars.slice(at,at+n).join('');
    at+=n;
  }
  if(at!==chars.length)return glyphs.map(g=>String.fromCodePoint(...g.codePoints));
  return out;
}

/**
 * Shapes Arabic-script text with the face's OpenType tables (joining forms, ligatures, mark placement). Words come
 * back in visual order (fontkit reverses right-to-left runs); Arabic-Indic numbers are shaped left to right.
 */
export function shape(face:Face,text:string,ltr:boolean):Shaped{
  let cache=shapeCache.get(face);
  if(!cache){cache=new Map();shapeCache.set(face,cache)}
  const key=(ltr?'>':'<')+text;
  let run=cache.get(key);
  if(!run){
    const fk=face.fk as unknown as LayoutFont&{unitsPerEm:number;_glyphs?:Record<number,unknown>};
    // fontkit caches glyph objects by id together with the characters of their first use; joined forms shared by
    // several letters (ی / ي, ر / ز) would then all report the first letter. A fresh cache per run keeps each glyph's
    // characters right (they become the PDF's text for copy and search).
    if(fk._glyphs)fk._glyphs={};
    const r=ltr?fk.layout(text,undefined,'arab',undefined,'ltr'):fk.layout(text);
    run={glyphs:r.glyphs,positions:r.positions,units:r.positions.reduce((n,p)=>n+p.xAdvance,0),upm:fk.unitsPerEm||1000,texts:glyphTexts(text,r.glyphs,ltr)};
    cache.set(key,run);
  }
  return run;
}
