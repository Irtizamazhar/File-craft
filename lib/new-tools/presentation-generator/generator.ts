/**
 * Smart Generate for the Presentation Generator: a rule-based engine, not a language model. It picks key words and
 * phrases from the topic and description, scales the chosen category's outline to the slide count and fills phrase
 * templates. A seeded random generator makes the same input and seed give the same deck; Regenerate changes the seed.
 * It runs in the browser in a few milliseconds and makes no network calls.
 */
import {AGENDA_TITLES,CATEGORIES,CONCLUSION_TITLES,DATA_PLACEHOLDER,EXTRA_TAKEAWAYS,FOCUS,NOTES,type CategoryDef,type CategoryKey,type Line,type RoleDef,type ToneKey} from './banks';
import type {SlideKind} from './templates';

export type GenInput={topic:string;description:string;category:CategoryKey;slides:number;tone:ToneKey;audience:string};
export type Column={heading:string;bullets:string[]};
export type Slide={id:string;kind:SlideKind;title:string;subtitle:string;bullets:string[];columns:[Column,Column];notes:string};

export const MIN_SLIDES=5;
export const MAX_SLIDES=20;
export const INPUT_LIMITS={topic:120,description:1000,audience:60};

/** Mulberry32: a small, fast seeded random generator (0 ≤ n < 1). */
export function seededRandom(seed:number){
  let a=seed>>>0;
  return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
}
/** FNV-1a hash of a string, to mix the input into the seed. */
export function hashText(text:string){
  let h=0x811c9dc5;
  for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,0x01000193);}
  return h>>>0;
}

const STOP_WORDS=new Set(('a about above after again against all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just let me more most my myself no nor not now of off on once only or other our ours ourselves out over own same she should so some such than that the their theirs them themselves then there these they this those through to too under until up very was we were what when where which while who whom why will with would you your yours yourself yourselves '+
  'etc via per vs versus within without upon among across along around however really quite rather much many lot lots thing things way ways something anything everything '+
  'make makes making made get gets getting got give gives giving given use uses using used want wants wanted need needs needed include includes including cover covers covering covered '+
  'explain explains explaining discuss discusses discussing show shows showing talk talks talking present presenting presentation presentations slide slides deck topic topics please like '+
  'simple short brief overview introduction intro example examples basic basics general different various important main key new good best better great one two three first second third us '+
  'class audience people everyone someone anyone students team teams want focus focusing focused instead able sure today now '+
  'works matters happens means stay stays staying keep keeps keeping become becomes help helps helping take takes taking go goes going come comes know knows see sees try tries start starts look looks')
  .split(/\s+/));

const LEAD_VERBS=new Set('target targets targeting reach reaching build building create creating improve improving increase increasing grow growing boost boosting reduce reducing plan planning run running manage managing understand understanding learn explore exploring describe describing compare comparing review reviewing'.split(' '));

