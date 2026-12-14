// Small namespace-aware XML helpers that work with the browser DOMParser and with @xmldom/xmldom (used by the tests).

export const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const W_STRICT='http://purl.oclc.org/ooxml/wordprocessingml/main';
export const NS={
  r:'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  wp:'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing',
  a:'http://schemas.openxmlformats.org/drawingml/2006/main',
  pic:'http://schemas.openxmlformats.org/drawingml/2006/picture',
  wps:'http://schemas.microsoft.com/office/word/2010/wordprocessingShape',
  wpg:'http://schemas.microsoft.com/office/word/2010/wordprocessingGroup',
  mc:'http://schemas.openxmlformats.org/markup-compatibility/2006',
  m:'http://schemas.openxmlformats.org/officeDocument/2006/math',
  v:'urn:schemas-microsoft-com:vml',
  rel:'http://schemas.openxmlformats.org/package/2006/relationships',
} as const;
const R_STRICT='http://purl.oclc.org/ooxml/officeDocument/relationships';

export type El=Element;

export const isW=(el:El|null|undefined,name?:string)=>!!el&&(el.namespaceURI===W||el.namespaceURI===W_STRICT)&&(!name||el.localName===name);
export const isNs=(el:El|null|undefined,ns:string,name?:string)=>!!el&&el.namespaceURI===ns&&(!name||el.localName===name);

/** Element children (works without Element.children, which xmldom lacks). */
export function kids(el:El|Document|null|undefined):El[]{
  const out:El[]=[];
  if(!el)return out;
  const list=el.childNodes;
  for(let i=0;i<list.length;i++){const n=list[i];if(n.nodeType===1)out.push(n as El)}
  return out;
}
/** First w: child with this local name. */
export const kid=(el:El|null|undefined,name:string)=>el?kids(el).find(c=>isW(c,name)):undefined;
export const kidNs=(el:El|null|undefined,ns:string,name:string)=>el?kids(el).find(c=>isNs(c,ns,name)):undefined;
export const kidsW=(el:El|null|undefined,name:string)=>el?kids(el).filter(c=>isW(c,name)):[];
/** All descendants in a namespace with a local name. */
export const descendants=(el:El|Document,ns:string,name:string)=>Array.from(el.getElementsByTagNameNS(ns,name)) as El[];
export const descendantsW=(el:El|Document,name:string)=>{
  const a=descendants(el,W,name);
  return a.length?a:descendants(el,W_STRICT,name);
};

/** A w: attribute (w:val by default). */
export function wa(el:El|null|undefined,name='val'):string|undefined{
  if(!el)return undefined;
  const v=el.getAttributeNS(W,name)??el.getAttributeNS(W_STRICT,name);
  if(v!==null&&v!==undefined&&v!=='')return v;
  const plain=el.getAttribute('w:'+name);
  return plain===null||plain===''?undefined:plain;
}
/** An r: attribute such as r:id or r:embed. */
export function ra(el:El|null|undefined,name:string):string|undefined{
  if(!el)return undefined;
  const v=el.getAttributeNS(NS.r,name)||el.getAttributeNS(R_STRICT,name)||el.getAttribute('r:'+name);
  return v||undefined;
}
/** A plain (no namespace) attribute. */
export const pa=(el:El|null|undefined,name:string)=>{const v=el?.getAttribute(name);return v===null||v===undefined||v===''?undefined:v};

/** On/off property: present means on, unless w:val says 0/false/off/none. */
export function onOff(el:El|null|undefined):boolean|undefined{
  if(!el)return undefined;
  const v=wa(el);
  return v===undefined||!['0','false','off','none'].includes(v);
}
export const num=(v:string|undefined)=>{if(v===undefined)return undefined;const n=Number(v);return Number.isFinite(n)?n:undefined};
/** Twentieths of a point → points. */
export const twip=(v:string|undefined)=>{const n=num(v);return n===undefined?undefined:n/20};
/** English Metric Units → points. */
export const emu=(v:string|undefined)=>{const n=num(v);return n===undefined?undefined:n/12700};

/** A Word colour value as RRGGBB, or undefined for auto / missing. */
export function hex(v:string|undefined):string|undefined{
  if(!v||v==='auto')return undefined;
  return /^[0-9a-f]{6}$/i.test(v)?v.toUpperCase():undefined;
}
