/**
 * Reference formatting for the Citation Generator: APA 7th edition, MLA 9th edition and Harvard (Cite Them Right).
 * A citation is built from parts; italic parts are rendered with <i> in HTML and as plain text elsewhere.
 */

export type Style='apa'|'mla'|'harvard';
export type SourceType='book'|'chapter'|'journal'|'website'|'news'|'video';
export type Person={kind:'person';first:string;last:string};
export type Organisation={kind:'org';name:string};
export type Author=Person|Organisation;
export type TitleCase='keep'|'style';

export type Source={
  type:SourceType;
  authors:Author[];
  /** Chapter: the book's editors. */
  editors:Author[];
  title:string;
  /** Journal, website, newspaper/magazine, video platform, or the book title for a chapter. */
  container:string;
  publisher:string;
  /** Harvard (Cite Them Right) gives the place of publication for books. */
  place:string;
  year:string;month:string;day:string;
  volume:string;issue:string;pages:string;edition:string;
  doi:string;url:string;
  /** Date the page was accessed, YYYY-MM-DD (MLA and Harvard online sources). */
  accessed:string;
};

export const STYLES:{id:Style;name:string}[]=[
  {id:'apa',name:'APA 7th'},{id:'mla',name:'MLA 9th'},{id:'harvard',name:'Harvard'}
];
export const SOURCE_TYPES:{id:SourceType;name:string}[]=[
  {id:'book',name:'Book'},{id:'chapter',name:'Chapter in an edited book'},{id:'journal',name:'Journal article'},
  {id:'website',name:'Web page'},{id:'news',name:'Newspaper or magazine'},{id:'video',name:'Online video'}
];

export function emptySource(type:SourceType='book'):Source{
  return {type,authors:[{kind:'person',first:'',last:''}],editors:[],title:'',container:'',publisher:'',place:'',year:'',month:'',day:'',
    volume:'',issue:'',pages:'',edition:'',doi:'',url:'',accessed:''};
}

export type Part={text:string;italic?:boolean};
export type Citation={parts:Part[];inText:string;plain:string;html:string};

const clean=(s:string)=>s.replace(/\s+/g,' ').trim();
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const MLA_MONTHS=['Jan.','Feb.','Mar.','Apr.','May','June','July','Aug.','Sept.','Oct.','Nov.','Dec.'];

