/**
 * Resume Builder import: turns the text of an existing resume (from a PDF, Word file or text file) into the builder's
 * fields. It is a best guess from headings, dates, bullets and contact patterns; the person checks every field
 * afterwards. No imports beyond the resume model, so it runs in the browser and in unit tests.
 */
import {emptyItem,uid,KIND_FIELDS,type Personal,type ResumeItem,type ResumeSection,type SectionKind} from './resume-builder';

export type ImportedResume={personal:Personal;sections:ResumeSection[]};

// Headings written out exactly (any letter case).
const HEADINGS:[SectionKind,RegExp][]=[
  ['summary',/^(professional\s+|career\s+|personal\s+|executive\s+)?(summary|profile|objective|about(\s+me)?|statement|overview|introduction)$/],
  ['experience',/^((work|professional|employment|career|relevant|industry)\s+)?(experience|history|background)$|^employment$|^work$|^experience$/],
  ['education',/^(education|academic(s|\s+background|\s+qualifications)?|qualifications|education\s+(and|&)\s+training)$/],
  ['skills',/^((technical|key|core|professional|soft|hard|it|computer)\s+)?(skills|competencies|expertise|technologies|skill\s+set|skillset|strengths)$|^skills?\s+(and|&)\s+\w+$|^tools(\s+(and|&)\s+technologies)?$/],
  ['projects',/^((key|selected|personal|academic|notable)\s+)?projects?$/],
  ['certifications',/^(certifications?|certificates?|licen[cs]es(\s+(and|&)\s+certifications)?|courses|training|certifications?\s+(and|&)\s+\w+)$/],
  ['languages',/^languages?(\s+skills)?$/],
  ['custom',/^(awards?|achievements?|honou?rs(\s+(and|&)\s+awards)?|interests|hobbies(\s+(and|&)\s+interests)?|volunteer(ing|\s+experience|\s+work)?|publications?|references?|activities|extra[-\s]?curricular(\s+activities)?|memberships?|affiliations?|additional\s+information|leadership|accomplishments?)$/]
];
// Words that make a short line in capitals (or ending in ":") a heading, e.g. "TECHNICAL SKILLS & CORE COMPETENCIES"
// or "KEY TECHNICAL PROJECTS". Checked in this order, so "PROGRAMMING LANGUAGES" is skills, not languages.
const HEADING_WORDS:[SectionKind,RegExp][]=[
  ['skills',/\bprogramming\s+languages?\b|\bskills?\b|\bcompeten(?:cies|ces)\b|\bexpertise\b|\btechnolog(?:y|ies)\b|\btech\s+stack\b|\btoolkit\b|\btools\b/],
  ['experience',/\bexperience\b|\bemployment\b|\bwork\s+history\b|\bcareer\s+history\b/],
  ['education',/\beducation\b|\bacademic|\bqualifications?\b/],
  ['projects',/\bprojects\b/],
  ['certifications',/\bcertific|\blicen[cs]es?\b|\bcourses\b|\btrainings?\b/],
  ['languages',/\blanguages?\b/],
  ['summary',/\bsummary\b|\bprofile\b|\bobjective\b|\babout\s+me\b|\bstatement\b|\boverview\b/],
  ['custom',/\bawards?\b|\bachievements?\b|\bhonou?rs\b|\binterests\b|\bhobbies\b|\bvolunteer|\bpublications?\b|\breferences?\b|\bactivities\b|\bmemberships?\b|\baffiliations?\b|\bleadership\b|\baccomplishments?\b|\btraits\b|\bstrengths\b|\bextra[-\s]?curricular\b|\badditional\s+information\b|\bpersonal\s+(?:information|details|data)\b/]
];
// The other words such a heading may have. Every word must be one of these or a section word, so a job title or
// company in capitals ("EDUCATION CONSULTANT", "LEADERSHIP COACH", "ACME TECHNOLOGIES LTD") is not a heading.
const HEADING_FILLER=new Set(('key core technical professional relevant selected academic personal work career additional other my '+
  'areas area of and & in main notable industry soft hard it computer programming software digital tech stack history about me '+
  'internships internship proficiencies proficiency extra curricular information details data highlights set').split(' '));

