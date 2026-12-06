/**
 * Resume Builder: data model, JSON import checks, WinAnsi text handling and a page layout engine.
 * The same layout feeds the live SVG preview and the PDF (pdf-lib standard fonts, real selectable text), so the
 * preview shows exactly where lines wrap and pages break. No imports: pdf-lib is passed in by the caller.
 */
export type TemplateId='classic'|'modern'|'compact'|'executive'|'minimal'|'sidebar'|'bold';
/** 'sans', 'serif' and 'mono' are the standard PDF fonts (Helvetica, Times, Courier); the others are TTF files. */
export type FontId='sans'|'serif'|'mono'|'carlito'|'fira-sans'|'inter'|'lato'|'liberation-sans'|'montserrat'|'nunito'|'open-sans'|'poppins'|'pt-sans'|'raleway'|'roboto'|'source-sans-3'|'work-sans'
  |'caladea'|'crimson-text'|'eb-garamond'|'gelasio'|'libre-baskerville'|'lora'|'merriweather'|'playfair-display'|'pt-serif'|'source-serif-4';
export type PaperId='a4'|'letter';
export type SectionKind='summary'|'experience'|'education'|'skills'|'projects'|'certifications'|'languages'|'custom';
export type ResumeItem={id:string;title:string;subtitle:string;location:string;start:string;end:string;current:boolean;details:string};
export type ResumeSection={id:string;kind:SectionKind;heading:string;text:string;items:ResumeItem[]};
export type Personal={name:string;jobTitle:string;email:string;phone:string;location:string;links:string};
export type Resume={version:1;template:TemplateId;accent:string;font:FontId;paper:PaperId;personal:Personal;sections:ResumeSection[]};

export const TEMPLATES:{id:TemplateId;name:string;description:string}[]=[
  {id:'classic',name:'Classic',description:'Single column, centred header. The safest choice for applicant tracking systems.'},
  {id:'modern',name:'Modern',description:'Single column with a coloured header band.'},
  {id:'compact',name:'Compact',description:'Two columns: contact, skills and languages in a side column.'},
  {id:'executive',name:'Executive',description:'Name on the left, contact on the right, shaded section headings.'},
  {id:'minimal',name:'Minimal',description:'Large name, plenty of white space, coloured headings without lines.'},
  {id:'sidebar',name:'Right sidebar',description:'Two columns with contact, skills and languages on the right.'},
  {id:'bold',name:'Bold sidebar',description:'Full-height coloured side column with contact and skills in white.'}
];
/** The colours of the designs. All are dark enough for white text on the Modern band and the Bold sidebar. */
export const PALETTE:{name:string;hex:string}[]=[
  {name:'Navy',hex:'#1f3a5f'},{name:'Crimson',hex:'#c0263b'},{name:'Teal',hex:'#0f766e'},{name:'Violet',hex:'#6d28d9'},
  {name:'Bronze',hex:'#92400e'},{name:'Charcoal',hex:'#111827'},{name:'Emerald',hex:'#047857'},{name:'Royal blue',hex:'#1d4ed8'},
  {name:'Plum',hex:'#86198f'},{name:'Slate',hex:'#334155'},{name:'Forest',hex:'#166534'},{name:'Rose',hex:'#be123c'},
  {name:'Indigo',hex:'#3730a3'},{name:'Ocean',hex:'#0e7490'},{name:'Burgundy',hex:'#7f1d1d'},{name:'Olive',hex:'#4d5b23'}
];
export const ACCENTS=PALETTE.map(c=>c.hex);
const DESIGN_FONT:Record<TemplateId,FontId>={classic:'serif',modern:'sans',compact:'sans',executive:'serif',minimal:'sans',sidebar:'sans',bold:'sans'};
export type Design={id:string;name:string;template:TemplateId;accent:string;font:FontId};
/** Every layout in every colour: 7 × 16 = 112 designs. */
export const DESIGNS:Design[]=TEMPLATES.flatMap(t=>PALETTE.map(c=>({id:t.id+'-'+c.name.toLowerCase().replace(/\s+/g,'-'),name:t.name+' · '+c.name,template:t.id,accent:c.hex,font:DESIGN_FONT[t.id]})));
export const PAPERS:Record<PaperId,{name:string;width:number;height:number}>={a4:{name:'A4',width:595.28,height:841.89},letter:{name:'US Letter',width:612,height:792}};

export type FontGroup='Sans-serif'|'Serif'|'Monospace';
export type FontInfo={id:FontId;name:string;group:FontGroup;
  /** Regular, bold and italic TTF files served by this site (SIL Open Font Licence or Apache 2.0, see
   *  public/licenses). None for the standard PDF fonts. */
  files?:{regular:string;bold:string;italic:string}};
