import type {WrappedPdfiumModule} from '@embedpdf/pdfium';
export type PdfFontFamily='sans'|'serif'|'mono';
/** x/y/width/height: the object's bounds. For text, fontSize is the size as drawn (font size times the text matrix scale)
 *  and color, bold, italic, family and fontName describe the original look. */
export type PdfObject={id:string;page:number;index:number;type:'text'|'image';text:string;x:number;y:number;width:number;height:number;fontSize:number;color?:string;bold?:boolean;italic?:boolean;family?:PdfFontFamily;fontName?:string};
/** A change to an original text object. It is applied to the object itself (same font, colour, size and baseline) when
 *  the PDF's font can draw the new text; otherwise the object is replaced by a similar standard font at the same baseline. */
export type PdfTextEdit={text:string;color:string;fontSize:number;bold:boolean;italic:boolean;dx:number;dy:number};
/** Filled in by exportEditedPdf: ids of edited original text objects that had to use a standard font. */
export type PdfExportReport={fallbacks:string[]};
export type PdfAddition={id:string;page:number;kind:'text'|'image'|'rect'|'ellipse'|'highlight';x:number;y:number;width:number;height:number;text?:string;data?:string;color:string;fontSize:number;bold:boolean;italic:boolean;rotation:number};
export type PdfEdits={order:number[];removed:string[];additions:PdfAddition[];rotations:Record<number,number>;texts?:Record<string,PdfTextEdit>};
let runtime:Promise<WrappedPdfiumModule>|undefined;
async function pdfium(){if(!runtime)runtime=(async()=>{const {init}=await import('@embedpdf/pdfium');const response=await fetch('/engines/pdfium.wasm');if(!response.ok)throw Error('The local PDF editing engine is unavailable.');const api=await init({wasmBinary:await response.arrayBuffer()});api.PDFiumExt_Init();return api})();try{return await runtime}catch(e){runtime=undefined;throw e}}
function memory(api:WrappedPdfiumModule){return api.pdfium as unknown as {HEAPU8:Uint8Array;HEAPF32:Float32Array}}
type TextStyle={color:string;bold:boolean;italic:boolean;family:PdfFontFamily;fontName:string;embedded:boolean;size:number;a:number;b:number;c:number;d:number;e:number;f:number};
const hex2=(v:number)=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0');
/** The look of a text object: fill colour, font name/weight/style/family and its matrix (e, f = the baseline origin).
 *  scratch must point to at least 384 free bytes. */