const MONTH='(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';
const DATE=`(?:${MONTH}\\s*,?\\s*\\d{4}|\\d{1,2}\\s*[/.-]\\s*\\d{4}|(?:19|20)\\d{2})`;
const RANGE=new RegExp(`(${DATE})\\s*(?:-|–|—|to|until)\\s*(${DATE}|present|current|now|today|ongoing)`,'i');
const SINGLE=new RegExp(`(${DATE})`,'i');
// Bullet signs, including the Symbol/Wingdings private-use bullets that Word and PDF exports use.
const BULLET_SIGNS='•●▪◦‣⁃∙·■□➢➤►▸✓✔\\-–*\\uf0a7\\uf0b7\\uf076\\uf0d8\\uf0fc';
const BULLET=new RegExp(`^\\s*(?:[${BULLET_SIGNS}]|\\d{1,2}[.)])\\s*`);
const BULLET_ONLY=new RegExp(`^\\s*[${BULLET_SIGNS}]\\s*$`);
const EMAIL=/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
const PHONE=/(?:\+?\d[\d\s().-]{7,}\d)/;
const LINK=/(?:https?:\/\/\S+|www\.\S+|(?:linkedin|github|gitlab|behance|dribbble|medium)\.com\/\S+|\b[\w-]+\.(?:dev|io|me|design)(?:\/\S*)?\b)/i;

