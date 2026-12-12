/**
 * The deck of the Presentation Generator and the edits on it: pure functions that return a new deck, an undo/redo
 * history, the Free and Pro limits, the daily generation count and the checks used to restore an autosaved deck.
 */
import {generateSlides,INPUT_LIMITS,MAX_SLIDES,MIN_SLIDES,type Column,type GenInput,type Slide} from './generator';
import {DEFAULT_TEMPLATE,isTemplateId,type SlideKind,type TemplateId} from './templates';
import {CATEGORY_KEYS,type CategoryKey,type ToneKey} from './banks';

export type Deck={v:1;input:GenInput;seed:number;template:TemplateId;slides:Slide[];nextId:number};

/** Free: three templates, ten slides, three generations a day. Pro: all templates, twenty slides, no daily limit. */
export const PLAN_LIMITS={free:{maxSlides:10,generationsPerDay:3},pro:{maxSlides:MAX_SLIDES}} as const;
export const maxSlidesFor=(pro:boolean)=>pro?PLAN_LIMITS.pro.maxSlides:PLAN_LIMITS.free.maxSlides;
export const TEXT_LIMITS={title:160,subtitle:200,heading:80,bullet:240,bullets:10,notes:2000} as const;
export const SLIDE_KINDS:readonly {kind:SlideKind;label:string}[]=[
  {kind:'bullets',label:'Title and bullets'},{kind:'two-column',label:'Two columns'},{kind:'title',label:'Title slide'},{kind:'section',label:'Section header'},{kind:'closing',label:'Closing slide'}
];
/** Free users add Title-and-bullets slides; the other layouts are part of Pro. */
export const FREE_KINDS:readonly SlideKind[]=['bullets'];

export const DEFAULT_INPUT:GenInput={topic:'',description:'',category:'general',slides:8,tone:'professional',audience:''};

export function createDeck(input:GenInput,template:TemplateId,seed:number):Deck{
  const slides=generateSlides(input,seed);
  return {v:1,input,seed,template,slides,nextId:slides.length+1};
}

/** Form check before generating. 'pro' means the request needs Pro (more than ten slides). */
export function checkInput(input:GenInput,pro:boolean):{field:'topic'|'slides';message:string;pro?:boolean}|null{
  if(input.topic.trim().length<2)return {field:'topic',message:'Enter a topic of at least 2 characters.'};
  const n=Number(input.slides);
  if(!Number.isInteger(n)||n<MIN_SLIDES||n>MAX_SLIDES)return {field:'slides',message:`Choose between ${MIN_SLIDES} and ${MAX_SLIDES} slides.`};
  if(n>maxSlidesFor(pro))return {field:'slides',message:`Free presentations have up to ${PLAN_LIMITS.free.maxSlides} slides. Pro makes up to ${MAX_SLIDES}.`,pro:true};
  return null;
}

const emptyColumns=():[Column,Column]=>[{heading:'',bullets:[]},{heading:'',bullets:[]}];
export function blankSlide(kind:SlideKind,id:string):Slide{
  const slide:Slide={id,kind,title:'',subtitle:'',bullets:[],columns:emptyColumns(),notes:''};
  if(kind==='bullets')slide.bullets=[''];
  if(kind==='two-column')slide.columns=[{heading:'',bullets:['']},{heading:'',bullets:['']}];
  return slide;
}
const cloneSlide=(s:Slide,id:string):Slide=>({...s,id,bullets:[...s.bullets],columns:[{...s.columns[0],bullets:[...s.columns[0].bullets]},{...s.columns[1],bullets:[...s.columns[1].bullets]}]});
const withSlides=(deck:Deck,slides:Slide[],nextId=deck.nextId):Deck=>({...deck,slides,nextId});