function readTextStyle(api:WrappedPdfiumModule,object:number,scratch:number):TextStyle{
  const style:TextStyle={color:'#000000',bold:false,italic:false,family:'sans',fontName:'',embedded:true,size:12,a:1,b:0,c:0,d:1,e:0,f:0};
  if(api.FPDFPageObj_GetMatrix(object,scratch)){const m=memory(api).HEAPF32;[style.a,style.b,style.c,style.d,style.e,style.f]=Array.from(m.subarray(scratch/4,scratch/4+6))}
  if(api.FPDFTextObj_GetFontSize(object,scratch+32))style.size=memory(api).HEAPF32[scratch/4+8]*(Math.hypot(style.c,style.d)||1);
  if(api.FPDFPageObj_GetFillColor(object,scratch+48,scratch+52,scratch+56,scratch+60)){const u=new Uint32Array(memory(api).HEAPU8.buffer,scratch+48,3);style.color='#'+hex2(u[0])+hex2(u[1])+hex2(u[2])}
  const font=api.FPDFTextObj_GetFont(object);
  if(!font)return style;
  const length=api.FPDFFont_GetBaseFontName(font,scratch+128,256);
  if(length>1&&length<=256)style.fontName=String.fromCharCode(...memory(api).HEAPU8.subarray(scratch+128,scratch+128+length-1));
  const name=style.fontName.replace(/^[A-Z]{6}\+/,'');
  const weight=api.FPDFFont_GetWeight(font),flags=api.FPDFFont_GetFlags(font);
  const angle=api.FPDFFont_GetItalicAngle(font,scratch+64)?new Int32Array(memory(api).HEAPU8.buffer,scratch+64,1)[0]:0;
  const flag=(bit:number)=>flags>0&&(flags&bit)!==0;
  style.embedded=api.FPDFFont_GetIsEmbedded(font)!==0;
  style.bold=weight>=600||/bold|black|heavy|semibold|demi/i.test(name)||flag(262144);
  style.italic=angle!==0||/italic|oblique/i.test(name)||flag(64);
  const sansName=/sans|arial|helvet|calibri|verdana|segoe|roboto|inter|lato|tahoma|aptos|carlito|liberation ?sans|open ?sans|gill|futura/i.test(name);
  style.family=/courier|mono|consol|menlo|typewriter/i.test(name)||flag(1)?'mono':!sansName&&(/times|georgia|garamond|cambria|palatino|book|minion|baskerville|caslon|didot|serif/i.test(name)||flag(2))?'serif':'sans';
  return style;
}
const hexRgb=(hex:string)=>{const h=hex.replace('#','');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)||0)};
const normalizeText=(value:string)=>value.replace(/\s+/g,' ').trim();
async function withDocument<T>(bytes:Uint8Array,action:(api:WrappedPdfiumModule,doc:number)=>T){const api=await pdfium();const ptr=api.pdfium.wasmExports.malloc(bytes.length);memory(api).HEAPU8.set(bytes,ptr);const doc=api.FPDF_LoadMemDocument(ptr,bytes.length,'');if(!doc){api.pdfium.wasmExports.free(ptr);throw Error('Unable to open this PDF. Encrypted and damaged documents are not supported.')}try{return action(api,doc)}finally{api.FPDF_CloseDocument(doc);api.pdfium.wasmExports.free(ptr)}}
/* Groups (form XObjects, type 5) hold their own text and images: design tools such as Canva and Illustrator often put
   the text that sits on an image inside one. A grouped object's id is "page:index/child[/child...]". PDFium does not save
   changes made inside a group, so a group is first "opened": its objects move onto the page at the group's place in
   the drawing order, with the group's matrix applied to them and their clip paths, which draws the same page. */
