/**
 * Presentation Maker: deck model, themes, JSON import checks and a slide layout model in inches on a 16:9 page
 * (13.333 × 7.5 in, PowerPoint's widescreen size). The live preview, the PDF renderer and the PPTX export all draw
 * from slideModel(), so they place the same boxes. No imports: pptxgenjs is passed in by the caller.
 */
export type LayoutId='title'|'bullets'|'image'|'two-columns'|'section'|'quote'|'image-only';
export type ThemeId='clean'|'midnight'|'classic'|'bold'|'soft';
export type ImageFit='contain'|'cover';
export type Slide={id:string;layout:LayoutId;title:string;subtitle:string;body:string;body2:string;image:string|null;imageFit:ImageFit;notes:string};
export type Deck={version:1;title:string;theme:ThemeId;accent:string;slides:Slide[]};

export const SLIDE_W=13.333,SLIDE_H=7.5,POINTS_WIDE=960;
export const LAYOUTS:{id:LayoutId;name:string;fields:{subtitle?:string;body?:string;body2?:string;image?:boolean}}[]=[
  {id:'title',name:'Title',fields:{subtitle:'Subtitle'}},
  {id:'bullets',name:'Title and bullets',fields:{body:'Bullet points'}},
  {id:'image',name:'Title and image',fields:{body:'Bullet points (optional)',image:true}},
  {id:'two-columns',name:'Two columns',fields:{body:'Left column',body2:'Right column'}},
  {id:'section',name:'Section header',fields:{subtitle:'Subtitle'}},
  {id:'quote',name:'Quote',fields:{body:'Quote',subtitle:'Attribution'}},
  {id:'image-only',name:'Image only',fields:{image:true}}
];
export type Theme={id:ThemeId;name:string;background:string;title:string;text:string;muted:string;headingFont:string;bodyFont:string;accent:string};
export const THEMES:Theme[]=[
  {id:'clean',name:'Clean',background:'FFFFFF',title:'151D30',text:'384152',muted:'6B7280',headingFont:'Arial',bodyFont:'Arial',accent:'#D52E43'},
  {id:'midnight',name:'Midnight',background:'151D30',title:'FFFFFF',text:'D9DEE8',muted:'A3ABBD',headingFont:'Trebuchet MS',bodyFont:'Trebuchet MS',accent:'#F5B841'},
  {id:'classic',name:'Classic',background:'FAF7F2',title:'2B2118',text:'4A3F35',muted:'7A6E62',headingFont:'Georgia',bodyFont:'Georgia',accent:'#8C3B2E'},
  {id:'bold',name:'Bold',background:'FFFFFF',title:'111827',text:'1F2937',muted:'6B7280',headingFont:'Verdana',bodyFont:'Verdana',accent:'#2563EB'},
  {id:'soft',name:'Soft',background:'F4F6FB',title:'1E2A44',text:'3B4660',muted:'6B7591',headingFont:'Trebuchet MS',bodyFont:'Arial',accent:'#0F766E'}
];
export function theme(id:ThemeId){return THEMES.find(t=>t.id===id)??THEMES[0]}

let counter=0;
export function slideId(){counter=(counter+1)%1e6;return 's'+Date.now().toString(36)+counter.toString(36)+Math.random().toString(36).slice(2,5)}
export function newSlide(layout:LayoutId,patch:Partial<Slide>={}):Slide{
  const defaults:Record<LayoutId,Partial<Slide>>={
    title:{title:'Presentation title',subtitle:'Your name · Date'},
    bullets:{title:'Slide title',body:'First point\nSecond point\n  A detail under the second point\nThird point'},
    image:{title:'Slide title',body:'What the picture shows'},
    'two-columns':{title:'Compare two things',body:'Option A\nFirst benefit\nSecond benefit',body2:'Option B\nFirst benefit\nSecond benefit'},
    section:{title:'Section title',subtitle:'What this part covers'},
    quote:{body:'Simplicity is the ultimate sophistication.',subtitle:'Attributed to Leonardo da Vinci'},
    'image-only':{title:''}
  };
  return {id:slideId(),layout,title:'',subtitle:'',body:'',body2:'',image:null,imageFit:'contain',notes:'',...defaults[layout],...patch};
}
export function sampleDeck():Deck{
  return {version:1,title:'Quarterly update',theme:'clean',accent:'#D52E43',slides:[
    newSlide('title',{title:'Quarterly update',subtitle:'Team meeting · Q4 2026',notes:'Welcome everyone and outline the agenda.'}),
    newSlide('bullets',{title:'Highlights',body:'Customer sign-ups up 18%\nNew onboarding launched\n  Activation rate improved from 41% to 58%\nSupport response time under 2 hours',notes:'Spend most time on onboarding.'}),
    newSlide('two-columns',{title:'What went well, what to improve',body:'Went well\nFaster releases\nClear priorities',body2:'To improve\nDocumentation\nHand-offs between teams'}),
    newSlide('section',{title:'Next quarter',subtitle:'Goals and owners'}),
    newSlide('quote',{body:'Make it work, make it right, make it fast.',subtitle:'Kent Beck'})
  ]};
}

