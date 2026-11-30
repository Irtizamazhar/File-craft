import type * as PdfLib from 'pdf-lib';
import type {Block} from './blocks';
import {layoutBook,LayoutError,type FontStyle,type Measure} from './layout';
import {createSanitizer} from './text';

/**
 * Builds the PDF with pdf-lib (passed in, so the browser can load it on demand): optional cover or title page,
 * optional clickable contents page, the laid-out chapters with page numbers, document metadata and bookmarks.
 */
export type FontSource=
  |{kind:'times'}
  |{kind:'custom';fontkit:unknown;regular:Uint8Array;bold:Uint8Array;italic:Uint8Array;boldItalic:Uint8Array};
export type BookImage={bytes:Uint8Array;format:'jpg'|'png'};
export type RenderChapter={title:string|null;blocks:Block[]};
export type RenderInput={title:string;author:string;language:string;chapters:RenderChapter[];images:ReadonlyMap<string,BookImage>;cover:string|null};
export type PageSize='a4'|'letter'|'a5';
export type RenderOptions={pageSize:PageSize;margin:number;fontSize:number;includeCover:boolean;includeToc:boolean;maxPages:number};
export type RenderResult={bytes:Uint8Array;pages:number;missing:Map<string,number>;skippedImages:number;chapters:number};
export type Progress=(stage:string,done:number,total:number)=>Promise<void>|void;

export const PAGE_SIZES:Record<PageSize,[number,number]>={a4:[595.28,841.89],letter:[612,792],a5:[419.53,595.28]};
export {LayoutError};