const GROUP=5,MAX_GROUP_DEPTH=8,MAX_PAGE_OBJECTS=10000;
const tooMany=()=>Error('This PDF page has too many objects to edit safely.');
/** Opens a group on the page; returns its objects in order, or null when it is not on the page. */
function ungroup(api:WrappedPdfiumModule,page:number,group:number,buf:number):number[]|null{
  let at=-1;const total=api.FPDFPage_CountObjects(page);
  for(let i=0;i<total;i++)if(api.FPDFPage_GetObject(page,i)===group){at=i;break}
  if(at<0||!api.FPDFPageObj_GetMatrix(group,buf))return null;
  const [a,b,c,d,e,f]=Array.from(memory(api).HEAPF32.subarray(buf/4,buf/4+6));
  const kids:number[]=[];
  for(let j=0;j<api.FPDFFormObj_CountObjects(group);j++){const kid=api.FPDFFormObj_GetObject(group,j);if(!kid)return null;kids.push(kid)}
  if(total+kids.length>MAX_PAGE_OBJECTS)throw tooMany();
  kids.forEach((kid,j)=>{
    if(!api.FPDFFormObj_RemoveObject(group,kid))throw Error('This grouped object cannot be edited safely.');
    api.FPDFPageObj_Transform(kid,a,b,c,d,e,f);
    api.FPDFPageObj_TransformClipPath(kid,a,b,c,d,e,f);
    if(!api.FPDFPage_InsertObjectAtIndex(page,kid,at+1+j))throw Error('This grouped object cannot be edited safely.');
  });
  if(!api.FPDFPage_RemoveObject(page,group))throw Error('This grouped object cannot be edited safely.');
  api.FPDFPageObj_Destroy(group);
  return kids;
}
/** For reading only (the document is not saved): opens every group on the page and returns each object's id path. */
function openAllGroups(api:WrappedPdfiumModule,page:number,buf:number){
  const paths=new Map<number,string>(),total=api.FPDFPage_CountObjects(page);
  if(total>MAX_PAGE_OBJECTS)throw tooMany();
  for(let i=0;i<total;i++)paths.set(api.FPDFPage_GetObject(page,i),String(i));
  for(let i=0;i<api.FPDFPage_CountObjects(page);){
    const object=api.FPDFPage_GetObject(page,i),path=paths.get(object);
    if(path&&api.FPDFPageObj_GetType(object)===GROUP&&path.split('/').length<=MAX_GROUP_DEPTH){
      let kids:number[]|null=null;
      try{kids=ungroup(api,page,object,buf)}catch(e){if((e as Error).message===tooMany().message)throw e}
      // The group's objects now stand at index i; a group inside it is opened in turn.
      if(kids){kids.forEach((kid,j)=>paths.set(kid,path+'/'+j));continue}
    }
    i++;
  }
  return paths;
}
/** The object an id points to in the unchanged page, and the groups around it (outermost first). */
function resolveObject(api:WrappedPdfiumModule,page:number,path:number[]){
  let object=api.FPDFPage_GetObject(page,path[0]);const groups:number[]=[];
  for(const j of path.slice(1)){if(!object||api.FPDFPageObj_GetType(object)!==GROUP)return null;groups.push(object);object=api.FPDFFormObj_GetObject(object,j)}
  return object?{object,groups}:null;
}
export async function inspectPdf(bytes:Uint8Array):Promise<PdfObject[]>{return withDocument(bytes,(api,doc)=>{const count=api.FPDF_GetPageCount(doc);if(count>40)throw Error('The editor supports PDFs with up to 40 pages.');const list:PdfObject[]=[];const buf=api.pdfium.wasmExports.malloc(65536);try{for(let n=0;n<count;n++){const page=api.FPDF_LoadPage(doc,n);try{const paths=openAllGroups(api,page,buf);const textPage=api.FPDFText_LoadPage(page);try{const total=api.FPDFPage_CountObjects(page);for(let position=0;position<total;position++){const object=api.FPDFPage_GetObject(page,position),type=api.FPDFPageObj_GetType(object),path=paths.get(object);if(!path||type!==1&&type!==3)continue;const index=Number(path.split('/')[0]);if(!api.FPDFPageObj_GetBounds(object,buf,buf+4,buf+8,buf+12))continue;const f=memory(api).HEAPF32;const [x,y,right,top]=[f[buf/4],f[buf/4+1],f[buf/4+2],f[buf/4+3]];let text='';let fontSize=12;let look:Partial<PdfObject>={};if(type===1){const length=api.FPDFTextObj_GetText(object,textPage,buf+1024,60000);if(length>60000)continue;text=api.pdfium.UTF16ToString(buf+1024);if(!text.trim())continue;const style=readTextStyle(api,object,buf+64);fontSize=style.size;look={color:style.color,bold:style.bold,italic:style.italic,family:style.family,fontName:style.fontName}}list.push({id:n+':'+path,page:n,index,type:type===1?'text':'image',text,x,y,width:right-x,height:top-y,fontSize,...look})}}finally{api.FPDFText_ClosePage(textPage)}}finally{api.FPDF_ClosePage(page)}}}finally{api.pdfium.wasmExports.free(buf)}return list})}
type FallbackText={id:string;page:number;text:string;x:number;y:number;size:number;color:string;bold:boolean;italic:boolean;family:PdfFontFamily;rotation:number};
function saveDocument(api:WrappedPdfiumModule,doc:number){const writer=api.PDFiumExt_OpenFileWriter();if(!writer)throw Error('Unable to initialize the PDF writer.');let ptr=0;try{if(!api.FPDF_SaveAsCopy(doc,writer,2))throw Error('Unable to save the edited PDF.');const size=api.PDFiumExt_GetFileWriterSize(writer);if(!size||size>60*1048576)throw Error('Edited PDF exceeds the safe output limit.');ptr=api.pdfium.wasmExports.malloc(size);const written=api.PDFiumExt_GetFileWriterData(writer,ptr,size);if(!written)throw Error('PDF writer produced no bytes.');return memory(api).HEAPU8.slice(ptr,ptr+size)}finally{if(ptr)api.pdfium.wasmExports.free(ptr);api.PDFiumExt_CloseFileWriter(writer)}}
function objectRef(id:string){const [pageText,pathText='']=id.split(':');const page=Number(pageText),path=pathText.split('/').map(Number);if(!Number.isInteger(page)||page<0||!path.length||path.length>MAX_GROUP_DEPTH+1||path.some(i=>!Number.isInteger(i)||i<0))throw Error('Invalid PDF object selection.');return {page,path}}
/** Characters each font is known to contain: every character already drawn with it in this PDF (by base font name,
 *  which includes the subset prefix). New text in an embedded font may only use these. */
