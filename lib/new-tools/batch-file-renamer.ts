import {sanitizeSegment,splitExtension,uniquePaths} from './archive-paths';

/** Rename rules for the Batch File Renamer. They run in order on each file name; disabled rules are skipped. */
export type ReplaceRule={type:'replace';find:string;replace:string;regex:boolean;caseSensitive:boolean};
export type RemoveRule={type:'remove';text:string;first:number;last:number;digits:boolean;symbols:boolean};
export type AddRule={type:'add';prefix:string;suffix:string};
export type NumberRule={type:'number';start:number;step:number;pad:number;position:'prefix'|'suffix'|'replace';separator:string};
export type CaseRule={type:'case';mode:'lower'|'upper'|'title'|'sentence'|'kebab'|'snake'};
export type CleanRule={type:'clean';trim:boolean;collapse:boolean;spaces:'keep'|'-'|'_'|'remove'};
export type ExtensionRule={type:'extension';mode:'keep'|'lower'|'upper'|'change'|'remove';value:string};
export type RuleBody=ReplaceRule|RemoveRule|AddRule|NumberRule|CaseRule|CleanRule|ExtensionRule;
export type RenameRule=RuleBody&{id:number;enabled:boolean};

export type RenameInput={name:string;size:number;lastModified:number};
export type SortKey='original'|'name'|'size'|'date';
export type RenameOptions={
  /** Apply the text rules to the extension too (off: only the part before the last dot changes). */
  includeExtension:boolean;sort:SortKey;descending:boolean;
  /** Replace invalid characters, fill empty names and add " (2)" to duplicates instead of reporting them. */
  autoFix:boolean;today?:Date;
};
export type RenameResult={index:number;original:string;renamed:string;changed:boolean;problems:string[]};
export type RenamePreview={results:RenameResult[];errors:{id:number;message:string}[];problems:number};

export const RULE_DEFAULTS:{[K in RuleBody['type']]:Extract<RuleBody,{type:K}>}={
  replace:{type:'replace',find:'',replace:'',regex:false,caseSensitive:false},
  remove:{type:'remove',text:'',first:0,last:0,digits:false,symbols:false},
  add:{type:'add',prefix:'',suffix:''},
  number:{type:'number',start:1,step:1,pad:3,position:'prefix',separator:'-'},
  case:{type:'case',mode:'lower'},
  clean:{type:'clean',trim:true,collapse:true,spaces:'keep'},
  extension:{type:'extension',mode:'lower',value:''}
};