// ---------- bullets ----------
export type Para={text:string;level:number;bullet:boolean};
/** One paragraph per line; two leading spaces (or a tab) per sub-level, up to 3 levels. "- " or "• " prefixes are dropped. */
export function paragraphs(body:string,bullet:boolean):Para[]{
  return body.split(/\r?\n/).map(line=>{
    const indent=line.match(/^[ \t]*/)![0].replace(/\t/g,'  ').length;
    const text=line.trim().replace(/^[-*•]\s+/,'');
    return {text,level:Math.min(3,Math.floor(indent/2)),bullet};
  }).filter(p=>p.text);
}
/** Indents or outdents the lines touched by a selection; returns the new text and selection. */
export function indentLines(text:string,start:number,end:number,by:1|-1){
  const lineStart=text.lastIndexOf('\n',start-1)+1;
  const lineEnd=(()=>{const i=text.indexOf('\n',Math.max(start,end-(end>start&&text[end-1]==='\n'?1:0)));return i<0?text.length:i})();
  const block=text.slice(lineStart,lineEnd).split('\n');
  let delta0=0,total=0;
  const changed=block.map((line,i)=>{
    if(by===1){if(line.match(/^ */)![0].length>=6)return line;if(i===0)delta0=2;total+=2;return '  '+line}
    const remove=Math.min(2,line.match(/^ */)![0].length);if(i===0)delta0=-remove;total-=remove;return line.slice(remove);
  });
  return {text:text.slice(0,lineStart)+changed.join('\n')+text.slice(lineEnd),start:Math.max(lineStart,start+delta0),end:Math.max(lineStart,end+total)};
}

// ---------- layout model ----------
export type Box={x:number;y:number;w:number;h:number};
export type Element=
  |({kind:'rect';fill:string}&Box)
  |({kind:'text';paras:Para[];size:number;bold:boolean;italic:boolean;color:string;font:string;align:'left'|'center'|'right';valign:'top'|'middle'|'bottom'}&Box)
  |({kind:'image';data:string;fit:ImageFit}&Box);
export type SlideModel={background:string;elements:Element[]};
const hex=(c:string)=>c.replace('#','').toUpperCase();