function fontCharacters(api:WrappedPdfiumModule,doc:number,buf:number){
  const fonts=new Map<string,Set<string>>();
  const read=(object:number,textPage:number)=>{const font=api.FPDFTextObj_GetFont(object);if(!font)return;const length=api.FPDFFont_GetBaseFontName(font,buf+128,256);const name=length>1&&length<=256?String.fromCharCode(...memory(api).HEAPU8.subarray(buf+128,buf+128+length-1)):'';const size=api.FPDFTextObj_GetText(object,textPage,buf+1024,60000);if(size<=0||size>60000)return;const set=fonts.get(name)??new Set<string>();for(const ch of api.pdfium.UTF16ToString(buf+1024))set.add(ch);fonts.set(name,set)};
  // Text inside groups counts too. It is read in place: this is the document that will be saved.
  const visit=(object:number,depth:number,textPage:number)=>{const type=api.FPDFPageObj_GetType(object);if(type===1)read(object,textPage);else if(type===GROUP&&depth<MAX_GROUP_DEPTH)for(let j=0;j<api.FPDFFormObj_CountObjects(object);j++)visit(api.FPDFFormObj_GetObject(object,j),depth+1,textPage)};
  for(let n=0;n<api.FPDF_GetPageCount(doc);n++){const page=api.FPDF_LoadPage(doc,n);try{const textPage=api.FPDFText_LoadPage(page);try{for(let index=0;index<api.FPDFPage_CountObjects(page);index++)visit(api.FPDFPage_GetObject(page,index),0,textPage)}finally{api.FPDFText_ClosePage(textPage)}}finally{api.FPDF_ClosePage(page)}}
  return fonts;
}
/** Sets the text of a text object and reads it back; false when the font could not encode every character. */
function setTextChecked(api:WrappedPdfiumModule,page:number,object:number,text:string,buf:number){
  const bytes=(text.length+1)*2,ptr=api.pdfium.wasmExports.malloc(bytes);
  try{api.pdfium.stringToUTF16(text,ptr,bytes);if(!api.FPDFText_SetText(object,ptr))return false}finally{api.pdfium.wasmExports.free(ptr)}
  const textPage=api.FPDFText_LoadPage(page);
  try{const length=api.FPDFTextObj_GetText(object,textPage,buf+1024,60000);if(length<=0||length>60000)return false;return normalizeText(api.pdfium.UTF16ToString(buf+1024))===normalizeText(text)}finally{api.FPDFText_ClosePage(textPage)}
}
/** Applies edits to original text objects in place where the original font allows it, and removes deleted objects and
 *  text objects that need a standard font (returned as fallbacks to draw at the same baseline). */
