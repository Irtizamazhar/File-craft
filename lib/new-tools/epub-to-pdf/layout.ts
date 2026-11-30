import type {Block,Run} from './blocks';

/**
 * Lays out chapters on fixed-size pages: word wrapping with mixed bold/italic runs, headings kept with the text that
 * follows, lists and quotes indented, preformatted text wrapped by character, images scaled to fit, and every chapter
 * starting on a new page. Coordinates in the result are PDF points with the origin at the bottom-left of the page.
 */
export type FontStyle='regular'|'bold'|'italic'|'boldItalic';
export type Measure=(text:string,style:FontStyle,size:number)=>number;
export type LayoutOptions={width:number;height:number;margin:number;fontSize:number;maxPages:number};
export type Op=
  |{kind:'text';x:number;y:number;text:string;style:FontStyle;size:number;gray?:boolean}
  |{kind:'image';x:number;y:number;width:number;height:number;src:string}
  |{kind:'rule';x1:number;x2:number;y:number};
export type Page={ops:Op[]};
export type LayoutChapter={title:string|null;blocks:Block[]};
export type Anchor={title:string;page:number;y:number};
export type Layout={pages:Page[];chapters:Anchor[]};

export class LayoutError extends Error{}

const HEADING_SCALE=[1.7,1.45,1.25,1.12,1,1];
const INDENT=18;
const styleOf=(run:{bold:boolean;italic:boolean}):FontStyle=>run.bold?(run.italic?'boldItalic':'bold'):run.italic?'italic':'regular';

type Token={text:string;style:FontStyle;space:boolean;newline:boolean};
function tokens(runs:Run[]){
  const out:Token[]=[];
  for(const run of runs){
    const style=styleOf(run);
    for(const part of run.text.split(/(\n| +)/)){
      if(!part)continue;
      if(part==='\n')out.push({text:'',style,space:false,newline:true});
      else if(part.trim()==='')out.push({text:' ',style,space:true,newline:false});
      else out.push({text:part,style,space:false,newline:false});
    }
  }
  return out;
}