const ttf=(base:string,dir='/fonts/resume/')=>({regular:`${dir}${base}-Regular.ttf`,bold:`${dir}${base}-Bold.ttf`,italic:`${dir}${base}-Italic.ttf`});
/** Every font the resume can use, in the order of the font menu. */
export const FONTS:FontInfo[]=[
  {id:'carlito',name:'Carlito (like Calibri)',group:'Sans-serif',files:ttf('Carlito')},
  {id:'fira-sans',name:'Fira Sans',group:'Sans-serif',files:ttf('FiraSans')},
  {id:'sans',name:'Helvetica',group:'Sans-serif'},
  {id:'inter',name:'Inter',group:'Sans-serif',files:ttf('Inter')},
  {id:'lato',name:'Lato',group:'Sans-serif',files:ttf('Lato')},
  {id:'liberation-sans',name:'Liberation Sans (like Arial)',group:'Sans-serif',files:ttf('LiberationSans','/fonts/')},
  {id:'montserrat',name:'Montserrat',group:'Sans-serif',files:ttf('Montserrat')},
  {id:'nunito',name:'Nunito',group:'Sans-serif',files:ttf('Nunito')},
  {id:'open-sans',name:'Open Sans',group:'Sans-serif',files:ttf('OpenSans')},
  {id:'poppins',name:'Poppins',group:'Sans-serif',files:ttf('Poppins')},
  {id:'pt-sans',name:'PT Sans',group:'Sans-serif',files:ttf('PTSans')},
  {id:'raleway',name:'Raleway',group:'Sans-serif',files:ttf('Raleway')},
  {id:'roboto',name:'Roboto',group:'Sans-serif',files:ttf('Roboto')},
  {id:'source-sans-3',name:'Source Sans 3',group:'Sans-serif',files:ttf('SourceSans3')},
  {id:'work-sans',name:'Work Sans',group:'Sans-serif',files:ttf('WorkSans')},
  {id:'caladea',name:'Caladea (like Cambria)',group:'Serif',files:ttf('Caladea')},
  {id:'crimson-text',name:'Crimson Text',group:'Serif',files:ttf('CrimsonText')},
  {id:'eb-garamond',name:'EB Garamond',group:'Serif',files:ttf('EBGaramond')},
  {id:'gelasio',name:'Gelasio (like Georgia)',group:'Serif',files:ttf('Gelasio')},
  {id:'libre-baskerville',name:'Libre Baskerville',group:'Serif',files:ttf('LibreBaskerville')},
  {id:'lora',name:'Lora',group:'Serif',files:ttf('Lora')},
  {id:'merriweather',name:'Merriweather',group:'Serif',files:ttf('Merriweather')},
  {id:'playfair-display',name:'Playfair Display',group:'Serif',files:ttf('PlayfairDisplay')},
  {id:'pt-serif',name:'PT Serif',group:'Serif',files:ttf('PTSerif')},
  {id:'source-serif-4',name:'Source Serif 4',group:'Serif',files:ttf('SourceSerif4')},
  {id:'serif',name:'Times',group:'Serif'},
  {id:'mono',name:'Courier',group:'Monospace'}
];
export const fontInfo=(id:FontId)=>FONTS.find(f=>f.id===id)??FONTS.find(f=>f.id==='sans')!;
/** CSS font-family for the preview: system look-alikes of the standard fonts, or the font loaded from its files
 *  under its own name (so a different installed copy of the same font is never used). */
export function fontFamilyCss(id:FontId){
  if(id==='sans')return 'Helvetica, Arial, sans-serif';
  if(id==='serif')return "'Times New Roman', Times, serif";
  if(id==='mono')return "'Courier New', Courier, monospace";
  return `'${fontFaceName(id)}', ${fontInfo(id).group==='Serif'?'serif':'sans-serif'}`;
}
export const fontFaceName=(id:FontId)=>'Editgoo Resume '+id;

type Fields={title?:string;subtitle?:string;location?:boolean;dates?:'range'|'single';details?:string;detailsMode?:'bullets'|'comma'|'text'};
export const KIND_FIELDS:Record<SectionKind,{label:string;heading:string;fields:Fields;add:string}>={
  summary:{label:'Summary',heading:'Profile',fields:{},add:''},
  experience:{label:'Experience',heading:'Experience',add:'Add job',fields:{title:'Job title',subtitle:'Employer',location:true,dates:'range',details:'Achievements and duties (one per line)',detailsMode:'bullets'}},
  education:{label:'Education',heading:'Education',add:'Add qualification',fields:{title:'Qualification',subtitle:'School, college or university',location:true,dates:'range',details:'Details (one per line, optional)',detailsMode:'bullets'}},
  skills:{label:'Skills',heading:'Skills',add:'Add skill group',fields:{title:'Group name (optional)',details:'Skills, separated by commas',detailsMode:'comma'}},
  projects:{label:'Projects',heading:'Projects',add:'Add project',fields:{title:'Project name',subtitle:'Your role, link or tools',dates:'range',details:'What you did (one per line)',detailsMode:'bullets'}},
  certifications:{label:'Certifications',heading:'Certifications',add:'Add certification',fields:{title:'Certification',subtitle:'Issued by',dates:'single'}},
  languages:{label:'Languages',heading:'Languages',add:'Add language',fields:{title:'Language',subtitle:'Level, e.g. Native or C1'}},
  custom:{label:'Custom section',heading:'Additional information',add:'Add entry',fields:{title:'Title',subtitle:'Subtitle',location:true,dates:'range',details:'Details (one per line)',detailsMode:'bullets'}}
};
export const SECTION_KINDS=Object.keys(KIND_FIELDS) as SectionKind[];

let counter=0;
export function uid(){counter=(counter+1)%1e6;return Date.now().toString(36)+counter.toString(36)+Math.random().toString(36).slice(2,6)}
export function emptyItem():ResumeItem{return {id:uid(),title:'',subtitle:'',location:'',start:'',end:'',current:false,details:''}}
export function newSection(kind:SectionKind):ResumeSection{return {id:uid(),kind,heading:KIND_FIELDS[kind].heading,text:'',items:kind==='summary'?[]:[emptyItem()]}}