async function rewriteObjects(bytes:Uint8Array,removed:string[],texts:Record<string,PdfTextEdit>):Promise<{bytes:Uint8Array;fallbacks:FallbackText[]}>{
  const edited=Object.entries(texts).filter(([id])=>!removed.includes(id));
  if(!removed.length&&!edited.length)return {bytes,fallbacks:[]};
  return withDocument(bytes,(api,doc)=>{
    const buf=api.pdfium.wasmExports.malloc(65536),fallbacks:FallbackText[]=[],drop=new Map<number,Set<string>>(),changes=new Map<number,[string,PdfTextEdit][]>();
    const remove=(page:number,id:string)=>drop.set(page,(drop.get(page)??new Set<string>()).add(id));
    try{
      for(const id of removed)remove(objectRef(id).page,id);
      for(const [id,edit] of edited){const ref=objectRef(id);changes.set(ref.page,[...(changes.get(ref.page)??[]),[id,edit]])}
      const known=edited.length?fontCharacters(api,doc,buf):new Map<string,Set<string>>();
      for(const n of new Set([...drop.keys(),...changes.keys()])){
        const page=api.FPDF_LoadPage(doc,n);
        try{
          // Find every edited or deleted object while the page is unchanged, then open only the groups around them.
          const targets=new Map<string,number>(),groups=new Map<number,number>();
          for(const id of [...(drop.get(n)??[]),...(changes.get(n)??[]).map(([id])=>id)]){
            const found=resolveObject(api,page,objectRef(id).path);
            if(!found)throw Error('This original object cannot be edited safely.');
            targets.set(id,found.object);found.groups.forEach((group,depth)=>groups.set(group,depth));
          }
          for(const [group] of [...groups].sort((a,b)=>a[1]-b[1]))if(!ungroup(api,page,group,buf))throw Error('This grouped object cannot be edited safely.');
          for(const [id,edit] of changes.get(n)??[]){
            const object=targets.get(id)!;
            if(api.FPDFPageObj_GetType(object)!==1)throw Error('This original text object cannot be edited safely.');
            const style=readTextStyle(api,object,buf);
            const text=edit.text;
            if(!normalizeText(text)){remove(n,id);continue}
            let inPlace=edit.bold===style.bold&&edit.italic===style.italic&&!/[\r\n]/.test(text);
            if(inPlace&&style.embedded){const chars=known.get(style.fontName)??new Set<string>();for(const ch of text)if(ch!==' '&&!chars.has(ch)){inPlace=false;break}}
            if(inPlace)inPlace=setTextChecked(api,page,object,text,buf);
            if(!inPlace){
              if(/[^\x09\x0a\x20-\x7e]/.test(text))throw Error('Added/replacement text supports Latin/ASCII only. Original unsupported text can be removed without replacement.');
              fallbacks.push({id,page:n,text,x:style.e+edit.dx,y:style.f+edit.dy,size:edit.fontSize,color:edit.color,bold:edit.bold,italic:edit.italic,family:style.family,rotation:Math.atan2(style.b,style.a)*180/Math.PI});
              remove(n,id);continue;
            }
            if(edit.color.toLowerCase()!==style.color.toLowerCase()){const [r,g,b]=hexRgb(edit.color);api.FPDFPageObj_SetFillColor(object,r,g,b,255)}
            const ratio=edit.fontSize/style.size;
            if(Number.isFinite(ratio)&&ratio>0&&Math.abs(ratio-1)>0.001)api.FPDFPageObj_Transform(object,ratio,0,0,ratio,style.e-ratio*style.e,style.f-ratio*style.f);
            if(edit.dx||edit.dy)api.FPDFPageObj_Transform(object,1,0,0,1,edit.dx,edit.dy);
          }
          for(const id of drop.get(n)??[]){const object=targets.get(id)!;if(!api.FPDFPage_RemoveObject(page,object))throw Error('This original object cannot be removed safely.');api.FPDFPageObj_Destroy(object)}
          if(!api.FPDFPage_GenerateContent(page))throw Error('Unable to rebuild the edited page.');
        }finally{api.FPDF_ClosePage(page)}
      }
    }finally{api.pdfium.wasmExports.free(buf)}
    return {bytes:saveDocument(api,doc),fallbacks};
  });
}
export async function exportEditedPdf(source:Uint8Array,edits:PdfEdits,report?:PdfExportReport):Promise<Uint8Array>{const {PDFDocument,StandardFonts,rgb,degrees}=await import('pdf-lib');const {bytes:cleaned,fallbacks}=await rewriteObjects(source,edits.removed,edits.texts??{});if(report)report.fallbacks=fallbacks.map(f=>f.id);const input=await PDFDocument.load(cleaned);const out=await PDFDocument.create();if(!edits.order.length)throw Error('At least one page must remain.');const pages=await out.copyPages(input,edits.order);pages.forEach(p=>out.addPage(p));const fonts=new Map<string,Awaited<ReturnType<typeof out.embedFont>>>();const faces={sans:[StandardFonts.Helvetica,StandardFonts.HelveticaBold,StandardFonts.HelveticaOblique,StandardFonts.HelveticaBoldOblique],serif:[StandardFonts.TimesRoman,StandardFonts.TimesRomanBold,StandardFonts.TimesRomanItalic,StandardFonts.TimesRomanBoldItalic],mono:[StandardFonts.Courier,StandardFonts.CourierBold,StandardFonts.CourierOblique,StandardFonts.CourierBoldOblique]};const standard=async(family:PdfFontFamily,bold:boolean,italic:boolean)=>{const name=faces[family][(bold?1:0)+(italic?2:0)];if(!fonts.has(name))fonts.set(name,await out.embedFont(name));return fonts.get(name)!};const toRgb=(hex:string)=>{const [r,g,b]=hexRgb(hex);return rgb(r/255,g/255,b/255)};for(const item of fallbacks){const position=edits.order.indexOf(item.page);if(position<0)continue;out.getPage(position).drawText(item.text,{x:item.x,y:item.y,size:item.size,font:await standard(item.family,item.bold,item.italic),color:toRgb(item.color),lineHeight:item.size*1.2,rotate:degrees(item.rotation)})}for(const item of edits.additions){const position=edits.order.indexOf(item.page);if(position<0)continue;const page=out.getPage(position);const hex=item.color.replace('#','');const color=rgb(parseInt(hex.slice(0,2),16)/255,parseInt(hex.slice(2,4),16)/255,parseInt(hex.slice(4,6),16)/255);if(item.kind==='text'){if(/[^\x09\x0a\x20-\x7e]/.test(item.text||''))throw Error('Added/replacement text supports Latin/ASCII only. Original unsupported text can be removed without replacement.');const name=item.bold?(item.italic?StandardFonts.HelveticaBoldOblique:StandardFonts.HelveticaBold):(item.italic?StandardFonts.HelveticaOblique:StandardFonts.Helvetica);if(!fonts.has(name))fonts.set(name,await out.embedFont(name));page.drawText(item.text||'',{x:item.x,y:item.y,size:item.fontSize,font:fonts.get(name),color,maxWidth:item.width,rotate:degrees(item.rotation)})}else if(item.kind==='image'){if(!item.data)continue;const image=item.data.startsWith('data:image/png')?await out.embedPng(item.data):await out.embedJpg(item.data);page.drawImage(image,{x:item.x,y:item.y,width:item.width,height:item.height,rotate:degrees(item.rotation)})}else if(item.kind==='ellipse')page.drawEllipse({x:item.x+item.width/2,y:item.y+item.height/2,xScale:item.width/2,yScale:item.height/2,borderColor:color,borderWidth:2});else page.drawRectangle({x:item.x,y:item.y,width:item.width,height:item.height,...(item.kind==='highlight'?{color,opacity:.3}:{borderColor:color,borderWidth:2})})}for(const [index,original]of edits.order.entries()){const rotation=edits.rotations[original]||0;if(rotation)out.getPage(index).setRotation(degrees((out.getPage(index).getRotation().angle+rotation)%360))}return out.save({useObjectStreams:true})}