export async function renderBook(lib:typeof PdfLib,input:RenderInput,options:RenderOptions,font:FontSource,progress:Progress=()=>{}):Promise<RenderResult>{
  const {PDFDocument,StandardFonts,PDFName,PDFHexString,PDFNumber,PDFNull,rgb}=lib;
  const [width,height]=PAGE_SIZES[options.pageSize];
  const {margin,fontSize}=options;
  const pdf=await PDFDocument.create();
  pdf.setTitle(input.title,{showInWindowTitleBar:true});
  if(input.author)pdf.setAuthor(input.author);
  if(input.language)pdf.setLanguage(input.language);
  pdf.setCreator('Editgoo EPUB to PDF Converter');
  pdf.setProducer('pdf-lib');

  await progress('Preparing fonts…',0,1);
  let fonts:Record<FontStyle,PdfLib.PDFFont>;
  if(font.kind==='custom'){
    pdf.registerFontkit(font.fontkit as Parameters<typeof pdf.registerFontkit>[0]);
    const [regular,bold,italic,boldItalic]=await Promise.all([font.regular,font.bold,font.italic,font.boldItalic].map(bytes=>pdf.embedFont(bytes,{subset:false})));
    fonts={regular,bold,italic,boldItalic};
  }else{
    const [regular,bold,italic,boldItalic]=await Promise.all([StandardFonts.TimesRoman,StandardFonts.TimesRomanBold,StandardFonts.TimesRomanItalic,StandardFonts.TimesRomanBoldItalic].map(name=>pdf.embedFont(name)));
    fonts={regular,bold,italic,boldItalic};
  }
  const sets=Object.values(fonts).map(f=>new Set(f.getCharacterSet()));
  const supported=new Set([...sets[0]].filter(cp=>sets.every(set=>set.has(cp))));
  const sanitizer=createSanitizer(supported);
  const clean=sanitizer.clean;

  // Sanitised copies of everything that is drawn (metadata and bookmarks keep the original Unicode text).
  const chapters=input.chapters.map(chapter=>({title:chapter.title?clean(chapter.title).trim()||null:null,blocks:chapter.blocks.map((block):Block=>{
    switch(block.kind){
      case 'heading':case 'para':return {...block,runs:block.runs.map(run=>({...run,text:clean(run.text)}))};
      case 'pre':return {...block,text:clean(block.text)};
      case 'image':return {...block,alt:clean(block.alt)};
      default:return block;
    }
  })}));

  // Images: embedded once each; ones pdf-lib cannot read are left out and replaced with their alt text.
  const embedded=new Map<string,PdfLib.PDFImage>();
  let skippedImages=0,done=0;
  for(const [key,image] of input.images){
    try{embedded.set(key,image.format==='jpg'?await pdf.embedJpg(image.bytes):await pdf.embedPng(image.bytes))}
    catch{skippedImages++}
    if(++done%10===0)await progress('Adding images…',done,input.images.size);
  }
  const dims=new Map([...embedded].map(([key,image])=>[key,{width:image.width,height:image.height}]));

  const widths=new Map<string,number>();
  const measure:Measure=(text,style,size)=>{
    const key=style+'\u0000'+text;
    let w=widths.get(key);
    if(w===undefined){w=fonts[style].widthOfTextAtSize(text,1);widths.set(key,w)}
    return w*size;
  };

  await progress('Laying out pages…',0,1);
  const coverImage=options.includeCover&&input.cover?embedded.get(input.cover)??null:null;
  const contentHeight=height-margin*2;
  const tocLine=fontSize*1.6;
  const tocFirstHeader=fontSize*3.2;
  const layout=layoutBook(chapters,dims,measure,{width,height,margin,fontSize,maxPages:options.maxPages});
  const anchors=layout.chapters;
  const tocRows=Math.max(1,Math.floor((contentHeight-tocFirstHeader)/tocLine));
  const tocPages=options.includeToc&&anchors.length?Math.ceil(anchors.length/tocRows):0;
  const prefix=(options.includeCover?1:0)+tocPages;
  const total=prefix+layout.pages.length;
  if(total>options.maxPages)throw new LayoutError(`The PDF would have ${total.toLocaleString('en-US')} pages, more than the ${options.maxPages.toLocaleString('en-US')}-page limit. Choose a smaller page or font size, or convert a shorter book.`);

  const pages=Array.from({length:total},()=>pdf.addPage([width,height]));
  const ink=rgb(0.08,0.1,0.15),soft=rgb(0.3,0.33,0.4),faint=rgb(0.55,0.57,0.62);
  const pageNumber=(index:number)=>{
    const label=String(index+1);
    pages[index].drawText(label,{x:(width-measure(label,'regular',9))/2,y:Math.max(14,margin/2-4),size:9,font:fonts.regular,color:faint});
  };

  // Cover page: the cover image fitted to the page, or a simple title page.
  if(options.includeCover){
    const page=pages[0];
    if(coverImage){
      const inset=24;
      const scale=Math.min((width-inset*2)/coverImage.width,(height-inset*2)/coverImage.height);
      const w=coverImage.width*scale,h=coverImage.height*scale;
      page.drawImage(coverImage,{x:(width-w)/2,y:(height-h)/2,width:w,height:h});
    }else{
      const titleSize=Math.min(28,fontSize*2.4);
      const lines=wrapPlain(clean(input.title)||'Untitled book',width-margin*2,text=>measure(text,'bold',titleSize));
      let y=height*0.62;
      for(const line of lines){page.drawText(line,{x:(width-measure(line,'bold',titleSize))/2,y,size:titleSize,font:fonts.bold,color:ink});y-=titleSize*1.25}
      const author=clean(input.author);
      if(author){y-=fontSize;for(const line of wrapPlain(author,width-margin*2,text=>measure(text,'italic',fontSize*1.3))){page.drawText(line,{x:(width-measure(line,'italic',fontSize*1.3))/2,y,size:fontSize*1.3,font:fonts.italic,color:soft});y-=fontSize*1.7}}
    }
  }

  // Content pages.
  const contentStart=prefix;
  for(const [index,laid] of layout.pages.entries()){
    const page=pages[contentStart+index];
    for(const op of laid.ops){
      if(op.kind==='text')page.drawText(op.text,{x:op.x,y:op.y,size:op.size,font:fonts[op.style],color:op.gray?soft:ink});
      else if(op.kind==='image'){const image=embedded.get(op.src);if(image)page.drawImage(image,{x:op.x,y:op.y,width:op.width,height:op.height})}
      else page.drawLine({start:{x:op.x1,y:op.y},end:{x:op.x2,y:op.y},thickness:0.75,color:faint});
    }
    pageNumber(contentStart+index);
    if(index%25===24)await progress('Drawing pages…',index+1,layout.pages.length);
  }

  // Contents page(s) with links to each chapter.
  const destination=(pageIndex:number,y:number)=>pdf.context.obj([pages[pageIndex].ref,PDFName.of('XYZ'),PDFNull,PDFNumber.of(Math.round(y)),PDFNull]);
  if(tocPages){
    const first=options.includeCover?1:0;
    anchors.forEach((anchor,i)=>{
      const pageIndex=first+Math.floor(i/tocRows);
      const page=pages[pageIndex];
      const row=i%tocRows;
      if(row===0&&pageIndex===first){const heading='Contents';page.drawText(heading,{x:margin,y:height-margin-fontSize*1.6,size:fontSize*1.6,font:fonts.bold,color:ink})}
      const top=height-margin-tocFirstHeader-row*tocLine;
      const target=String(contentStart+anchor.page+1);
      const numberWidth=measure(target,'regular',fontSize);
      let label=anchor.title;
      const room=width-margin*2-numberWidth-fontSize*2;
      if(measure(label,'regular',fontSize)>room){while(label.length>1&&measure(label+'...','regular',fontSize)>room)label=label.slice(0,-1);label=label.trimEnd()+'...'}
      page.drawText(label,{x:margin,y:top,size:fontSize,font:fonts.regular,color:ink});
      page.drawText(target,{x:width-margin-numberWidth,y:top,size:fontSize,font:fonts.regular,color:soft});
      const link=pdf.context.register(pdf.context.obj({Type:'Annot',Subtype:'Link',Rect:[margin,top-fontSize*0.35,width-margin,top+fontSize*1.05],Border:[0,0,0],Dest:destination(contentStart+anchor.page,anchor.y)}));
      page.node.addAnnot(link);
    });
    for(let i=0;i<tocPages;i++)pageNumber((options.includeCover?1:0)+i);
  }

  // Bookmarks (document outline) for every titled chapter, using the original Unicode titles.
  const titled=input.chapters.filter(chapter=>chapter.title&&clean(chapter.title).trim());
  if(anchors.length&&titled.length===anchors.length){
    const outline=pdf.context.nextRef();
    const refs=anchors.map(()=>pdf.context.nextRef());
    anchors.forEach((anchor,i)=>{
      const entry=pdf.context.obj({Title:PDFHexString.fromText(titled[i].title!.trim()),Parent:outline,Dest:destination(contentStart+anchor.page,anchor.y)});
      if(i>0)entry.set(PDFName.of('Prev'),refs[i-1]);
      if(i<refs.length-1)entry.set(PDFName.of('Next'),refs[i+1]);
      pdf.context.assign(refs[i],entry);
    });
    pdf.context.assign(outline,pdf.context.obj({Type:'Outlines',First:refs[0],Last:refs[refs.length-1],Count:refs.length}));
    pdf.catalog.set(PDFName.of('Outlines'),outline);
    pdf.catalog.set(PDFName.of('PageMode'),PDFName.of('UseOutlines'));
  }

  await progress('Saving the PDF…',1,1);
  const bytes=await pdf.save({useObjectStreams:true});
  return {bytes,pages:total,missing:sanitizer.missing,skippedImages,chapters:chapters.length};
}

/** Simple word wrap for the title page. */
function wrapPlain(text:string,max:number,measure:(text:string)=>number){
  const lines:string[]=[];let line='';
  for(const word of text.split(/\s+/).filter(Boolean)){
    const next=line?line+' '+word:word;
    if(line&&measure(next)>max){lines.push(line);line=word}else line=next;
  }
  if(line)lines.push(line);
  return lines.slice(0,6);
}