export function sampleResume():Resume{
  const item=(p:Partial<ResumeItem>):ResumeItem=>({...emptyItem(),...p});
  return {version:1,template:'classic',accent:ACCENTS[0],font:'sans',paper:'a4',
    personal:{name:'Alex Morgan',jobTitle:'Product Designer',email:'alex.morgan@example.com',phone:'+44 20 7946 0000',location:'Manchester, UK',links:'linkedin.com/in/alexmorgan\nalexmorgan.design'},
    sections:[
      {id:uid(),kind:'summary',heading:'Profile',text:'Product designer with six years of experience turning research into simple, accessible interfaces for web and mobile products. Comfortable leading projects from discovery to launch.',items:[]},
      {id:uid(),kind:'experience',heading:'Experience',text:'',items:[
        item({title:'Senior Product Designer',subtitle:'Northwind Software',location:'Manchester',start:'Mar 2022',current:true,details:'Led the redesign of the onboarding flow, raising week-one activation from 41% to 58%.\nBuilt and documented a component library used by four product teams.\nMentored two junior designers.'}),
        item({title:'Product Designer',subtitle:'Brightline Studio',location:'Leeds',start:'Jun 2019',end:'Feb 2022',details:'Designed booking and payment journeys for retail and travel clients.\nRan usability tests with more than 120 participants.'})]},
      {id:uid(),kind:'education',heading:'Education',text:'',items:[item({title:'BA (Hons) Graphic Design',subtitle:'University of Leeds',location:'Leeds',start:'2015',end:'2018',details:'First-class honours.'})]},
      {id:uid(),kind:'skills',heading:'Skills',text:'',items:[item({title:'Design',details:'User research, Interaction design, Prototyping, Design systems'}),item({title:'Tools',details:'Figma, HTML and CSS, Miro'})]},
      {id:uid(),kind:'languages',heading:'Languages',text:'',items:[item({title:'English',subtitle:'Native'}),item({title:'Spanish',subtitle:'B2'})]}
    ]};
}
/** A fuller example for the design gallery, so every design is shown as a filled, realistic one-page resume. */
export function galleryResume(design:Pick<Resume,'template'|'accent'|'font'>,paper:PaperId='a4'):Resume{
  const item=(p:Partial<ResumeItem>):ResumeItem=>({...emptyItem(),...p});
  const base=sampleResume();
  const [summary,experience,education,skills,languages]=base.sections;
  experience.items.push(item({title:'Junior UX Designer',subtitle:'Pixel & Co',location:'Leeds',start:'Aug 2018',end:'May 2019',details:'Produced wireframes and prototypes for twelve client websites.\nTurned interview findings into clear design changes.'}));
  skills.items.push(item({title:'Methods',details:'Usability testing, Journey mapping, Accessibility (WCAG 2.2), A/B testing'}));
  return {...base,template:design.template,accent:design.accent,font:design.font,paper,sections:[summary,experience,
    {id:uid(),kind:'projects',heading:'Projects',text:'',items:[
      item({title:'Open design kit',subtitle:'Figma, Storybook',start:'2023',end:'2024',details:'Published a free component kit now used by more than 3,000 designers.'}),
      item({title:'Accessible checkout',subtitle:'Research, Prototyping',start:'2021',end:'2022',details:'Cut checkout errors by 30% for screen reader and keyboard users.\nShared the patterns in a public case study.'})]},
    education,skills,
    {id:uid(),kind:'certifications',heading:'Certifications',text:'',items:[item({title:'Google UX Design Certificate',subtitle:'Google',end:'2021'}),item({title:'Certified Usability Analyst',subtitle:'Human Factors International',end:'2020'})]},
    languages,
    {id:uid(),kind:'custom',heading:'Awards',text:'',items:[item({title:'Design Award, Digital Product of the Year',subtitle:'UK Digital Awards',end:'2023',details:'Shortlisted for the redesigned onboarding flow.'})]}]};
}
export function blankResume():Resume{
  return {version:1,template:'classic',accent:ACCENTS[0],font:'sans',paper:'a4',personal:{name:'',jobTitle:'',email:'',phone:'',location:'',links:''},
    sections:(['summary','experience','education','skills'] as SectionKind[]).map(newSection)};
}

