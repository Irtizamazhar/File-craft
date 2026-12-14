// Lays out a parsed Word document (see docx.ts) into pages and draws them with pdf-lib.
//
// Layout works in three steps:
//   1. Every block is turned into a vertical stream of slices (lines, paragraph spacing, table rows, breaks) at the
//      width of its column. Slices hold drawing operations relative to their own top-left corner.
//   2. The paginator places the slices into columns and pages: page and column breaks, widow/orphan control,
//      keep-with-next, keep-lines-together, splitting table rows, repeated header rows and footnotes.
//   3. Headers, footers, footnotes, page numbers and floating objects are added per page, and everything is drawn.
// Coordinates are in points from the top-left corner until the final drawing step.
import type {PDFDocument,PDFFont,PDFImage,PDFPage,PDFRef} from 'pdf-lib';
import type {Block,Border,Borders,Crop,DocModel,Float,Graphic,Inline,Link,Paragraph,ParaProps,RunProps,Section,Tab,Table} from './docx';
import {FontBook,pieceWidth,type AssetLoader,type Face,type Piece} from './fonts';
import {MIRROR,bidiLevels,displayText,effectiveProps,shape,tokenize,visualOrder,type Dir,type Shaped} from './text';

export type RenderEnv={
  load:AssetLoader;
  /** Converts a picture format pdf-lib cannot embed (GIF, BMP, WebP, TIFF …) to PNG; browsers use a canvas. */
  decodeImage?:(bytes:Uint8Array,ext:string)=>Promise<Uint8Array|null>;
};
type Lib=typeof import('pdf-lib');
type Fontkit={create(b:Uint8Array):import('@pdf-lib/fontkit').Font};

// ---------------------------------------------------------------- drawing operations
type Op=
  |{o:'text';x:number;y:number;piece:Piece;size:number;color:string;bold:boolean;italic:boolean;spacing:number;reverse:boolean}
  |{o:'glyphs';x:number;y:number;face:Face;run:Shaped;size:number;color:string;bold:boolean;italic:boolean;text:string}
  |{o:'missing';x:number;y:number;w:number;size:number;text:string;color:string}
  |{o:'rect';x:number;y:number;w:number;h:number;fill?:string;stroke?:string;lw?:number;dash?:number[]}
  |{o:'ellipse';x:number;y:number;w:number;h:number;fill?:string;stroke?:string;lw?:number}
  |{o:'line';x1:number;y1:number;x2:number;y2:number;color:string;w:number;dash?:number[]}
  |{o:'image';x:number;y:number;w:number;h:number;key:string;crop?:Crop}
  |{o:'link';x:number;y:number;w:number;h:number;link:Link}
  |{o:'dest';x:number;y:number;name:string}
  |{o:'field';x:number;y:number;w:number;field:'PAGE'|'NUMPAGES'|'SECTIONPAGES';format?:string;props:RunProps;size:number;color:string;align:number}
  |{o:'float';x:number;y:number;float:Float;ops:Op[]};

function shift(ops:Op[],dx:number,dy:number):Op[]{
  if(!dx&&!dy)return ops;
  return ops.map(op=>op.o==='line'?{...op,x1:op.x1+dx,x2:op.x2+dx,y1:op.y1+dy,y2:op.y2+dy}:{...op,x:op.x+dx,y:op.y+dy} as Op);
}

// ---------------------------------------------------------------- slices
type SliceBase={h:number;ops:Op[];notes:string[];block:number;keepNext:boolean};
type LineSlice=SliceBase&{k:'line';idx:number;count:number;keepLines:boolean;widow:boolean};
type GapSlice=SliceBase&{k:'gap'};
type BreakSlice=SliceBase&{k:'break';kind:'page'|'column'};
type RowSlice=SliceBase&{k:'row';table:number;header:boolean;cantSplit:boolean;first:boolean;row:RowBox};
type Slice=LineSlice|GapSlice|BreakSlice|RowSlice;

/** Places slices one under another (cells, headers, notes, text boxes). */
function stack(slices:Slice[]):{ops:Op[];h:number;notes:string[];items:{y:number;h:number;ops:Op[];notes:string[]}[]}{
  const items:{y:number;h:number;ops:Op[];notes:string[]}[]=[];
  let y=0;
  const seen=new Set<number>();
  for(const s of slices){
    if(s.k==='break')continue;
    const ops=s.k==='row'?s.row.render(!seen.has(s.table)||s.first):s.ops;
    if(s.k==='row')seen.add(s.table);
    items.push({y,h:s.h,ops,notes:s.notes});
    y+=s.h;
  }
  return {ops:items.flatMap(i=>shift(i.ops,0,i.y)),h:y,notes:items.flatMap(i=>i.notes),items};
}

// ---------------------------------------------------------------- tables: a row (or rows joined by vertical merges)
type CellBox={x:number;w:number;top:number;span:number;content:{y:number;h:number;ops:Op[];notes:string[]}[];contentH:number;
  vAlign?:string;mt:number;mb:number;fill?:string;borders:{top?:Border;bottom?:Border;left?:Border;right?:Border}};
class RowBox{
  constructor(public rows:{min:number;exact?:number}[],public cells:CellBox[]){}
  /** Heights of the sub-rows. */
  heights(){
    const h=this.rows.map(r=>r.exact??r.min);
    for(const c of this.cells){
      const need=c.contentH+c.mt+c.mb;
      const end=c.top+c.span-1;
      if(this.rows[end].exact!==undefined)continue;
      const have=h.slice(c.top,end+1).reduce((a,b)=>a+b,0);
      if(need>have)h[end]+=need-have;
    }
    return h;
  }
  height(){return this.heights().reduce((a,b)=>a+b,0)}
  notes(){return this.cells.flatMap(c=>c.content.flatMap(i=>i.notes))}
  render(drawTop:boolean):Op[]{
    const h=this.heights();
    const tops=h.map((_,i)=>h.slice(0,i).reduce((a,b)=>a+b,0));
    const fills:Op[]=[],content:Op[]=[],lines:Op[]=[];
    for(const c of this.cells){
      const y=tops[c.top],ch=h.slice(c.top,c.top+c.span).reduce((a,b)=>a+b,0);
      if(c.fill)fills.push({o:'rect',x:c.x,y,w:c.w,h:ch,fill:c.fill});
      const free=ch-c.mt-c.mb-c.contentH;
      const dy=y+c.mt+(c.vAlign==='center'?free/2:c.vAlign==='bottom'?free:0);
      for(const item of c.content)content.push(...shift(item.ops,c.x,dy+item.y));
      const b=c.borders;
      if(drawTop&&c.top===0)lines.push(...borderLine(b.top,c.x,y,c.x+c.w,y));
      lines.push(...borderLine(b.bottom,c.x,y+ch,c.x+c.w,y+ch),...borderLine(b.left,c.x,y,c.x,y+ch),...borderLine(b.right,c.x+c.w,y,c.x+c.w,y+ch));
    }
    return [...fills,...content,...lines];
  }
  /** Splits the row at a height (content lines move to the second part). Returns null if nothing would fit. */
  split(avail:number):[RowBox,RowBox]|null{
    if(this.rows.length>1){
      // Rows joined by a vertical merge: break between sub-rows; the merged cell's content stays in the first part.
      const h=this.heights();
      let n=0,acc=0;
      while(n<h.length&&acc+h[n]<=avail){acc+=h[n];n++}
      if(n===0||n===h.length)return null;
      const first:CellBox[]=[],second:CellBox[]=[];
      for(const c of this.cells){
        if(c.top>=n)second.push({...c,top:c.top-n});
        else if(c.top+c.span<=n)first.push(c);
        else{
          first.push({...c,span:n-c.top});
          second.push({...c,top:0,span:c.top+c.span-n,content:[],contentH:0,borders:{...c.borders,top:undefined}});
        }
      }
      return [new RowBox(this.rows.slice(0,n),first),new RowBox(this.rows.slice(n),second)];
    }
    if(this.rows[0].exact!==undefined)return null;
    const first:CellBox[]=[],second:CellBox[]=[];
    let moved=false,kept=false;
    for(const c of this.cells){
      const room=avail-c.mt-c.mb;
      const a=c.content.filter(i=>i.y+i.h<=room+.01),b=c.content.filter(i=>i.y+i.h>room+.01);
      if(a.length)kept=true;
      if(b.length)moved=true;
      const offset=b.length?b[0].y:0;
      first.push({...c,content:a,contentH:a.length?a[a.length-1].y+a[a.length-1].h:0,vAlign:'top'});
      second.push({...c,content:b.map(i=>({...i,y:i.y-offset})),contentH:b.length?b[b.length-1].y+b[b.length-1].h-offset:0,vAlign:'top'});
    }
    if(!kept||!moved)return null;
    return [new RowBox([{min:Math.min(this.rows[0].min,avail)}],first),new RowBox([{min:0}],second)];
  }
}

function borderLine(b:Border|undefined,x1:number,y1:number,x2:number,y2:number):Op[]{
  if(!b||b.style==='none'||b.style==='nil'||!b.width)return [];
  const color=b.color??'000000';
  const dash=/dot/i.test(b.style)?[b.width,b.width*2]:/dash/i.test(b.style)?[b.width*4,b.width*2]:undefined;
  if(/^double$|^triple$|thinThick|thickThin/i.test(b.style)){
    const off=b.width;
    const dx=y1===y2?0:off,dy=y1===y2?off:0;
    return [{o:'line',x1:x1-dx,y1:y1-dy,x2:x2-dx,y2:y2-dy,color,w:b.width/2},{o:'line',x1:x1+dx,y1:y1+dy,x2:x2+dx,y2:y2+dy,color,w:b.width/2}];
  }
  return [{o:'line',x1,y1,x2,y2,color,w:b.width,dash}];
}
const borderSize=(b:Border|undefined)=>b&&b.style!=='none'&&b.style!=='nil'&&b.width?b.width*(/double|triple|thinThick|thickThin/i.test(b.style)?3:1):0;