export function addSlide(deck:Deck,after:number,kind:SlideKind):{deck:Deck;index:number}{
  const index=Math.min(Math.max(after+1,0),deck.slides.length);
  const slides=[...deck.slides];slides.splice(index,0,blankSlide(kind,'s'+deck.nextId));
  return {deck:withSlides(deck,slides,deck.nextId+1),index};
}
export function duplicateSlide(deck:Deck,index:number):{deck:Deck;index:number}{
  const source=deck.slides[index];
  if(!source)return {deck,index};
  const slides=[...deck.slides];slides.splice(index+1,0,cloneSlide(source,'s'+deck.nextId));
  return {deck:withSlides(deck,slides,deck.nextId+1),index:index+1};
}
/** Removes a slide (never the last one) and returns it, so it can be put back. */
export function deleteSlide(deck:Deck,index:number):{deck:Deck;removed:Slide|null}{
  if(deck.slides.length<=1||!deck.slides[index])return {deck,removed:null};
  return {deck:withSlides(deck,deck.slides.filter((_,i)=>i!==index)),removed:deck.slides[index]};
}
export function insertSlide(deck:Deck,slide:Slide,index:number):Deck{
  const slides=[...deck.slides];slides.splice(Math.min(Math.max(index,0),slides.length),0,slide);
  return withSlides(deck,slides);
}
export function moveSlide(deck:Deck,from:number,to:number):Deck{
  if(from===to||!deck.slides[from]||to<0||to>=deck.slides.length)return deck;
  const slides=[...deck.slides];const [slide]=slides.splice(from,1);slides.splice(to,0,slide);
  return withSlides(deck,slides);
}
export function updateSlide(deck:Deck,index:number,patch:Partial<Omit<Slide,'id'>>):Deck{
  if(!deck.slides[index])return deck;
  return withSlides(deck,deck.slides.map((s,i)=>i===index?{...s,...patch}:s));
}
export const setTemplate=(deck:Deck,template:TemplateId):Deck=>deck.template===template?deck:{...deck,template};

/** Changes a slide's layout and moves its text across, so nothing visible is lost. */
export function changeKind(deck:Deck,index:number,kind:SlideKind):Deck{
  const s=deck.slides[index];
  if(!s||s.kind===kind)return deck;
  const next:Slide={...cloneSlide(s,s.id),kind};
  const points=s.kind==='two-column'?[s.columns[0].heading,...s.columns[0].bullets,s.columns[1].heading,...s.columns[1].bullets].filter(Boolean):s.bullets.filter(Boolean);
  if(kind==='bullets'){
    next.bullets=points.length?points.slice(0,TEXT_LIMITS.bullets):s.subtitle?[s.subtitle]:[''];
  }else if(kind==='two-column'){
    if(s.kind==='bullets'){const half=Math.ceil(points.length/2);next.columns=[{heading:'',bullets:points.slice(0,half).length?points.slice(0,half):['']},{heading:'',bullets:points.slice(half).length?points.slice(half):['']}];}
    else if(!s.columns.some(c=>c.bullets.length))next.columns=[{heading:'',bullets:s.subtitle?[s.subtitle]:['']},{heading:'',bullets:['']}];
  }else if(!s.subtitle&&points.length)next.subtitle=points[0];
  return withSlides(deck,deck.slides.map((x,i)=>i===index?next:x));
}

export type History={past:Deck[];present:Deck;future:Deck[];key:string|null;at:number};
export const HISTORY_LIMIT=60;
export const startHistory=(deck:Deck):History=>({past:[],present:deck,future:[],key:null,at:0});
/** Records an edit. Typing in the same field within 1.5 s is one step, so undo does not go letter by letter. */
export function commit(h:History,next:Deck,key:string|null=null,now=Date.now()):History{
  if(next===h.present)return h;
  if(key&&key===h.key&&now-h.at<1500)return {...h,present:next,future:[],at:now};
  return {past:[...h.past,h.present].slice(-HISTORY_LIMIT),present:next,future:[],key,at:now};
}
export const undo=(h:History):History=>h.past.length?{past:h.past.slice(0,-1),present:h.past[h.past.length-1],future:[h.present,...h.future],key:null,at:0}:h;
export const redo=(h:History):History=>h.future.length?{past:[...h.past,h.present],present:h.future[0],future:h.future.slice(1),key:null,at:0}:h;

