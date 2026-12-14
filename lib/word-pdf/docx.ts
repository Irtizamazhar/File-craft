// Reads a .docx package into a layout model: styles, numbering, sections, paragraphs with formatted runs, tables,
// images, fields, headers/footers and notes. Nothing is rewritten: every visible character of the document is kept.
import type JSZipType from 'jszip';
import {El,NS,W,descendants,descendantsW,emu,hex,isNs,isW,kid,kidNs,kids,kidsW,num,onOff,pa,ra,twip,wa} from './xml';

// ---------------------------------------------------------------- model
export type RunProps={
  font?:string;csFont?:string;eastAsiaFont?:string;size?:number;csSize?:number;bold?:boolean;italic?:boolean;csBold?:boolean;
  csItalic?:boolean;underline?:string;underlineColor?:string;strike?:boolean;dstrike?:boolean;color?:string;highlight?:string;
  shading?:string;vert?:'super'|'sub';caps?:boolean;smallCaps?:boolean;hidden?:boolean;rtl?:boolean;cs?:boolean;
  spacing?:number;position?:number;
};
export type Border={width:number;color?:string;style:string;space:number};
export type Borders={top?:Border;bottom?:Border;left?:Border;right?:Border;insideH?:Border;insideV?:Border;between?:Border};
export type Tab={pos:number;align:'left'|'center'|'right'|'decimal'|'bar'|'clear';leader?:string};
export type ParaProps={
  align?:string;left?:number;right?:number;firstLine?:number;hanging?:number;before?:number;after?:number;beforeAuto?:boolean;
  afterAuto?:boolean;line?:number;lineRule?:string;bidi?:boolean;keepNext?:boolean;keepLines?:boolean;pageBreakBefore?:boolean;
  contextual?:boolean;numId?:string;ilvl?:number;tabs?:Tab[];borders?:Borders;shading?:string;styleId?:string;
};
export type ImageRef={part:string;ext:string};
export type Crop={l:number;t:number;r:number;b:number};
export type Shape={geometry:string;fill?:string;stroke?:string;strokeWidth:number;blocks?:Block[];insets:[number,number,number,number];
  vertical?:string};
export type Graphic=
  |{kind:'image';image:ImageRef;crop?:Crop;external?:string}
  |{kind:'shape';shape:Shape}
  |{kind:'group';items:{graphic:Graphic;x:number;y:number;width:number;height:number}[]}
  |{kind:'unsupported';what:string};
export type Float={graphic:Graphic;width:number;height:number;
  h:{from:string;offset?:number;align?:string};v:{from:string;offset?:number;align?:string};
  wrap:'none'|'square'|'tight'|'through'|'topAndBottom';behind:boolean;dist:[number,number,number,number]};
export type Link={url?:string;anchor?:string};
export type Inline=
  |{t:'text';text:string;props:RunProps;link?:Link;symbolFont?:string}
  |{t:'tab';props:RunProps;ptab?:{align:string;relativeTo:string;leader?:string}}
  |{t:'break';kind:'line'|'page'|'column'}
  |{t:'graphic';graphic:Graphic;width:number;height:number;props:RunProps;link?:Link}
  |{t:'float';float:Float}
  |{t:'field';field:'PAGE'|'NUMPAGES'|'SECTIONPAGES';format?:string;props:RunProps}
  |{t:'note';kind:'footnote'|'endnote';id:string;props:RunProps;custom?:boolean}
  |{t:'noteNumber';props:RunProps}
  |{t:'bookmark';name:string};
export type ListLabel={text:string;props:RunProps;suffix:'tab'|'space'|'nothing';align:string};
export type Paragraph={kind:'p';inlines:Inline[];props:ParaProps;markProps:RunProps;label?:ListLabel;styleId?:string};
export type Cell={blocks:Block[];span:number;vMerge?:'restart'|'continue';borders?:Borders;shading?:string;vAlign?:string;
  margins?:{top?:number;bottom?:number;left?:number;right?:number};width?:number};
export type Row={cells:Cell[];height?:number;heightRule?:string;header:boolean;cantSplit:boolean;gridBefore:number};
export type Table={kind:'table';rows:Row[];grid:number[];indent:number;align?:string;borders:Borders;width?:{value:number;type:string};
  cellMargins:{top:number;bottom:number;left:number;right:number};bidi:boolean;layoutFixed:boolean};
export type Block=Paragraph|Table;
export type HeaderSet={default?:Block[];first?:Block[];even?:Block[]};
export type Section={
  width:number;height:number;margins:{top:number;right:number;bottom:number;left:number;header:number;footer:number;gutter:number};
  columns:{count:number;space:number;widths?:{w:number;space:number}[];separator:boolean};
  headers:HeaderSet;footers:HeaderSet;titlePage:boolean;pageStart?:number;pageFormat?:string;type:string;
  borders?:Borders&{offsetFrom?:string};blocks:Block[];vAlign?:string;bidi:boolean;
};
export type FontInfo={name:string;family?:string;pitch?:string;charset?:string;altName?:string;
  embedded:{style:'regular'|'bold'|'italic'|'boldItalic';part:string;key?:string}[]};
export type DocModel={
  sections:Section[];footnotes:Map<string,Block[]>;endnotes:Map<string,Block[]>;fonts:Map<string,FontInfo>;
  defaultTab:number;evenAndOdd:boolean;background?:string;footnoteFormat:string;endnoteFormat:string;
  parts:Map<string,Uint8Array>;warnings:Set<string>;
};

// ---------------------------------------------------------------- package
type Rels=Map<string,{target:string;external:boolean;type:string}>;
const dirOf=(path:string)=>path.includes('/')?path.slice(0,path.lastIndexOf('/')+1):'';
function resolvePath(base:string,target:string){
  if(target.startsWith('/'))return target.slice(1);
  const parts=(dirOf(base)+target).split('/');
  const out:string[]=[];
  for(const p of parts){if(p==='..')out.pop();else if(p!=='.')out.push(p)}
  return out.join('/');
}

export type ParseEnv={DOMParser:{new():DOMParser}};