const INVALID=/[<>:"/\\|?*\u0000-\u001f]/;
const RESERVED=/^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(\..*)?$/i;
const pad2=(n:number)=>String(n).padStart(2,'0');
export const isoDate=(date:Date)=>`${date.getFullYear()}-${pad2(date.getMonth()+1)}-${pad2(date.getDate())}`;
const escapeRegex=(text:string)=>text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');

/** Words for kebab-case and snake_case: splits on spaces, punctuation and camelCase boundaries. */
function words(text:string){
  return text.replace(/([\p{Ll}\p{N}])(\p{Lu})/gu,'$1 $2').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}
function changeCase(text:string,mode:CaseRule['mode']){
  switch(mode){
    case 'lower':return text.toLowerCase();
    case 'upper':return text.toUpperCase();
    case 'title':return text.toLowerCase().replace(/(^|[\s_\-.(\[])(\p{L})/gu,(_m,lead:string,letter:string)=>lead+letter.toUpperCase());
    case 'sentence':{const lower=text.toLowerCase();return lower.replace(/\p{L}/u,letter=>letter.toUpperCase())}
    case 'kebab':return words(text).join('-').toLowerCase();
    case 'snake':return words(text).join('_').toLowerCase();
  }
}

/** Validates a rule that can fail (an invalid regular expression). */
export function ruleError(rule:RenameRule){
  if(rule.type==='replace'&&rule.enabled&&rule.regex&&rule.find){
    try{new RegExp(rule.find,'g')}catch(error){return 'Invalid regular expression: '+((error as Error).message.replace(/^Invalid regular expression: /,''))}
  }
  return null;
}

function applyText(text:string,rule:RuleBody,context:{index:number;count:number;input:RenameInput;today:Date}):string{
  switch(rule.type){
    case 'replace':{
      if(!rule.find)return text;
      const flags='g'+(rule.caseSensitive?'':'i');
      if(rule.regex)return text.replace(new RegExp(rule.find,flags),rule.replace);
      return text.replace(new RegExp(escapeRegex(rule.find),flags),()=>rule.replace);
    }
    case 'remove':{
      let out=text;
      if(rule.text)out=out.split(rule.text).join('');
      const first=Math.max(0,Math.floor(rule.first||0)),last=Math.max(0,Math.floor(rule.last||0));
      if(first)out=Array.from(out).slice(first).join('');
      if(last){const chars=Array.from(out);out=chars.slice(0,Math.max(0,chars.length-last)).join('')}
      if(rule.digits)out=out.replace(/\p{N}/gu,'');
      if(rule.symbols)out=out.replace(/[^\p{L}\p{N}\s._-]/gu,'');
      return out;
    }
    case 'add':{
      const {base,ext}=splitExtension(context.input.name);
      const digits=String(context.count).length;
      const tokens:Record<string,string>={n:String(context.index+1).padStart(digits,'0'),name:base,ext,date:isoDate(new Date(context.input.lastModified||Date.now())),today:isoDate(context.today)};
      const fill=(value:string)=>value.replace(/\{(n|name|ext|date|today)\}/g,(_m,key:string)=>tokens[key]);
      return fill(rule.prefix)+text+fill(rule.suffix);
    }
    case 'number':{
      const value=Math.round((Number.isFinite(rule.start)?rule.start:1)+context.index*(Number.isFinite(rule.step)?rule.step:1));
      const padded=(value<0?'-':'')+String(Math.abs(value)).padStart(Math.max(0,Math.min(12,Math.floor(rule.pad||0))),'0');
      if(rule.position==='replace')return padded;
      return rule.position==='prefix'?padded+rule.separator+text:text+rule.separator+padded;
    }
    case 'case':return changeCase(text,rule.mode);
    case 'clean':{
      let out=text;
      if(rule.collapse)out=out.replace(/\s{2,}/g,' ');
      if(rule.trim)out=out.trim();
      if(rule.spaces!=='keep')out=out.replace(/\s+/g,rule.spaces==='remove'?'':rule.spaces);
      return out;
    }
    case 'extension':return text;
  }
}

function applyExtension(ext:string,rule:ExtensionRule){
  switch(rule.mode){
    case 'keep':return ext;
    case 'lower':return ext.toLowerCase();
    case 'upper':return ext.toUpperCase();
    case 'remove':return '';
    case 'change':return rule.value.trim().replace(/^\.+/,'').replace(/[<>:"/\\|?*\u0000-\u001f\s]/g,'');
  }
}

/** Problems that stop a name being used on Windows, macOS or Linux. */
export function nameProblems(name:string){
  const problems:string[]=[];
  if(!name.trim())problems.push('The name is empty.');
  else{
    const bad=[...new Set(Array.from(name).filter(char=>INVALID.test(char)))];
    if(bad.length)problems.push('Contains characters that are not allowed in file names: '+bad.map(c=>c<' '?'control character':c).join(' '));
    if(RESERVED.test(name))problems.push('This name is reserved by Windows.');
    if(/[. ]$/.test(name))problems.push('Ends with a dot or a space.');
    if(name.length>255)problems.push('Longer than 255 characters.');
  }
  return problems;
}

function sorted(files:RenameInput[],sort:SortKey,descending:boolean){
  const order=files.map((file,index)=>({file,index}));
  const collator=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
  if(sort!=='original')order.sort((a,b)=>sort==='name'?collator.compare(a.file.name,b.file.name):sort==='size'?a.file.size-b.file.size:a.file.lastModified-b.file.lastModified||a.index-b.index);
  if(descending)order.reverse();
  return order;
}

/** Runs the rule pipeline on every file and reports invalid rules, invalid names and duplicates. */
export function previewRename(files:RenameInput[],rules:RenameRule[],options:RenameOptions):RenamePreview{
  const errors:{id:number;message:string}[]=[];
  const active=rules.filter(rule=>{
    if(!rule.enabled)return false;
    const error=ruleError(rule);
    if(error){errors.push({id:rule.id,message:error});return false}
    return true;
  });
  const today=options.today??new Date();
  const order=sorted(files,options.sort,options.descending);
  const results:RenameResult[]=order.map(({file,index},position)=>{
    const split=splitExtension(file.name);
    let text=options.includeExtension?file.name:split.base;
    let ext=options.includeExtension?'':split.ext;
    for(const rule of active){
      if(rule.type==='extension'){
        if(options.includeExtension){const parts=splitExtension(text);const next=applyExtension(parts.ext,rule);text=parts.base+(next?'.'+next:'')}
        else ext=applyExtension(ext,rule);
      }else text=applyText(text,rule,{index:position,count:files.length,input:file,today});
    }
    const renamed=text+(ext?'.'+ext:'');
    return {index,original:file.name,renamed,changed:renamed!==file.name,problems:[]};
  });
  if(options.autoFix){
    for(const result of results)if(nameProblems(result.renamed).length)result.renamed=sanitizeSegment(result.renamed,240)||'file';
    const unique=uniquePaths(results.map(result=>result.renamed));
    results.forEach((result,i)=>{result.renamed=unique[i];result.changed=result.renamed!==result.original});
  }
  const seen=new Map<string,number>();
  for(const result of results){const key=result.renamed.toLowerCase();seen.set(key,(seen.get(key)??0)+1)}
  let problems=0;
  for(const result of results){
    result.problems=nameProblems(result.renamed);
    if((seen.get(result.renamed.toLowerCase())??0)>1)result.problems.push('Another file gets the same name.');
    if(result.problems.length)problems++;
  }
  return {results,errors,problems};
}

/** CSV with the old and new names. Cells that a spreadsheet would run as a formula are prefixed with an apostrophe. */
export function mappingCsv(results:RenameResult[]){
  const cell=(value:string)=>{
    const safe=/^[=+\-@\t\r]/.test(value)?"'"+value:value;
    return /[",\r\n]|^\s|\s$/.test(safe)?'"'+safe.replace(/"/g,'""')+'"':safe;
  };
  return ['Original name,New name',...results.map(result=>cell(result.original)+','+cell(result.renamed))].join('\r\n')+'\r\n';
}