// ---------- validation and JSON ----------
export const EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export function validateResume(resume:Resume){
  const errors:{field:string;message:string}[]=[];
  if(!resume.personal.name.trim())errors.push({field:'name',message:'Enter your name. It is the title of your resume.'});
  const email=resume.personal.email.trim();
  if(email&&!EMAIL.test(email))errors.push({field:'email',message:'Check the email address, for example name@example.com.'});
  return errors;
}
const LIMIT=5000;
function str(value:unknown,path:string,max=LIMIT){
  if(value===undefined||value===null)return '';
  if(typeof value!=='string')throw Error(`${path} must be text.`);
  if(value.length>max)throw Error(`${path} is longer than ${max} characters.`);
  return value;
}
/** Parses an exported resume JSON file; throws an Error with a clear message when it is not one. */
export function parseResume(text:string):Resume{
  let data:unknown;
  try{data=JSON.parse(text)}catch{throw Error('This file is not valid JSON. Choose a resume file exported from this tool.')}
  if(!data||typeof data!=='object'||Array.isArray(data))throw Error('This JSON file does not contain a resume.');
  const d=data as Record<string,unknown>;
  if(d.version!==1||!d.personal||!Array.isArray(d.sections))throw Error('This JSON file is not a resume exported from the Editgoo Resume Builder (version 1).');
  const p=d.personal as Record<string,unknown>;
  if(d.sections.length>30)throw Error('The resume has too many sections (the limit is 30).');
  const template=TEMPLATES.some(t=>t.id===d.template)?d.template as TemplateId:'classic';
  const accent=typeof d.accent==='string'&&/^#[0-9a-f]{6}$/i.test(d.accent)?d.accent:ACCENTS[0];
  const sections=d.sections.map((raw,index)=>{
    if(!raw||typeof raw!=='object')throw Error(`Section ${index+1} is not valid.`);
    const s=raw as Record<string,unknown>;
    if(!SECTION_KINDS.includes(s.kind as SectionKind))throw Error(`Section ${index+1} has an unknown type.`);
    const items=Array.isArray(s.items)?s.items:[];
    if(items.length>60)throw Error(`Section ${index+1} has too many entries (the limit is 60).`);
    return {id:uid(),kind:s.kind as SectionKind,heading:str(s.heading,`Section ${index+1} heading`,120)||KIND_FIELDS[s.kind as SectionKind].heading,text:str(s.text,`Section ${index+1} text`),
      items:items.map((rawItem,j)=>{
        if(!rawItem||typeof rawItem!=='object')throw Error(`Entry ${j+1} in section ${index+1} is not valid.`);
        const it=rawItem as Record<string,unknown>,at=`Entry ${j+1} in section ${index+1}`;
        return {id:uid(),title:str(it.title,at),subtitle:str(it.subtitle,at),location:str(it.location,at),start:str(it.start,at,60),end:str(it.end,at,60),current:it.current===true,details:str(it.details,at)};
      })};
  });
  return {version:1,template,accent,font:FONTS.some(f=>f.id===d.font)?d.font as FontId:'sans',paper:d.paper==='letter'?'letter':'a4',
    personal:{name:str(p.name,'Name',200),jobTitle:str(p.jobTitle,'Job title',200),email:str(p.email,'Email',200),phone:str(p.phone,'Phone',100),location:str(p.location,'Location',200),links:str(p.links,'Links',2000)},
    sections};
}

// ---------- WinAnsi (the character set of the standard PDF fonts) ----------
const WIN_EXTRA='€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
const FALLBACK:Record<string,string>={'ł':'l','Ł':'L','đ':'d','Đ':'D','ı':'i','ħ':'h','Ħ':'H','‐':'-','‑':'-','‒':'-','−':'-','′':"'",'″':'"',' ':' ',' ':' ',' ':' ',' ':' ',' ':' ','​':'','‍':'','﻿':'','→':'->','←':'<-','✓':'-','✔':'-','★':'*','●':'•','▪':'•','◦':'-'};
export function isWinAnsi(ch:string){
  const c=ch.codePointAt(0)!;
  return (c>=0x20&&c<=0x7e)||(c>=0xa0&&c<=0xff)||WIN_EXTRA.includes(ch);
}
/** Text the standard fonts can draw: accents outside WinAnsi are dropped (ő → o), others become ?. */
export function toWinAnsi(text:string,missing?:Set<string>){
  let out='';
  for(const ch of text.replace(/\t/g,' ')){
    if(isWinAnsi(ch)){out+=ch;continue}
    if(ch in FALLBACK){out+=FALLBACK[ch];continue}
    const base=ch.normalize('NFD').replace(/[̀-ͯ]/g,'');
    if(base&&[...base].every(isWinAnsi)){out+=base;continue}
    if(/[\r\n]/.test(ch)){out+=' ';continue}
    missing?.add(ch);out+='?';
  }
  return out;
}
// Stand-ins for the few WinAnsi characters some TTF fonts lack.
const GLYPH_FALLBACK:Record<string,string>={'­':'','ƒ':'f','µ':'μ','¹':'1','²':'2','³':'3','•':'·','…':'...','€':'EUR','™':'TM','–':'-','—':'-','‘':"'",'’':"'",'“':'"','”':'"'};
/** Text a font can draw: WinAnsi first, then (for a TTF font, given `has`) any character the font lacks is replaced
 *  by a stand-in or by ? (reported in `missing`). */
export function fitText(text:string,missing?:Set<string>,has?:(ch:string)=>boolean){
  const win=toWinAnsi(text,missing);
  if(!has)return win;
  let out='';
  for(const ch of win){
    if(ch===' '||has(ch)){out+=ch;continue}
    const alt=GLYPH_FALLBACK[ch];
    if(alt!==undefined&&[...alt].every(c=>has(c))){out+=alt;continue}
    missing?.add(ch);out+='?';
  }
  return out;
}

// ---------- layout ----------
export type FontKey='regular'|'bold'|'italic';
export type Measure=(text:string,size:number,font:FontKey)=>number;
export type RGB=[number,number,number];
export type Op=
  |{t:'text';x:number;y:number;text:string;size:number;font:FontKey;color:RGB}
  |{t:'line';x1:number;y1:number;x2:number;y2:number;width:number;color:RGB}
  |{t:'rect';x:number;y:number;w:number;h:number;color:RGB};
export type LaidPage={ops:Op[]};
export type Layout={width:number;height:number;pages:LaidPage[];missing:string[];font:FontId};
type Line={height:number;before:number;ops:Op[];keep?:boolean};