export async function readDocx(bytes:ArrayBuffer|Uint8Array,env:ParseEnv):Promise<DocModel>{
  const {default:JSZip}=await import('jszip') as unknown as {default:typeof JSZipType};
  const zip=await JSZip.loadAsync(bytes);
  const warnings=new Set<string>();
  const parser=new env.DOMParser();
  async function xml(path:string){
    const entry=zip.file(path);
    if(!entry)return undefined;
    const source=await entry.async('string');
    if(source.length>40_000_000)throw Error('The Word document is too large for browser conversion.');
    const doc=parser.parseFromString(source,'application/xml');
    if(doc.getElementsByTagName('parsererror').length)throw Error('The Word document contains invalid XML ('+path+').');
    return doc;
  }
  async function rels(part:string):Promise<Rels>{
    const map:Rels=new Map();
    const doc=await xml(dirOf(part)+'_rels/'+part.slice(dirOf(part).length)+'.rels');
    if(!doc)return map;
    for(const r of descendants(doc,NS.rel,'Relationship')){
      const id=pa(r,'Id'),target=pa(r,'Target');
      if(!id||!target)continue;
      const external=pa(r,'TargetMode')==='External';
      map.set(id,{target:external?target:resolvePath(part,target),external,type:pa(r,'Type')??''});
    }
    return map;
  }

  // The main document part (normally word/document.xml).
  const pkgRels=await rels('');
  const mainPart=[...pkgRels.values()].find(r=>r.type.endsWith('/officeDocument'))?.target??'word/document.xml';
  const document=await xml(mainPart);
  const body=document&&descendantsW(document,'body')[0];
  if(!body)throw Error('The Word document body is missing.');
  const docRels=await rels(mainPart);
  const partOf=(type:string)=>[...docRels.values()].find(r=>!r.external&&r.type.endsWith('/'+type))?.target;
  const [stylesDoc,numberingDoc,settingsDoc,fontTableDoc,themeDoc,footnotesDoc,endnotesDoc,commentsDoc]=await Promise.all(
    ['styles','numbering','settings','fontTable','theme','footnotes','endnotes','comments'].map(t=>{const p=partOf(t);return p?xml(p):Promise.resolve(undefined)}));

  // Binary parts (images, embedded fonts) are read on demand.
  const parts=new Map<string,Uint8Array>();
  async function loadPart(path:string){
    if(parts.has(path))return true;
    const entry=zip.file(path);
    if(!entry)return false;
    parts.set(path,await entry.async('uint8array'));
    return true;
  }

  // ---------------------------------------------------------------- theme fonts
  const theme:{major?:string;minor?:string;majorCs?:string;minorCs?:string;majorEa?:string;minorEa?:string}={};
  if(themeDoc){
    const scheme=descendants(themeDoc,NS.a,'fontScheme')[0];
    const face=(name:string,kind:string)=>{
      const group=kids(scheme).find(c=>isNs(c,NS.a,name));
      const el=kids(group).find(c=>isNs(c,NS.a,kind));
      return pa(el,'typeface')||undefined;
    };
    if(scheme){theme.major=face('majorFont','latin');theme.minor=face('minorFont','latin');theme.majorCs=face('majorFont','cs');
      theme.minorCs=face('minorFont','cs');theme.majorEa=face('majorFont','ea');theme.minorEa=face('minorFont','ea')}
  }
  const themeFont=(v:string|undefined)=>{
    if(!v)return undefined;
    if(v.startsWith('major'))return v.endsWith('Bidi')?theme.majorCs||theme.major:v.startsWith('majorEast')?theme.majorEa||theme.major:theme.major;
    if(v.startsWith('minor'))return v.endsWith('Bidi')?theme.minorCs||theme.minor:v.startsWith('minorEast')?theme.minorEa||theme.minor:theme.minor;
    return undefined;
  };

  // ---------------------------------------------------------------- property readers
  function border(el:El|undefined):Border|undefined{
    if(!el)return undefined;
    const style=wa(el)??'single';
    if(style==='nil'||style==='none')return {width:0,style:'none',space:0};
    const sz=num(wa(el,'sz'));
    return {width:Math.max(.25,(sz??4)/8),color:hex(wa(el,'color')),style,space:num(wa(el,'space'))??0};
  }
  function borders(el:El|undefined):Borders|undefined{
    if(!el)return undefined;
    const b:Borders={};
    for(const [key,names] of [['top',['top']],['bottom',['bottom']],['left',['left','start']],['right',['right','end']],
      ['insideH',['insideH']],['insideV',['insideV']],['between',['between']]] as const){
      const found=names.map(n=>kid(el,n)).find(Boolean);
      if(found)b[key]=border(found);
    }
    return b;
  }
  function shading(el:El|undefined):string|undefined{
    if(!el)return undefined;
    const val=wa(el),fill=hex(wa(el,'fill')),color=hex(wa(el,'color'))??'000000';
    if(val==='solid')return color;
    const pct=val?.match(/^pct(\d+)$/);
    if(pct){
      const p=Number(pct[1])/100,base=fill??'FFFFFF';
      const mix=(i:number)=>Math.round(parseInt(base.slice(i,i+2),16)*(1-p)+parseInt(color.slice(i,i+2),16)*p).toString(16).padStart(2,'0');
      return (mix(0)+mix(2)+mix(4)).toUpperCase();
    }
    return fill;
  }
  const HIGHLIGHT:Record<string,string>={yellow:'FFFF00',green:'00FF00',cyan:'00FFFF',magenta:'FF00FF',blue:'0000FF',red:'FF0000',
    darkBlue:'000080',darkCyan:'008080',darkGreen:'008000',darkMagenta:'800080',darkRed:'800000',darkYellow:'808000',
    darkGray:'808080',lightGray:'C0C0C0',black:'000000',white:'FFFFFF'};

  function runProps(rPr:El|undefined):RunProps{
    const p:RunProps={};
    if(!rPr)return p;
    const fonts=kid(rPr,'rFonts');
    if(fonts){
      const ascii=wa(fonts,'ascii')??themeFont(wa(fonts,'asciiTheme'))??wa(fonts,'hAnsi')??themeFont(wa(fonts,'hAnsiTheme'));
      if(ascii)p.font=ascii;
      const cs=wa(fonts,'cs')??themeFont(wa(fonts,'cstheme'));
      if(cs)p.csFont=cs;
      const ea=wa(fonts,'eastAsia')??themeFont(wa(fonts,'eastAsiaTheme'));
      if(ea)p.eastAsiaFont=ea;
    }
    const sz=num(wa(kid(rPr,'sz')));if(sz!==undefined)p.size=sz/2;
    const szCs=num(wa(kid(rPr,'szCs')));if(szCs!==undefined)p.csSize=szCs/2;
    const flag=(name:string,key:'bold'|'italic'|'csBold'|'csItalic'|'strike'|'dstrike'|'caps'|'smallCaps'|'hidden'|'rtl'|'cs')=>{
      const v=onOff(kid(rPr,name));if(v!==undefined)p[key]=v;
    };
    flag('b','bold');flag('i','italic');flag('bCs','csBold');flag('iCs','csItalic');flag('strike','strike');flag('dstrike','dstrike');
    flag('caps','caps');flag('smallCaps','smallCaps');flag('vanish','hidden');flag('rtl','rtl');flag('cs','cs');
    const u=kid(rPr,'u');if(u){p.underline=wa(u)??'single';p.underlineColor=hex(wa(u,'color'))}
    const color=kid(rPr,'color');if(color)p.color=hex(wa(color))??'auto';
    const hl=wa(kid(rPr,'highlight'));if(hl)p.highlight=hl==='none'?'none':HIGHLIGHT[hl];
    const shd=shading(kid(rPr,'shd'));if(shd)p.shading=shd;
    const va=wa(kid(rPr,'vertAlign'));if(va==='superscript')p.vert='super';else if(va==='subscript')p.vert='sub';else if(va==='baseline')p.vert=undefined;
    const sp=twip(wa(kid(rPr,'spacing')));if(sp!==undefined)p.spacing=sp;
    const pos=num(wa(kid(rPr,'position')));if(pos!==undefined)p.position=pos/2;
    return p;
  }
  function paraProps(pPr:El|undefined):ParaProps{
    const p:ParaProps={};
    if(!pPr)return p;
    const jc=wa(kid(pPr,'jc'));if(jc)p.align=jc;
    const ind=kid(pPr,'ind');
    if(ind){
      const left=twip(wa(ind,'left')??wa(ind,'start'));if(left!==undefined)p.left=left;
      const right=twip(wa(ind,'right')??wa(ind,'end'));if(right!==undefined)p.right=right;
      const first=twip(wa(ind,'firstLine'));if(first!==undefined){p.firstLine=first;p.hanging=0}
      const hang=twip(wa(ind,'hanging'));if(hang!==undefined){p.hanging=hang;p.firstLine=0}
    }
    const sp=kid(pPr,'spacing');
    if(sp){
      const before=twip(wa(sp,'before'));if(before!==undefined)p.before=before;
      const after=twip(wa(sp,'after'));if(after!==undefined)p.after=after;
      if(wa(sp,'beforeAutospacing')!==undefined)p.beforeAuto=!['0','false','off'].includes(wa(sp,'beforeAutospacing')!);
      if(wa(sp,'afterAutospacing')!==undefined)p.afterAuto=!['0','false','off'].includes(wa(sp,'afterAutospacing')!);
      const line=num(wa(sp,'line'));if(line!==undefined){p.line=line;p.lineRule=wa(sp,'lineRule')??'auto'}
    }
    const flag=(name:string,key:'bidi'|'keepNext'|'keepLines'|'pageBreakBefore'|'contextual')=>{const v=onOff(kid(pPr,name));if(v!==undefined)p[key]=v};
    flag('bidi','bidi');flag('keepNext','keepNext');flag('keepLines','keepLines');flag('pageBreakBefore','pageBreakBefore');flag('contextualSpacing','contextual');
    const numPr=kid(pPr,'numPr');
    if(numPr){const id=wa(kid(numPr,'numId'));if(id!==undefined)p.numId=id;const lvl=num(wa(kid(numPr,'ilvl')));if(lvl!==undefined)p.ilvl=lvl}
    const tabs=kid(pPr,'tabs');
    if(tabs)p.tabs=kidsW(tabs,'tab').map(t=>({pos:twip(wa(t,'pos'))??0,align:(({start:'left',end:'right',num:'decimal'} as Record<string,string>)[wa(t)??'left']??wa(t)??'left') as Tab['align'],leader:wa(t,'leader')}));
    const b=borders(kid(pPr,'pBdr'));if(b)p.borders=b;
    const shd=shading(kid(pPr,'shd'));if(shd)p.shading=shd;
    const style=wa(kid(pPr,'pStyle'));if(style)p.styleId=style;
    return p;
  }
  const mergeTabs=(base:Tab[]|undefined,over:Tab[]|undefined)=>{
    if(!over)return base;
    const list=[...(base??[])];
    for(const t of over){
      const i=list.findIndex(x=>Math.abs(x.pos-t.pos)<.5);
      if(i>=0)list.splice(i,1);
      if(t.align!=='clear')list.push(t);
    }
    return list.sort((a,b)=>a.pos-b.pos);
  };
  const mergePara=(a:ParaProps,b:ParaProps):ParaProps=>({...a,...b,tabs:mergeTabs(a.tabs,b.tabs),borders:b.borders?{...a.borders,...b.borders}:a.borders});

  // ---------------------------------------------------------------- styles
  type Style={type:string;basedOn?:string;pPr:ParaProps;rPr:RunProps;tbl?:El;link?:string};
  const styles=new Map<string,Style>();
  let defaultRun:RunProps={},defaultPara:ParaProps={},defaultParaStyle:string|undefined,defaultTableStyle:string|undefined;
  if(stylesDoc){
    const defaults=descendantsW(stylesDoc,'docDefaults')[0];
    defaultRun=runProps(kid(kid(defaults,'rPrDefault'),'rPr'));
    defaultPara=paraProps(kid(kid(defaults,'pPrDefault'),'pPr'));
    for(const s of descendantsW(stylesDoc,'style')){
      const id=wa(s,'styleId');if(!id)continue;
      const type=wa(s,'type')??'paragraph';
      styles.set(id,{type,basedOn:wa(kid(s,'basedOn')),pPr:paraProps(kid(s,'pPr')),rPr:runProps(kid(s,'rPr')),tbl:kid(s,'tblPr'),link:wa(kid(s,'link'))});
      if(['1','true','on'].includes(wa(s,'default')??'')){
        if(type==='paragraph')defaultParaStyle=id;
        if(type==='table')defaultTableStyle=id;
      }
    }
  }
  if(!defaultRun.font)defaultRun.font=theme.minor??'Times New Roman';
  if(defaultRun.size===undefined)defaultRun.size=10;
  function chain(id:string|undefined):Style[]{
    const out:Style[]=[];const seen=new Set<string>();
    for(let s=id;s&&!seen.has(s);){seen.add(s);const st=styles.get(s);if(!st)break;out.unshift(st);s=st.basedOn}
    return out;
  }
  const styleRun=(id:string|undefined)=>chain(id).reduce<RunProps>((acc,s)=>({...acc,...s.rPr}),{});
  const stylePara=(id:string|undefined)=>chain(id).reduce<ParaProps>((acc,s)=>mergePara(acc,s.pPr),{});

  // ---------------------------------------------------------------- numbering
  type Level={fmt:string;text:string;start:number;suffix:'tab'|'space'|'nothing';jc:string;pPr:ParaProps;rPr:RunProps;legal:boolean;restart?:number};
  const abstracts=new Map<string,{levels:Level[];styleLink?:string;numStyleLink?:string}>();
  const instances=new Map<string,{abstract:string;overrides:Map<number,{start?:number;level?:Level}>}>();
  const readLevel=(lvl:El):Level=>({
    fmt:wa(kid(lvl,'numFmt'))??'decimal',text:wa(kid(lvl,'lvlText'))??'',start:num(wa(kid(lvl,'start')))??1,
    suffix:(wa(kid(lvl,'suff'))??'tab') as Level['suffix'],jc:wa(kid(lvl,'lvlJc'))??'left',pPr:paraProps(kid(lvl,'pPr')),
    rPr:runProps(kid(lvl,'rPr')),legal:!!onOff(kid(lvl,'isLgl')),restart:num(wa(kid(lvl,'lvlRestart'))),
  });
  if(numberingDoc){
    for(const a of descendantsW(numberingDoc,'abstractNum')){
      const levels:Level[]=[];
      for(const l of kidsW(a,'lvl'))levels[num(wa(l,'ilvl'))??0]=readLevel(l);
      abstracts.set(wa(a,'abstractNumId')??'',{levels,styleLink:wa(kid(a,'styleLink')),numStyleLink:wa(kid(a,'numStyleLink'))});
    }
    for(const n of descendantsW(numberingDoc,'num')){
      const overrides=new Map<number,{start?:number;level?:Level}>();
      for(const o of kidsW(n,'lvlOverride')){
        const l=kid(o,'lvl');
        overrides.set(num(wa(o,'ilvl'))??0,{start:num(wa(kid(o,'startOverride'))),level:l?readLevel(l):undefined});
      }
      instances.set(wa(n,'numId')??'',{abstract:wa(kid(n,'abstractNumId'))??'',overrides});
    }
  }
  function abstractFor(numId:string){
    let inst=instances.get(numId);
    let abs=inst&&abstracts.get(inst.abstract);
    // A list that only links to a numbering style: follow the style's own numId.
    for(let hops=0;abs?.numStyleLink&&hops<4;hops++){
      const linked=stylePara(abs.numStyleLink).numId;
      const next=linked?instances.get(linked):undefined;
      if(!next)break;
      abs=abstracts.get(next.abstract);
      inst={abstract:next.abstract,overrides:inst!.overrides.size?inst!.overrides:next.overrides};
    }
    return inst&&abs?{inst,abs,key:inst.abstract}:undefined;
  }
  const counters=new Map<string,(number|undefined)[]>();
  const startedOverrides=new Set<string>();
  const ROMAN:[number,string][]=[[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
  const ONES=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen',
    'fifteen','sixteen','seventeen','eighteen','nineteen'];
  const TENS=['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
  const cardinal=(n:number):string=>n<20?ONES[n]:n<100?TENS[Math.floor(n/10)]+(n%10?'-'+ONES[n%10]:''):n<1000?ONES[Math.floor(n/100)]+' hundred'+(n%100?' '+cardinal(n%100):''):String(n);
  const ORD:Record<string,string>={one:'first',two:'second',three:'third',five:'fifth',eight:'eighth',nine:'ninth',twelve:'twelfth'};
  const ordinalText=(n:number)=>{const c=cardinal(n);const m=c.match(/([a-z]+)$/)!;const w=m[1];const o=ORD[w]??(w.endsWith('y')?w.slice(0,-1)+'ieth':w+'th');return c.slice(0,-w.length)+o};
  const cap=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1);
  const ABJAD=['ا','ب','ج','د','ه','و','ز','ح','ط','ي','ك','ل','م','ن','س','ع','ف','ص','ق','ر','ش','ت','ث','خ','ذ','ض','ظ','غ'];
  const ALPHA=['ا','ب','ت','ث','ج','ح','خ','د','ذ','ر','ز','س','ش','ص','ض','ط','ظ','ع','غ','ف','ق','ك','ل','م','ن','ه','و','ي'];
  function formatNumber(n:number,fmt:string):string{
    switch(fmt){
      case 'decimal':return String(n);
      case 'decimalZero':return n<10?'0'+n:String(n);
      case 'upperRoman':case 'lowerRoman':{
        if(n<1||n>3999)return String(n);
        let out='',x=n;for(const [v,g] of ROMAN)while(x>=v){out+=g;x-=v}
        return fmt==='lowerRoman'?out.toLowerCase():out;
      }
      case 'upperLetter':case 'lowerLetter':{
        // Word repeats the letter: a … z, aa … zz, aaa …
        const letter=String.fromCharCode(97+(n-1)%26).repeat(Math.floor((n-1)/26)+1);
        return fmt==='upperLetter'?letter.toUpperCase():letter;
      }
      case 'ordinal':{const s=n%100>=11&&n%100<=13?'th':['th','st','nd','rd'][n%10]??'th';return n+(n%10>3?'th':s)}
      case 'cardinalText':return cap(cardinal(n));
      case 'ordinalText':return cap(ordinalText(n));
      case 'decimalEnclosedCircle':return n>=1&&n<=20?String.fromCodePoint(0x2460+n-1):String(n);
      case 'decimalEnclosedParen':return n>=1&&n<=20?String.fromCodePoint(0x2474+n-1):'('+n+')';
      case 'decimalEnclosedFullstop':return n>=1&&n<=20?String.fromCodePoint(0x2488+n-1):n+'.';
      case 'arabicAbjad':return ABJAD[(n-1)%ABJAD.length];
      case 'arabicAlpha':return ALPHA[(n-1)%ALPHA.length];
      case 'hindiNumbers':return String(n).replace(/\d/g,d=>String.fromCharCode(0x660+Number(d)));
      case 'none':return '';
      default:
        warnings.add(`A list uses the numbering style "${fmt}", which is shown with ordinary numbers (1, 2, 3).`);
        return String(n);
    }
  }
  function listLabel(numId:string|undefined,ilvl:number|undefined,paraRun:RunProps):{label?:ListLabel;pPr?:ParaProps}{
    if(!numId||numId==='0')return {};
    const found=abstractFor(numId);
    if(!found){warnings.add('A numbered or bulleted list refers to a list definition that is missing; its numbers are not shown.');return {}}
    const {inst,abs,key}=found;
    const depth=Math.min(8,Math.max(0,ilvl??0));
    const level=(i:number)=>inst.overrides.get(i)?.level??abs.levels[i];
    const info=level(depth);
    if(!info)return {};
    const start=(i:number)=>inst.overrides.get(i)?.start??level(i)?.start??1;
    const counts=counters.get(key)??[];
    // A list instance with a start override restarts the counters the first time it is used.
    const overrideKey=numId+':'+depth;
    if(inst.overrides.get(depth)?.start!==undefined&&!startedOverrides.has(overrideKey)){
      startedOverrides.add(overrideKey);
      counts[depth]=undefined;
    }
    counts[depth]=(counts[depth]??start(depth)-1)+1;
    // Deeper levels restart after this one, unless their w:lvlRestart says otherwise (0 = never; N = only after
    // level N or a higher one).
    for(let d=depth+1;d<9;d++){
      const r=level(d)?.restart;
      if(r===undefined||r!==0&&depth<r)counts[d]=undefined;
    }
    counters.set(key,counts);
    let text=info.text;
    if(info.fmt!=='bullet'){
      text=text.replace(/%([1-9])/g,(_,d)=>{
        const i=Number(d)-1;
        const value=counts[i]??start(i);
        const fmt=info.legal&&i!==depth?'decimal':level(i)?.fmt??'decimal';
        return formatNumber(value,info.legal?'decimal':fmt);
      });
    }
    if(info.fmt==='none'&&!text)return {pPr:info.pPr};
    return {label:{text,props:{...paraRun,...info.rPr,hidden:false},suffix:info.suffix,align:info.jc},pPr:info.pPr};
  }

  // ---------------------------------------------------------------- fonts
  const fonts=new Map<string,FontInfo>();
  if(fontTableDoc){
    for(const f of descendantsW(fontTableDoc,'font')){
      const name=wa(f,'name');if(!name)continue;
      const info:FontInfo={name,family:wa(kid(f,'family')),pitch:wa(kid(f,'pitch')),charset:wa(kid(f,'charset')),altName:wa(kid(f,'altName')),embedded:[]};
      for(const [tag,style] of [['embedRegular','regular'],['embedBold','bold'],['embedItalic','italic'],['embedBoldItalic','boldItalic']] as const){
        const e=kid(f,tag);const id=ra(e,'id');
        const target=id?(await rels(partOf('fontTable')!)).get(id):undefined;
        if(target&&!target.external)info.embedded.push({style,part:target.target,key:wa(e,'fontKey')});
      }
      for(const e of info.embedded)await loadPart(e.part);
      fonts.set(name,info);
    }
  }

  // ---------------------------------------------------------------- settings
  let defaultTab=36,evenAndOdd=false,footnoteFormat='decimal',endnoteFormat='lowerRoman';
  if(settingsDoc){
    const s=descendantsW(settingsDoc,'settings')[0];
    defaultTab=twip(wa(kid(s,'defaultTabStop')))||36;
    evenAndOdd=!!onOff(kid(s,'evenAndOddHeaders'));
    footnoteFormat=wa(kid(kid(s,'footnotePr'),'numFmt'))??footnoteFormat;
    endnoteFormat=wa(kid(kid(s,'endnotePr'),'numFmt'))??endnoteFormat;
  }
  const bg=document?descendantsW(document,'background')[0]:undefined;
  const background=bg?hex(wa(bg,'color')):undefined;

  // ---------------------------------------------------------------- content
  type Ctx={part:string;rels:Rels};
  const fieldStack:{instr:string;phase:'instr'|'result';kind?:'PAGE'|'NUMPAGES'|'SECTIONPAGES'|'HYPERLINK'|'other';link?:Link;format?:string}[]=[];
  let counted={tracked:false,math:false,textbox:false,wrap:false,chart:false,ruby:false};

  function fieldKind(instr:string){
    const m=instr.trim().match(/^([A-Z]+)/i);
    const name=m?m[1].toUpperCase():'';
    const format=instr.match(/\\\*\s*([A-Za-z]+)/)?.[1];
    if(name==='PAGE'||name==='NUMPAGES'||name==='SECTIONPAGES')return {kind:name as 'PAGE'|'NUMPAGES'|'SECTIONPAGES',format};
    if(name==='HYPERLINK'){
      const anchor=instr.match(/\\l\s+"([^"]*)"/)?.[1];
      const url=instr.replace(/\\[a-z]\s+"[^"]*"/gi,'').match(/HYPERLINK\s+"([^"]*)"/i)?.[1];
      return {kind:'HYPERLINK' as const,link:{url:url||undefined,anchor}};
    }
    return {kind:'other' as const};
  }

  async function graphicOf(graphicData:El|undefined,ctx:Ctx,width:number,height:number):Promise<Graphic>{
    const uri=pa(graphicData,'uri')??'';
    const pic=kidNs(graphicData,NS.pic,'pic');
    if(pic){
      const blipFill=kidNs(pic,NS.pic,'blipFill');
      const blip=kidNs(blipFill,NS.a,'blip');
      return image(blip,ctx,kidNs(blipFill,NS.a,'srcRect'));
    }
    const wsp=kidNs(graphicData,NS.wps,'wsp');
    if(wsp)return {kind:'shape',shape:await shapeOf(wsp,ctx)};
    const group=kidNs(graphicData,NS.wpg,'wgp');
    if(group)return groupOf(group,ctx,width,height);
    if(uri.includes('/chart')){counted.chart=true;return {kind:'unsupported',what:'chart'}}
    if(uri.includes('/diagram')){counted.chart=true;return {kind:'unsupported',what:'SmartArt graphic'}}
    return {kind:'unsupported',what:'drawing object'};
  }
  async function image(blip:El|undefined,ctx:Ctx,srcRect?:El):Promise<Graphic>{
    const id=ra(blip,'embed'),linked=ra(blip,'link');
    const rel=id?ctx.rels.get(id):linked?ctx.rels.get(linked):undefined;
    if(!rel)return {kind:'unsupported',what:'picture'};
    if(rel.external)return {kind:'image',image:{part:'',ext:''},external:rel.target};
    if(!await loadPart(rel.target))return {kind:'unsupported',what:'picture'};
    const crop=srcRect?{l:(num(pa(srcRect,'l'))??0)/100000,t:(num(pa(srcRect,'t'))??0)/100000,r:(num(pa(srcRect,'r'))??0)/100000,b:(num(pa(srcRect,'b'))??0)/100000}:undefined;
    return {kind:'image',image:{part:rel.target,ext:rel.target.split('.').pop()!.toLowerCase()},crop:crop&&(crop.l||crop.t||crop.r||crop.b)?crop:undefined};
  }
  function color(el:El|undefined):string|undefined{
    const srgb=kidNs(el,NS.a,'srgbClr');
    if(srgb)return hex(pa(srgb,'val'));
    const scheme=kidNs(el,NS.a,'schemeClr');
    if(scheme){
      const map:Record<string,string>={accent1:'4472C4',accent2:'ED7D31',accent3:'A5A5A5',accent4:'FFC000',accent5:'5B9BD5',accent6:'70AD47',
        dk1:'000000',lt1:'FFFFFF',dk2:'44546A',lt2:'E7E6E6',tx1:'000000',bg1:'FFFFFF',tx2:'44546A',bg2:'E7E6E6'};
      return map[pa(scheme,'val')??'']??undefined;
    }
    return undefined;
  }
  async function shapeOf(wsp:El,ctx:Ctx):Promise<Shape>{
    const spPr=kidNs(wsp,NS.wps,'spPr');
    const geometry=pa(kidNs(spPr,NS.a,'prstGeom'),'prst')??(kidNs(spPr,NS.a,'custGeom')?'custom':'rect');
    const ln=kidNs(spPr,NS.a,'ln');
    const style=kidNs(wsp,NS.wps,'style');
    let fill=kidNs(spPr,NS.a,'noFill')?undefined:color(kidNs(spPr,NS.a,'solidFill'));
    if(!kidNs(spPr,NS.a,'noFill')&&!kidNs(spPr,NS.a,'solidFill')&&style)fill=color(kidNs(style,NS.a,'fillRef'));
    let stroke=ln&&kidNs(ln,NS.a,'noFill')?undefined:color(kidNs(ln,NS.a,'solidFill'));
    if(!ln&&style)stroke=color(kidNs(style,NS.a,'lnRef'));
    const strokeWidth=(num(pa(ln,'w'))??9525)/12700;
    const body=kidNs(wsp,NS.wps,'bodyPr');
    const ins=(n:string,d:number)=>(num(pa(body,n))??d)/12700;
    const txbx=kidNs(wsp,NS.wps,'txbx');
    const content=kid(txbx,'txbxContent');
    if(content)counted.textbox=true;
    return {geometry,fill,stroke,strokeWidth,blocks:content?await blocks(content,ctx):undefined,
      insets:[ins('tIns',45720),ins('rIns',91440),ins('bIns',45720),ins('lIns',91440)],vertical:pa(body,'anchor')};
  }
  async function groupOf(group:El,ctx:Ctx,width:number,height:number):Promise<Graphic>{
    const xfrm=kidNs(kidNs(group,NS.wpg,'grpSpPr'),NS.a,'xfrm');
    const chOff=kidNs(xfrm,NS.a,'chOff'),chExt=kidNs(xfrm,NS.a,'chExt');
    const ox=num(pa(chOff,'x'))??0,oy=num(pa(chOff,'y'))??0,cw=num(pa(chExt,'cx'))||1,ch=num(pa(chExt,'cy'))||1;
    const sx=width/cw,sy=height/ch;
    const items:{graphic:Graphic;x:number;y:number;width:number;height:number}[]=[];
    for(const c of kids(group)){
      const pr=kidNs(c,NS.wps,'spPr')??kidNs(c,NS.pic,'spPr')??kidNs(c,NS.wpg,'grpSpPr');
      const x=kidNs(pr,NS.a,'xfrm');const off=kidNs(x,NS.a,'off'),ext=kidNs(x,NS.a,'ext');
      if(!off||!ext)continue;
      const box={x:((num(pa(off,'x'))??0)-ox)*sx,y:((num(pa(off,'y'))??0)-oy)*sy,width:(num(pa(ext,'cx'))??0)*sx,height:(num(pa(ext,'cy'))??0)*sy};
      if(isNs(c,NS.wps,'wsp'))items.push({...box,graphic:{kind:'shape',shape:await shapeOf(c,ctx)}});
      else if(isNs(c,NS.pic,'pic')){const bf=kidNs(c,NS.pic,'blipFill');items.push({...box,graphic:await image(kidNs(bf,NS.a,'blip'),ctx,kidNs(bf,NS.a,'srcRect'))})}
      else if(isNs(c,NS.wpg,'grpSp'))items.push({...box,graphic:await groupOf(c,ctx,box.width,box.height)});
    }
    return {kind:'group',items};
  }

  async function drawing(d:El,ctx:Ctx,props:RunProps,link?:Link):Promise<Inline|undefined>{
    const inline=kidNs(d,NS.wp,'inline'),anchor=kidNs(d,NS.wp,'anchor');
    const host=inline??anchor;
    if(!host)return undefined;
    const ext=kidNs(host,NS.wp,'extent');
    const width=emu(pa(ext,'cx'))??0,height=emu(pa(ext,'cy'))??0;
    const graphic=await graphicOf(kidNs(kidNs(host,NS.a,'graphic'),NS.a,'graphicData'),ctx,width,height);
    if(inline)return {t:'graphic',graphic,width,height,props,link};
    const pos=(name:'positionH'|'positionV')=>{
      const el=kidNs(anchor,NS.wp,name);
      const off=kidNs(el,NS.wp,'posOffset'),al=kidNs(el,NS.wp,'align');
      return {from:pa(el,'relativeFrom')??(name==='positionH'?'column':'paragraph'),offset:off?emu(off.textContent??'0'):undefined,align:al?.textContent??undefined};
    };
    const wrapEl=kids(anchor).find(c=>isNs(c,NS.wp)&&c.localName.startsWith('wrap'));
    const wrap=(({wrapSquare:'square',wrapTight:'tight',wrapThrough:'through',wrapTopAndBottom:'topAndBottom'} as Record<string,Float['wrap']>)[wrapEl?.localName??'']??'none');
    if(wrap!=='none')counted.wrap=true;
    const simple=kidNs(anchor,NS.wp,'simplePos');
    const useSimple=pa(anchor,'simplePos')==='1';
    const d4=(n:string)=>emu(pa(anchor,n))??0;
    return {t:'float',float:{graphic,width,height,
      h:useSimple?{from:'page',offset:emu(pa(simple,'x'))}:pos('positionH'),v:useSimple?{from:'page',offset:emu(pa(simple,'y'))}:pos('positionV'),
      wrap,behind:pa(anchor,'behindDoc')==='1',dist:[d4('distT'),d4('distR'),d4('distB'),d4('distL')]}};
  }
  /** VML pictures (w:pict / w:object): picture and text box content. */
  async function vml(el:El,ctx:Ctx,props:RunProps):Promise<Inline[]>{
    const out:Inline[]=[];
    for(const shape of [...descendants(el,NS.v,'shape'),...descendants(el,NS.v,'rect'),...descendants(el,NS.v,'roundrect')]){
      const style=pa(shape,'style')??'';
      const prop=(k:string)=>{const m=style.match(new RegExp('(?:^|;)\\s*'+k+'\\s*:\\s*([-\\d.]+)(pt|in|cm|mm|px)?','i'));if(!m)return undefined;
        const v=Number(m[1]);return ({in:72,cm:72/2.54,mm:72/25.4,px:.75,pt:1} as Record<string,number>)[(m[2]??'pt').toLowerCase()]*v};
      const width=prop('width')??0,height=prop('height')??0;
      const data=descendants(shape,NS.v,'imagedata')[0];
      const box=descendantsW(shape,'txbxContent')[0];
      let graphic:Graphic|undefined;
      if(data){
        const id=ra(data,'id');const rel=id?ctx.rels.get(id):undefined;
        graphic=rel&&!rel.external&&await loadPart(rel.target)?{kind:'image',image:{part:rel.target,ext:rel.target.split('.').pop()!.toLowerCase()}}:{kind:'unsupported',what:'picture'};
      }else if(box){
        counted.textbox=true;
        const fill=hex((pa(shape,'fillcolor')??'').replace('#',''));
        const stroked=pa(shape,'stroked')!=='f'&&pa(shape,'stroked')!=='false';
        graphic={kind:'shape',shape:{geometry:'rect',fill,stroke:stroked?hex((pa(shape,'strokecolor')??'000000').replace('#',''))??'000000':undefined,strokeWidth:.75,
          blocks:await blocks(box,ctx),insets:[3.6,7.2,3.6,7.2]}};
      }
      if(!graphic)continue;
      if(/position\s*:\s*absolute/i.test(style)){
        const rel=(k:string)=>style.match(new RegExp('mso-position-'+k+'-relative\\s*:\\s*([a-z-]+)','i'))?.[1];
        out.push({t:'float',float:{graphic,width,height,h:{from:rel('horizontal')==='page'?'page':rel('horizontal')==='margin'?'margin':'column',offset:prop('margin-left')??prop('left')??0},
          v:{from:rel('vertical')==='page'?'page':rel('vertical')==='margin'?'margin':'paragraph',offset:prop('margin-top')??prop('top')??0},
          wrap:'square',behind:/z-index\s*:\s*-/.test(style),dist:[0,0,0,0]}});
        counted.wrap=true;
      }else out.push({t:'graphic',graphic,width,height,props});
    }
    return out;
  }

  /** Math (OMML) is shown as its text in reading order; superscripts and subscripts keep their position. */
  function mathRuns(el:El,base:RunProps,link?:Link):Inline[]{
    const out:Inline[]=[];
    const walk=(e:El,props:RunProps)=>{
      if(isNs(e,NS.m,'t')){const t=e.textContent??'';if(t)out.push({t:'text',text:t,props,link});return}
      if(isNs(e,NS.m,'sup')){for(const k of kids(e))walk(k,{...props,vert:'super'});return}
      if(isNs(e,NS.m,'sub')){for(const k of kids(e))walk(k,{...props,vert:'sub'});return}
      for(const k of kids(e))walk(k,props);
    };
    walk(el,{...base,italic:true,font:'Cambria Math'});
    return out;
  }

  async function inlines(container:El,ctx:Ctx,base:RunProps,link?:Link):Promise<Inline[]>{
    const out:Inline[]=[];
    for(const el of kids(container)){
      if(isNs(el,NS.mc,'AlternateContent')){
        const choice=kidNs(el,NS.mc,'Choice')??kidNs(el,NS.mc,'Fallback');
        if(choice)out.push(...await inlines(choice,ctx,base,link));
        continue;
      }
      if(isNs(el,NS.m,'oMath')||isNs(el,NS.m,'oMathPara')){
        counted.math=true;
        out.push(...mathRuns(el,base,link));
        continue;
      }
      if(!isW(el))continue;
      switch(el.localName){
        case 'r':out.push(...await run(el,ctx,base,link));break;
        case 'hyperlink':{
          const id=ra(el,'id');const rel=id?ctx.rels.get(id):undefined;
          const l:Link={url:rel?.external?rel.target:undefined,anchor:wa(el,'anchor')};
          out.push(...await inlines(el,ctx,base,l.url||l.anchor?l:link));
          break;
        }
        case 'fldSimple':{
          const f=fieldKind(wa(el,'instr')??'');
          if(f.kind==='PAGE'||f.kind==='NUMPAGES'||f.kind==='SECTIONPAGES'){
            const r=kidsW(el,'r')[0];
            out.push({t:'field',field:f.kind,format:f.format,props:{...base,...runOwn(r)}});
          }else out.push(...await inlines(el,ctx,base,f.kind==='HYPERLINK'?f.link:link));
          break;
        }
        case 'ins':case 'moveTo':counted.tracked=true;out.push(...await inlines(el,ctx,base,link));break;
        case 'del':case 'moveFrom':counted.tracked=true;break;
        case 'smartTag':case 'customXml':case 'dir':case 'bdo':out.push(...await inlines(el,ctx,base,link));break;
        case 'sdt':out.push(...await inlines(kid(el,'sdtContent')??el,ctx,base,link));break;
        case 'bookmarkStart':{const name=wa(el,'name');if(name&&!name.startsWith('_GoBack'))out.push({t:'bookmark',name});break}
        case 'ruby':{counted.ruby=true;const b=kid(el,'rubyBase');if(b)out.push(...await inlines(b,ctx,base,link));break}
      }
    }
    return out;
  }
  /** A run's own formatting: its character style, then its direct formatting. */
  function runOwn(r:El|undefined):RunProps{
    const rPr=kid(r,'rPr');
    return {...styleRun(wa(kid(rPr,'rStyle'))),...runProps(rPr)};
  }
  async function run(r:El,ctx:Ctx,base:RunProps,link?:Link):Promise<Inline[]>{
    const props:RunProps={...base,...runOwn(r)};
    const out:Inline[]=[];
    const top=fieldStack[fieldStack.length-1];
    const hiddenByField=!!top&&(top.phase==='instr'||top.phase==='result'&&(top.kind==='PAGE'||top.kind==='NUMPAGES'||top.kind==='SECTIONPAGES'));
    const fieldLink=fieldStack.slice().reverse().find(f=>f.phase==='result'&&f.kind==='HYPERLINK')?.link;
    const l=fieldLink??link;
    const text=(s:string)=>{if(!hiddenByField&&s){const last=out[out.length-1];if(last?.t==='text'&&last.props===props&&last.link===l)last.text+=s;else out.push({t:'text',text:s,props,link:l})}};
    for(const el of kids(r)){
      if(isNs(el,NS.mc,'AlternateContent')){
        const choice=kidNs(el,NS.mc,'Choice')??kidNs(el,NS.mc,'Fallback');
        for(const c of kids(choice)){
          if(isW(c,'drawing')){const d=await drawing(c,ctx,props,l);if(d&&!hiddenByField)out.push(d)}
          else if(isW(c,'pict'))out.push(...await vml(c,ctx,props));
        }
        continue;
      }
      if(!isW(el))continue;
      switch(el.localName){
        case 't':text(el.textContent??'');break;
        case 'tab':if(!hiddenByField)out.push({t:'tab',props});break;
        case 'ptab':if(!hiddenByField)out.push({t:'tab',props,ptab:{align:wa(el,'alignment')??'left',relativeTo:wa(el,'relativeTo')??'margin',leader:wa(el,'leader')}});break;
        case 'br':case 'cr':{
          if(hiddenByField)break;
          const type=wa(el,'type');
          out.push({t:'break',kind:type==='page'?'page':type==='column'?'column':'line'});
          break;
        }
        case 'noBreakHyphen':text('‑');break;
        case 'softHyphen':break;
        case 'sym':{
          const code=wa(el,'char');
          const cp=code&&/^[0-9a-f]{1,6}$/i.test(code)?parseInt(code,16):NaN;
          if(!Number.isFinite(cp)){warnings.add('A Word symbol without a valid character code was skipped.');break}
          if(!hiddenByField)out.push({t:'text',text:String.fromCodePoint(cp<0x100?0xf000+cp:cp),props,link:l,symbolFont:wa(el,'font')??props.font});
          break;
        }
        case 'drawing':{if(hiddenByField)break;const d=await drawing(el,ctx,props,l);if(d)out.push(d);break}
        case 'pict':case 'object':if(!hiddenByField)out.push(...await vml(el,ctx,props));break;
        case 'fldChar':{
          const type=wa(el,'fldCharType');
          if(type==='begin')fieldStack.push({instr:'',phase:'instr'});
          else if(type==='separate'||type==='end'){
            const f=fieldStack[fieldStack.length-1];
            if(f&&f.phase==='instr'){
              const k=fieldKind(f.instr);
              f.kind=k.kind;f.link=k.link;f.format=k.format;f.phase='result';
              const parentHidden=fieldStack.slice(0,-1).some(x=>x.phase==='instr');
              if(!parentHidden&&(k.kind==='PAGE'||k.kind==='NUMPAGES'||k.kind==='SECTIONPAGES'))out.push({t:'field',field:k.kind,format:k.format,props});
            }
            if(type==='end')fieldStack.pop();
          }
          break;
        }
        case 'instrText':{const f=fieldStack[fieldStack.length-1];if(f&&f.phase==='instr')f.instr+=el.textContent??'';break}
        case 'footnoteReference':case 'endnoteReference':{
          if(hiddenByField)break;
          const id=wa(el,'id');
          if(id)out.push({t:'note',kind:el.localName==='footnoteReference'?'footnote':'endnote',id,props,custom:['1','true','on'].includes(wa(el,'customMarkFollows')??'')});
          break;
        }
        case 'footnoteRef':case 'endnoteRef':out.push({t:'noteNumber',props});break;
        case 'lastRenderedPageBreak':case 'separator':case 'continuationSeparator':case 'rPr':case 'delText':case 'commentReference':case 'annotationRef':break;
        case 'dayShort':case 'monthShort':case 'yearShort':case 'dayLong':case 'monthLong':case 'yearLong':break;
      }
    }
    return out;
  }

  async function paragraph(p:El,ctx:Ctx,inherited:{p:ParaProps;r:RunProps}):Promise<{para:Paragraph;sect?:El}>{
    const pPr=kid(p,'pPr');
    const direct=paraProps(pPr);
    const styleId=direct.styleId??defaultParaStyle;
    const fromStyle=stylePara(styleId);
    let props=mergePara(mergePara(mergePara(defaultPara,inherited.p),fromStyle),direct);
    const styleRunProps={...defaultRun,...inherited.r,...styleRun(styleId)};
    const markProps={...styleRunProps,...runProps(kid(pPr,'rPr'))};
    const numId=direct.numId??fromStyle.numId,ilvl=direct.ilvl??fromStyle.ilvl;
    const {label,pPr:levelPPr}=listLabel(numId,ilvl,markProps);
    // Indentation: style < numbering level < direct formatting.
    if(levelPPr)props=mergePara(mergePara(mergePara(mergePara(defaultPara,inherited.p),fromStyle),levelPPr),direct);
    const list=await inlines(p,ctx,styleRunProps);
    return {para:{kind:'p',inlines:list,props,markProps,label,styleId},sect:kid(pPr,'sectPr')};
  }

  async function table(tbl:El,ctx:Ctx):Promise<Table>{
    const tblPr=kid(tbl,'tblPr');
    const styleId=wa(kid(tblPr,'tblStyle'))??defaultTableStyle;
    const styleTbl=chain(styleId).map(s=>s.tbl).filter(Boolean) as El[];
    const styleP=stylePara(styleId),styleR=styleRun(styleId);
    const lookup=(name:string)=>kid(tblPr,name)??[...styleTbl].reverse().map(t=>kid(t,name)).find(Boolean);
    let tableBorders:Borders={};
    for(const t of [...styleTbl,tblPr])tableBorders={...tableBorders,...borders(kid(t,'tblBorders'))};
    const margins={top:0,bottom:0,left:5.4,right:5.4};
    for(const t of [...styleTbl,tblPr]){
      const m=kid(t,'tblCellMar');if(!m)continue;
      const v=(n:string,alt?:string)=>{const e=kid(m,n)??(alt?kid(m,alt):undefined);return e?twip(wa(e,'w')):undefined};
      margins.top=v('top')??margins.top;margins.bottom=v('bottom')??margins.bottom;margins.left=v('left','start')??margins.left;margins.right=v('right','end')??margins.right;
    }
    const grid=kidsW(kid(tbl,'tblGrid'),'gridCol').map(c=>twip(wa(c,'w'))??0);
    const w=lookup('tblW');
    const rows:Row[]=[];
    for(const tr of kids(tbl)){
      const trs=isW(tr,'tr')?[tr]:isW(tr,'sdt')||isW(tr,'customXml')?descendantsW(tr,'tr'):[];
      for(const row of trs){
        const trPr=kid(row,'trPr');
        const h=kid(trPr,'trHeight');
        const cells:Cell[]=[];
        const cellEls=kids(row).flatMap(c=>isW(c,'tc')?[c]:isW(c,'sdt')||isW(c,'customXml')?descendantsW(c,'tc'):[]);
        for(const tc of cellEls){
          const tcPr=kid(tc,'tcPr');
          const vm=kid(tcPr,'vMerge');
          const mar=kid(tcPr,'tcMar');
          const m=(n:string,alt?:string)=>{const e=kid(mar,n)??(alt?kid(mar,alt):undefined);return e?twip(wa(e,'w')):undefined};
          cells.push({blocks:await blocks(tc,ctx,{p:styleP,r:styleR}),span:num(wa(kid(tcPr,'gridSpan')))??1,
            vMerge:vm?(wa(vm)==='restart'?'restart':'continue'):undefined,borders:borders(kid(tcPr,'tcBorders')),shading:shading(kid(tcPr,'shd')),
            vAlign:wa(kid(tcPr,'vAlign')),margins:mar?{top:m('top'),bottom:m('bottom'),left:m('left','start'),right:m('right','end')}:undefined,
            width:wa(kid(tcPr,'tcW'),'type')==='dxa'?twip(wa(kid(tcPr,'tcW'),'w')):undefined});
        }
        rows.push({cells,height:twip(wa(h)),heightRule:wa(h,'hRule')??'atLeast',header:!!onOff(kid(trPr,'tblHeader')),cantSplit:!!onOff(kid(trPr,'cantSplit')),
          gridBefore:num(wa(kid(trPr,'gridBefore')))??0});
      }
    }
    const ind=lookup('tblInd');
    return {kind:'table',rows,grid,indent:twip(wa(ind,'w'))??0,align:wa(lookup('jc')),borders:tableBorders,
      width:w?{value:num(wa(w,'w'))??0,type:wa(w,'type')??'auto'}:undefined,cellMargins:margins,bidi:!!onOff(kid(tblPr,'bidiVisual')),
      layoutFixed:wa(kid(tblPr,'tblLayout'),'type')==='fixed'};
  }

  async function blocks(container:El,ctx:Ctx,inherited:{p:ParaProps;r:RunProps}={p:{},r:{}},sections?:{blocks:Block[];sect:El}[]):Promise<Block[]>{
    const out:Block[]=[];
    for(const el of kids(container)){
      if(isNs(el,NS.mc,'AlternateContent')){const c=kidNs(el,NS.mc,'Choice')??kidNs(el,NS.mc,'Fallback');if(c)out.push(...await blocks(c,ctx,inherited,sections));continue}
      if(!isW(el))continue;
      if(el.localName==='p'){
        const {para,sect}=await paragraph(el,ctx,inherited);
        out.push(para);
        if(sect&&sections){sections.push({blocks:out.splice(0),sect})}
      }else if(el.localName==='tbl')out.push(await table(el,ctx));
      else if(el.localName==='sdt')out.push(...await blocks(kid(el,'sdtContent')??el,ctx,inherited,sections));
      else if(el.localName==='customXml'||el.localName==='ins'||el.localName==='moveTo')out.push(...await blocks(el,ctx,inherited,sections));
    }
    return out;
  }

  async function headerFooter(sect:El,tag:'headerReference'|'footerReference'):Promise<HeaderSet>{
    const set:HeaderSet={};
    for(const ref of kidsW(sect,tag)){
      const id=ra(ref,'id');const rel=id?docRels.get(id):undefined;
      if(!rel||rel.external)continue;
      const doc=await xml(rel.target);const root=doc?.documentElement;
      if(!root)continue;
      const type=(wa(ref,'type')??'default') as keyof HeaderSet;
      set[type]=await blocks(root,{part:rel.target,rels:await rels(rel.target)});
    }
    return set;
  }
  async function section(sect:El|undefined,content:Block[],previous?:Section):Promise<Section>{
    const size=kid(sect,'pgSz'),mar=kid(sect,'pgMar'),cols=kid(sect,'cols');
    let width=twip(wa(size,'w'))??previous?.width??612,height=twip(wa(size,'h'))??previous?.height??792;
    if(wa(size,'orient')==='landscape'&&width<height)[width,height]=[height,width];
    const m=(n:string,d:number)=>Math.abs(twip(wa(mar,n))??d);
    const colEls=kidsW(cols,'col');
    const headers=sect?await headerFooter(sect,'headerReference'):{},footers=sect?await headerFooter(sect,'footerReference'):{};
    const pg=kid(sect,'pgNumType');
    const pgB=kid(sect,'pgBorders');
    return {width:Math.min(Math.max(width,72),5000),height:Math.min(Math.max(height,72),5000),
      margins:{top:m('top',72),right:m('right',72),bottom:m('bottom',72),left:m('left',72),header:m('header',36),footer:m('footer',36),gutter:m('gutter',0)},
      columns:{count:Math.max(1,Math.min(num(wa(cols,'num'))??1,12)),space:twip(wa(cols,'space'))??36,separator:['1','true','on'].includes(wa(cols,'sep')??''),
        widths:colEls.length&&wa(cols,'equalWidth')==='0'?colEls.map(c=>({w:twip(wa(c,'w'))??0,space:twip(wa(c,'space'))??0})):undefined},
      headers:{...previous?.headers,...headers},footers:{...previous?.footers,...footers},titlePage:!!onOff(kid(sect,'titlePg')),
      pageStart:num(wa(pg,'start')),pageFormat:wa(pg,'fmt'),type:wa(kid(sect,'type'))??'nextPage',
      borders:pgB?{...borders(pgB),offsetFrom:wa(pgB,'offsetFrom')??'text'}:undefined,blocks:content,vAlign:wa(kid(sect,'vAlign')),
      bidi:!!onOff(kid(sect,'bidi'))};
  }

  // Body: blocks are grouped into sections; a paragraph's sectPr ends the section it belongs to.
  const ctx:Ctx={part:mainPart,rels:docRels};
  const groups:{blocks:Block[];sect:El}[]=[];
  const rest=await blocks(body,ctx,{p:{},r:{}},groups);
  const finalSect=kid(body,'sectPr');
  const sections:Section[]=[];
  let prev:Section|undefined;
  for(const g of groups){prev=await section(g.sect,g.blocks,prev);sections.push(prev)}
  prev=await section(finalSect,rest,prev);sections.push(prev);
  // The break type is stored with the section that starts after it.
  const merged=sections.filter((s,i)=>s.blocks.length||i===sections.length-1);

  async function notes(doc:Document|undefined,tag:string,part:string|undefined){
    const map=new Map<string,Block[]>();
    if(!doc||!part)return map;
    const c={part,rels:await rels(part)};
    for(const n of descendantsW(doc,tag)){
      const type=wa(n,'type');
      if(type==='separator'||type==='continuationSeparator'||type==='continuationNotice')continue;
      const id=wa(n,'id');if(id)map.set(id,await blocks(n,c));
    }
    return map;
  }
  const footnotes=await notes(footnotesDoc,'footnote',partOf('footnotes'));
  const endnotes=await notes(endnotesDoc,'endnote',partOf('endnotes'));

  if(commentsDoc&&descendantsW(commentsDoc,'comment').length)warnings.add('Comments in the document are not included in the PDF (Word also prints without comments by default).');
  if(counted.tracked)warnings.add('The document has tracked changes; the PDF shows the text with all changes accepted (deleted text is not shown).');
  if(counted.math)warnings.add('Equations are shown as plain text in reading order; their two-dimensional layout (fractions, roots, matrices) is not reproduced.');
  if(counted.chart)warnings.add('The document contains a chart or SmartArt graphic, which this browser converter cannot draw; its place is marked with an empty frame.');
  if(counted.ruby)warnings.add('Phonetic guide (ruby) text above characters is not shown.');
  if(counted.wrap)warnings.add('Text wrapping around floating pictures or shapes is approximated, so line breaks near them can differ from Word.');
  counted={tracked:false,math:false,textbox:false,wrap:false,chart:false,ruby:false};

  return {sections:merged,footnotes,endnotes,fonts,defaultTab,evenAndOdd,background,footnoteFormat,endnoteFormat,parts,warnings};
}