export function slideModel(slide:Slide,deck:Pick<Deck,'theme'|'accent'>):SlideModel{
  const t=theme(deck.theme),accent=hex(/^#[0-9a-f]{6}$/i.test(deck.accent)?deck.accent:t.accent);
  const els:Element[]=[];
  const text=(box:Box,content:string|Para[],size:number,o:Partial<Extract<Element,{kind:'text'}>>={})=>{
    const paras=typeof content==='string'?paragraphs(content,false).map(p=>({...p,level:0})):content;
    if(paras.length)els.push({kind:'text',...box,paras,size,bold:false,italic:false,color:t.text,font:t.bodyFont,align:'left',valign:'top',...o});
  };
  const heading=(title:string,box:Box={x:0.7,y:0.45,w:11.93,h:1.05})=>{
    text(box,title,32,{bold:true,color:t.title,font:t.headingFont,valign:'bottom'});
    els.push({kind:'rect',x:0.7,y:1.6,w:1.1,h:0.07,fill:accent});
  };
  const bodyBox={x:0.7,y:1.95,w:11.93,h:4.95};
  switch(slide.layout){
    case 'title':
      els.push({kind:'rect',x:0,y:SLIDE_H-0.28,w:SLIDE_W,h:0.28,fill:accent});
      text({x:1,y:1.9,w:11.33,h:1.9},slide.title,44,{bold:true,color:t.title,font:t.headingFont,align:'center',valign:'bottom'});
      els.push({kind:'rect',x:SLIDE_W/2-0.8,y:4.0,w:1.6,h:0.08,fill:accent});
      text({x:1,y:4.3,w:11.33,h:1.2},slide.subtitle,22,{color:t.muted,align:'center'});
      break;
    case 'bullets':
      heading(slide.title);
      text(bodyBox,paragraphs(slide.body,true),22);
      break;
    case 'image':{
      heading(slide.title);
      const paras=paragraphs(slide.body,true);
      if(paras.length){
        text({x:0.7,y:1.95,w:5.6,h:4.95},paras,20);
        if(slide.image)els.push({kind:'image',data:slide.image,fit:slide.imageFit,x:6.6,y:1.95,w:6.03,h:4.95});
      }else if(slide.image)els.push({kind:'image',data:slide.image,fit:slide.imageFit,...bodyBox});
      break;
    }
    case 'two-columns':
      heading(slide.title);
      text({x:0.7,y:1.95,w:5.75,h:4.95},paragraphs(slide.body,true),20);
      els.push({kind:'rect',x:SLIDE_W/2-0.01,y:2.05,w:0.02,h:4.6,fill:accent});
      text({x:6.88,y:1.95,w:5.75,h:4.95},paragraphs(slide.body2,true),20);
      break;
    case 'section':
      els.push({kind:'rect',x:0,y:0,w:SLIDE_W,h:SLIDE_H,fill:accent});
      text({x:0.9,y:2.2,w:11.5,h:1.6},slide.title,40,{bold:true,color:'FFFFFF',font:t.headingFont,valign:'bottom'});
      els.push({kind:'rect',x:0.9,y:3.95,w:1.4,h:0.08,fill:'FFFFFF'});
      text({x:0.9,y:4.2,w:11.5,h:1.2},slide.subtitle,22,{color:'FFFFFF'});
      break;
    case 'quote':
      text({x:1.1,y:0.6,w:2,h:1.6},'“',96,{bold:true,color:accent,font:'Georgia'});
      text({x:1.4,y:1.6,w:10.5,h:3.3},slide.body,30,{italic:true,color:t.title,font:t.headingFont,align:'center',valign:'middle'});
      if(slide.subtitle.trim())text({x:1.4,y:5.05,w:10.5,h:0.8},'— '+slide.subtitle.trim(),20,{color:t.muted,align:'center'});
      break;
    case 'image-only':
      if(slide.image)els.push({kind:'image',data:slide.image,fit:slide.imageFit,x:0,y:0,w:SLIDE_W,h:SLIDE_H});
      if(slide.title.trim()){
        els.push({kind:'rect',x:0,y:SLIDE_H-1.05,w:SLIDE_W,h:1.05,fill:'151D30'});
        text({x:0.6,y:SLIDE_H-1.0,w:12.1,h:0.95},slide.title,22,{color:'FFFFFF',valign:'middle'});
      }
      break;
  }
  return {background:slide.layout==='section'?accent:t.background,elements:els};
}

// ---------- PPTX ----------
type PptxSlide={background?:unknown;addText:(...a:never[])=>unknown;addShape:(...a:never[])=>unknown;addImage:(...a:never[])=>unknown;addNotes:(text:string)=>unknown};
type Pptx={layout:string;title:string;author:string;company:string;subject:string;addSlide:()=>PptxSlide;write:(o:{outputType:string})=>Promise<unknown>;ShapeType?:Record<string,string>;shapes?:Record<string,string>};
export type PptxConstructor=new()=>Pptx;

/** Builds the PPTX with pptxgenjs: real text boxes with bullets, images, shapes and speaker notes. */
export function buildPptx(Pptx:PptxConstructor,deck:Deck){
  const pptx=new Pptx();
  pptx.layout='LAYOUT_WIDE';
  pptx.title=deck.title||'Presentation';pptx.subject=deck.title||'Presentation';pptx.author='';pptx.company='';
  const rect=pptx.ShapeType?.rect??pptx.shapes?.RECTANGLE??'rect';
  for(const slide of deck.slides){
    const model=slideModel(slide,deck);
    const s=pptx.addSlide() as PptxSlide&{background:unknown};
    s.background={color:model.background};
    for(const el of model.elements){
      if(el.kind==='rect')(s.addShape as (t:string,o:object)=>void)(rect,{x:el.x,y:el.y,w:el.w,h:el.h,fill:{color:el.fill},line:{color:el.fill,width:0}});
      else if(el.kind==='image')(s.addImage as (o:object)=>void)({data:el.data,x:el.x,y:el.y,w:el.w,h:el.h,sizing:{type:el.fit,w:el.w,h:el.h}});
      else (s.addText as (t:object[],o:object)=>void)(el.paras.map(p=>({text:p.text,options:{breakLine:true,bullet:p.bullet?{indent:Math.round(el.size*0.9)}:false,indentLevel:p.level,paraSpaceAfter:p.bullet?6:0,
        fontSize:p.level?Math.max(12,el.size-2*p.level):el.size}})),
        {x:el.x,y:el.y,w:el.w,h:el.h,fontSize:el.size,bold:el.bold,italic:el.italic,color:el.color,fontFace:el.font,align:el.align,valign:el.valign,margin:6,fit:'shrink'});
    }
    if(slide.notes.trim())s.addNotes(slide.notes);
  }
  return pptx;
}

// ---------- JSON ----------
const IMAGE=/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/;
/** Reads a deck exported from this tool; throws an Error with a clear message otherwise. */
export function parseDeck(text:string):Deck{
  let data:unknown;
  try{data=JSON.parse(text)}catch{throw Error('This file is not valid JSON. Choose a presentation exported from this tool.')}
  if(!data||typeof data!=='object'||Array.isArray(data))throw Error('This JSON file does not contain a presentation.');
  const d=data as Record<string,unknown>;
  if(d.format!=='editgoo-presentation'||d.version!==1||!Array.isArray(d.slides))throw Error('This JSON file is not a presentation exported from the Editgoo Presentation Maker.');
  if(!d.slides.length)throw Error('The presentation has no slides.');
  if(d.slides.length>200)throw Error('The presentation has more than 200 slides.');
  const str=(v:unknown,what:string,max:number)=>{if(v===undefined||v===null)return '';if(typeof v!=='string'||v.length>max)throw Error(`${what} must be text of at most ${max} characters.`);return v};
  const slides=d.slides.map((raw,i):Slide=>{
    const s=(raw&&typeof raw==='object'?raw:{}) as Record<string,unknown>,at=`Slide ${i+1}`;
    if(!LAYOUTS.some(l=>l.id===s.layout))throw Error(`${at} has an unknown layout.`);
    if(s.image!==null&&s.image!==undefined&&(typeof s.image!=='string'||!IMAGE.test(s.image)))throw Error(`${at} has an image that is not a PNG or JPEG data URL.`);
    return {id:slideId(),layout:s.layout as LayoutId,title:str(s.title,at+' title',500),subtitle:str(s.subtitle,at+' subtitle',500),body:str(s.body,at+' text',5000),body2:str(s.body2,at+' text',5000),
      image:typeof s.image==='string'?s.image:null,imageFit:s.imageFit==='cover'?'cover':'contain',notes:str(s.notes,at+' notes',10000)};
  });
  return {version:1,title:str(d.title,'Title',200),theme:THEMES.some(t=>t.id===d.theme)?d.theme as ThemeId:'clean',
    accent:typeof d.accent==='string'&&/^#[0-9a-f]{6}$/i.test(d.accent)?d.accent:'#D52E43',slides};
}
export function deckToJson(deck:Deck,withImages=true){
  return JSON.stringify({format:'editgoo-presentation',...deck,slides:deck.slides.map(s=>withImages?s:{...s,image:null})});
}
export function deckFileName(deck:Deck,ext:string){
  const base=deck.title.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60).toLowerCase();
  return (base||'presentation')+'.'+ext;
}