// ---------------------------------------------------------------- numbers
const ROMAN:[number,string][]=[[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
export function formatNumber(n:number,fmt:string|undefined):string{
  switch(fmt){
    case 'upperRoman':case 'ROMAN':case 'lowerRoman':case 'roman':{
      if(n<1||n>3999)return String(n);
      let out='',x=n;for(const [v,g] of ROMAN)while(x>=v){out+=g;x-=v}
      return fmt==='lowerRoman'||fmt==='roman'?out.toLowerCase():out;
    }
    case 'upperLetter':case 'ALPHABETIC':case 'lowerLetter':case 'alphabetic':{
      if(n<1)return String(n);
      const s=String.fromCharCode(97+(n-1)%26).repeat(Math.floor((n-1)/26)+1);
      return fmt==='upperLetter'||fmt==='ALPHABETIC'?s.toUpperCase():s;
    }
    case 'numberInDash':return '- '+n+' -';
    case 'decimalZero':return n<10?'0'+n:String(n);
    case 'chicago':return ['*','†','‡','§'][(n-1)%4].repeat(Math.floor((n-1)/4)+1);
    default:return String(n);
  }
}

// ---------------------------------------------------------------- layout context
type Fields={page:number;pages:number;sectionPages:number;format?:string};
/** Text flow of one frame: how far down it has got, and the areas floating objects keep free of text. */
type Flow={y:number;ex:{top:number;bottom:number;l:number;r:number;full:boolean}[]};
type Ctx={width:number;fields?:Fields;noteNumber?:string;depth:number;flow?:Flow;colX?:number;marginX?:number};
type Item=
  |{k:'text';dir:Dir;text:string;props:RunProps;size:number;rise:number;color:string;pieces:{piece:Piece;w:number}[];w:number;asc:number;desc:number;
    link?:Link;space:boolean;breakAfter:boolean;noteId?:string;symbolFont?:string;isLabel?:boolean;field?:{field:'PAGE'|'NUMPAGES'|'SECTIONPAGES';format?:string}}
  |{k:'tab';w:number;props:RunProps;size:number;asc:number;desc:number;ptab?:{align:string;relativeTo:string;leader?:string};label?:boolean}
  |{k:'box';w:number;h:number;graphic:Graphic;link?:Link;props:RunProps}
  |{k:'break';kind:'line'|'page'|'column'}
  |{k:'dest';name:string}
  |{k:'float';float:Float};

const hexColor=(c:string|undefined,fallback='000000')=>c&&c!=='auto'&&/^[0-9A-F]{6}$/i.test(c)?c.toUpperCase():fallback;

export async function renderDocument(model:DocModel,lib:Lib,fontkit:Fontkit,env:RenderEnv):Promise<{doc:PDFDocument;warnings:string[]}>{
  const doc=await lib.PDFDocument.create();
  doc.registerFontkit(fontkit as never);
  const fonts=new FontBook(doc,lib,fontkit,model,env.load);
  const warnings=new Set<string>(model.warnings);
  let blockId=0,tableId=0;

  // ---------------------------------------------------------------- pictures
  const images=new Map<string,Promise<PDFImage|null>>();
  function embedImage(part:string,ext:string):Promise<PDFImage|null>{
    let p=images.get(part);
    if(!p){
      p=(async()=>{
        const bytes=model.parts.get(part);
        if(!bytes)return null;
        try{
          if(bytes[0]===0x89&&bytes[1]===0x50)return await doc.embedPng(bytes);
          if(bytes[0]===0xff&&bytes[1]===0xd8)return await doc.embedJpg(bytes);
          if(ext==='emf'||ext==='wmf'||ext==='emz'||ext==='wmz'){
            warnings.add('A picture in Windows metafile format (EMF/WMF) cannot be drawn in the browser; its place is marked with an empty frame.');
            return null;
          }
          const png=env.decodeImage?await env.decodeImage(bytes,ext):null;
          if(png)return await doc.embedPng(png);
        }catch{/* reported below */}
        warnings.add(`A picture (${ext.toUpperCase()||'unknown format'}) could not be read; its place is marked with an empty frame.`);
        return null;
      })();
      images.set(part,p);
    }
    return p;
  }
  const embedded=new Map<string,PDFImage|null>();

  // ---------------------------------------------------------------- notes
  const noteNumbers=new Map<string,string>();// 'footnote:2' → '1'
  let footnoteCount=0,endnoteCount=0;
  const endnoteOrder:string[]=[];

  // ---------------------------------------------------------------- text items
  const metricOf=(face:Face|null,props:RunProps,size:number):[number,number]=>{
    const f=face??fonts.metricsFace(props);
    return f?[f.ascent*size,f.descent*size]:[size*.9,size*.25];
  };
  function sizeOf(props:RunProps){
    const base=props.size??10;
    return props.vert?base*.65:base;
  }
  function riseOf(props:RunProps){
    const base=props.size??10;
    return (props.position??0)+(props.vert==='super'?base*.33:props.vert==='sub'?-base*.14:0);
  }
  /** Text items for a string: one per token, each split into pieces drawn with one font. */
  async function textItems(text:string,props0:RunProps,link?:Link,symbolFont?:string):Promise<Extract<Item,{k:'text'}>[]>{
    const out:Extract<Item,{k:'text'}>[]=[];
    for(const tok of tokenize(text)){
      const props=effectiveProps(props0,tok.dir);
      if(props.smallCaps&&!props.caps&&/\p{Ll}/u.test(tok.text)){
        // Small capitals: lower-case letters are drawn as capitals at about 80% of the size.
        const parts=tok.text.match(/\p{Ll}+|[^\p{Ll}]+/gu)!;
        for(let i=0;i<parts.length;i++){
          const lower=/\p{Ll}/u.test(parts[i]);
          const pr=lower?{...props,size:(props.size??10)*.8,smallCaps:false,caps:true}:{...props,smallCaps:false};
          const shown=displayText(parts[i],pr);
          await fonts.prepare(shown,pr,symbolFont);
          out.push(makeText(parts[i],shown,tok.dir,pr,i===parts.length-1?tok.breakAfter:false,link,symbolFont));
        }
        continue;
      }
      const shown=displayText(tok.text,props);
      await fonts.prepare(shown,props,symbolFont);
      out.push(makeText(tok.text,shown,tok.dir,props,tok.breakAfter,link,symbolFont));
    }
    return out;
  }
  function makeText(text:string,shown:string,dir:Dir,props:RunProps,breakAfter:boolean,link?:Link,symbolFont?:string):Extract<Item,{k:'text'}>{
    const size=sizeOf(props);
    const pieces=fonts.pieces(shown,props,symbolFont).map(piece=>({piece,w:widthOf(piece,size,props.spacing??0,dir)}));
    let asc=0,desc=0;
    // Line height comes from the text fonts; fallback symbol fonts (whose tall metrics Word's own symbol fonts don't
    // have) use the run's font metrics.
    for(const p of pieces){
      const f=p.piece.face;
      const own=f&&(f.key.startsWith('embedded:')||f.key.startsWith('bundled:')||f.kind==='arabic')?f:null;
      const [a,d]=metricOf(own,props,size);asc=Math.max(asc,a);desc=Math.max(desc,d);
    }
    if(!pieces.length){const [a,d]=metricOf(null,props,size);asc=a;desc=d}
    const rise=riseOf(props);
    return {k:'text',dir,text,props,size,rise,color:hexColor(props.color),pieces,w:pieces.reduce((n,p)=>n+p.w,0),asc,desc,link,
      space:dir==='WS',breakAfter,symbolFont};
  }
  function widthOf(piece:Piece,size:number,spacing:number,dir:Dir){
    if(piece.face?.kind==='arabic'){
      const run=shape(piece.face,piece.text,dir!=='R');
      return run.units*size/run.upm+spacing*[...piece.text].length;
    }
    return pieceWidth(piece,size,spacing);
  }
  /** Splits a text item into single characters (for words longer than a line). */
  function splitChars(item:Extract<Item,{k:'text'}>):Extract<Item,{k:'text'}>[]{
    const chars=[...item.text];
    const shown=[...displayText(item.text,item.props)];
    if(chars.length<2)return [item];
    // Keep combining marks with their base character.
    const groups:string[]=[];
    for(const ch of chars){if(groups.length&&/\p{M}|‌|‍/u.test(ch))groups[groups.length-1]+=ch;else groups.push(ch)}
    let i=0;
    return groups.map((g,n)=>{
      const s=shown.slice(i,i+[...g].length).join('');i+=[...g].length;
      return makeText(g,s,item.dir,item.props,n===groups.length-1?item.breakAfter:true,item.link,item.symbolFont);
    });
  }

  // ---------------------------------------------------------------- graphics
  async function graphicOps(g:Graphic,w:number,h:number,ctx:Ctx):Promise<Op[]>{
    switch(g.kind){
      case 'image':{
        if(g.external){warnings.add('A linked picture stored outside the document cannot be included; its place is marked with an empty frame.');return placeholder(w,h)}
        const img=await embedImage(g.image.part,g.image.ext);
        embedded.set(g.image.part,img);
        if(!img)return placeholder(w,h);
        return [{o:'image',x:0,y:0,w,h,key:g.image.part,crop:g.crop}];
      }
      case 'shape':{
        const s=g.shape;
        const ops:Op[]=[];
        const geo=s.geometry;
        if(geo==='ellipse'||geo==='circle')ops.push({o:'ellipse',x:0,y:0,w,h,fill:s.fill,stroke:s.stroke,lw:s.strokeWidth});
        else if(geo==='line'||geo==='straightConnector1')ops.push({o:'line',x1:0,y1:0,x2:w,y2:h,color:s.stroke??'000000',w:s.strokeWidth});
        else if(s.fill||s.stroke)ops.push({o:'rect',x:0,y:0,w,h,fill:s.fill,stroke:s.stroke,lw:s.strokeWidth});
        if(s.blocks&&ctx.depth<6){
          const [t,r,b,l]=s.insets;
          const inner=Math.max(8,w-l-r);
          const st=stack(await layoutBlocks(s.blocks,{...ctx,width:inner,depth:ctx.depth+1,flow:undefined}));
          const free=h-t-b-st.h;
          const dy=t+(s.vertical==='ctr'?Math.max(0,free/2):s.vertical==='b'?Math.max(0,free):0);
          ops.push(...shift(st.ops,l,dy));
        }
        return ops;
      }
      case 'group':{
        const ops:Op[]=[];
        for(const item of g.items)ops.push(...shift(await graphicOps(item.graphic,item.width,item.height,ctx),item.x,item.y));
        return ops;
      }
      default:return placeholder(w,h,g.what);
    }
  }
  function placeholder(w:number,h:number,_what?:string):Op[]{
    return [{o:'rect',x:0,y:0,w:Math.max(w,4),h:Math.max(h,4),fill:'F3F4F6',stroke:'9CA3AF',lw:.75,dash:[3,2]}];
  }

  // ---------------------------------------------------------------- paragraphs
  async function paragraphItems(p:Paragraph,ctx:Ctx):Promise<Item[]>{
    const items:Item[]=[];
    if(p.label){
      const l=p.label;
      items.push(...await textItems(l.text,l.props,undefined,undefined));
      for(const it of items)if(it.k==='text'){it.breakAfter=false;it.isLabel=true}
      if(l.suffix==='tab'){const size=sizeOf(l.props);const [a,d]=metricOf(null,l.props,size);items.push({k:'tab',w:0,props:l.props,size,asc:a,desc:d,label:true})}
      else if(l.suffix==='space')items.push(...await textItems(' ',l.props));
    }
    for(const inl of p.inlines){
      switch(inl.t){
        case 'text':if(!inl.props.hidden)items.push(...await textItems(inl.text,inl.props,inl.link,inl.symbolFont));break;
        case 'tab':{
          if(inl.props.hidden)break;
          await fonts.prepare('. -_·',inl.props);
          const size=sizeOf(inl.props);const [a,d]=metricOf(null,inl.props,size);
          items.push({k:'tab',w:0,props:inl.props,size,asc:a,desc:d,ptab:inl.ptab});
          break;
        }
        case 'break':items.push({k:'break',kind:inl.kind});break;
        case 'graphic':items.push({k:'box',w:inl.width,h:inl.height,graphic:inl.graphic,link:inl.link,props:inl.props});break;
        case 'float':items.push({k:'float',float:inl.float});break;
        case 'bookmark':items.push({k:'dest',name:inl.name});break;
        case 'field':{
          if(inl.props.hidden)break;
          const f=ctx.fields;
          if(f){
            const n=inl.field==='PAGE'?f.page:inl.field==='NUMPAGES'?f.pages:f.sectionPages;
            const fmt=inl.format??(inl.field==='PAGE'?f.format:undefined);
            items.push(...await textItems(formatNumber(n,fmt),inl.props));
          }else{
            const t=await textItems('00',inl.props);
            for(const it of t)it.field={field:inl.field,format:inl.format};
            items.push(...t);
          }
          break;
        }
        case 'note':{
          const key=inl.kind+':'+inl.id;
          let num=noteNumbers.get(key);
          if(num===undefined){
            num=inl.custom?'':inl.kind==='footnote'?formatNumber(++footnoteCount,model.footnoteFormat):formatNumber(++endnoteCount,model.endnoteFormat);
            noteNumbers.set(key,num);
            if(inl.kind==='endnote')endnoteOrder.push(inl.id);
          }
          const t=num?await textItems(num,inl.props):[];
          if(inl.kind==='footnote'){
            if(t.length)t[0].noteId=inl.id;
            else items.push({...(await textItems('​',inl.props))[0],noteId:inl.id});
          }
          items.push(...t);
          break;
        }
        case 'noteNumber':if(ctx.noteNumber)items.push(...await textItems(ctx.noteNumber,inl.props));break;
      }
    }
    return items;
  }

  type LineOut={items:Item[];end:'para'|'line'|'page'|'column'};

  async function layoutParagraph(p:Paragraph,ctx:Ctx,prev:Block|undefined,next:Block|undefined):Promise<Slice[]>{
    const block=++blockId;
    const pp=p.props;
    const bidi=!!pp.bidi;
    const left=pp.left??0,right=pp.right??0;
    const firstOffset=(pp.firstLine??0)-(pp.hanging??0);
    const W=ctx.width;
    const items=await paragraphItems(p,ctx);
    const markSize=sizeOf(p.markProps);
    await fonts.prepare(' ',p.markProps);
    const [markAsc,markDesc]=metricOf(null,p.markProps,markSize);

    // ---- spacing
    const sameStyle=(b:Block|undefined)=>b?.kind==='p'&&b.styleId===p.styleId;
    let before=pp.beforeAuto?14:pp.before??0,after=pp.afterAuto?14:pp.after??0;
    if(pp.contextual&&sameStyle(prev))before=0;
    if(pp.contextual&&sameStyle(next))after=0;
    // ---- floating objects that text wraps around (approximate: whole lines move aside or below them)
    const flow=ctx.flow;
    const paraTop=(flow?.y??0)+before;
    const markH=(()=>{let h=markAsc+markDesc;if(pp.line!==undefined)h=pp.lineRule==='exact'?Math.abs(pp.line)/20:pp.lineRule==='atLeast'?Math.max(h,pp.line/20):h*pp.line/240;return h})();
    if(flow)for(const it of items){
      if(it.k!=='float')continue;
      const f=it.float;
      if(f.wrap==='none'||f.behind||(f.v.from!=='paragraph'&&f.v.from!=='line'))continue;
      const fw=f.width,fh=f.height,[dt,dr,db,dl]=f.dist;
      let fx=f.h.offset??0;
      if(f.h.from==='page')fx-=ctx.colX??72;
      else if(f.h.from==='margin')fx+=(ctx.marginX??ctx.colX??72)-(ctx.colX??72);
      if(f.h.align)fx=f.h.align==='center'?(W-fw)/2:f.h.align==='right'||f.h.align==='outside'?W-fw:0;
      const top=paraTop+(f.v.offset??0)-dt,bottom=paraTop+(f.v.offset??0)+fh+db;
      const full=f.wrap==='topAndBottom';
      const leftSide=fx+fw/2<=W/2;
      flow.ex.push({top,bottom,full,l:!full&&leftSide?fx+fw+dr:0,r:!full&&!leftSide?W-fx+dl:0});
    }
    const info:{l:number;r:number;push:number}[]=[],heights:number[]=[];
    function ensureInfo(k:number){
      if(info[k])return info[k];
      let y=paraTop;
      for(let j=0;j<k;j++)y+=heights[j]+info[j].push;
      let push=0,l=0,r=0;
      for(let guard=0;guard<8;guard++){
        l=0;r=0;let full=false,bottom=0;
        for(const e of flow?.ex??[])if(e.top<y+push+markH&&e.bottom>y+push){bottom=Math.max(bottom,e.bottom);if(e.full)full=true;else{l=Math.max(l,e.l);r=Math.max(r,e.r)}}
        if(!full&&W-left-right-l-r>=54)break;
        push=bottom-y;l=0;r=0;
      }
      // In a right-to-left paragraph positions count from the right edge.
      info[k]=bidi?{l:r,r:l,push}:{l,r,push};
      return info[k];
    }

    // ---- tab stops
    const tabs=(pp.tabs??[]).filter(t=>t.align!=='clear'&&t.align!=='bar').sort((a,b)=>a.pos-b.pos);
    const startEdge=(k:number)=>left+(k===0?firstOffset:0)+ensureInfo(k).l;
    function nextStop(x:number,first:boolean,label:boolean):Tab{
      const custom=tabs.find(t=>t.pos>x+.01);
      // A hanging indent acts as a tab stop for the first line (Word's list-number tab).
      const hang=first&&firstOffset<0&&left>x+.01?left:undefined;
      if(hang!==undefined&&(!custom||hang<=custom.pos||label))return {pos:hang,align:'left'};
      if(custom)return custom;
      const dt=model.defaultTab||36;
      return {pos:(Math.floor((x+.01)/dt)+1)*dt,align:'left'};
    }
    /** Positions (from the start edge of the frame) of a line's items; tabs get their width here. */
    function place(line:Item[],k:number):{xs:number[];ws:number[];end:number}{
      const first=k===0;
      const xs:number[]=[],ws:number[]=[];
      let x=startEdge(k);
      // A right- or centre-aligned list number ends (or is centred) at the first-line indent.
      const labelAlign=p.label?.align;
      if(first&&labelAlign&&labelAlign!=='left'&&labelAlign!=='start'){
        const lw=line.reduce((a,it)=>a+(it.k==='text'&&it.isLabel?it.w:0),0);
        x-=labelAlign==='center'?lw/2:lw;
      }
      let pending:{i:number;stop:Tab;x0:number}|null=null;
      const close=()=>{
        if(!pending)return;
        const {i,stop,x0}=pending;pending=null;
        const W1=x-x0;
        let before=W1;
        if(stop.align==='decimal'){
          before=0;
          for(let j=i+1;j<line.length;j++){
            const it=line[j];
            if(it.k==='text'){const dot=it.text.search(/[.,]/);if(dot>=0){before+=it.w*dot/Math.max(1,[...it.text].length);break}}
            before+=ws[j]??0;
          }
        }
        const shiftBy=Math.max(0,stop.align==='center'?stop.pos-x0-W1/2:stop.pos-x0-before);
        ws[i]=shiftBy;
        for(let j=i+1;j<line.length;j++)xs[j]+=shiftBy;
        x+=shiftBy;
      };
      line.forEach((it,i)=>{
        if(it.k==='tab'){
          close();
          let stop:Tab;
          if(it.ptab){
            const pos=it.ptab.align==='center'?(it.ptab.relativeTo==='indent'?left+(W-left-right)/2:W/2):it.ptab.align==='right'?(it.ptab.relativeTo==='indent'?W-right:W):(it.ptab.relativeTo==='indent'?left:0);
            stop={pos,align:it.ptab.align==='center'?'center':it.ptab.align==='right'?'right':'left',leader:it.ptab.leader};
          }else stop=nextStop(x,first,!!it.label);
          xs[i]=x;
          if(stop.align==='left'||stop.align==='bar'){ws[i]=Math.max(0,stop.pos-x);x=Math.max(x,stop.pos)}
          else{ws[i]=0;pending={i,stop,x0:x}}
          (it as {leader?:string}).leader=stop.leader;
        }else{
          xs[i]=x;
          const w=it.k==='text'||it.k==='box'?it.w:0;
          ws[i]=w;x+=w;
        }
      });
      close();
      return {xs,ws,end:x};
    }
    const contentEnd=(line:Item[],k:number)=>{
      let n=line.length;
      while(n>0){const it=line[n-1];if(it.k==='text'&&it.space||it.k==='dest'||it.k==='float')n--;else break}
      if(!n)return startEdge(k);
      const {xs,ws}=place(line.slice(0,n),k);
      return xs[n-1]+ws[n-1];
    };

    function lineMetrics(L:Item[]){
      let asc=0,desc=0;
      for(const it of L){
        if(it.k==='text'){asc=Math.max(asc,it.asc+it.rise);desc=Math.max(desc,it.desc-it.rise)}
        else if(it.k==='box'){asc=Math.max(asc,it.h)}
        else if(it.k==='tab'){asc=Math.max(asc,it.asc);desc=Math.max(desc,it.desc)}
      }
      if(!L.some(it=>it.k==='text'||it.k==='box'||it.k==='tab')){asc=markAsc;desc=markDesc}
      else{asc=Math.max(asc,0);desc=Math.max(desc,0)}
      let h=asc+desc;
      const rule=pp.lineRule??'auto';
      if(pp.line!==undefined){
        if(rule==='exact')h=Math.abs(pp.line)/20;
        else if(rule==='atLeast')h=Math.max(h,pp.line/20);
        else h=h*pp.line/240;
      }
      return {asc,desc,h,baseline:Math.max(asc*.8,h-desc)};
    }

    // ---- line breaking
    const lines:LineOut[]=[];
    let line:Item[]=[];
    const limit=(k:number)=>W-right-ensureInfo(k).r;
    const pushLine=(end:LineOut['end'])=>{ensureInfo(lines.length);heights.push(lineMetrics(line).h);lines.push({items:line,end});line=[]};
    // Units: items that must stay on one line.
    const units:Item[][]=[];
    let unit:Item[]=[];
    for(const it of items){
      if(it.k==='break'){if(unit.length)units.push(unit);units.push([it]);unit=[];continue}
      if(it.k==='tab'||it.k==='box'){if(unit.length)units.push(unit);units.push([it]);unit=[];continue}
      unit.push(it);
      if(it.k==='text'&&it.breakAfter){units.push(unit);unit=[]}
    }
    if(unit.length)units.push(unit);
    const hasContent=(l:Item[])=>l.some(it=>it.k==='text'&&!it.space||it.k==='box'||it.k==='tab');
    for(const u of units){
      if(u[0].k==='break'){const kind=u[0].kind;pushLine(kind);continue}
      const k=lines.length;
      const candidate=[...line,...u];
      if(contentEnd(candidate,k)<=limit(k)+.01){line=candidate;continue}
      if(hasContent(line)){
        pushLine('line');
        if(contentEnd(u,k+1)<=limit(k+1)+.01){line=[...u];continue}
      }
      // A unit wider than the whole line: break it between characters.
      for(const it of u.flatMap<Item>(x=>x.k==='text'?splitChars(x):[x])){
        const k2=lines.length;
        if(contentEnd([...line,it],k2)>limit(k2)+.01&&hasContent(line))pushLine('line');
        line.push(it);
      }
    }
    // The paragraph mark ends the last line (after a manual break it sits on a line of its own, as in Word).
    pushLine('para');

    // ---- borders, shading
    const bordersKey=(b:Block|undefined)=>b?.kind==='p'?JSON.stringify([b.props.borders??null,b.props.shading??null,b.props.left??0,b.props.right??0]):'';
    const myKey=bordersKey(p);
    const hasBox=!!(pp.borders&&(pp.borders.top||pp.borders.bottom||pp.borders.left||pp.borders.right))||!!pp.shading;
    const joinPrev=hasBox&&bordersKey(prev)===myKey,joinNext=hasBox&&bordersKey(next)===myKey;
    const B=pp.borders??{};
    const topBorder=joinPrev?(B.between&&B.between.style!=='none'?B.between:undefined):B.top;
    const bottomBorder=joinNext?undefined:B.bottom;
    const padTop=topBorder?borderSize(topBorder)+topBorder.space:0;
    const padBottom=bottomBorder?borderSize(bottomBorder)+bottomBorder.space:0;
    const boxLeft=left-(B.left?B.left.space+borderSize(B.left):0),boxRight=W-right+(B.right?B.right.space+borderSize(B.right):0);
    const mirrorX=(x:number,w=0)=>bidi?W-x-w:x;
    function boxOps(h:number,top:boolean,bottom:boolean):Op[]{
      if(!hasBox)return [];
      const x0=mirrorX(bidi?boxRight:boxLeft),x1=x0+(boxRight-boxLeft);
      const ops:Op[]=[];
      if(pp.shading&&pp.shading!=='auto')ops.push({o:'rect',x:x0,y:0,w:x1-x0,h,fill:pp.shading});
      if(top&&topBorder)ops.push(...borderLine(topBorder,x0,borderSize(topBorder)/2,x1,borderSize(topBorder)/2));
      if(bottom&&bottomBorder)ops.push(...borderLine(bottomBorder,x0,h-borderSize(bottomBorder)/2,x1,h-borderSize(bottomBorder)/2));
      const L=bidi?B.right:B.left,R=bidi?B.left:B.right;
      if(L)ops.push(...borderLine(L,x0,0,x0,h));
      if(R)ops.push(...borderLine(R,x1,0,x1,h));
      return ops;
    }

    // ---- lines → slices
    const align=(pp.align??'left');
    // Alignment in reading direction: in a right-to-left paragraph "left" is the start (right) side, as Word shows it.
    const logical=({left:'start',start:'start',right:'end',end:'end'} as Record<string,string>)[align]??align;
    const slices:Slice[]=[];
    if(pp.pageBreakBefore&&ctx.fields===undefined&&ctx.depth===0)slices.push({k:'break',kind:'page',h:0,ops:[],notes:[],block,keepNext:false});
    if(before>0)slices.push({k:'gap',h:before,ops:joinPrev?boxOps(before,false,false):[],notes:[],block,keepNext:!!pp.keepNext});
    const count=lines.length;
    for(let li=0;li<count;li++){
      const {items:L,end}=lines[li];
      const first=li===0;
      const {xs,ws}=place(L,li);
      const {h,baseline}=lineMetrics(L);
      const push=info[li].push;
      // Justification and alignment
      let n=L.length;
      while(n>0){const it=L[n-1];if(it.k==='text'&&it.space||it.k==='dest'||it.k==='float'||it.k==='break')n--;else break}
      const lastTab=L.map(it=>it.k).lastIndexOf('tab');
      const endX=n?xs[n-1]+ws[n-1]:startEdge(li);
      const free=limit(li)-endX;
      let offset=0;
      const justify=(logical==='both'||logical==='distribute'||logical==='thaiDistribute'||logical==='lowKashida'||logical==='mediumKashida'||logical==='highKashida')&&(end!=='para'||logical==='distribute');
      if(justify&&free>0){
        const spaces:number[]=[];
        for(let i=Math.max(0,lastTab+1);i<n;i++){const it=L[i];if(it.k==='text'&&it.space)spaces.push(i)}
        if(spaces.length){
          const add=free/spaces.length;
          let acc=0;
          for(let i=Math.max(0,lastTab+1);i<L.length;i++){xs[i]+=acc;if(spaces.includes(i)){ws[i]+=add;acc+=add}}
        }
      }else if(logical==='center')offset=free/2;
      else if(logical==='end')offset=free;
      if(free<0&&logical!=='start')offset=0;
      for(let i=0;i<xs.length;i++)xs[i]+=offset;

      // Visual order: segments between tabs keep their place; inside each, the bidi algorithm orders the items.
      const vx:number[]=new Array(L.length).fill(0),odd:boolean[]=new Array(L.length).fill(false);
      const needsBidi=bidi||L.some(it=>it.k==='text'&&(it.dir==='R'||it.dir==='AN'));
      if(!needsBidi){for(let i=0;i<L.length;i++)vx[i]=xs[i]}
      else{
        let s=0;
        while(s<L.length){
          let e=s;while(e<L.length&&L[e].k!=='tab')e++;
          // items s..e-1 form a segment
          if(e>s){
            const segStart=xs[s];
            const idx=Array.from({length:e-s},(_,k)=>s+k);
            const dirs=idx.map(i=>{const it=L[i];return it.k==='text'?it.dir:'N' as Dir});
            const levels=bidiLevels(dirs,bidi);
            const order=visualOrder(levels);
            const total=idx.reduce((a,i)=>a+ws[i],0);
            let x=bidi?W-segStart-total:segStart;
            for(const o of order){const i=idx[o];vx[i]=x;odd[i]=levels[o]%2===1;x+=ws[i]}
          }
          if(e<L.length){vx[e]=bidi?W-xs[e]-ws[e]:xs[e]}
          s=e+1;
        }
      }

      // Drawing operations (y relative to the slice top)
      const top=(first?padTop:0)+push;
      const lineH=h+top+(li===count-1?padBottom:0);
      const by=top+baseline;
      const under:Op[]=[],ops:Op[]=[],over:Op[]=[];
      const notes:string[]=[];
      for(let i=0;i<L.length;i++){
        const it=L[i];
        const x=vx[i],w=ws[i];
        if(it.k==='text'){
          if(it.noteId)notes.push(it.noteId);
          const y=by-it.rise;
          const bg=it.props.highlight&&it.props.highlight!=='none'?it.props.highlight:it.props.shading&&it.props.shading!=='auto'?it.props.shading:undefined;
          if(bg)under.push({o:'rect',x,y:y-it.asc,w,h:it.asc+it.desc,fill:bg});
          if(it.field&&!ctx.fields){ops.push({o:'field',x,y,w,field:it.field.field,format:it.field.format,props:it.props,size:it.size,color:it.color,align:logical==='center'?.5:logical==='end'?1:0});}
          else{
            const ps=odd[i]?[...it.pieces].reverse():it.pieces;
            let px=x;
            for(const {piece,w:pw} of ps){
              const face=piece.face;
              if(!face)ops.push({o:'missing',x:px,y,w:pw,size:it.size,text:piece.text,color:it.color});
              else if(face.kind==='arabic')ops.push({o:'glyphs',x:px,y,face,run:shape(face,piece.text,it.dir!=='R'),size:it.size,color:it.color,bold:!!it.props.bold,italic:!!it.props.italic,text:piece.text});
              else ops.push({o:'text',x:px,y,piece,size:it.size,color:it.color,bold:!!it.props.bold&&face.synthBold,italic:!!it.props.italic&&face.synthItalic,
                spacing:it.props.spacing??0,reverse:odd[i]&&!/[֐-ࣿיִ-﷿ﹰ-﻿]/.test(piece.text)});
              px+=pw;
            }
          }
          const u=it.props.underline;
          if(u&&u!=='none'&&!(u==='words'&&it.space)){
            const uy=y+it.size*.12,uw=Math.max(.5,it.size*(/thick|heavy/i.test(u)?.1:.055));
            const color=hexColor(it.props.underlineColor,it.color);
            const dash=/dotted/i.test(u)?[uw,uw*2]:/dash/i.test(u)?[uw*4,uw*2]:undefined;
            over.push({o:'line',x1:x,y1:uy,x2:x+w,y2:uy,color,w:uw,dash});
            if(/double/i.test(u))over.push({o:'line',x1:x,y1:uy+uw*2,x2:x+w,y2:uy+uw*2,color,w:uw});
          }
          if(it.props.strike||it.props.dstrike){
            const sy=y-it.size*.28,sw=Math.max(.5,it.size*.05);
            over.push({o:'line',x1:x,y1:sy,x2:x+w,y2:sy,color:it.color,w:sw});
            if(it.props.dstrike)over.push({o:'line',x1:x,y1:sy-sw*2.2,x2:x+w,y2:sy-sw*2.2,color:it.color,w:sw});
          }
          if(it.link)over.push({o:'link',x,y:y-it.asc,w,h:it.asc+it.desc,link:it.link});
        }else if(it.k==='tab'){
          const leader=(it as {leader?:string}).leader;
          if(leader&&leader!=='none'&&w>it.size){
            const ch=leader==='hyphen'?'-':leader==='underscore'||leader==='heavy'?'_':leader==='middleDot'?'·':'.';
            const pieces=fonts.pieces(ch,it.props);
            const pw=pieces[0]?pieceWidth(pieces[0],it.size):0;
            const n2=pw>0?Math.floor((w-pw)/pw):0;
            if(n2>0&&pieces[0]?.face){
              const text=ch.repeat(n2);
              ops.push({o:'text',x:x+w-n2*pw-pw/2,y:by,piece:{text,face:pieces[0].face},size:it.size,color:hexColor(it.props.color),bold:false,italic:false,spacing:0,reverse:false});
            }
          }
          if(it.props.underline&&it.props.underline!=='none'&&it.props.underline!=='words'){
            const uy=by+it.size*.12;
            over.push({o:'line',x1:x,y1:uy,x2:x+w,y2:uy,color:hexColor(it.props.underlineColor,hexColor(it.props.color)),w:Math.max(.5,it.size*.055)});
          }
        }else if(it.k==='box'){
          const g=await graphicOps(it.graphic,it.w,it.h,ctx);
          ops.push(...shift(g,x,by-it.h));
          if(it.link)over.push({o:'link',x,y:by-it.h,w:it.w,h:it.h,link:it.link});
        }else if(it.k==='dest'){
          ops.push({o:'dest',x,y:0,name:it.name});
        }else if(it.k==='float'){
          const f=it.float;
          const g=await graphicOps(f.graphic,f.width,f.height,ctx);
          // Positioned from the paragraph's first line (or from this line).
          const above=f.v.from==='line'?0:heights.slice(0,li).reduce((a,b2)=>a+b2,0)+info.slice(0,li).reduce((a,b2)=>a+b2.push,0)+(li?padTop:0);
          ops.push({o:'float',x:vx[i],y:-above,float:f,ops:g});
        }
      }
      const deco=boxOps(lineH,first,li===count-1);
      slices.push({k:'line',h:lineH,ops:[...deco,...under,...ops,...over],notes,block,keepNext:!!pp.keepNext,idx:li,count,
        keepLines:!!pp.keepLines,widow:true});
      if(end==='page'&&ctx.depth===0&&!ctx.fields)slices.push({k:'break',kind:'page',h:0,ops:[],notes:[],block,keepNext:false});
      if(end==='column'&&ctx.depth===0&&!ctx.fields)slices.push({k:'break',kind:'column',h:0,ops:[],notes:[],block,keepNext:false});
    }
    if(after>0)slices.push({k:'gap',h:after,ops:joinNext?boxOps(after,false,false):[],notes:[],block,keepNext:!!pp.keepNext});
    return slices;
  }

  // ---------------------------------------------------------------- tables
  async function layoutTable(t:Table,ctx:Ctx):Promise<Slice[]>{
    const id=++tableId,block=++blockId;
    const W=ctx.width;
    let grid=t.grid.filter(g=>g>0);
    const cols=Math.max(grid.length,...t.rows.map(r=>r.gridBefore+r.cells.reduce((n,c)=>n+c.span,0)));
    if(grid.length<cols){
      const known=grid.reduce((a,b)=>a+b,0);
      const rest=Math.max(0,W-known)/Math.max(1,cols-grid.length);
      grid=[...grid,...new Array(cols-grid.length).fill(rest||36)];
    }
    let total=grid.reduce((a,b)=>a+b,0);
    if(t.width?.type==='pct'){
      const v=t.width.value;
      const want=W*(v>100?v/5000:v/100);
      if(want>0){grid=grid.map(g=>g*want/total);total=want}
    }else if(t.width?.type==='dxa'&&!t.layoutFixed&&t.width.value/20>total+1){
      const want=t.width.value/20;grid=grid.map(g=>g*want/total);total=want;
    }
    let x0=t.indent;
    if(t.align==='center')x0=(W-total)/2;
    else if(t.align==='right'||t.align==='end')x0=W-total-t.indent;
    const colX=grid.map((_,i)=>x0+grid.slice(0,i).reduce((a,b)=>a+b,0));
    const tb=t.borders;
    // Cell grid positions and vertical merges
    type Pos={r:number;c:number;span:number;cell:Table['rows'][number]['cells'][number]};
    const pos:Pos[][]=t.rows.map((row,r)=>{let c=row.gridBefore;return row.cells.map(cell=>{const p={r,c,span:cell.span,cell};c+=cell.span;return p})});
    const hasRestartAbove=(p:Pos)=>{
      for(let r=p.r-1;r>=0;r--){
        const above=pos[r].find(q=>q.c===p.c);
        if(!above)return false;
        if(above.cell.vMerge==='restart')return true;
        if(above.cell.vMerge!=='continue')return false;
      }
      return false;
    };
    const rowSpan=(p:Pos)=>{
      if(p.cell.vMerge!=='restart')return 1;
      let n=1;
      for(let r=p.r+1;r<t.rows.length;r++){
        const below=pos[r].find(q=>q.c===p.c);
        if(below&&below.cell.vMerge==='continue')n++;else break;
      }
      return n;
    };
    // Group rows joined by vertical merges.
    const groups:number[][]=[];
    let r=0;
    while(r<t.rows.length){
      let end=r;
      for(let k=r;k<=end;k++)for(const p of pos[k])if(p.cell.vMerge==='restart')end=Math.max(end,k+rowSpan(p)-1);
      groups.push(Array.from({length:end-r+1},(_,i)=>r+i));
      r=end+1;
    }
    const slices:Slice[]=[];
    const lastCol=cols-1;
    for(const g of groups){
      const cells:CellBox[]=[];
      for(const ri of g){
        const isFirstRow=ri===0;
        for(const p of pos[ri]){
          if(p.cell.vMerge==='continue'&&hasRestartAbove(p))continue;
          const span=Math.min(rowSpan(p),g[g.length-1]-ri+1);
          const c=p.cell;
          const cStart=Math.min(p.c,cols-1),cEnd=Math.min(p.c+p.span-1,cols-1);
          let x=colX[cStart];const w=colX[cEnd]-colX[cStart]+grid[cEnd];
          const ml=c.margins?.left??t.cellMargins.left,mr=c.margins?.right??t.cellMargins.right;
          const mt=c.margins?.top??t.cellMargins.top,mb=c.margins?.bottom??t.cellMargins.bottom;
          const inner=Math.max(4,w-ml-mr);
          const st=stack(await layoutBlocks(c.blocks,{...ctx,width:inner,depth:ctx.depth+1,flow:undefined}));
          if(t.bidi)x=x0+(x0+total)-(x+w);
          const endRow=ri+span-1;
          const own=c.borders??{};
          const bTop=own.top??(isFirstRow?tb.top:tb.insideH);
          const bBottom=own.bottom??(endRow===t.rows.length-1?tb.bottom:tb.insideH);
          let bLeft=own.left??(cStart===0?tb.left:tb.insideV),bRight=own.right??(cEnd===lastCol?tb.right:tb.insideV);
          if(t.bidi)[bLeft,bRight]=[bRight,bLeft];
          cells.push({x,w,top:ri-g[0],span,content:st.items.map(i=>({...i,ops:shift(i.ops,ml,0)})),contentH:st.h,vAlign:c.vAlign,mt,mb,
            fill:c.shading&&c.shading!=='auto'?c.shading:undefined,borders:{top:bTop,bottom:bBottom,left:bLeft,right:bRight}});
        }
      }
      const rows=g.map(ri=>{const row=t.rows[ri];const h=row.height??0;return row.heightRule==='exact'&&h>0?{min:h,exact:h}:{min:h}});
      const box=new RowBox(rows,cells);
      const header=g.every(ri=>t.rows[ri].header)&&t.rows.slice(0,g[0]).every(row=>row.header);
      slices.push({k:'row',h:box.height(),ops:[],notes:box.notes(),block,keepNext:false,table:id,header,cantSplit:g.some(ri=>t.rows[ri].cantSplit),
        first:g[0]===0,row:box});
    }
    return slices;
  }

  async function layoutBlocks(blocks:Block[],ctx0:Ctx):Promise<Slice[]>{
    const ctx:Ctx={...ctx0,flow:ctx0.flow??{y:0,ex:[]}};
    const out:Slice[]=[];
    for(let i=0;i<blocks.length;i++){
      const b=blocks[i];
      const slices=b.kind==='p'?await layoutParagraph(b,ctx,blocks[i-1],blocks[i+1]):await layoutTable(b,ctx);
      ctx.flow!.y+=slices.reduce((n,x)=>n+x.h,0);
      out.push(...slices);
    }
    return out;
  }

  // ---------------------------------------------------------------- pagination
  type Placed={slice:Slice;y:number;ops:Op[];notes:string[]};
  type Column={x:number;w:number;top:number;items:Placed[];y:number};
  type Region={cols:Column[];top:number};
  type PageState={si:number;section:Section;number:number;regions:Region[];col:number;bottom:number;top:number;notes:string[];notesH:number;
    headerKind:'default'|'first'|'even';firstOfSection:boolean;blank?:boolean};
  const pages:PageState[]=[];
  let page:PageState|null=null;
  let flowSi=0;// the section whose text is being placed (a page shows the header of the section it starts with)
  let softTop=false;// the current column was started by text flowing over (space before is dropped there)

  const geometry=(s:Section)=>{
    const left=s.margins.left+s.margins.gutter;
    const textW=Math.max(36,s.width-left-s.margins.right);
    const n=s.columns.count;
    const cols:{x:number;w:number}[]=[];
    if(n<=1)cols.push({x:left,w:textW});
    else if(s.columns.widths&&s.columns.widths.length>=n){
      let x=left;
      for(const c of s.columns.widths.slice(0,n)){cols.push({x,w:c.w});x+=c.w+c.space}
    }else{
      const w=(textW-s.columns.space*(n-1))/n;
      for(let i=0;i<n;i++)cols.push({x:left+i*(w+s.columns.space),w});
    }
    return {left,textW,cols};
  };

  const headerCache=new Map<string,{ops:Op[];h:number}>();
  async function headerBox(s:Section,si:number,which:'headers'|'footers',kind:'default'|'first'|'even',fields:Fields){
    const set=s[which];
    const blocks=kind==='first'?set.first:kind==='even'?set.even:set.default;
    if(!blocks?.length)return {ops:[],h:0};
    const key=`${si}:${which}:${kind}:${fields.page}:${fields.pages}:${fields.sectionPages}`;
    let hit=headerCache.get(key);
    if(!hit){
      const {textW}=geometry(s);
      const st=stack(await layoutBlocks(blocks,{width:textW,fields,depth:1}));
      hit={ops:st.ops,h:st.h};
      headerCache.set(key,hit);
    }
    return hit;
  }
  const pageNumberOf=(si:number,first:boolean)=>{
    const s=model.sections[si];
    if(first&&s.pageStart!==undefined)return s.pageStart;
    const last=pages[pages.length-1];
    return last?last.number+1:1;
  };
  async function openPage(si:number,firstOfSection:boolean,blank=false){
    const s=model.sections[si];
    const number=pageNumberOf(si,firstOfSection);
    const headerKind=firstOfSection&&s.titlePage?'first':model.evenAndOdd&&number%2===0?'even':'default';
    const fields:Fields={page:number,pages:99,sectionPages:99,format:s.pageFormat};
    const hb=await headerBox(s,si,'headers',headerKind,fields),fb=await headerBox(s,si,'footers',headerKind,fields);
    const top=Math.max(s.margins.top,s.margins.header+hb.h);
    const bottom=s.height-Math.max(s.margins.bottom,s.margins.footer+fb.h);
    const g=geometry(s);
    page={si,section:s,number,regions:[{top,cols:g.cols.map(c=>({x:c.x,w:c.w,top,items:[],y:top}))}],col:0,bottom:Math.max(bottom,top+36),top,
      notes:[],notesH:0,headerKind,firstOfSection,blank};
    pages.push(page);
    if(pages.length>2000)throw Error('The conversion exceeds 2,000 PDF pages.');
    softTop=false;
  }
  const region=()=>page!.regions[page!.regions.length-1];
  const column=()=>region().cols[page!.col];

  async function nextColumn(){
    const p=page!;
    if(p.col<region().cols.length-1){p.col++;softTop=true;return}
    await openPage(flowSi,false);
    softTop=true;
  }

  // Footnotes
  const noteCache=new Map<string,{ops:Op[];h:number}>();
  async function footnoteBox(id:string,width:number){
    let hit=noteCache.get(id);
    if(!hit){
      const blocks=model.footnotes.get(id)??[];
      const st=stack(await layoutBlocks(blocks,{width,depth:1,noteNumber:noteNumbers.get('footnote:'+id)}));
      hit={ops:st.ops,h:st.h};
      noteCache.set(id,hit);
    }
    return hit;
  }
  const SEPARATOR=14;

  async function add(slice:Slice,ops:Op[]){
    const col=column();
    col.items.push({slice,y:col.y,ops,notes:slice.notes});
    col.y+=slice.h;
    for(const n of slice.notes)if(!page!.notes.includes(n)){
      const nb=await footnoteBox(n,column().w);
      page!.notesH+=(page!.notes.length?0:SEPARATOR)+nb.h;
      page!.notes.push(n);
    }
    softTop=false;
  }
  async function notesExtra(slice:Slice){
    let h=0;
    const fresh=slice.notes.filter(n=>!page!.notes.includes(n));
    for(const n of fresh)h+=(await footnoteBox(n,column().w)).h;
    if(fresh.length&&!page!.notes.length)h+=SEPARATOR;
    return h;
  }
  /** Removes trailing placed items (to move them to the next column). */
  async function takeBack(count:number):Promise<Slice[]>{
    const col=column();
    const moved=col.items.splice(col.items.length-count,count);
    col.y=moved.length?moved[0].y:col.y;
    // Recount the page's footnotes.
    const keep=new Set(page!.regions.flatMap(r=>r.cols.flatMap(c=>c.items.flatMap(i=>i.notes))));
    page!.notes=page!.notes.filter(n=>keep.has(n));
    let h=0;for(const n of page!.notes)h+=(await footnoteBox(n,column().w)).h;
    page!.notesH=page!.notes.length?h+SEPARATOR:0;
    return moved.map(m=>m.slice);
  }
  /** How many trailing items must move with a slice that does not fit (widow/orphan control, keep rules). */
  function carry(slice:Slice):number{
    const items=column().items;
    if(!items.length)return 0;
    let own=0;
    for(let i=items.length-1;i>=0&&items[i].slice.block===slice.block;i--)own++;
    const placedLines=items.slice(items.length-own).filter(i=>i.slice.k==='line'||i.slice.k==='row').length;
    let n=0;
    if(own&&placedLines===0)n=own;// only the space before this paragraph is here: it moves too
    else if(slice.k==='line'&&own){
      if(slice.keepLines)n=own;
      else if(slice.widow&&placedLines===1&&slice.idx===1)n=own;// orphan: a first line alone at the bottom
      else if(slice.widow&&slice.idx===slice.count-1&&placedLines>=2&&slice.count>=3)n=1;// widow: a last line alone at the top
    }
    if(n===own){
      // The block starts in the next column, so paragraphs with "keep with next" before it travel with it.
      let i=items.length-1-n;
      while(i>=0&&items[i].slice.keepNext){
        const b=items[i].slice.block;
        while(i>=0&&items[i].slice.block===b){n++;i--}
      }
    }
    if(n>=items.length)return 0;// never empty a whole column
    return n;
  }

  const tableHeaders=new Map<number,RowSlice[]>();
  async function place(slice:Slice):Promise<void>{
    if(slice.k==='break'){
      if(slice.kind==='page'){await openPage(flowSi,false);softTop=false}
      else{await nextColumn();softTop=false}
      return;
    }
    if(slice.k==='gap'){
      const col=column();
      if(!col.items.length&&softTop)return;
      if(col.y+slice.h>page!.bottom-page!.notesH+.01){await nextColumn();return}
      await add(slice,slice.ops);
      return;
    }
    if(slice.k==='row'&&slice.header){
      const list=tableHeaders.get(slice.table)??[];
      if(!list.includes(slice))list.push(slice);
      tableHeaders.set(slice.table,list);
    }
    const inTable=(i:Placed,t:number)=>i.slice.k==='row'&&i.slice.table===t;
    for(let guard=0;guard<10000;guard++){
      const col=column();
      const tid=slice.k==='row'?slice.table:-1;
      // A table continued in a new column repeats its header rows.
      if(slice.k==='row'&&!slice.header&&!col.items.length&&!slice.first){
        const hs=tableHeaders.get(slice.table);
        if(hs?.length&&!col.items.some(i=>inTable(i,tid))){
          for(const h of hs)await add(h,h.row.render(true));
        }
      }
      const limit=page!.bottom-page!.notesH-(await notesExtra(slice));
      const drawTop=slice.k==='row'&&(slice.first||!col.items.some(i=>inTable(i,tid)));
      if(col.y+slice.h<=limit+.01){
        await add(slice,slice.k==='row'?slice.row.render(drawTop):slice.ops);
        return;
      }
      if(slice.k==='row'&&(!slice.cantSplit||!col.items.length)){
        const parts:[RowBox,RowBox]|null=slice.row.split(limit-col.y);
        if(parts){
          const [a,b]:[RowBox,RowBox]=parts;
          const s1:RowSlice={...slice,h:a.height(),row:a,notes:a.notes()};
          await add(s1,a.render(drawTop));
          await nextColumn();
          slice={...slice,h:b.height(),row:b,notes:b.notes(),first:false};
          continue;
        }
      }
      if(!col.items.length){
        // Taller than a whole page: place it anyway (it overflows the bottom margin, as in Word).
        await add(slice,slice.k==='row'?slice.row.render(drawTop):slice.ops);
        if(slice.h>page!.bottom-col.top)warnings.add('Some content is taller than a page and runs past the bottom margin.');
        return;
      }
      const n=carry(slice);
      const moved=n?await takeBack(n):[];
      await nextColumn();
      for(const m of moved)await place(m);
    }
  }

  // ---------------------------------------------------------------- run the sections
  for(let si=0;si<model.sections.length;si++){
    const s=model.sections[si];
    const g=geometry(s);
    const width=Math.min(...g.cols.map(c=>c.w));
    let slices=await layoutBlocks(s.blocks,{width,depth:0,colX:g.cols[0].x,marginX:s.margins.left});
    if(si===model.sections.length-1&&endnoteOrder.length){
      // Endnotes follow the last section's text, after a short separator line.
      const notes:Slice[]=[{k:'gap',h:SEPARATOR,ops:[{o:'line',x1:0,y1:SEPARATOR/2,x2:Math.min(144,width/3),y2:SEPARATOR/2,color:'000000',w:.5}],notes:[],block:++blockId,keepNext:true}];
      for(let k=0;k<endnoteOrder.length;k++){
        const id=endnoteOrder[k];
        notes.push(...await layoutBlocks(model.endnotes.get(id)??[],{width,depth:0,noteNumber:noteNumbers.get('endnote:'+id)}));
        // Endnotes can refer to further endnotes.
      }
      slices=[...slices,...notes];
    }
    const prevPage=page as PageState|null;
    flowSi=si;
    const sameSize=prevPage&&prevPage.section.width===s.width&&prevPage.section.height===s.height;
    if(!prevPage)await openPage(si,true);
    else if(s.type==='continuous'&&sameSize){
      // Continue on the same page below the previous section's text, with this section's columns.
      const p=prevPage;
      const y=Math.max(...region().cols.map(c=>c.y));
      p.regions.push({top:y,cols:g.cols.map(c=>({x:c.x,w:c.w,top:y,items:[],y}))});
      p.col=0;
    }else{
      const nextNumber=pageNumberOf(si,true);
      if(s.type==='oddPage'&&nextNumber%2===0||s.type==='evenPage'&&nextNumber%2===1)await openPage(si,true,true);
      await openPage(si,true);
    }
    for(const slice of slices)await place(slice);
  }
  if(!pages.length)await openPage(0,true);

  // ---------------------------------------------------------------- draw
  const total=pages.length;
  const sectionPages=new Map<number,number>();
  for(const p of pages)sectionPages.set(p.si,(sectionPages.get(p.si)??0)+1);
  const pdfPages:PDFPage[]=[];
  const dests=new Map<string,{page:number;x:number;y:number}>();
  const links:{page:number;x:number;y:number;w:number;h:number;link:Link}[]=[];
  const painter=new Painter(doc,lib,embedded);

  for(let pi=0;pi<pages.length;pi++){
    const p=pages[pi];
    const s=p.section;
    const pdfPage=doc.addPage([s.width,s.height]);
    pdfPages.push(pdfPage);
    const under:Op[]=[],body:Op[]=[],over:Op[]=[];
    if(model.background)under.push({o:'rect',x:0,y:0,w:s.width,h:s.height,fill:model.background});
    // Page borders
    if(s.borders){
      const b=s.borders as Borders&{offsetFrom?:string};
      const fromPage=b.offsetFrom==='page';
      const m=s.margins;
      const x1=fromPage?(b.left?.space??24):m.left-(b.left?.space??4),x2=fromPage?s.width-(b.right?.space??24):s.width-m.right+(b.right?.space??4);
      const y1=fromPage?(b.top?.space??24):m.top-(b.top?.space??1),y2=fromPage?s.height-(b.bottom?.space??24):s.height-m.bottom+(b.bottom?.space??1);
      under.push(...borderLine(b.top,x1,y1,x2,y1),...borderLine(b.bottom,x1,y2,x2,y2),...borderLine(b.left,x1,y1,x1,y2),...borderLine(b.right,x2,y1,x2,y2));
    }
    const fields:Fields={page:p.number,pages:total,sectionPages:sectionPages.get(p.si)??1,format:s.pageFormat};
    if(!p.blank){
      const g=geometry(s);
      const hb=await headerBox(s,p.si,'headers',p.headerKind,fields);
      const fb=await headerBox(s,p.si,'footers',p.headerKind,fields);
      const headerGeom={pageW:s.width,pageH:s.height,margins:s.margins,colX:g.left,colW:g.textW};
      for(const [box,y] of [[hb,s.margins.header],[fb,s.height-s.margins.footer-fb.h]] as const){
        const ops=shift(box.ops,g.left,y);
        resolveFloats(ops,headerGeom,body,under,over);
      }
    }
    for(const r of p.regions){
      for(const c of r.cols){
        const geom={pageW:s.width,pageH:s.height,margins:s.margins,colX:c.x,colW:c.w};
        for(const item of c.items){
          const ops=shift(item.ops,c.x,item.y);
          resolveFloats(ops,geom,body,under,over);
        }
      }
      if(s.columns.separator&&r.cols.length>1){
        const bottom=Math.max(...r.cols.map(c=>c.y));
        for(let k=1;k<r.cols.length;k++){
          const x=(r.cols[k-1].x+r.cols[k-1].w+r.cols[k].x)/2;
          body.push({o:'line',x1:x,y1:r.top,x2:x,y2:bottom,color:'000000',w:.5});
        }
      }
    }
    // Footnotes at the bottom of the text area.
    if(p.notes.length){
      const c=p.regions[0].cols[0];
      let y=p.bottom-p.notesH;
      body.push({o:'line',x1:c.x,y1:y+SEPARATOR/2,x2:c.x+Math.min(144,c.w/3),y2:y+SEPARATOR/2,color:'000000',w:.5});
      y+=SEPARATOR;
      for(const n of p.notes){
        const nb=await footnoteBox(n,c.w);
        const ops=shift(nb.ops,c.x,y);
        resolveFloats(ops,{pageW:s.width,pageH:s.height,margins:s.margins,colX:c.x,colW:c.w},body,under,over);
        y+=nb.h;
      }
    }
    // Fields in the body (PAGE / NUMPAGES typed into the text) get their values now.
    const all=[...under,...body,...over];
    for(let k=0;k<all.length;k++){
      const op=all[k];
      if(op.o==='field'){
        const n=op.field==='PAGE'?fields.page:op.field==='NUMPAGES'?fields.pages:fields.sectionPages;
        const text=formatNumber(n,op.format??(op.field==='PAGE'?fields.format:undefined));
        await fonts.prepare(text,op.props);
        const pieces=fonts.pieces(text,op.props);
        const w=pieces.reduce((a,pc)=>a+pieceWidth(pc,op.size),0);
        let x=op.x+(op.w-w)*op.align;
        const repl:Op[]=pieces.map(piece=>{const o:Op={o:'text',x,y:op.y,piece,size:op.size,color:op.color,bold:false,italic:false,spacing:0,reverse:false};x+=pieceWidth(piece,op.size);return o});
        all.splice(k,1,...repl);k+=repl.length-1;
      }
    }
    for(const op of all){
      if(op.o==='dest'){if(!dests.has(op.name))dests.set(op.name,{page:pi,x:op.x,y:op.y});continue}
      if(op.o==='link'){links.push({page:pi,x:op.x,y:op.y,w:op.w,h:op.h,link:op.link});continue}
    }
    painter.draw(pdfPage,s.height,all);
  }
  // Links: web addresses and links to bookmarks inside the document.
  for(const l of mergeLinks(links)){
    const pg=pdfPages[l.page];
    const h=pg.getHeight();
    const rect=[l.x,h-l.y-l.h,l.x+l.w,h-l.y];
    let annot:Record<string,unknown>|null=null;
    if(l.link.url&&/^(https?:|mailto:|ftp:|tel:)/i.test(l.link.url))annot={Type:'Annot',Subtype:'Link',Rect:rect,Border:[0,0,0],A:{Type:'Action',S:'URI',URI:lib.PDFString.of(l.link.url)}};
    else if(l.link.anchor&&dests.has(l.link.anchor)){
      const d=dests.get(l.link.anchor)!;
      const target=pdfPages[d.page];
      annot={Type:'Annot',Subtype:'Link',Rect:rect,Border:[0,0,0],Dest:[target.ref,'XYZ',null,target.getHeight()-d.y,null]};
    }
    if(annot)pg.node.addAnnot(doc.context.register(doc.context.obj(annot as never)));
  }
  await writeShapedCmaps(doc,lib,painter.shapedFonts());

  // ---------------------------------------------------------------- warnings
  const list=[...warnings];
  if(fonts.substituted.size)list.push(`Fonts not available in the browser were replaced with similar ones, so line breaks can differ slightly: ${[...fonts.substituted].map(([a,b])=>`${a} → ${b}`).join(', ')}.`);
  if(fonts.restricted.size)list.push(`Embedded fonts whose licence forbids embedding were replaced: ${[...fonts.restricted].join(', ')}.`);
  if(fonts.nastaliq)list.push('Urdu text set in a Nastaliq font (such as Jameel Noori Nastaleeq) is shown in the Naskh style (Noto Naskh Arabic); the letters and words are the same.');
  if(fonts.symbolGuesses.size)list.push(`Symbol-font characters in an ordinary font were drawn as the Symbol font shows them: ${[...fonts.symbolGuesses].slice(0,6).join(', ')}.`);
  if(fonts.undecodable.size)list.push(`Some symbol-font characters have no known meaning and are shown as empty boxes: ${[...fonts.undecodable].slice(0,6).join('; ')}.`);
  if(fonts.missing.size)list.push(`No available font has these characters, so they are shown as empty boxes: ${[...fonts.missing.values()].slice(0,8).join(', ')}${fonts.missing.size>8?' and more':''}.`);
  return {doc,warnings:list};

  // ---------------------------------------------------------------- floating objects
  function resolveFloats(ops:Op[],geom:{pageW:number;pageH:number;margins:Section['margins'];colX:number;colW:number},target:Op[],under:Op[],over:Op[]){
    for(const op of ops){
      if(op.o!=='float'){target.push(op);continue}
      const f=op.float;
      const m=geom.margins;
      const hRef=(()=>{switch(f.h.from){
        case 'page':return [0,geom.pageW];
        case 'margin':return [m.left,geom.pageW-m.left-m.right];
        case 'leftMargin':return [0,m.left];
        case 'rightMargin':return [geom.pageW-m.right,m.right];
        case 'insideMargin':case 'outsideMargin':return [0,m.left];
        case 'character':return [op.x,0];
        default:return [geom.colX,geom.colW];
      }})();
      const vRef=(()=>{switch(f.v.from){
        case 'page':return [0,geom.pageH];
        case 'margin':return [m.top,geom.pageH-m.top-m.bottom];
        case 'topMargin':return [0,m.top];
        case 'bottomMargin':return [geom.pageH-m.bottom,m.bottom];
        case 'line':return [op.y,0];
        default:return [op.y,0];// paragraph
      }})();
      let x=hRef[0]+(f.h.offset??0);
      if(f.h.align){
        const a=f.h.align;
        x=a==='center'?hRef[0]+(hRef[1]-f.width)/2:a==='right'||a==='outside'?hRef[0]+hRef[1]-f.width:hRef[0];
      }
      let y=vRef[0]+(f.v.offset??0);
      if(f.v.align){
        const a=f.v.align;
        y=a==='center'?vRef[0]+(vRef[1]-f.height)/2:a==='bottom'||a==='outside'?vRef[0]+vRef[1]-f.height:vRef[0];
      }
      // Behind text: drawn first. In front without wrapping: drawn last (it covers text, as in Word). Objects that text
      // flows around are drawn in reading order.
      resolveFloats(shift(op.ops,x,y),geom,f.behind?under:f.wrap==='none'?over:target,under,over);
    }
  }
}

function mergeLinks<T extends {page:number;x:number;y:number;w:number;h:number;link:Link}>(list:T[]):T[]{
  const out:T[]=[];
  for(const l of list){
    const last=out[out.length-1];
    if(last&&last.page===l.page&&last.link===l.link&&Math.abs(last.y-l.y)<1&&Math.abs(last.x+last.w-l.x)<2){last.w=l.x+l.w-last.x;last.h=Math.max(last.h,l.h);continue}
    out.push({...l});
  }
  return out;
}

// ---------------------------------------------------------------- drawing with pdf-lib
class Painter{
  // Shaped glyphs: one glyph can stand for different characters (Urdu ی and Arabic ي share their joined forms), so
  // each face gets as many font dictionaries ("variants", all sharing one embedded font file) as needed for every
  // glyph to map to exactly the text it shows.
  private variants=new Map<Face,{ref:PDFRef;map:Map<number,string>}[]>();
  constructor(private doc:PDFDocument,private lib:Lib,private images:Map<string,PDFImage|null>){}

  private rgb(hex:string){
    const v=parseInt(hex,16);
    return this.lib.rgb((v>>16&255)/255,(v>>8&255)/255,(v&255)/255);
  }
  private refKeys=new WeakMap<PDFPage,Map<PDFRef,import('pdf-lib').PDFName>>();
  private key(page:PDFPage,font:PDFFont,ref:PDFRef=font.ref as PDFRef){
    let m=this.refKeys.get(page);
    if(!m){m=new Map();this.refKeys.set(page,m)}
    let k=m.get(ref);
    if(!k){k=page.node.newFontDictionary(font.name,ref);m.set(ref,k)}
    return k;
  }
  private variant(face:Face,id:number,text:string){
    let list=this.variants.get(face);
    if(!list){list=[{ref:face.pdf.ref as PDFRef,map:new Map()}];this.variants.set(face,list)}
    for(let v=0;;v++){
      if(!list[v])list[v]={ref:this.doc.context.nextRef(),map:new Map()};
      const known=list[v].map.get(id);
      if(known===undefined){list[v].map.set(id,text);return v}
      if(known===text)return v;
    }
  }
  private actualText(text:string){
    const {PDFHexString,PDFName,PDFOperator,PDFOperatorNames}=this.lib;
    let hex='FEFF';
    for(let i=0;i<text.length;i++)hex+=text.charCodeAt(i).toString(16).padStart(4,'0');
    const props=this.doc.context.obj({ActualText:PDFHexString.of(hex)}) as unknown as ReturnType<typeof PDFName.of>;
    return PDFOperator.of(PDFOperatorNames.BeginMarkedContentSequence,[PDFName.of('Span'),props]);
  }

  draw(page:PDFPage,H:number,ops:Op[]){
    const L=this.lib;
    for(const op of ops){
      switch(op.o){
        case 'rect':
          if(op.w<=0||op.h<=0||!op.fill&&!op.stroke)break;
          page.drawRectangle({x:op.x,y:H-op.y-op.h,width:op.w,height:op.h,color:op.fill?this.rgb(op.fill):undefined,
            borderColor:op.stroke?this.rgb(op.stroke):undefined,borderWidth:op.stroke?op.lw??.75:0,borderDashArray:op.dash});
          break;
        case 'ellipse':
          if(!op.fill&&!op.stroke)break;
          page.drawEllipse({x:op.x+op.w/2,y:H-op.y-op.h/2,xScale:op.w/2,yScale:op.h/2,color:op.fill?this.rgb(op.fill):undefined,
            borderColor:op.stroke?this.rgb(op.stroke):undefined,borderWidth:op.stroke?op.lw??.75:0});
          break;
        case 'line':
          page.drawLine({start:{x:op.x1,y:H-op.y1},end:{x:op.x2,y:H-op.y2},thickness:op.w,color:this.rgb(op.color),dashArray:op.dash});
          break;
        case 'image':{
          const img=this.images.get(op.key);
          if(!img)break;
          if(op.crop){
            const c=op.crop;
            const fw=op.w/Math.max(.01,1-c.l-c.r),fh=op.h/Math.max(.01,1-c.t-c.b);
            page.pushOperators(L.pushGraphicsState(),L.rectangle(op.x,H-op.y-op.h,op.w,op.h),L.clip(),L.endPath());
            page.drawImage(img,{x:op.x-c.l*fw,y:H-op.y-op.h-c.b*fh,width:fw,height:fh});
            page.pushOperators(L.popGraphicsState());
          }else page.drawImage(img,{x:op.x,y:H-op.y-op.h,width:op.w,height:op.h});
          break;
        }
        case 'missing':{
          // A character no font can draw: an empty box (like a word processor's missing-glyph box), with the real
          // character kept for copy and search.
          const w=op.w/Math.max(1,[...op.text].length);
          page.pushOperators(this.actualText(op.text));
          for(let i=0;i<[...op.text].length;i++)page.drawRectangle({x:op.x+i*w+w*.12,y:H-op.y,width:w*.76,height:op.size*.7,borderColor:this.rgb(op.color),borderWidth:.6});
          page.pushOperators(L.endMarkedContent());
          break;
        }
        case 'text':{
          const face=op.piece.face!;
          let text=op.piece.text;
          if(op.reverse)text=[...text].reverse().map(ch=>MIRROR[ch]??ch).join('');
          const color=this.rgb(op.color);
          const actual=op.reverse?op.piece.text:undefined;
          const list=[] as ReturnType<typeof L.beginText>[];
          if(actual!==undefined)list.push(this.actualText(actual));
          list.push(L.pushGraphicsState(),L.beginText(),L.setFillingColor(color),L.setFontAndSize(this.key(page,face.pdf),op.size));
          if(op.bold)list.push(L.setTextRenderingMode(L.TextRenderingMode.FillAndOutline),L.setStrokingColor(color),L.setLineWidth(op.size*.035));
          if(op.spacing)list.push(L.setCharacterSpacing(op.spacing));
          list.push(L.setTextMatrix(1,0,op.italic?.21:0,1,op.x,H-op.y),L.showText(face.pdf.encodeText(text)),L.endText(),L.popGraphicsState());
          if(actual!==undefined)list.push(L.endMarkedContent());
          page.pushOperators(...list);
          break;
        }
        case 'glyphs':this.drawGlyphs(page,H,op);break;
      }
    }
  }
  private drawGlyphs(page:PDFPage,H:number,op:Extract<Op,{o:'glyphs'}>){
    const L=this.lib;
    const scale=op.size/op.run.upm;
    const color=this.rgb(op.color);
    const list=[this.actualText(op.text),L.pushGraphicsState(),L.beginText(),L.setFillingColor(color),L.setFontAndSize(this.key(page,op.face.pdf),op.size)];
    let current=0;
    if(op.bold)list.push(L.setTextRenderingMode(L.TextRenderingMode.FillAndOutline),L.setStrokingColor(color),L.setLineWidth(op.size*.035));
    const marks:{path:{toSVG():string};x:number;y:number}[]=[];
    let pen=op.x;
    op.run.glyphs.forEach((g,i)=>{
      const p=op.run.positions[i];
      const x=pen+p.xOffset*scale,y=H-op.y+p.yOffset*scale;
      const text=op.run.texts[i];
      if(!text){if(g.path)marks.push({path:g.path,x,y})}
      else{
        const v=this.variant(op.face,g.id,text);
        if(v!==current){current=v;list.push(L.setFontAndSize(this.key(page,op.face.pdf,this.variants.get(op.face)![v].ref),op.size))}
        list.push(L.setTextMatrix(1,0,op.italic?.21:0,1,x,y),L.showText(L.PDFHexString.of(g.id.toString(16).padStart(4,'0'))));
      }
      pen+=p.xAdvance*scale;
    });
    list.push(L.endText(),L.popGraphicsState(),L.endMarkedContent());
    page.pushOperators(...list);
    for(const m of marks){
      // Glyphs created by shaping alone (no character of their own) are drawn as outlines.
      page.pushOperators(L.pushGraphicsState(),L.translate(m.x,m.y),L.scale(scale,-scale));
      page.drawSvgPath(m.path.toSVG(),{x:0,y:0,color,borderWidth:0});
      page.pushOperators(L.popGraphicsState());
    }
  }
  /** The shaped fonts' variants (font dictionary + glyph id → text), for their ToUnicode maps. */
  shapedFonts(){return [...this.variants.entries()]}
}

/** Writes ToUnicode maps for shaped fonts. Call after doc.flush() (fonts are embedded on flush). */
export async function writeShapedCmaps(doc:PDFDocument,lib:Lib,entries:[Face,{ref:PDFRef;map:Map<number,string>}[]][]){
  if(!entries.length)return;
  await doc.flush();
  const hex=(text:string)=>Array.from({length:text.length},(_,i)=>text.charCodeAt(i).toString(16).padStart(4,'0')).join('');
  for(const [face,variants] of entries)for(let v=0;v<variants.length;v++){
    const {ref,map}=variants[v];
    const list=[...map.entries()];
    const body:string[]=[];
    for(let i=0;i<list.length;i+=100){
      const batch=list.slice(i,i+100);
      body.push(batch.length+' beginbfchar',...batch.map(([id,text])=>'<'+id.toString(16).padStart(4,'0')+'> <'+hex(text)+'>'),'endbfchar');
    }
    const cmap=['/CIDInit /ProcSet findresource begin','12 dict begin','begincmap',
      '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
      '/CMapName /EditgooShaped def','/CMapType 2 def','1 begincodespacerange','<0000> <FFFF>','endcodespacerange',
      ...body,'endcmap','CMapName currentdict /CMap defineresource pop','end','end'].join('\n');
    const base=doc.context.lookup(face.pdf.ref,lib.PDFDict);
    // Further variants are copies of the font dictionary (same descendant font and font file), with their own map.
    const dict=v===0?base:base.clone(doc.context);
    dict.set(lib.PDFName.of('ToUnicode'),doc.context.register(doc.context.flateStream(cmap)));
    if(v>0)doc.context.assign(ref,dict);
  }
}