export type Usage={day:string;count:number};
const pad=(n:number)=>String(n).padStart(2,'0');
export const localDay=(d=new Date())=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
/** Free generations used today, from the stored {day,count} (another day, or anything invalid, counts as 0). */
export function usedToday(raw:unknown,day:string):number{
  const u=raw as Partial<Usage>|null;
  return u&&typeof u==='object'&&u.day===day&&Number.isInteger(u.count)&&(u.count as number)>0?Math.min(u.count as number,1000):0;
}
export const countGeneration=(raw:unknown,day:string):Usage=>({day,count:usedToday(raw,day)+1});

const text=(value:unknown,max:number)=>typeof value==='string'?value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').slice(0,max):'';
const line=(value:unknown,max:number)=>text(value,max).replace(/[\r\n\t]+/g,' ');
const lines=(value:unknown)=>Array.isArray(value)?value.slice(0,TEXT_LIMITS.bullets).map(v=>line(v,TEXT_LIMITS.bullet)):[];
const KINDS:SlideKind[]=['title','bullets','two-column','section','closing'];

export function cleanInput(raw:unknown):GenInput{
  const r=(raw&&typeof raw==='object'?raw:{}) as Record<string,unknown>;
  const slides=Math.round(Number(r.slides));
  return {
    topic:line(r.topic,INPUT_LIMITS.topic),
    description:text(r.description,INPUT_LIMITS.description),
    category:CATEGORY_KEYS.includes(r.category as CategoryKey)?r.category as CategoryKey:DEFAULT_INPUT.category,
    slides:Number.isFinite(slides)?Math.min(MAX_SLIDES,Math.max(MIN_SLIDES,slides)):DEFAULT_INPUT.slides,
    tone:['professional','simple','persuasive'].includes(r.tone as string)?r.tone as ToneKey:'professional',
    audience:line(r.audience,INPUT_LIMITS.audience)
  };
}

/** Checks an autosaved deck before using it; anything malformed is dropped rather than trusted. */
export function restoreDeck(raw:unknown):Deck|null{
  if(!raw||typeof raw!=='object')return null;
  const d=raw as Record<string,unknown>;
  if(d.v!==1||!Array.isArray(d.slides)||!d.slides.length)return null;
  const ids=new Set<string>();let max=0;
  const slides:Slide[]=[];
  for(const item of d.slides.slice(0,MAX_SLIDES)){
    if(!item||typeof item!=='object')continue;
    const s=item as Record<string,unknown>;
    if(!KINDS.includes(s.kind as SlideKind))continue;
    let id=typeof s.id==='string'&&/^s\d{1,6}$/.test(s.id)&&!ids.has(s.id)?s.id:'';
    const cols=Array.isArray(s.columns)?s.columns:[];
    const col=(c:unknown):Column=>{const o=(c&&typeof c==='object'?c:{}) as Record<string,unknown>;return {heading:line(o.heading,TEXT_LIMITS.heading),bullets:lines(o.bullets)};};
    const slide:Slide={id,kind:s.kind as SlideKind,title:line(s.title,TEXT_LIMITS.title),subtitle:line(s.subtitle,TEXT_LIMITS.subtitle),bullets:lines(s.bullets),columns:[col(cols[0]),col(cols[1])],notes:text(s.notes,TEXT_LIMITS.notes)};
    if(id){ids.add(id);max=Math.max(max,Number(id.slice(1)));}
    slides.push(slide);
  }
  if(!slides.length)return null;
  for(const s of slides)if(!s.id){max++;s.id='s'+max;}
  const nextId=Math.max(max+1,Number.isInteger(d.nextId)?d.nextId as number:0);
  return {v:1,input:cleanInput(d.input),seed:Number.isInteger(d.seed)?(d.seed as number)>>>0:1,template:isTemplateId(d.template)?d.template:DEFAULT_TEMPLATE,slides,nextId};
}

/** File name from the topic: "Remote work tips" becomes remote-work-tips.pptx. */
export function deckFileName(topic:string,ext:'pptx'|'pdf'){
  const slug=topic.normalize('NFKD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60).replace(/-+$/,'');
  return (slug||'presentation')+'.'+ext;
}