export function layoutBook(chapters:LayoutChapter[],images:ReadonlyMap<string,{width:number;height:number}>,measure:Measure,options:LayoutOptions):Layout{
  const {width,height,margin,fontSize,maxPages}=options;
  const contentWidth=width-margin*2;
  const contentHeight=height-margin*2;
  const pages:Page[]=[];
  const anchors:Anchor[]=[];
  let page:Page|null=null;
  let y=0; // distance from the top of the content area

  const newPage=()=>{
    if(pages.length>=maxPages)throw new LayoutError(`The PDF would have more than ${maxPages.toLocaleString('en-US')} pages. Choose a smaller page or font size, or convert a shorter book.`);
    page={ops:[]};pages.push(page);y=0;
  };
  const current=()=>{if(!page)newPage();return page!};
  const fits=(h:number)=>y+h<=contentHeight+0.01;
  const ensure=(h:number)=>{current();if(!fits(h)&&y>0)newPage()};
  const pdfY=(top:number)=>height-margin-top;

  /** Wraps runs into lines no wider than `max`; each line is a list of positioned segments. */
  function wrap(runs:Run[],size:number,max:number){
    const lines:{x:number;text:string;style:FontStyle}[][]=[];
    let line:{x:number;text:string;style:FontStyle}[]=[];let x=0;let pendingSpace:FontStyle|null=null;
    const end=()=>{lines.push(line);line=[];x=0;pendingSpace=null};
    const place=(text:string,style:FontStyle,w:number)=>{
      const last=line[line.length-1];
      if(last&&last.style===style)last.text+=text;
      else line.push({x,text,style});
      x+=w;
    };
    for(const token of tokens(runs)){
      if(token.newline){end();continue}
      if(token.space){if(line.length)pendingSpace=token.style;continue}
      const w=measure(token.text,token.style,size);
      const space=pendingSpace?measure(' ',pendingSpace,size):0;
      if(line.length&&x+space+w>max)end();
      else if(pendingSpace&&line.length)place(' ',pendingSpace,space);
      pendingSpace=null;
      if(w<=max-x){place(token.text,token.style,w);continue}
      // A word longer than the line: break it between characters.
      let chunk='';
      for(const char of Array.from(token.text)){
        const next=chunk+char;
        if(measure(next,token.style,size)>max-x&&chunk){place(chunk,token.style,measure(chunk,token.style,size));end();chunk=char}
        else chunk=next;
      }
      if(chunk)place(chunk,token.style,measure(chunk,token.style,size));
    }
    if(line.length||!lines.length)end();
    return lines;
  }

  function drawLines(lines:ReturnType<typeof wrap>,size:number,left:number,leading:number,gray=false){
    for(const line of lines){
      ensure(leading);
      const baseline=y+size*0.95+(leading-size*1.2)/2;
      for(const segment of line)if(segment.text.trim())current().ops.push({kind:'text',x:margin+left+segment.x,y:pdfY(baseline),text:segment.text,style:segment.style,size,...(gray?{gray}:{})});
      y+=leading;
    }
  }

  for(const chapter of chapters){
    if(page&&(page as Page).ops.length)newPage();
    current();
    if(chapter.title)anchors.push({title:chapter.title,page:pages.length-1,y:pdfY(0)+fontSize});
    let previous:Block['kind']|null=null;
    chapter.blocks.forEach((block,index)=>{
      switch(block.kind){
        case 'heading':{
          const size=fontSize*HEADING_SCALE[Math.min(5,Math.max(0,block.level-1))];
          const leading=size*1.3;
          const lines=wrap(block.runs,size,contentWidth);
          const before=y>0?size*0.9:0;
          // Keep the heading with at least three lines of the text that follows it.
          const next=chapter.blocks[index+1];
          const keep=before+lines.length*leading+(next&&next.kind!=='heading'?fontSize*1.45*3:0);
          if(!fits(keep)&&y>0)newPage();
          else y+=before;
          drawLines(lines,size,0,leading);
          y+=size*0.35;
          break;
        }
        case 'para':{
          const leading=fontSize*1.45;
          const left=block.indent*INDENT+(block.marker?INDENT*0.9:0);
          const lines=wrap(block.runs,fontSize,contentWidth-left);
          if(block.marker){
            ensure(leading);
            const baseline=y+fontSize*0.95+(leading-fontSize*1.2)/2;
            const markerWidth=measure(block.marker,'regular',fontSize);
            current().ops.push({kind:'text',x:margin+left-markerWidth-4,y:pdfY(baseline),text:block.marker,style:'regular',size:fontSize});
          }
          drawLines(lines,fontSize,left,leading,block.quote);
          y+=block.marker&&chapter.blocks[index+1]?.kind==='para'&&(chapter.blocks[index+1] as {marker?:string}).marker?fontSize*0.2:fontSize*0.55;
          break;
        }
        case 'pre':{
          const size=fontSize*0.88;
          const leading=size*1.35;
          const left=block.indent*INDENT+8;
          for(const raw of block.text.split('\n')){
            const lines=wrap([{text:raw.replace(/ /g,' ')||' ',bold:false,italic:false}],size,contentWidth-left);
            drawLines(lines.map(line=>line.map(segment=>({...segment,text:segment.text.replace(/ /g,' ')}))),size,left,leading);
          }
          y+=fontSize*0.55;
          break;
        }
        case 'hr':{
          ensure(fontSize*1.5);
          current().ops.push({kind:'rule',x1:margin+contentWidth*0.3,x2:margin+contentWidth*0.7,y:pdfY(y+fontSize*0.75)});
          y+=fontSize*1.5;
          break;
        }
        case 'image':{
          const size=images.get(block.src);
          if(!size){
            const label=block.alt?`[Image: ${block.alt}]`:'[Image not available]';
            drawLines(wrap([{text:label,bold:false,italic:true}],fontSize,contentWidth),fontSize,0,fontSize*1.45);
            y+=fontSize*0.55;
            break;
          }
          // Image pixels at 96 dpi become points (× 0.75); large images shrink to the content area, small ones keep their size.
          const scale=Math.min(1,contentWidth/(size.width*0.75),(contentHeight*0.92)/(size.height*0.75));
          const w=size.width*0.75*scale,h=size.height*0.75*scale;
          const gap=previous&&previous!=='image'?fontSize*0.4:0;
          ensure(h+gap);
          y+=y>0?gap:0;
          current().ops.push({kind:'image',x:margin+(contentWidth-w)/2,y:pdfY(y+h),width:w,height:h,src:block.src});
          y+=h+fontSize*0.6;
          break;
        }
      }
      previous=block.kind;
    });
  }
  return {pages,chapters:anchors};
}