export function escapeHtml(s:string){
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

/** "Jean-Paul Marie" → "J.-P. M." */
export function initials(first:string){
  return clean(first).split(' ').filter(Boolean).map(word=>word.split('-').filter(Boolean).map(p=>p.replace(/\.$/,'').charAt(0).toUpperCase()+'.').join('-')).join(' ');
}

const hasName=(a:Author)=>a.kind==='org'?clean(a.name)!=='':clean(a.last)!==''||clean(a.first)!=='';
export const namedAuthors=(list:Author[])=>list.filter(hasName);

function lastName(a:Author){return a.kind==='org'?clean(a.name):clean(a.last)||clean(a.first)}

/** APA: Last, F. M. — organisations as written. */
function apaName(a:Author){
  if(a.kind==='org')return clean(a.name);
  const last=clean(a.last),init=initials(a.first);
  return last&&init?`${last}, ${init}`:last||init;
}
/** APA editors in a chapter reference: F. M. Last. */
function apaEditorName(a:Author){
  if(a.kind==='org')return clean(a.name);
  const last=clean(a.last),init=initials(a.first);
  return [init,last].filter(Boolean).join(' ');
}
/** Harvard (Cite Them Right): Last, F.M. */
function harvardName(a:Author){
  if(a.kind==='org')return clean(a.name);
  const last=clean(a.last),init=initials(a.first).replace(/\. /g,'.');
  return last&&init?`${last}, ${init}`:last||init;
}
function harvardEditorName(a:Author){
  if(a.kind==='org')return clean(a.name);
  return [clean(a.last),initials(a.first).replace(/\. /g,'.')].filter(Boolean).join(', ');
}
/** MLA: first author Last, First; later authors First Last. */
function mlaName(a:Author,first:boolean){
  if(a.kind==='org')return clean(a.name);
  const last=clean(a.last),given=clean(a.first);
  if(!last)return given;
  if(!given)return last;
  return first?`${last}, ${given}`:`${given} ${last}`;
}

/** APA 7: up to 20 names, "&" before the last; 21 or more: first 19, an ellipsis, then the last name. */
export function apaAuthors(list:Author[]){
  const names=namedAuthors(list).map(apaName);
  if(!names.length)return '';
  if(names.length===1)return names[0];
  if(names.length===2)return `${names[0]}, & ${names[1]}`;
  if(names.length<=20)return `${names.slice(0,-1).join(', ')}, & ${names[names.length-1]}`;
  return `${names.slice(0,19).join(', ')}, . . . ${names[names.length-1]}`;
}
/** MLA 9: one author; two joined with "and"; three or more: first author et al. */
export function mlaAuthors(list:Author[]){
  const named=namedAuthors(list);
  if(!named.length)return '';
  if(named.length===1)return mlaName(named[0],true);
  if(named.length===2)return `${mlaName(named[0],true)}, and ${mlaName(named[1],false)}`;
  return `${mlaName(named[0],true)}, et al.`;
}
/** Harvard (Cite Them Right): up to three names ("and" before the last); four or more: first author et al. */
export function harvardAuthors(list:Author[]){
  const names=namedAuthors(list).map(harvardName);
  if(!names.length)return '';
  if(names.length===1)return names[0];
  if(names.length<=3)return `${names.slice(0,-1).join(', ')} and ${names[names.length-1]}`;
  return `${names[0]} et al.`;
}

const SMALL_WORDS=new Set(['a','an','the','and','but','for','nor','or','so','yet','as','at','by','in','of','off','on','per','to','up','via','from','into','onto','over','with','than','upon','about','after','along','among','around','before','behind','below','beneath','beside','between','beyond','during','except','inside','near','outside','past','since','through','toward','towards','under','until','within','without','vs','v']);
/** Words that keep their capitals: acronyms (NASA, COVID-19), mixed case (iPhone, McDonald) and the pronoun I. */
function keepsCase(word:string){
  const w=word.replace(/^[^A-Za-z]+/,'');
  return /[A-Z]/.test(w.slice(1))||/^I(?:['’]|$)/.test(w);
}

/** Best-effort sentence case (APA): only the first word, the first word after a colon and acronyms keep capitals. Proper nouns need checking by hand. */
export function sentenceCase(title:string){
  let capitalNext=true;
  return clean(title).split(' ').map(word=>{
    let out:string;
    if(keepsCase(word))out=word;
    else if(capitalNext)out=capitalise(word.toLowerCase());
    else out=word.toLowerCase();
    capitalNext=/[:?!.]$/.test(word)||/^[—–-]$/.test(word);
    return out;
  }).join(' ');
}
function capitalise(word:string){
  const i=word.search(/[A-Za-zÀ-ɏ]/);
  return i<0?word:word.slice(0,i)+word.charAt(i).toUpperCase()+word.slice(i+1);
}
/** MLA title case: principal words capitalised; articles, prepositions and coordinating conjunctions lower case unless first or last. */
export function titleCase(title:string){
  const words=clean(title).split(' ');
  let first=true;
  return words.map((word,i)=>{
    const core=word.toLowerCase().replace(/[^a-z]/g,'');
    let out:string;
    if(keepsCase(word))out=word;
    else if(first||i===words.length-1||!SMALL_WORDS.has(core))out=word.split('-').map(part=>capitalise(part.toLowerCase())).join('-');
    else out=word.toLowerCase();
    first=/[:?!.]$/.test(word)||/^[—–-]$/.test(word);
    return out;
  }).join(' ');
}

function caseFor(style:Style,text:string,mode:TitleCase,kind:'work'|'container'){
  const value=clean(text);
  if(mode==='keep'||!value)return value;
  if(style==='apa')return kind==='work'?sentenceCase(value):value;
  if(style==='mla')return titleCase(value);
  return value;
}

/** Adds a full stop unless the text already ends in one, or in ? or !. */
function period(text:string){return /[.?!]$/.test(text)?text:text+'.'}

export function normaliseDoi(doi:string){
  const value=clean(doi).replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/i,'');
  return value?'https://doi.org/'+value:'';
}
function pageRange(pages:string,dash:string){return clean(pages).replace(/\s*[-–—]\s*/g,dash)}
function isRange(pages:string){return /[-–—,]/.test(pages)}
const ordinal=(n:number)=>n+(n%100>=11&&n%100<=13?'th':['th','st','nd','rd'][n%10]??'th');
/** "2" → "2nd"; anything that is not a number is kept. */
function editionText(edition:string){
  const value=clean(edition).replace(/\s*(ed\.?|edn\.?|edition)$/i,'');
  if(!value)return '';
  return /^\d+$/.test(value)?ordinal(+value):value;
}

function validDate(s:Source){
  const year=clean(s.year),month=+s.month,day=+s.day;
  return {year:/^\d{4}[a-z]?$/.test(year)?year:'',month:month>=1&&month<=12?month:0,day:day>=1&&day<=31?day:0};
}
function parseIso(date:string){
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  if(!m)return null;
  return {year:m[1],month:+m[2],day:+m[3]};
}

/** Fields a source of this type cannot do without; other gaps only produce notes. */
export function validateSource(s:Source):{errors:string[];notes:string[]}{
  const errors:string[]=[],notes:string[]=[];
  if(!clean(s.title))errors.push('Add the title of the '+(s.type==='journal'?'article':s.type==='chapter'?'chapter':s.type==='website'?'page':s.type==='video'?'video':s.type==='news'?'article':'book')+'.');
  if(s.type==='journal'&&!clean(s.container))errors.push('Add the name of the journal.');
  if(s.type==='chapter'&&!clean(s.container))errors.push('Add the title of the book that contains the chapter.');
  if(s.type==='news'&&!clean(s.container))errors.push('Add the name of the newspaper or magazine.');
  if((s.type==='website'||s.type==='video')&&!clean(s.url))errors.push('Add the URL of the '+(s.type==='video'?'video':'page')+'.');
  if(clean(s.url)&&!/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(clean(s.url)))errors.push('Enter the full URL, starting with https://.');
  if(clean(s.year)&&!/^\d{4}[a-z]?$/.test(clean(s.year)))errors.push('Enter the year as four digits, for example 2024.');
  if(s.accessed&&!parseIso(s.accessed))errors.push('Enter the access date as a full date.');
  if(!namedAuthors(s.authors).length)notes.push('No author: the reference starts with the title, as the styles require.');
  if(!validDate(s).year)notes.push('No year: “n.d.” (no date) is used.');
  if((s.type==='book'||s.type==='chapter')&&!clean(s.publisher))notes.push('Add the publisher if the book has one.');
  return {errors,notes};
}

function join(parts:Part[]){return parts.filter(p=>p.text!=='')}
function render(parts:Part[]){
  const plain=parts.map(p=>p.text).join('').replace(/\s+/g,' ').trim();
  const html=parts.map(p=>p.italic?`<i>${escapeHtml(p.text)}</i>`:escapeHtml(p.text)).join('').replace(/\s+/g,' ').trim();
  return {plain,html};
}

// ---------- APA 7 ----------
function apaDate(s:Source){
  const {year,month,day}=validDate(s);
  if(!year)return 'n.d.';
  if((s.type==='website'||s.type==='news'||s.type==='video')&&month)return `${year}, ${MONTHS[month-1]}${day?' '+day:''}`;
  return year;
}
function apa(s:Source,mode:TitleCase):Part[]{
  const authors=apaAuthors(s.authors);
  const title=caseFor('apa',s.title,mode,'work');
  const container=caseFor('apa',s.container,mode,'container');
  const date=`(${apaDate(s)}).`;
  const doi=normaliseDoi(s.doi),url=clean(s.url),link=doi||url;
  const edition=editionText(s.edition);
  const publisher=clean(s.publisher);
  const parts:Part[]=[];
  const italicTitle=['book','website','video'].includes(s.type);
  // Without an author the title moves to the author position.
  if(authors){parts.push({text:period(authors)+' '},{text:date+' '})}
  else{
    if(italicTitle)parts.push({text:title,italic:true},{text:(edition&&s.type==='book'?` (${edition} ed.)`:'')+(s.type==='video'?' [Video]':'')+'. '});
    else parts.push({text:period(title)+' '});
    parts.push({text:date+' '});
  }
  switch(s.type){
    case 'book':
      if(authors)parts.push({text:title,italic:true},{text:(edition?` (${edition} ed.)`:'')+'. '});
      if(publisher)parts.push({text:period(publisher)+' '});
      break;
    case 'chapter':{
      if(authors)parts.push({text:period(title)+' '});
      const editors=namedAuthors(s.editors).map(apaEditorName);
      const ed=editors.length?(editors.length===1?editors[0]:editors.length===2?`${editors[0]} & ${editors[1]}`:`${editors.slice(0,-1).join(', ')}, & ${editors[editors.length-1]}`)+(editors.length>1?' (Eds.), ':' (Ed.), '):'';
      parts.push({text:'In '+ed},{text:container,italic:true});
      const extra=[edition?`${edition} ed.`:'',clean(s.pages)?`${isRange(s.pages)?'pp.':'p.'} ${pageRange(s.pages,'–')}`:''].filter(Boolean).join(', ');
      parts.push({text:(extra?` (${extra})`:'')+'. '});
      if(publisher)parts.push({text:period(publisher)+' '});
      break;
    }
    case 'journal':{
      if(authors)parts.push({text:period(title)+' '});
      parts.push({text:container,italic:true});
      if(clean(s.volume))parts.push({text:', '},{text:clean(s.volume),italic:true});
      if(clean(s.issue))parts.push({text:`(${clean(s.issue)})`});
      if(clean(s.pages))parts.push({text:', '+pageRange(s.pages,'–')});
      parts.push({text:'. '});
      break;
    }
    case 'news':
      if(authors)parts.push({text:period(title)+' '});
      parts.push({text:container,italic:true});
      if(!url&&clean(s.pages))parts.push({text:', '+pageRange(s.pages,'–')});
      parts.push({text:'. '});
      break;
    case 'website':
      if(authors)parts.push({text:title,italic:true},{text:'. '});
      // The site name is left out when it is the same as the author.
      if(container&&container.toLowerCase()!==authors.replace(/\.$/,'').toLowerCase())parts.push({text:period(container)+' '});
      break;
    case 'video':
      if(authors)parts.push({text:title,italic:true},{text:' [Video]. '});
      if(container)parts.push({text:period(container)+' '});
      break;
  }
  if(link)parts.push({text:link});
  return join(parts);
}
function apaInText(s:Source){
  const named=namedAuthors(s.authors);
  const year=validDate(s).year||'n.d.';
  let who:string;
  if(!named.length)who=shortTitle(s,'apa');
  else if(named.length===1)who=lastName(named[0]);
  else if(named.length===2)who=`${lastName(named[0])} & ${lastName(named[1])}`;
  else who=`${lastName(named[0])} et al.`;
  return `(${who}, ${year})`;
}

// ---------- MLA 9 ----------
function mlaDate(s:Source){
  const {year,month,day}=validDate(s);
  if(!year)return '';
  return [day||'',month?MLA_MONTHS[month-1]:'',year].filter(Boolean).join(' ');
}
function mlaUrl(url:string){return url.replace(/^https?:\/\//i,'')}
function mlaAccessed(iso:string){
  const d=parseIso(iso);
  return d?`Accessed ${d.day} ${MLA_MONTHS[d.month-1]} ${d.year}.`:'';
}
function mla(s:Source,mode:TitleCase):Part[]{
  const authors=mlaAuthors(s.authors);
  const title=caseFor('mla',s.title,mode,'work');
  const container=caseFor('mla',s.container,mode,'container');
  const doi=normaliseDoi(s.doi),url=clean(s.url);
  const location=doi||(url?mlaUrl(url):'');
  const edition=editionText(s.edition);
  const publisher=clean(s.publisher);
  const date=mlaDate(s);
  const pages=clean(s.pages)?`${isRange(s.pages)?'pp.':'p.'} ${pageRange(s.pages,'-')}`:'';
  const parts:Part[]=[];
  if(authors)parts.push({text:period(authors)+' '});
  const standalone=s.type==='book';
  if(standalone)parts.push({text:title,italic:true},{text:'. '});
  else parts.push({text:`“${period(title.replace(/[.,]$/,''))}” `});
  // Container elements, separated by commas, ending with a full stop.
  const elements:Part[][]=[];
  if(!standalone&&container)elements.push([{text:container,italic:true}]);
  if(s.type==='chapter'){
    const editors=namedAuthors(s.editors).map(e=>mlaName(e,false));
    if(editors.length)elements.push([{text:'edited by '+(editors.length===1?editors[0]:editors.length===2?`${editors[0]} and ${editors[1]}`:`${editors[0]} et al.`)}]);
  }
  if(edition&&(s.type==='book'||s.type==='chapter'))elements.push([{text:`${edition} ed.`}]);
  if(s.type==='journal'){
    if(clean(s.volume))elements.push([{text:'vol. '+clean(s.volume)}]);
    if(clean(s.issue))elements.push([{text:'no. '+clean(s.issue)}]);
  }
  // The publisher is omitted when it is the same as the website or container name.
  if(publisher&&(s.type==='book'||s.type==='chapter'||(publisher.toLowerCase()!==container.toLowerCase()&&s.type==='website')))elements.push([{text:publisher}]);
  if(date)elements.push([{text:date}]);
  if(pages&&s.type!=='website'&&s.type!=='video')elements.push([{text:pages}]);
  if(location)elements.push([{text:location}]);
  elements.forEach((element,i)=>{parts.push(...element);parts.push({text:i<elements.length-1?', ':'. '})});
  if((s.type==='website'||s.type==='video'||(s.type==='news'&&url))&&s.accessed)parts.push({text:mlaAccessed(s.accessed)});
  const out=join(parts);
  return out;
}
function mlaInText(s:Source){
  const named=namedAuthors(s.authors);
  let who:string;
  if(!named.length)who=shortTitle(s,'mla');
  else if(named.length===1)who=lastName(named[0]);
  else if(named.length===2)who=`${lastName(named[0])} and ${lastName(named[1])}`;
  else who=`${lastName(named[0])} et al.`;
  const page=clean(s.pages).split(/[-–—,]/)[0]?.trim();
  return `(${who}${page&&s.type!=='website'&&s.type!=='video'?' '+page:''})`;
}

// ---------- Harvard (Cite Them Right) ----------
function harvardAccessed(iso:string){
  const d=parseIso(iso);
  return d?` (Accessed: ${d.day} ${MONTHS[d.month-1]} ${d.year})`:'';
}
function harvard(s:Source,mode:TitleCase):Part[]{
  const authors=harvardAuthors(s.authors);
  const title=caseFor('harvard',s.title,mode,'work');
  const container=caseFor('harvard',s.container,mode,'container');
  const {year,month,day}=validDate(s);
  const doi=normaliseDoi(s.doi),url=clean(s.url),link=doi||url;
  const edition=editionText(s.edition);
  const publisher=clean(s.publisher),place=clean(s.place);
  const imprint=place&&publisher?`${place}: ${publisher}`:publisher||place;
  const yearText=`(${year||'no date'})`;
  const parts:Part[]=[];
  const italicTitle=['book','website','video'].includes(s.type);
  const titlePart:Part=italicTitle?{text:title,italic:true}:{text:`‘${title}’`};
  // Author (year) Title … ; without an author: Title (year) …
  if(authors)parts.push({text:authors+' '+yearText+' '},titlePart);
  else parts.push(titlePart,{text:' '+yearText});
  const pages=clean(s.pages)?`${isRange(s.pages)?'pp.':'p.'} ${pageRange(s.pages,'–')}`:'';
  switch(s.type){
    case 'book':
      parts.push({text:'. '});
      if(edition&&edition!=='1st')parts.push({text:`${edition} edn. `});
      if(imprint)parts.push({text:period(imprint)+' '});
      break;
    case 'chapter':{
      const editors=namedAuthors(s.editors).map(harvardEditorName);
      const ed=editors.length?(editors.length<=3?(editors.length===1?editors[0]:`${editors.slice(0,-1).join(', ')} and ${editors[editors.length-1]}`):`${editors[0]} et al.`)+(editors.length>1?' (eds) ':' (ed.) '):'';
      parts.push({text:', in '+ed},{text:container,italic:true},{text:'. '});
      if(edition&&edition!=='1st')parts.push({text:`${edition} edn. `});
      parts.push({text:(imprint||'')+(pages?(imprint?', ':'')+pages:'')});
      parts.push({text:imprint||pages?'. ':''});
      break;
    }
    case 'journal':
      parts.push({text:', '},{text:container,italic:true});
      if(clean(s.volume))parts.push({text:', '+clean(s.volume)+(clean(s.issue)?`(${clean(s.issue)})`:'')});
      else if(clean(s.issue))parts.push({text:`, (${clean(s.issue)})`});
      if(pages)parts.push({text:', '+pages});
      parts.push({text:'. '});
      break;
    case 'news':
      parts.push({text:', '},{text:container,italic:true});
      if(month)parts.push({text:`, ${day?day+' ':''}${MONTHS[month-1]}`});
      if(pages)parts.push({text:', '+pages});
      parts.push({text:'. '});
      break;
    case 'website':
    case 'video':
      parts.push({text:'. '});
      if(s.type==='video'&&container)parts.push({text:period(container)+' '});
      break;
  }
  if(link)parts.push({text:`Available at: ${link}`+(s.accessed&&(url||doi)?harvardAccessed(s.accessed):'')+'.'});
  return join(parts);
}
function harvardInText(s:Source){
  const named=namedAuthors(s.authors);
  const year=validDate(s).year||'no date';
  let who:string;
  if(!named.length)who=shortTitle(s,'harvard');
  else if(named.length<=3)who=named.length===1?lastName(named[0]):`${named.slice(0,-1).map(lastName).join(', ')} and ${lastName(named[named.length-1])}`;
  else who=`${lastName(named[0])} et al.`;
  return `(${who}, ${year})`;
}

function shortTitle(s:Source,style:Style){
  const words=clean(s.title).split(' ');
  const short=words.slice(0,4).join(' ')+(words.length>4?'…':'');
  const italic=['book','website','video'].includes(s.type);
  if(style==='harvard'&&!italic)return `‘${short}’`;
  return italic?short:`“${short}”`;
}

export function formatCitation(s:Source,style:Style,mode:TitleCase='keep'):Citation{
  const parts=style==='apa'?apa(s,mode):style==='mla'?mla(s,mode):harvard(s,mode);
  const {plain,html}=render(parts);
  const inText=style==='apa'?apaInText(s):style==='mla'?mlaInText(s):harvardInText(s);
  return {parts,inText,plain,html};
}

/** Alphabetical order used by all three styles: by the first element of the reference, ignoring a leading article. */
export function sortReferences<T extends {plain:string}>(items:T[]){
  const key=(text:string)=>text.replace(/^[“‘"']/,'').replace(/^(the|a|an)\s+/i,'').toLowerCase();
  return [...items].sort((a,b)=>key(a.plain).localeCompare(key(b.plain)));
}

/** A whole reference list as a standalone HTML document with hanging indents. */
export function bibliographyHtml(title:string,htmlItems:string[]){
  return `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>`+
    '<style>body{font-family:"Times New Roman",Times,serif;font-size:12pt;line-height:2;max-width:40em;margin:2em auto;padding:0 1em}h1{font-size:12pt;text-align:center}p{margin:0;padding-left:.5in;text-indent:-.5in}</style>'+
    `</head><body><h1>${escapeHtml(title)}</h1>\n${htmlItems.map(item=>`<p>${item}</p>`).join('\n')}\n</body></html>\n`;
}