type Token={word:string;raw:string;start:boolean;clause:number;pos:number};
function tokenize(text:string):Token[]{
  const out:Token[]=[];let clause=0,start=true;
  for(const m of text.matchAll(/([\p{L}\p{N}][\p{L}\p{N}'’-]*)|([.!?;:,()[\]{}"“”\n\r|•–—…]+|\s-+\s)/gu)){
    if(m[2]){clause++;if(/[.!?\n\r…]/.test(m[2]))start=true;continue;}
    const raw=m[1].replace(/['’-]+$/,'');
    if(raw)out.push({word:raw.toLowerCase().replace(/’/g,'\''),raw,start,clause,pos:out.length});
    start=false;
  }
  return out;
}
const stem=(w:string)=>w.length>4&&w.endsWith('s')&&!w.endsWith('ss')?w.slice(0,-1):w;
function isContent(t:Token){
  if(STOP_WORDS.has(t.word)||/^\d+$/.test(t.word))return false;
  return t.word.length>=3||/^[A-Z0-9]{2}$/.test(t.raw);
}

export type Keywords={phrases:string[];words:string[]};
/**
 * Key phrases (up to 4) and keywords (up to 3) of the description, ranked RAKE-style: runs of content words between
 * stop words and punctuation, scored by word frequency, co-occurrence and position. Phrases that only repeat the topic
 * are left out, since the topic already has its own slides.
 */
export function extractKeywords(description:string,topic:string):Keywords{
  const tokens=tokenize(description);
  const topicWords=new Set(tokenize(topic).map(t=>stem(t.word)));
  // A sentence-initial capital is not a name: lower-case it unless the word is capitalised mid-sentence elsewhere.
  const namedMid=new Set(tokens.filter(t=>!t.start&&/^[A-Z]/.test(t.raw)).map(t=>t.word));
  const show=(t:Token)=>t.start&&/^[A-Z][a-z'’]+$/.test(t.raw)&&!namedMid.has(t.word)?t.raw.toLowerCase():t.raw;
  const clauseSize=new Map<number,number>();
  for(const t of tokens)clauseSize.set(t.clause,(clauseSize.get(t.clause)??0)+1);
  const runs:Token[][]=[];let run:Token[]=[];
  const flush=()=>{
    // "target young professionals" is about young professionals: an instruction verb in front is dropped.
    if(run.length>1&&LEAD_VERBS.has(run[0].word))run=run.slice(1);
    if(run.length)runs.push(run.length>4?run.slice(-3):run);
    run=[];
  };
  tokens.forEach((t,i)=>{
    if(i>0&&t.clause!==tokens[i-1].clause)flush();
    if(isContent(t))run.push(t);else flush();
  });
  flush();
  const freq=new Map<string,number>(),degree=new Map<string,number>();
  for(const r of runs)for(const t of r){freq.set(t.word,(freq.get(t.word)??0)+1);degree.set(t.word,(degree.get(t.word)??0)+r.length);}
  const wordScore=(w:string)=>(degree.get(w)??0)/(freq.get(w)??1)+(freq.get(w)??0)*.5;
  const total=Math.max(tokens.length,1);
  const phrases=new Map<string,{text:string;score:number;words:string[]}>();
  for(const r of runs){
    // A lone word inside a longer clause is usually a verb or an adjective; list items (short clauses) are kept.
    if(r.length===1&&(clauseSize.get(r[0].clause)??0)>3&&(freq.get(r[0].word)??0)<2)continue;
    const key=r.map(t=>t.word).join(' ');
    const positional=1+.3*(1-r[0].pos/total);
    const score=r.reduce((s,t)=>s+wordScore(t.word),0)*positional;
    const known=phrases.get(key);
    if(known)known.score+=score*.5;
    else phrases.set(key,{text:r.map(show).join(' '),score,words:r.map(t=>t.word)});
  }
  const ranked=[...phrases.values()].sort((a,b)=>b.score-a.score);
  const chosen:typeof ranked=[];
  for(const p of ranked){
    if(chosen.length>=4)break;
    if(p.text.length>40||p.words.every(w=>topicWords.has(stem(w))))continue;
    const own=new Set(p.words.map(stem));
    if(chosen.some(c=>{const other=c.words.map(stem);return other.every(w=>own.has(w))||p.words.every(w=>other.includes(stem(w)));}))continue;
    chosen.push(p);
  }
  // Keywords for other slides: the multi-word phrases first, then frequent single words not already in a phrase.
  const words=chosen.filter(p=>p.words.length>1).map(p=>p.text).slice(0,3);
  const inPhrase=new Set(chosen.flatMap(p=>p.words));
  const singles=[...new Set(tokens.filter(isContent).map(t=>t.word))]
    .filter(w=>!topicWords.has(stem(w))&&!inPhrase.has(w)&&(w.length>=4||/^[a-z0-9]{2,3}$/.test(w)&&tokens.some(t=>t.word===w&&/^[A-Z0-9]+$/.test(t.raw))))
    .sort((a,b)=>wordScore(b)-wordScore(a));
  for(const w of singles){if(words.length>=3)break;const t=tokens.find(x=>x.word===w)!;words.push(show(t));}
  return {phrases:chosen.map(p=>p.text),words};
}

const SMALL_WORDS=new Set('a an and as at but by for in nor of on or the to vs with'.split(' '));
const capitalize=(text:string)=>/^[a-z]+[A-Z]/.test(text)?text:text.charAt(0).toUpperCase()+text.slice(1);
/** The topic as a slide title: all-lowercase input gets title case; anything else keeps the user's casing. */
export function topicTitle(topic:string){
  const clean=topic.replace(/\s+/g,' ').trim().replace(/[.:;,]+$/,'');
  if(clean!==clean.toLowerCase())return clean;
  return clean.split(' ').map((w,i)=>i>0&&SMALL_WORDS.has(w)?w:capitalize(w)).join(' ');
}
/** The topic inside a sentence: sentence-case input loses its first capital; long topics become "this topic". */
export function topicInSentence(topic:string){
  const clean=topic.replace(/\s+/g,' ').trim().replace(/[.:;,!?]+$/,'');
  if(clean.length>40)return 'this topic';
  const words=clean.split(' ');
  if(words.length>1&&/^[A-Z][a-z'’]+$/.test(words[0])&&words.slice(1).every(w=>w===w.toLowerCase()))return clean.charAt(0).toLowerCase()+clean.slice(1);
  return clean;
}

type Ctx={tone:ToneKey;subject:string;audience:string;keywords:string[];rand:()=>number;used:Set<string>};
const norm=(text:string)=>text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const toneText=(line:Line,tone:ToneKey)=>typeof line==='string'?line:(tone==='simple'?line.s:tone==='persuasive'?line.x:line.p)??line.p;

/** Fills a template line; null when it needs something the input does not have (an audience or a keyword). */
function fill(line:Line,ctx:Ctx,extra:{phrase?:string;section?:string}={}):string|null{
  let text=toneText(line,ctx.tone);
  if(text.includes('{aud}')){if(!ctx.audience)return null;text=text.replaceAll('{aud}',ctx.audience);}
  if(text.includes('{kw}')){
    const own=new Set(norm(extra.phrase??'').split(' ').map(stem));
    const options=ctx.keywords.filter(k=>!own.has(stem(norm(k))));
    if(!options.length)return null;
    text=text.replaceAll('{kw}',options[Math.floor(ctx.rand()*options.length)]);
  }
  if(text.includes('{phrase}')||text.includes('{Phrase}')){
    if(!extra.phrase)return null;
    text=text.replaceAll('{Phrase}',capitalize(extra.phrase)).replaceAll('{phrase}',extra.phrase);
  }
  if(extra.section!==undefined)text=text.replaceAll('{section}',extra.section.charAt(0).toLowerCase()+extra.section.slice(1));
  text=text.replaceAll('{Topic}',capitalize(ctx.subject)).replaceAll('{topic}',ctx.subject).replaceAll('{data}',DATA_PLACEHOLDER);
  return capitalize(text);
}

function shuffled<T>(items:readonly T[],rand:()=>number):T[]{
  const out=[...items];
  for(let i=out.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[out[i],out[j]]=[out[j],out[i]];}
  return out;
}
/** First line (in random order) that fills and is not used yet. */
function pickOne(lines:readonly Line[],ctx:Ctx,extra?:{phrase?:string;section?:string},track=true):string{
  for(const line of shuffled(lines,ctx.rand)){
    const text=fill(line,ctx,extra);
    if(text&&!ctx.used.has(norm(text))){if(track)ctx.used.add(norm(text));return text;}
  }
  return fill(lines[0],ctx,extra)??toneText(lines[0],ctx.tone).replace(/\{[a-zA-Z]+\}/g,'').trim();
}
/** count bullets in bank order, unused across the deck, at most maxData data placeholders. */
function pickBullets(lines:readonly Line[],count:number,ctx:Ctx,extra:{phrase?:string}={},maxData=2,skip=new Set<number>()):{bullets:string[];indexes:number[]}{
  const order=shuffled(lines.map((_,i)=>i),ctx.rand);
  const picked:{i:number;text:string}[]=[];let data=0;
  for(const pass of [0,1]){
    for(const i of order){
      if(picked.length>=count)break;
      if(picked.some(p=>p.i===i)||(pass===0&&skip.has(i)))continue;
      const text=fill(lines[i],ctx,extra);
      if(!text||ctx.used.has(norm(text)))continue;
      const isData=text.includes(DATA_PLACEHOLDER);
      if(isData&&data>=maxData)continue;
      picked.push({i,text});if(isData)data++;
    }
  }
  picked.sort((a,b)=>a.i-b.i);
  for(const p of picked)ctx.used.add(norm(p.text));
  return {bullets:picked.map(p=>p.text),indexes:picked.map(p=>p.i)};
}

type Item={kind:'role';role:RoleDef;sec:number;order:number;rank:number}|{kind:'focus';phrase:string;sec:number;order:number;rank:number};
const FOCUS_RANKS=[1.5,1.6,2.5,2.6];

/** How many of each kind of slide a deck of n slides gets (title, intro and conclusion are always there). */
export function deckPlan(n:number){
  const closing=n>=8,agenda=n>=10,sections=n>=14;
  const fixed=3+(closing?1:0)+(agenda?1:0)+(sections?3:0);
  return {closing,agenda,sections,content:n-fixed};
}

function chooseItems(cat:CategoryDef,phrases:string[],count:number,sections:boolean,rand:()=>number):Item[]{
  const firstMiddle=cat.roles.findIndex(r=>r.sec===1);
  const items:Item[]=[
    ...cat.roles.map((role,order)=>({kind:'role' as const,role,sec:role.sec,order,rank:role.p+rand()*.4})),
    ...phrases.map((phrase,i)=>({kind:'focus' as const,phrase,sec:1,order:firstMiddle+.5+i*.01,rank:FOCUS_RANKS[i]}))
  ];
  const byRank=(a:Item,b:Item)=>a.rank-b.rank;
  let chosen:Item[];
  if(sections){
    const base=Math.floor(count/3),extra=count%3,quota=[base+(extra>=2?1:0),base+(extra>=1?1:0),base];
    chosen=[0,1,2].flatMap(s=>items.filter(i=>i.sec===s).sort(byRank).slice(0,quota[s]));
    const rest=items.filter(i=>!chosen.includes(i)).sort(byRank);
    while(chosen.length<count&&rest.length)chosen.push(rest.shift()!);
  }else chosen=[...items].sort(byRank).slice(0,count);
  return chosen.sort((a,b)=>a.sec-b.sec||a.order-b.order);
}

const sentenceCount=(text:string)=>text.split(/(?<=[.!?])\s+/).filter(Boolean).length;
/** Speaker notes: the slide's own two sentences, a tone tip and, when the slide has placeholders, a reminder. */
function notesFor(base:string[],ctx:Ctx,tips:string[],slideText:string,extra?:{phrase?:string;section?:string},withTip=true){
  const parts=base.map(s=>fill(s,ctx,extra)??s);
  if(withTip&&tips.length)parts.push(tips.shift()!);
  if(slideText.includes(DATA_PLACEHOLDER)&&sentenceCount(parts.join(' '))<4)parts.push(NOTES.data);
  return parts.join(' ');
}

const blankColumns=():[Column,Column]=>[{heading:'',bullets:[]},{heading:'',bullets:[]}];

/** Generates the slides of a deck. Same input and seed, same slides. */
export function generateSlides(input:GenInput,seed:number):Slide[]{
  const n=Math.min(MAX_SLIDES,Math.max(MIN_SLIDES,Math.round(Number(input.slides)||MIN_SLIDES)));
  const cat=CATEGORIES[input.category]??CATEGORIES.general;
  const tone:ToneKey=input.tone==='simple'||input.tone==='persuasive'?input.tone:'professional';
  const topic=input.topic.replace(/\s+/g,' ').trim().slice(0,INPUT_LIMITS.topic)||'Untitled presentation';
  const description=input.description.trim().slice(0,INPUT_LIMITS.description);
  const audience=input.audience.replace(/\s+/g,' ').trim().slice(0,INPUT_LIMITS.audience);
  const rand=seededRandom(hashText(JSON.stringify([norm(topic),norm(description),input.category,n,tone,norm(audience)]))^(seed>>>0));
  const keys=extractKeywords(description,topic);
  const ctx:Ctx={tone,subject:topicInSentence(topic),audience,keywords:keys.words,rand,used:new Set()};
  const tips=shuffled(NOTES.tone[tone],rand);
  const nextTip=()=>{const tip=tips.shift();if(tip)tips.push(tip);return tip?[tip]:[];};
  const plan=deckPlan(n);
  const items=chooseItems(cat,keys.phrases,plan.content,plan.sections,rand);
  const bulletCount=()=>3+Math.floor(rand()*3);

  // Content slides first, so the agenda, intro and conclusion can refer to them.
  const usedFocusBullets=new Set<number>();
  const focusTitles=shuffled(FOCUS.titles,rand);
  const content=items.map(item=>{
    const slide:Omit<Slide,'id'>={kind:'bullets',title:'',subtitle:'',bullets:[],columns:blankColumns(),notes:''};
    if(item.kind==='focus'){
      const extra={phrase:item.phrase};
      slide.title=fill(focusTitles.shift()??FOCUS.titles[0],ctx,extra)??capitalize(item.phrase);
      const picked=pickBullets(FOCUS.bullets,bulletCount(),ctx,extra,1,usedFocusBullets);
      picked.indexes.forEach(i=>usedFocusBullets.add(i));
      slide.bullets=picked.bullets;
      const twoNotes=shuffled([0,1,2],rand).slice(0,2).sort().map(i=>FOCUS.notes[i]);
      slide.notes=notesFor(twoNotes,ctx,nextTip(),slide.bullets.join(' '),extra);
      return {item,slide};
    }
    const role=item.role;
    slide.title=pickOne(role.titles,ctx,undefined,true);
    if(role.cols){
      slide.kind='two-column';
      const per=3+Math.floor(rand()*2);
      slide.columns=role.cols.map(c=>({heading:fill(c.h,ctx)??'',bullets:pickBullets(c.b,per,ctx,{},1).bullets})) as [Column,Column];
    }else slide.bullets=pickBullets(role.bullets??[],bulletCount(),ctx).bullets;
    const text=[...slide.bullets,...slide.columns.flatMap(c=>c.bullets)].join(' ');
    slide.notes=notesFor(role.notes,ctx,nextTip(),text);
    return {item,slide};
  });

  const takeOf=(item:Item)=>item.kind==='focus'?fill(FOCUS.take,ctx,{phrase:item.phrase}):fill(item.role.take,ctx);
  const sectionNames=[...new Set(items.map(i=>i.sec))].map(s=>cat.sections[s]);
  const out:Omit<Slide,'id'>[]=[];

  out.push({kind:'title',title:topicTitle(topic),subtitle:pickOne(cat.subtitles,ctx,undefined,false),bullets:[],columns:blankColumns(),notes:fill(NOTES.title,ctx)??''});

  const conclusionTitle=pickOne(CONCLUSION_TITLES,ctx,undefined,false);
  if(plan.agenda){
    const titles=content.map(c=>c.slide.title);
    const bullets=titles.length<=6?titles:[...sectionNames,conclusionTitle];
    bullets.forEach(b=>ctx.used.add(norm(b)));
    out.push({kind:'bullets',title:pickOne(AGENDA_TITLES,ctx,undefined,false),subtitle:'',bullets,columns:blankColumns(),notes:NOTES.agenda.join(' ')});
  }

  const intro=pickBullets(cat.intro,3+Math.floor(rand()*2),ctx);
  if(keys.phrases.length>=2){
    const list=keys.phrases.slice(0,3);
    const focus='Focus areas: '+(list.length>2?list.slice(0,-1).join(', ')+' and '+list[list.length-1]:list.join(' and '));
    if(!ctx.used.has(norm(focus))){ctx.used.add(norm(focus));intro.bullets.splice(1,0,focus);if(intro.bullets.length>5)intro.bullets.pop();}
  }
  out.push({kind:'bullets',title:pickOne(cat.introTitles,ctx,undefined,false),subtitle:'',bullets:intro.bullets,columns:blankColumns(),notes:notesFor(cat.introNotes,ctx,nextTip(),intro.bullets.join(' '))});

  let section=-1;
  for(const {item,slide} of content){
    if(plan.sections&&item.sec!==section){
      section=item.sec;
      const name=cat.sections[section];
      const inSection=content.filter(c=>c.item.sec===section).map(c=>c.slide.title);
      const subtitle=inSection.slice(0,3).join(' · ')+(inSection.length>3?' …':'');
      out.push({kind:'section',title:name,subtitle,bullets:[],columns:blankColumns(),notes:notesFor(NOTES.section,ctx,[],'',{section:name},false)});
    }
    out.push(slide);
  }

  // Takeaways for the five most important content slides, with at most one focus slide (they read alike).
  const firstFocus=content.find(c=>c.item.kind==='focus')?.item;
  const important=[...content].filter(c=>c.item.kind==='role'||c.item===firstFocus).sort((a,b)=>a.item.rank-b.item.rank).slice(0,5).map(c=>c.item);
  const takeaways:string[]=[];
  for(const c of content){
    if(!important.includes(c.item))continue;
    const take=takeOf(c.item);
    if(take&&!ctx.used.has(norm(take))){ctx.used.add(norm(take));takeaways.push(take);}
  }
  for(const line of EXTRA_TAKEAWAYS){
    if(takeaways.length>=3)break;
    const take=fill(line,ctx);
    if(take&&!ctx.used.has(norm(take))){ctx.used.add(norm(take));takeaways.push(take);}
  }
  out.push({kind:'bullets',title:conclusionTitle,subtitle:'',bullets:takeaways,columns:blankColumns(),notes:notesFor(NOTES.conclusion,ctx,nextTip(),'')});

  if(plan.closing)out.push({kind:'closing',title:pickOne(cat.closingTitles,ctx,undefined,false),subtitle:pickOne(cat.closingSubtitles,ctx,undefined,false),bullets:[],columns:blankColumns(),notes:fill(NOTES.closing,ctx)??''});

  return out.map((s,i)=>({id:'s'+(i+1),...s}));
}