const clean=(line:string)=>line.replace(/[ \t]+/g,' ').replace(/\s{2,}/g,' ').trim();
const headingKey=(line:string)=>clean(line).replace(/[:|•\-–—_=*#]+$/,'').replace(/^[#*\s]+/,'').trim().toLowerCase().replace(/\s+/g,' ');
const titleCase=(text:string)=>text.toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase());
const isBullet=(line:string)=>BULLET.test(line)&&!!line.replace(BULLET,'').trim();

/** The section kind a line names, when it is a section heading. */
export function headingKind(line:string):SectionKind|null{
  const key=headingKey(line);
  if(!key||key.length>50)return null;
  for(const [kind,pattern] of HEADINGS)if(pattern.test(key))return kind;
  // A short line in capitals or ending in ":" that names a section, without dates, contact details or sentences.
  const text=clean(line),letters=text.replace(/[^a-z]/gi,'');
  const caps=letters.length>=3&&letters===letters.toUpperCase();
  const words=key.split(' ');
  if(!(caps||/:\s*$/.test(text))||words.length>6||/[\d@|,–—]|[.!?]$/.test(text.replace(/:\s*$/,'')))return null;
  if(!words.every(w=>HEADING_FILLER.has(w)||HEADING_WORDS.some(([,pattern])=>pattern.test(w))))return null;
  for(const [kind,pattern] of HEADING_WORDS)if(pattern.test(key))return kind;
  return null;
}

/** Start, end and "current" from a line, and the line without its dates. */
export function takeDates(line:string){
  const tidy=(text:string)=>clean(text.replace(/\(\s*\)/g,'').replace(/[\s|,·•(–—-]+$/,'').replace(/^[\s|,·•)–—-]+/,''));
  const range=line.match(RANGE);
  if(range){
    const current=/^(present|current|now|today|ongoing)$/i.test(range[2]);
    return {start:clean(range[1]),end:current?'':clean(range[2]),current,rest:tidy(line.replace(range[0],' '))};
  }
  const single=line.match(SINGLE);
  if(single)return {start:'',end:clean(single[1]),current:false,rest:tidy(line.replace(single[0],' '))};
  return null;
}

/** "Title — Employer | Place": em dashes and bars first; a spaced en dash or hyphen only when there are none. */
function parts(text:string){
  const strong=text.split(/\s*[|—]\s*/).map(clean).filter(Boolean);
  return strong.length>1?strong:text.split(/\s+[–-]\s+/).map(clean).filter(Boolean);
}
/** A comma list that keeps commas inside brackets: "MS Office (Excel, Word), Jira". */
function listItems(text:string){
  const out:string[]=[];let depth=0,current='';
  for(const ch of text){
    if(ch==='('||ch==='[')depth++;
    else if((ch===')'||ch===']')&&depth)depth--;
    if(!depth&&/[,;|•·●▪]/.test(ch)){if(current.trim())out.push(clean(current));current='';continue}
    current+=ch;
  }
  if(current.trim())out.push(clean(current));
  return out;
}
const linkText=(url:string)=>url.replace(/^https?:\/\//i,'').replace(/^www\./i,'').replace(/\/+$/,'');

/** Name, job title and contact details from the lines above the first section. Returns the pieces it did not use. */
function readHeader(lines:string[]){
  const personal:Personal={name:'',jobTitle:'',email:'',phone:'',location:'',links:''};
  const links:string[]=[],rest:string[]=[];
  for(const line of lines){
    // A line without contact details right under the name is the job title or tagline, kept whole.
    const contact=EMAIL.test(line)||LINK.test(line)||(PHONE.test(line)&&(line.match(PHONE)?.[0].replace(/\D/g,'').length??0)>=8);
    if(personal.name&&!personal.jobTitle&&!contact&&line.length<=110&&!line.includes(',')){personal.jobTitle=line.split(/\s*[|•·]\s*/).filter(Boolean).join(' | ');continue}
    for(let token of line.split(/\s*[|•·●▪]\s*|\s{3,}|\s+[–—]\s+/).map(clean).filter(Boolean)){
      const email=token.match(EMAIL);
      if(email){if(!personal.email)personal.email=email[0];token=clean(token.replace(email[0],'').replace(/^(e-?mail|mail)\s*:?\s*/i,''));if(!token)continue}
      const link=token.match(LINK);
      if(link){links.push(linkText(link[0].replace(/[),.;]+$/,'')));token=clean(token.replace(link[0],''));if(!token)continue}
      const phone=token.match(PHONE);
      if(phone&&phone[0].replace(/\D/g,'').length>=8&&!RANGE.test(token)){if(!personal.phone)personal.phone=clean(phone[0]);token=clean(token.replace(phone[0],'').replace(/^(phone|tel|mobile|cell|ph)\s*:?\s*/i,''));if(!token)continue}
      token=token.replace(/^(address|location)\s*:\s*/i,'');
      if(!personal.name&&token.length<=60&&!/\d/.test(token)&&/[a-z]/i.test(token)){personal.name=token;continue}
      if(!personal.location&&token.length<=80&&(token.includes(',')||/^[A-Z][a-zA-Z .'-]+$/.test(token))&&token.split(/\s+/).length<=6&&!/^(linkedin|github|portfolio|website|behance|dribbble|twitter|x)$/i.test(token)){personal.location=token;continue}
      rest.push(token);
    }
  }
  personal.links=[...new Set(links)].join('\n');
  // A name written in capitals reads better in title case.
  if(personal.name&&personal.name===personal.name.toUpperCase())personal.name=titleCase(personal.name);
  return {personal,rest};
}

const datesOnly=(line:string|undefined)=>{if(!line||isBullet(line))return false;const d=takeDates(clean(line));return !!d&&!d.rest};

function entries(lines:string[],kind:SectionKind):ResumeItem[]{
  const items:ResumeItem[]=[];
  let current:ResumeItem|null=null,lastWasBullet=false;
  const details:string[]=[];
  const hasLocation=!!KIND_FIELDS[kind].fields.location;
  const finish=()=>{if(current){current.details=details.splice(0).join('\n');items.push(current)}current=null};
  lines.forEach((raw,index)=>{
    const line=clean(raw);
    if(!line)return;
    if(isBullet(line)){
      if(!current)current=emptyItem();
      details.push(line.replace(BULLET,'').trim());lastWasBullet=true;return;
    }
    // A wrapped bullet continues on a line starting in lower case (PDF lines are already joined by position).
    if(lastWasBullet&&details.length&&/^[a-z(]/.test(line)){details[details.length-1]+=' '+line;return}
    const dates=takeDates(line);
    // A new entry starts after details, at a second date, after a dateless title and subtitle, or at a title whose
    // dates are on the next line. Other dateless lines under a dated title (e.g. "CGPA 3.6") belong to that entry.
    const dated=!!current&&!!(current.start||current.end);
    const startsNew=!current||details.length>0||(!!dates&&dated)||(!!current.title&&!!current.subtitle&&!dates&&!dated)||(dated&&!dates&&!!current.title&&datesOnly(lines[index+1]));
    if(startsNew){finish();current=emptyItem()}
    const item=current!;
    lastWasBullet=false;
    const text=dates?dates.rest:line;
    if(dates&&!item.start&&!item.end){item.start=dates.start;item.end=dates.end;item.current=dates.current}
    if(!text)return;
    if(!item.title){
      // "Job title at Employer" on one line.
      const at=text.match(/^(.{2,80}?)\s+(?:at|@)\s+(.{2,80})$/i);
      if(at&&(kind==='experience'||kind==='custom')){item.title=at[1];item.subtitle=at[2];return}
      const p=parts(text);
      item.title=p[0]||'';
      if(p[1])item.subtitle=p[1];
      if(p[2]&&hasLocation)item.location=p.slice(2).join(', ');
      return;
    }
    if(!item.subtitle){
      const p=parts(text);
      item.subtitle=p[0];
      if(p[1]&&hasLocation&&!item.location)item.location=p.slice(1).join(', ');
      return;
    }
    if(hasLocation&&!item.location&&text.length<=60&&text.includes(',')&&!/[.!?]$/.test(text)){item.location=text;return}
    details.push(text);
  });
  finish();
  return items.filter(i=>i.title||i.subtitle||i.details).slice(0,60);
}

function skillItems(lines:string[]):ResumeItem[]{
  const groups:ResumeItem[]=[],loose:string[]=[];
  for(const raw of lines){
    const line=clean(raw).replace(BULLET,'');
    if(!line)continue;
    const labelled=line.match(/^([^:,]{2,40}):\s*(.+)$/);
    if(labelled){groups.push({...emptyItem(),title:labelled[1],details:listItems(labelled[2]).join(', ')});continue}
    // A line without a label continues the previous group when that group's list ended mid-line (a wrapped line).
    if(groups.length&&!loose.length&&/^[a-z(]|^[A-Z][a-z]+(\s[A-Z][a-z]+)?$/.test(line)&&line.split(' ').length<=3){groups[groups.length-1].details+=' '+line;continue}
    loose.push(...listItems(line));
  }
  if(loose.length)groups.push({...emptyItem(),details:[...new Set(loose)].join(', ')});
  return groups.slice(0,60);
}

function languageItems(lines:string[]):ResumeItem[]{
  const out:ResumeItem[]=[];
  for(const raw of lines)for(const part of listItems(clean(raw).replace(BULLET,''))){
    const m=part.match(/^(.+?)\s*(?:[(:\-–—]\s*(.+?)\)?)?$/);
    if(m)out.push({...emptyItem(),title:clean(m[1]),subtitle:clean(m[2]||'')});
  }
  return out.slice(0,60);
}

function certificationItems(lines:string[]):ResumeItem[]{
  return lines.map(clean).filter(Boolean).map(line=>{
    const text=line.replace(BULLET,'');
    const dates=takeDates(text);
    const body=dates?dates.rest:text;
    const p=body.split(/\s*[|—]\s*|\s+[–-]\s+|,\s+(?=[A-Z])/).filter(Boolean);
    return {...emptyItem(),title:p[0]||body,subtitle:p.slice(1).join(', '),end:dates?(dates.end||dates.start):''};
  }).slice(0,60);
}

/** A section that is only a list ("Teamwork | Leadership | ..."): one entry whose details are the list. */
function listBlock(lines:string[]):ResumeItem[]|null{
  if(lines.some(l=>isBullet(l)||takeDates(l)))return null;
  const items=listItems(lines.join(' '));
  return items.length>=3?[{...emptyItem(),details:items.join('\n')}]:null;
}

export type PdfTextItem={str?:string;transform?:number[];width?:number;fontName?:string};
/** The lines of a PDF page from pdf.js text items: grouped by baseline, left to right. A small gap is a space; a wide
 *  gap (e.g. a job title on the left and its dates on the right) becomes " | ". A wrapped bullet line (same font and
 *  size, starting at the bullet's text) is joined to its bullet. */
export function pdfLines(items:PdfTextItem[]):string[]{
  type Piece={x:number;w:number;size:number;s:string;font:string};
  const rows=new Map<number,Piece[]>();
  for(const item of items){
    if(typeof item.str!=='string'||!item.str.trim())continue;
    const t=item.transform??[1,0,0,1,0,0],y=Math.round(t[5]/2)*2;
    rows.set(y,[...(rows.get(y)??[]),{x:t[4],w:item.width||0,size:Math.hypot(t[2],t[3])||10,s:item.str,font:item.fontName||''}]);
  }
  const out:string[]=[];
  let bullet:{textX:number;font:string;size:number;y:number}|null=null;
  for(const [y,row] of [...rows.entries()].sort((a,b)=>b[0]-a[0])){
    row.sort((a,b)=>a.x-b.x);
    let line='';
    row.forEach((piece,i)=>{
      if(i){const prev=row[i-1],gap=piece.x-(prev.x+prev.w);if(gap>prev.size*2.5)line=line.trimEnd()+' | ';else if(gap>prev.size*0.15&&!line.endsWith(' ')&&!piece.s.startsWith(' '))line+=' '}
      line+=piece.s;
    });
    const first=row[0],last=row[row.length-1];
    if(isBullet(line)){
      // Where the bullet's text starts: the piece after a separate bullet sign, or just after the sign.
      const textX=BULLET_ONLY.test(first.s)&&row[1]?row[1].x:first.x+first.size*0.6;
      bullet={textX,font:last.font,size:last.size,y};
      out.push(line);continue;
    }
    if(bullet&&out.length&&first.x>=bullet.textX-2&&(!bullet.font||!first.font||first.font===bullet.font)&&Math.abs(first.size-bullet.size)<=0.6&&bullet.y-y<=bullet.size*2.4&&!headingKind(line)){
      out[out.length-1]+=' '+line.trim();bullet.y=y;continue;
    }
    bullet=null;
    out.push(line);
  }
  return out;
}

/** Builds resume fields from the text of an existing resume. `links` are web addresses found in the file itself
 *  (PDF link annotations, Word hyperlinks); a mailto: link gives the email when the text has none. */
export function resumeFromText(text:string,links:string[]=[]):ImportedResume{
  const lines=text.replace(/\r/g,'').split('\n').map(clean);
  const blocks:{kind:SectionKind;heading:string;lines:string[]}[]=[];
  const head:string[]=[];
  for(const line of lines){
    if(!line)continue;
    const kind=headingKind(line);
    if(kind){
      const label=clean(line).replace(/[:|•\-–—_=*#]+$/,'').trim();
      blocks.push({kind,heading:kind==='custom'?titleCase(label):KIND_FIELDS[kind].heading,lines:[]});
      continue;
    }
    if(blocks.length)blocks[blocks.length-1].lines.push(line);else head.push(line);
  }
  // Header: the first lines up to the contact details; longer text before any heading is a summary.
  const headerLines:string[]=[],intro:string[]=[];
  for(const [i,line] of head.entries()){
    if(i<6&&(line.length<=110||EMAIL.test(line)||PHONE.test(line)))headerLines.push(line);else intro.push(line);
  }
  const {personal,rest}=readHeader(headerLines);
  const web:string[]=[];
  for(const url of links){
    if(/^mailto:/i.test(url)){const email=url.replace(/^mailto:/i,'').split('?')[0];if(!personal.email&&EMAIL.test(email))personal.email=email;continue}
    if(/^https?:\/\//i.test(url)||/^www\./i.test(url))web.push(linkText(url));
  }
  personal.links=[...new Set([...personal.links.split('\n').filter(Boolean),...web])].slice(0,8).join('\n');
  const sections:ResumeSection[]=[];
  const introText=[...rest.filter(t=>t.split(/\s+/).length>=6),...intro].join(' ').trim();
  if(introText&&!blocks.some(b=>b.kind==='summary'))sections.push({id:uid(),kind:'summary',heading:'Profile',text:introText.slice(0,5000),items:[]});
  for(const block of blocks){
    if(!block.lines.length)continue;
    const base={id:uid(),kind:block.kind,heading:block.heading,text:'',items:[] as ResumeItem[]};
    if(block.kind==='summary'){
      const existing=sections.find(s=>s.kind==='summary');
      const body=block.lines.map(l=>l.replace(BULLET,'')).join(' ').slice(0,5000);
      if(existing)existing.text=(existing.text+' '+body).trim().slice(0,5000);else sections.push({...base,text:body});
      continue;
    }
    const items=block.kind==='skills'?skillItems(block.lines):block.kind==='languages'?languageItems(block.lines)
      :block.kind==='certifications'?certificationItems(block.lines):(block.kind==='custom'&&listBlock(block.lines))||entries(block.lines,block.kind);
    if(!items.length)continue;
    // Two blocks of the same kind (e.g. "Skills" twice) are merged, except custom sections.
    const same=block.kind!=='custom'&&sections.find(s=>s.kind===block.kind);
    if(same)same.items.push(...items.slice(0,60-same.items.length));else sections.push({...base,items});
  }
  return {personal,sections:sections.slice(0,30)};
}