export function hexToRgb(hex:string):RGB{const v=parseInt(/^#[0-9a-f]{6}$/i.test(hex)?hex.slice(1):'1f3a5f',16);return [(v>>16&255)/255,(v>>8&255)/255,(v&255)/255]}
const INK:RGB=[0.08,0.11,0.19],MUTED:RGB=[0.36,0.39,0.46],RULE:RGB=[0.85,0.86,0.9],WHITE:RGB=[1,1,1],TINT:RGB=[0.965,0.969,0.98];
/** The colour mixed with white: amount 0 is white, 1 is the colour. */
const mix=(c:RGB,amount:number):RGB=>[1-(1-c[0])*amount,1-(1-c[1])*amount,1-(1-c[2])*amount];
/** Side-column text on the Bold sidebar: white, muted text slightly dimmer. */
function onAccent(lines:Line[]){
  const soft:RGB=[0.88,0.9,0.95];
  for(const line of lines)line.ops=line.ops.map(op=>op.t==='text'?{...op,color:op.color===MUTED?soft:WHITE}:op.t==='line'?{...op,color:soft}:{...op,color:WHITE});
  return lines;
}

/** Splits text into lines no wider than `width`; very long words are broken. */
export function wrapText(text:string,size:number,width:number,font:FontKey,measure:Measure){
  const out:string[]=[];
  for(const paragraph of text.split(/\r?\n/)){
    let current='';
    for(const word of paragraph.split(/\s+/).filter(Boolean)){
      const next=current?current+' '+word:word;
      if(measure(next,size,font)<=width){current=next;continue}
      if(current)out.push(current);
      let piece=word;
      while(measure(piece,size,font)>width&&piece.length>1){
        let n=piece.length;
        while(n>1&&measure(piece.slice(0,n),size,font)>width)n--;
        out.push(piece.slice(0,n));piece=piece.slice(n);
      }
      current=piece;
    }
    if(current)out.push(current);
  }
  return out;
}

export function dateRange(item:ResumeItem,mode:'range'|'single'|undefined){
  if(!mode)return '';
  if(mode==='single')return (item.end||item.start).trim();
  const start=item.start.trim(),end=item.current?'Present':item.end.trim();
  return start&&end?`${start} – ${end}`:start||end;
}

type Ctx={measure:Measure;missing:Set<string>;accent:RGB;size:number;template:TemplateId;text:(raw:string)=>string};

function textLine(ctx:Ctx,text:string,x:number,size:number,font:FontKey,color:RGB,before=0,lead=1.35):Line{
  return {height:size*lead,before,ops:[{t:'text',x,y:size*1.02,text,size,font,color}]};
}
function paragraph(ctx:Ctx,raw:string,x:number,width:number,size:number,font:FontKey,color:RGB,before=0):Line[]{
  const text=ctx.text(raw);
  return wrapText(text,size,width,font,ctx.measure).map((line,i)=>textLine(ctx,line,x,size,font,color,i===0?before:0));
}
function bullets(ctx:Ctx,raw:string,x:number,width:number):Line[]{
  const lines:Line[]=[];
  for(const entry of raw.split(/\r?\n/).map(l=>l.replace(/^\s*[-•*–]\s*/,'').trim()).filter(Boolean)){
    const wrapped=wrapText(ctx.text(entry),ctx.size,width-11,'regular',ctx.measure);
    wrapped.forEach((text,i)=>{
      const line=textLine(ctx,text,x+11,ctx.size,'regular',INK,i===0?2:0);
      if(i===0)line.ops.push({t:'text',x:x+1,y:ctx.size*1.02,text:'•',size:ctx.size,font:'regular',color:ctx.accent});
      // The lines of one bullet stay on one page, so a page never starts with the end of a sentence.
      if(i<wrapped.length-1)line.keep=true;
      lines.push(line);
    });
  }
  return lines;
}
/** Left text with right-aligned text on the same line when both fit, otherwise on separate lines. */
function split(ctx:Ctx,left:string,right:string,x:number,width:number,size:number,font:FontKey,color:RGB,rightColor:RGB,before:number):Line[]{
  const l=ctx.text(left),r=ctx.text(right);
  const rw=r?ctx.measure(r,size-1,'regular'):0;
  const leftLines=l?wrapText(l,size,r?width-rw-12:width,font,ctx.measure):[];
  if(!leftLines.length&&!r)return [];
  if(!leftLines.length)return [{height:size*1.35,before,ops:[{t:'text',x:x+width-rw,y:size*1.02,text:r,size:size-1,font:'regular',color:rightColor}]}];
  const lines=leftLines.map((text,i)=>textLine(ctx,text,x,size,font,color,i===0?before:0));
  if(r)lines[0].ops.push({t:'text',x:x+width-rw,y:size*1.02,text:r,size:size-1,font:'regular',color:rightColor});
  return lines;
}
function heading(ctx:Ctx,text:string,x:number,width:number):Line[]{
  const label=ctx.text(text.toUpperCase());
  const size=ctx.size+1.5,t=ctx.template;
  if(t==='executive'){
    // A shaded band behind the heading.
    return [{height:size*2,before:14,keep:true,ops:[{t:'rect',x,y:0,w:width,h:size*1.6,color:mix(ctx.accent,0.12)},{t:'text',x:x+6,y:size*1.17,text:label,size,font:'bold',color:ctx.accent}]}];
  }
  if(t==='minimal')return [{height:size*1.6,before:16,keep:true,ops:[{t:'text',x,y:size*1.05,text:label,size:size-0.5,font:'bold',color:ctx.accent}]}];
  const ops:Op[]=[{t:'text',x:t==='modern'?x+8:x,y:size*1.05,text:label,size,font:'bold',color:t==='classic'?INK:ctx.accent}];
  if(t==='modern')ops.push({t:'rect',x,y:1,w:3,h:size*1.15,color:ctx.accent});
  else ops.push({t:'line',x1:x,y1:size*1.45,x2:x+width,y2:size*1.45,width:t==='classic'||t==='bold'?0.8:0.6,color:t==='classic'||t==='bold'?ctx.accent:RULE});
  return [{height:size*1.75,before:14,ops,keep:true}];
}
function sectionLines(ctx:Ctx,section:ResumeSection,x:number,width:number,narrow:boolean):Line[]{
  const cfg=KIND_FIELDS[section.kind];
  const body:Line[]=[];
  if(section.kind==='summary'){
    if(!section.text.trim())return [];
    body.push(...paragraph(ctx,section.text,x,width,ctx.size,'regular',INK,2));
  }else for(const item of section.items){
    const f=cfg.fields;
    const dates=dateRange(item,f.dates);
    const entry:Line[]=[];
    if(section.kind==='skills'){
      const skills=item.details.split(/[,\n]/).map(s=>s.trim()).filter(Boolean);
      if(!skills.length&&!item.title.trim())continue;
      if(narrow){
        if(item.title.trim())entry.push(...paragraph(ctx,item.title,x,width,ctx.size,'bold',INK,4));
        entry.push(...paragraph(ctx,skills.join(', '),x,width,ctx.size,'regular',INK,item.title.trim()?0:4));
      }else entry.push(...paragraph(ctx,(item.title.trim()?item.title.trim()+': ':'')+skills.join(', '),x,width,ctx.size,'regular',INK,4));
      if(!narrow&&item.title.trim()&&entry[0]){
        // Bold group label at the start of the first line.
        const op=entry[0].ops[0];
        if(op.t==='text'){
          const label=ctx.text(item.title.trim()+':');
          if(op.text.startsWith(label)){
            const rest=op.text.slice(label.length);
            entry[0].ops=[{...op,text:label,font:'bold'},{...op,x:op.x+ctx.measure(label,op.size,'bold'),text:rest}];
          }
        }
      }
    }else if(section.kind==='languages'){
      if(!item.title.trim()&&!item.subtitle.trim())continue;
      entry.push(...split(ctx,item.title,narrow?'':item.subtitle,x,width,ctx.size,'bold',INK,MUTED,4));
      if(narrow&&item.subtitle.trim())entry.push(...paragraph(ctx,item.subtitle,x,width,ctx.size-0.5,'regular',MUTED));
    }else if(section.kind==='certifications'){
      if(!item.title.trim()&&!item.subtitle.trim())continue;
      entry.push(...split(ctx,item.title,narrow?'':dates,x,width,ctx.size,'bold',INK,MUTED,5));
      const sub=[item.subtitle.trim(),narrow?dates:''].filter(Boolean).join(' · ');
      if(sub)entry.push(...paragraph(ctx,sub,x,width,ctx.size-0.5,'italic',MUTED));
    }else{
      if(!item.title.trim()&&!item.subtitle.trim()&&!item.details.trim())continue;
      entry.push(...split(ctx,item.title,dates,x,width,ctx.size+0.5,'bold',INK,MUTED,7));
      if(item.subtitle.trim()||(f.location&&item.location.trim()))entry.push(...split(ctx,item.subtitle,f.location?item.location:'',x,width,ctx.size,'italic',MUTED,MUTED,0));
      if(item.details.trim())entry.push(...bullets(ctx,item.details,x,width));
    }
    // Keep an entry's heading lines together with its first detail line.
    const headLines=section.kind==='skills'||section.kind==='languages'||section.kind==='certifications'?entry.length-1:Math.min(entry.length-1,item.details.trim()?entry.findIndex(l=>l.ops.some(o=>o.t==='text'&&o.text==='•')):entry.length-1);
    for(let i=0;i<Math.max(0,headLines);i++)entry[i].keep=true;
    body.push(...entry);
  }
  if(!body.length)return [];
  return [...heading(ctx,section.heading||cfg.heading,x,width),...body];
}

/** Places lines into a column between top and bottom, breaking pages where needed. Returns ops per page. */
function flow(lines:Line[],top:(page:number)=>number,bottom:number):Op[][]{
  const pages:Op[][]=[[]];
  let page=0,y=top(0),atTop=true;
  const fits=(start:number,from:number,first:boolean)=>{
    let h=0,i=start;
    for(;i<lines.length;i++){h+=(first&&i===start?0:lines[i].before)+lines[i].height;if(!lines[i].keep)break}
    return from+h<=bottom;
  };
  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    if(!atTop&&!fits(i,y,false)){
      // Break unless the kept group would not fit on an empty page either.
      const fresh=top(page+1);
      if(fits(i,fresh,true)||y+line.before+line.height>bottom){page++;pages[page]=pages[page]??[];y=fresh;atTop=true}
    }
    if(!atTop)y+=line.before;
    for(const op of line.ops){
      if(op.t==='text')pages[page].push({...op,y:op.y+y});
      else if(op.t==='line')pages[page].push({...op,y1:op.y1+y,y2:op.y2+y});
      else pages[page].push({...op,y:op.y+y});
    }
    y+=line.height;atTop=false;
  }
  return pages;
}

/** Lays out the resume. `has` (for a TTF font) says which characters the font can draw. */
export function layoutResume(resume:Resume,measure:Measure,has?:(ch:string)=>boolean):Layout{
  const paper=PAPERS[resume.paper];
  const W=paper.width,H=paper.height;
  const missing=new Set<string>();
  const accent=hexToRgb(resume.accent);
  const template=resume.template;
  const columns=template==='compact'||template==='sidebar'||template==='bold';
  const fit=(raw:string)=>fitText(raw,missing,has);
  const ctx:Ctx={measure,missing,accent,size:columns?9.5:10,template,text:fit};
  const M=columns?36:template==='minimal'?50:46;
  const p=resume.personal;
  const contact=[p.email,p.phone,p.location,...p.links.split(/\r?\n/)].map(s=>s.trim()).filter(Boolean);
  // Column geometry. Side: contact, skills, languages, certifications. Bold: a full-height coloured side column.
  const gap=20;
  let sideX=0,sideW=0,mainX=M,mainW=W-2*M,inset=8;
  if(template==='bold'){sideW=Math.round(W*0.32);sideX=0;inset=22;mainX=sideW+26;mainW=W-M-mainX}
  else if(columns){sideW=Math.round((W-2*M-gap)*0.31);mainW=W-2*M-gap-sideW;if(template==='compact'){sideX=M;mainX=M+sideW+gap}else{mainX=M;sideX=W-M-sideW}}
  const header:Op[]=[];
  let y=M;
  const name=fit(p.name.trim()||'Your Name'),title=fit(p.jobTitle.trim());
  if(template==='classic'){
    const size=22;
    for(const line of wrapText(name,size,W-2*M,'bold',measure)){y+=size;header.push({t:'text',x:(W-measure(line,size,'bold'))/2,y,text:line,size,font:'bold',color:INK});y+=4}
    if(title){y+=13;header.push({t:'text',x:(W-measure(title,12,'regular'))/2,y,text:title,size:12,font:'regular',color:accent});y+=2}
    const text=fit(contact.join('  ·  '));
    for(const line of wrapText(text,9,W-2*M,'regular',measure)){y+=13;header.push({t:'text',x:(W-measure(line,9,'regular'))/2,y,text:line,size:9,font:'regular',color:MUTED})}
    y+=10;header.push({t:'line',x1:M,y1:y,x2:W-M,y2:y,width:1.2,color:accent});y+=4;
  }else if(template==='modern'){
    const size=24,lines=wrapText(name,size,W-2*M,'bold',measure),info=wrapText(fit(contact.join('   |   ')),9,W-2*M,'regular',measure);
    const band=M*0.7+lines.length*(size+4)+(title?18:0)+info.length*13+22;
    header.push({t:'rect',x:0,y:0,w:W,h:band,color:accent});
    y=M*0.7;
    for(const line of lines){y+=size;header.push({t:'text',x:M,y,text:line,size,font:'bold',color:WHITE});y+=4}
    if(title){y+=15;header.push({t:'text',x:M,y,text:title,size:12,font:'regular',color:WHITE});y+=3}
    for(const line of info){y+=13;header.push({t:'text',x:M,y,text:line,size:9,font:'regular',color:WHITE})}
    y=band+6;
  }else if(template==='executive'){
    // Name and title on the left, one contact detail per line on the right.
    const rightW=Math.min(200,(W-2*M)*0.4),leftW=W-2*M-rightW-16,size=22;
    for(const line of wrapText(name,size,leftW,'bold',measure)){y+=size;header.push({t:'text',x:M,y,text:line,size,font:'bold',color:INK});y+=3}
    if(title){y+=14;header.push({t:'text',x:M,y,text:title,size:12,font:'regular',color:accent})}
    let ry=M+4;
    for(const c of contact)for(const line of wrapText(fit(c),9,rightW,'regular',measure)){ry+=12.5;header.push({t:'text',x:W-M-measure(line,9,'regular'),y:ry,text:line,size:9,font:'regular',color:MUTED})}
    y=Math.max(y,ry)+12;header.push({t:'rect',x:M,y,w:W-2*M,h:1.6,color:accent});y+=6;
  }else if(template==='minimal'){
    const size=28;
    for(const line of wrapText(name,size,W-2*M,'bold',measure)){y+=size;header.push({t:'text',x:M,y,text:line,size,font:'bold',color:INK});y+=4}
    if(title){y+=14;header.push({t:'text',x:M,y,text:title,size:12,font:'regular',color:MUTED})}
    for(const line of wrapText(fit(contact.join('   /   ')),9,W-2*M,'regular',measure)){y+=14;header.push({t:'text',x:M,y,text:line,size:9,font:'regular',color:MUTED})}
    y+=16;header.push({t:'line',x1:M,y1:y,x2:W-M,y2:y,width:0.6,color:RULE});y+=2;
  }else if(template==='bold'){
    // Name and title at the top of the main column; contact goes in the coloured side column.
    const size=24;
    for(const line of wrapText(name,size,mainW,'bold',measure)){y+=size;header.push({t:'text',x:mainX,y,text:line,size,font:'bold',color:INK});y+=4}
    if(title){y+=15;header.push({t:'text',x:mainX,y,text:title,size:12,font:'regular',color:accent})}
    y+=12;header.push({t:'rect',x:mainX,y,w:40,h:3,color:accent});y+=6;
  }else{
    const size=21;
    for(const line of wrapText(name,size,W-2*M,'bold',measure)){y+=size;header.push({t:'text',x:M,y,text:line,size,font:'bold',color:INK});y+=3}
    if(title){y+=14;header.push({t:'text',x:M,y,text:title,size:11.5,font:'regular',color:accent})}
    y+=12;header.push({t:'rect',x:M,y,w:W-2*M,h:2.5,color:accent});y+=8;
  }
  const headerBottom=y;
  const bottom=H-M;
  let pages:Op[][];
  if(columns){
    const sideKinds:SectionKind[]=['skills','languages','certifications'];
    const sx=sideX+inset,sw=sideW-2*inset;
    const sideLines:Line[]=[];
    if(contact.length){
      sideLines.push(...heading(ctx,'Contact',sx,sw));
      for(const c of contact)sideLines.push(...paragraph(ctx,c,sx,sw,ctx.size-0.5,'regular',INK,3));
    }
    for(const s of resume.sections.filter(s=>sideKinds.includes(s.kind)))sideLines.push(...sectionLines(ctx,s,sx,sw,true));
    if(template==='bold')onAccent(sideLines);
    const mainLines:Line[]=resume.sections.filter(s=>!sideKinds.includes(s.kind)).flatMap(s=>sectionLines(ctx,s,mainX,mainW,false));
    if(sideLines[0])sideLines[0].before=0;
    if(mainLines[0])mainLines[0].before=0;
    const mainTop=(page:number)=>page===0?headerBottom+8:M;
    const sideTop=template==='bold'?(page:number)=>page===0?M+4:M:mainTop;
    const side=flow(sideLines,sideTop,bottom),main=flow(mainLines,mainTop,bottom);
    pages=Array.from({length:Math.max(side.length,main.length)},(_,i)=>[...(side[i]??[]),...(main[i]??[])]);
  }else{
    const lines=resume.sections.flatMap(s=>sectionLines(ctx,s,M,W-2*M,false));
    if(lines[0])lines[0].before=4;
    pages=flow(lines,page=>page===0?headerBottom:M,bottom);
  }
  const out:LaidPage[]=pages.map((ops,i)=>{
    const decorations:Op[]=[];
    if(template==='bold')decorations.push({t:'rect',x:0,y:0,w:sideW,h:H,color:accent});
    else if(columns)decorations.push({t:'rect',x:sideX,y:i===0?headerBottom:M-14,w:sideW,h:(i===0?H-M-headerBottom:H-2*M+14)+14,color:TINT});
    return {ops:[...decorations,...(i===0?header:[]),...ops]};
  });
  return {width:W,height:H,pages:out,missing:[...missing],font:resume.font};
}

// ---------- PDF ----------
type PdfLib=typeof import('pdf-lib');
/** The bytes of a TTF font (regular, bold, italic) and the fontkit module that embeds them. */
export type FontFiles={regular:Uint8Array;bold:Uint8Array;italic:Uint8Array};
export type CustomFont={fontkit:unknown;files:FontFiles};
/** The resume's fonts in a new PDF document, how wide text is in them and (for a TTF font) which characters they
 *  have. The standard fonts need nothing else; a TTF font needs its files and fontkit. */
export async function resumeFonts(lib:PdfLib,font:FontId,custom?:CustomFont){
  const doc=await lib.PDFDocument.create();
  const info=fontInfo(font);
  let regular,bold,italic,has:((ch:string)=>boolean)|undefined;
  if(info.files){
    if(!custom)throw Error(`The ${info.name} font files are needed.`);
    doc.registerFontkit(custom.fontkit as Parameters<typeof doc.registerFontkit>[0]);
    // Subsets: only the letters used go into the PDF, which keeps it small.
    [regular,bold,italic]=await Promise.all([custom.files.regular,custom.files.bold,custom.files.italic].map(bytes=>doc.embedFont(bytes,{subset:true})));
    const sets=[regular,bold,italic].map(f=>new Set(f.getCharacterSet()));
    has=ch=>{const cp=ch.codePointAt(0)!;return sets.every(set=>set.has(cp))};
  }else{
    const S=lib.StandardFonts;
    const names=font==='serif'?[S.TimesRoman,S.TimesRomanBold,S.TimesRomanItalic]:font==='mono'?[S.Courier,S.CourierBold,S.CourierOblique]:[S.Helvetica,S.HelveticaBold,S.HelveticaOblique];
    [regular,bold,italic]=await Promise.all(names.map(n=>doc.embedFont(n)));
  }
  const fonts={regular,bold,italic};
  const measure:Measure=(text,size,key)=>fonts[key].widthOfTextAtSize(text,size);
  return {doc,fonts,measure,has};
}
/** The standard PDF fonts (Helvetica, Times or Courier). */
export const standardFonts=(lib:PdfLib,font:FontId)=>resumeFonts(lib,fontInfo(font).files?'sans':font);

/** Builds the PDF with real text: the standard fonts, or the TTF font embedded as a subset (pass its files).
 *  Returns the bytes and the layout that was drawn. */
export async function buildResumePdf(lib:PdfLib,resume:Resume,custom?:CustomFont){
  const {doc,fonts,measure,has}=await resumeFonts(lib,resume.font,custom);
  const layout=layoutResume(resume,measure,has);
  // Document properties are stored as Unicode, so the name keeps characters the page fonts cannot draw.
  const name=resume.personal.name.trim()||'Resume';
  doc.setTitle(name+' - Resume');doc.setAuthor(name);doc.setCreator('Editgoo Resume Builder');doc.setProducer('Editgoo');doc.setSubject('Resume');
  const color=(c:RGB)=>lib.rgb(c[0],c[1],c[2]);
  for(const laid of layout.pages){
    const page=doc.addPage([layout.width,layout.height]);
    for(const op of laid.ops){
      if(op.t==='text')page.drawText(op.text,{x:op.x,y:layout.height-op.y,size:op.size,font:fonts[op.font],color:color(op.color)});
      else if(op.t==='line')page.drawLine({start:{x:op.x1,y:layout.height-op.y1},end:{x:op.x2,y:layout.height-op.y2},thickness:op.width,color:color(op.color)});
      else page.drawRectangle({x:op.x,y:layout.height-op.y-op.h,width:op.w,height:op.h,color:color(op.color)});
    }
  }
  return {bytes:await doc.save(),layout};
}

export function fileName(resume:Resume,ext:string){
  const base=resume.personal.name.trim().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60);
  return (base?base+'-':'')+'resume.'+ext;
}
