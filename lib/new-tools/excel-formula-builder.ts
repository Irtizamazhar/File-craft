/**
 * Excel Formula Builder: function definitions, argument formatting and validation, formula output, plain-English
 * explanations and worked examples. Pure TypeScript with no imports, so tests can load it directly.
 */
export type Separator=','|';';
export type Category='Lookup'|'Logical'|'Math'|'Count'|'Text'|'Date'|'Financial';
export const CATEGORIES:readonly Category[]=['Lookup','Logical','Math','Count','Text','Date','Financial'];
export type ArgKind='range'|'value'|'number'|'text'|'criteria'|'expr'|'bool'|'select'|'date'|'format';
export type Option={value:string;label:string};
export type ArgDef={key:string;label:string;hint:string;kind:ArgKind;optional?:boolean;placeholder?:string;options?:Option[];initial?:string};
export type GroupDef={label:string;min:number;max:number;fields:ArgDef[]};
/** Formatted argument strings (missing optional arguments are absent) and formatted group rows. */
export type Formatted={args:Record<string,string>;rows:Record<string,string>[]};
export type Example={columns:string[];rows:(string|number)[][];values:Record<string,string>;rowsValues?:Record<string,string>[];result:string|number;note?:string};
export type FormulaDef={
  id:string;name:string;category:Category;summary:string;args:ArgDef[];group?:GroupDef;compat?:string;
  build:(f:Formatted,sep:Separator)=>string;explain:(f:Formatted)=>string;example?:Example;
};
export type Values={args:Record<string,string>;rows:Record<string,string>[]};
export type Issue={field:string;message:string};
export type BuildResult={formula:string|null;errors:Issue[];notes:string[];explanation:string};

const OPERATORS:Option[]=[
  {value:'=',label:'equals'},{value:'<>',label:'does not equal'},{value:'>',label:'greater than'},{value:'>=',label:'greater than or equal to'},
  {value:'<',label:'less than'},{value:'<=',label:'less than or equal to'}
];
export const CRITERIA_OPERATORS=OPERATORS;

// ---------- references ----------
const COLUMN_LIMIT=16384,ROW_LIMIT=1048576;
function columnNumber(letters:string){let n=0;for(const c of letters.toUpperCase())n=n*26+(c.charCodeAt(0)-64);return n}
const CELL=/^(\$?)([A-Za-z]{1,3})(\$?)(\d{1,7})$/;
const COL=/^(\$?)([A-Za-z]{1,3})$/;
const ROW=/^(\$?)(\d{1,7})$/;
function validCell(text:string){const m=CELL.exec(text);if(!m)return false;const c=columnNumber(m[2]),r=Number(m[4]);return c>=1&&c<=COLUMN_LIMIT&&r>=1&&r<=ROW_LIMIT}
function validCol(text:string){const m=COL.exec(text);return !!m&&columnNumber(m[2])<=COLUMN_LIMIT}
function validRowRef(text:string){const m=ROW.exec(text);return !!m&&Number(m[2])>=1&&Number(m[2])<=ROW_LIMIT}
export function isCellRef(text:string){return validCell(text.trim())}
/** A1, A1:B9, A:C, 1:5, named ranges and simple structured references, without a sheet prefix. */
function validArea(text:string){
  if(validCell(text))return true;
  const parts=text.split(':');
  if(parts.length===2){
    const [a,b]=parts;
    return (validCell(a)&&validCell(b))||(validCol(a)&&validCol(b))||(validRowRef(a)&&validRowRef(b));
  }
  if(/^[A-Za-z_\\][A-Za-z0-9_.]*\[[^[\]]+\]$/.test(text))return true;
  return isName(text);
}
function isName(text:string){
  if(!/^[A-Za-z_\\][A-Za-z0-9_.]{0,254}$/.test(text))return false;
  if(/^(TRUE|FALSE)$/i.test(text))return false;
  if(/^[A-Za-z]{1,3}\d+$/.test(text))return false; // looks like a cell reference outside the grid
  if(/^[RrCc]$/.test(text))return false;
  return true;
}
const SHEET_FORBIDDEN=/[:\\/?*[\]]/;
function quoteSheet(name:string){return /^[A-Za-z_][A-Za-z0-9_.]*$/.test(name)&&!/^[A-Za-z]{1,3}\d+$/.test(name)?name:"'"+name.replace(/'/g,"''")+"'"}

/** Validates a cell, range or name, with an optional sheet prefix; quotes sheet names that need it. */
export function normalizeRange(input:string):{value:string;error?:string;note?:string}{
  const text=input.trim();
  if(!text)return {value:'',error:'Enter a cell or range, for example A2:A20.'};
  const bang=text.lastIndexOf('!');
  let sheet='',area=text,note:string|undefined;
  if(bang>=0){
    sheet=text.slice(0,bang);area=text.slice(bang+1);
    if(/^'.*'$/.test(sheet)){
      const inner=sheet.slice(1,-1);
      if(/(^|[^'])'([^']|$)/.test(inner.replace(/''/g,'')))return {value:text,error:'An apostrophe inside a quoted sheet name must be doubled, for example \'Bob\'\'s data\'!A1.'};
      sheet=inner.replace(/''/g,"'");
    }else if(sheet.includes("'"))return {value:text,error:'Put the whole sheet name in single quotes, for example \'Sales 2026\'!A1:B9.'};
    if(!sheet)return {value:text,error:'The sheet name before ! is empty.'};
    if(sheet.length>31)return {value:text,error:'Sheet names can be at most 31 characters long.'};
    if(SHEET_FORBIDDEN.test(sheet))return {value:text,error:'Sheet names cannot contain : \\ / ? * [ or ].'};
    const quoted=quoteSheet(sheet);
    if(quoted.startsWith("'")&&!text.startsWith("'"))note=`The sheet name was put in quotes: ${quoted}.`;
    sheet=quoted;
  }
  if(!validArea(area))return {value:text,error:`“${area}” is not a valid cell, range or name. Use references such as B2, A2:C20, A:A or 2:2.`};
  return {value:uppercaseRefs((sheet?sheet+'!':'')+area),note};
}
function uppercaseRefs(value:string){
  const bang=value.lastIndexOf('!');
  const sheet=bang>=0?value.slice(0,bang+1):'',area=bang>=0?value.slice(bang+1):value;
  if(area.split(':').every(p=>CELL.test(p)||COL.test(p)||ROW.test(p)))return sheet+area.toUpperCase();
  return value;
}

/** F4-style toggle for every cell reference in a reference string: A1 → $A$1 → A$1 → $A1 → A1. */
export function cycleAbsolute(input:string){
  const bang=input.lastIndexOf('!');
  const sheet=bang>=0?input.slice(0,bang+1):'',area=bang>=0?input.slice(bang+1):input;
  const parts=area.split(':');
  if(!parts.every(p=>CELL.test(p.trim())||COL.test(p.trim())||ROW.test(p.trim())))return input;
  const first=parts[0].trim();
  let state=0;
  const m=CELL.exec(first);
  if(m)state=m[1]&&m[3]?1:!m[1]&&m[3]?2:m[1]&&!m[3]?3:0;
  else state=first.startsWith('$')?1:0;
  const next=(state+1)%4;
  const out=parts.map(raw=>{
    const p=raw.trim().replace(/\$/g,'');
    const cell=/^([A-Za-z]{1,3})(\d+)$/.exec(p);
    if(cell){const [,c,r]=cell;return (next===1||next===3?'$':'')+c.toUpperCase()+(next===1||next===2?'$':'')+r}
    // Whole columns or rows only have one part to fix.
    return (next===1||next===3?'$':'')+p.toUpperCase();
  });
  return sheet+out.join(':');
}

// ---------- argument formatting ----------
export function quoteText(text:string){return '"'+text.replace(/"/g,'""')+'"'}
const NUMBER_DOT=/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?%?$/i;
const NUMBER_COMMA=/^[-+]?(\d+,?\d*|,\d+)(e[-+]?\d+)?%?$/i;
function isNumber(text:string,sep:Separator){return NUMBER_DOT.test(text)||(sep===';'&&NUMBER_COMMA.test(text))}
function balanced(expr:string){
  let depth=0,quote=false;
  for(const c of expr){
    if(c==='"'){quote=!quote;continue}
    if(quote)continue;
    if(c==='(')depth++;
    else if(c===')'){depth--;if(depth<0)return false}
  }
  return depth===0&&!quote;
}
function validQuoted(text:string){return /^"(?:[^"]|"")*"$/.test(text)}
function refOrNull(text:string){
  const r=normalizeRange(text);
  return r.error?null:r;
}

type Field={raw:string;op?:string};
type FormatOut={value?:string;error?:string;note?:string};

/** Formats one argument for the formula. Returns no value for an empty optional argument. */
export function formatArg(def:ArgDef,field:Field,sep:Separator):FormatOut{
  // Text and format codes keep their spaces (a separator can be ", " or " ").
  const literal=def.kind==='text'||def.kind==='format';
  const raw=literal?(field.raw??''):(field.raw??'').trim();
  if(def.kind==='criteria')return formatCriteria(field.op??'=',raw,sep,def.optional);
  if(!raw){
    if(def.optional)return {};
    return {error:`${def.label} is required.`};
  }
  switch(def.kind){
    case 'range':{const r=normalizeRange(raw);return r.error?{error:r.error}:{value:r.value,note:r.note}}
    case 'bool':return /^(TRUE|FALSE)$/i.test(raw)?{value:raw.toUpperCase()}:{error:`${def.label} must be TRUE or FALSE.`};
    case 'select':return def.options?.some(o=>o.value===raw)?{value:raw}:{error:`Choose a value for ${def.label}.`};
    case 'format':return {value:validQuoted(raw)?raw:quoteText(raw)};
    case 'expr':{
      const expr=raw.replace(/^=/,'').trim();
      if(!expr)return {error:`${def.label} is required.`};
      if(!balanced(expr))return {error:`${def.label} has unbalanced brackets or quotes.`};
      return {value:expr};
    }
    case 'number':{
      if(isNumber(raw,sep))return {value:raw};
      if(raw.startsWith('=')){const expr=raw.slice(1).trim();return expr&&balanced(expr)?{value:expr}:{error:`${def.label} has unbalanced brackets or quotes.`}}
      const r=refOrNull(raw);if(r)return {value:r.value,note:r.note};
      return {error:`${def.label} must be a number, a cell reference such as B2, or a formula starting with =.`};
    }
    case 'date':{
      const iso=/^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(raw);
      if(iso){
        const [y,m,d]=[Number(iso[1]),Number(iso[2]),Number(iso[3])];
        const date=new Date(Date.UTC(y,m-1,d));
        if(date.getUTCFullYear()!==y||date.getUTCMonth()!==m-1||date.getUTCDate()!==d||y<1900)return {error:`${def.label}: ${raw} is not a valid date (Excel dates start in 1900).`};
        return {value:`DATE(${y}${sep}${m}${sep}${d})`};
      }
      if(raw.startsWith('=')){const expr=raw.slice(1).trim();return expr&&balanced(expr)?{value:expr}:{error:`${def.label} has unbalanced brackets or quotes.`}}
      const r=refOrNull(raw);if(r)return {value:r.value,note:r.note};
      return {error:`${def.label} must be a date as YYYY-MM-DD, a cell reference, or a formula such as =TODAY().`};
    }
    case 'text':{
      if(validQuoted(raw))return {value:raw};
      if(raw.startsWith('=')){const expr=raw.slice(1).trim();return expr&&balanced(expr)?{value:expr}:{error:`${def.label} has unbalanced brackets or quotes.`}}
      if(isCellRef(raw.replace(/\$/g,''))||/!/.test(raw)){const r=refOrNull(raw);if(r)return {value:r.value,note:r.note}}
      return {value:quoteText(raw)};
    }
    case 'value':
    default:{
      if(isNumber(raw,sep))return {value:raw};
      if(/^(TRUE|FALSE)$/i.test(raw))return {value:raw.toUpperCase()};
      if(validQuoted(raw))return {value:raw};
      if(raw.startsWith('=')){const expr=raw.slice(1).trim();return expr&&balanced(expr)?{value:expr}:{error:`${def.label} has unbalanced brackets or quotes.`}}
      if(isCellRef(raw.replace(/\$/g,''))||/![$A-Za-z]/.test(raw)||/^\$?[A-Za-z]{1,3}\$?\d+:\$?[A-Za-z]{1,3}\$?\d+$/.test(raw)){const r=refOrNull(raw);if(r)return {value:r.value,note:r.note}}
      return {value:quoteText(raw)};
    }
  }
}

/** Criteria such as ">=100", "<>Apples", ">="&B1 or a plain cell reference. */
export function formatCriteria(op:string,raw:string,sep:Separator,optional=false):FormatOut{
  if(!OPERATORS.some(o=>o.value===op))return {error:'Choose a comparison.'};
  const value=raw.trim();
  if(!value){
    if(op==='=')return optional?{}:{value:'""',note:'An empty “equals” criterion matches blank cells.'};
    if(op==='<>')return {value:'"<>"',note:'“Does not equal” with no value matches cells that are not blank.'};
    return {error:'Enter a value to compare with.'};
  }
  const ref=(isCellRef(value.replace(/\$/g,''))||/!/.test(value))?refOrNull(value):null;
  if(ref)return op==='='?{value:ref.value,note:ref.note}:{value:quoteText(op)+'&'+ref.value,note:ref.note};
  if(value.startsWith('=')){
    const expr=value.slice(1).trim();
    if(!expr||!balanced(expr))return {error:'The criteria formula has unbalanced brackets or quotes.'};
    return {value:op==='='?expr:quoteText(op)+'&'+expr};
  }
  const text=validQuoted(value)?value.slice(1,-1).replace(/""/g,'"'):value;
  if(op==='='&&isNumber(text,sep))return {value:text};
  return {value:quoteText((op==='='?'':op)+text)};
}

// ---------- building ----------
/** NAME(a,b,c): trailing missing arguments are dropped, missing ones in the middle stay empty. */
export function call(name:string,args:(string|undefined)[],sep:Separator){
  const list=[...args];
  while(list.length&&list[list.length-1]===undefined)list.pop();
  return `${name}(${list.map(a=>a??'').join(sep)})`;
}

export function buildFormula(def:FormulaDef,values:Values,sep:Separator):BuildResult{
  const errors:Issue[]=[],notes:string[]=[];
  const args:Record<string,string>={};
  for(const arg of def.args){
    const out=formatArg(arg,{raw:values.args[arg.key]??'',op:values.args[arg.key+'Op']},sep);
    if(out.error)errors.push({field:arg.key,message:out.error});
    else if(out.value!==undefined)args[arg.key]=out.value;
    if(out.note)notes.push(out.note);
  }
  const rows:Record<string,string>[]=[];
  if(def.group){
    const list=values.rows.slice(0,def.group.max);
    if(list.length<def.group.min)errors.push({field:'rows',message:`Add at least ${def.group.min} ${def.group.label.toLowerCase()}${def.group.min>1?' rows':''}.`});
    list.forEach((row,index)=>{
      const out:Record<string,string>={};
      const empty=def.group!.fields.every(f=>!(row[f.key]??'').trim());
      if(empty&&index>=def.group!.min)return; // blank extra rows are ignored
      for(const field of def.group!.fields){
        const result=formatArg(field,{raw:row[field.key]??'',op:row[field.key+'Op']},sep);
        if(result.error)errors.push({field:`rows.${index}.${field.key}`,message:`Row ${index+1}: ${result.error}`});
        else if(result.value!==undefined)out[field.key]=result.value;
        if(result.note)notes.push(result.note);
      }
      rows.push(out);
    });
  }
  const formatted={args,rows};
  if(errors.length)return {formula:null,errors,notes:[...new Set(notes)],explanation:''};
  return {formula:'='+def.build(formatted,sep),errors,notes:[...new Set(notes)],explanation:def.explain(formatted)};
}

// ---------- definitions ----------
const A=(key:string,label:string,kind:ArgKind,hint:string,extra:Partial<ArgDef>={}):ArgDef=>({key,label,kind,hint,...extra});
const opt=(key:string,label:string,kind:ArgKind,hint:string,extra:Partial<ArgDef>={})=>A(key,label,kind,hint,{optional:true,...extra});
const MATCH_TYPE:Option[]=[{value:'FALSE',label:'Exact match (FALSE)'},{value:'TRUE',label:'Approximate match, sorted data (TRUE)'}];
const sumOf=(list:number[])=>list.reduce((a,b)=>a+b,0);
const round=(value:number,digits:number)=>{const f=10**digits;return Math.round(value*f+Number.EPSILON*f)/f};

const SALES={columns:['Product','Region','Units','Price'],rows:[
  ['Apples','North',120,0.5],['Pears','South',80,0.75],['Plums','North',45,1.2],['Apples','South',150,0.5],['Cherries','East',60,3]
] as (string|number)[][]};
const units=SALES.rows.map(r=>r[2] as number);
const where=(test:(row:(string|number)[])=>boolean)=>SALES.rows.filter(test);
const column=(rows:(string|number)[][],index:number)=>rows.map(r=>r[index] as number);
const CODE='UK-2026-17';

const ranges=(f:Formatted)=>f.rows.map(r=>r.range).filter(Boolean);
const list=(items:string[])=>items.length<=1?items.join(''):items.slice(0,-1).join(', ')+' and '+items[items.length-1];

export const FORMULAS:readonly FormulaDef[]=[
  // ----- Lookup -----
  {id:'vlookup',name:'VLOOKUP',category:'Lookup',summary:'Find a value in the first column of a table and return a value from another column in the same row.',
    args:[A('lookup','Lookup value','value','The value to find, e.g. a product name or a cell such as F2.',{placeholder:'F2'}),
      A('table','Table range','range','The table to search. The lookup value must be in its first column.',{placeholder:'$A$2:$D$100'}),
      A('col','Column number','number','Which column of the table to return, counting from 1.',{placeholder:'3'}),
      A('match','Match type','select','Exact match is right for names, codes and IDs.',{options:MATCH_TYPE,initial:'FALSE'})],
    build:(f,s)=>call('VLOOKUP',[f.args.lookup,f.args.table,f.args.col,f.args.match],s),
    explain:f=>`Looks for ${f.args.lookup} in the first column of ${f.args.table} and returns the value in column ${f.args.col} of that row. ${f.args.match==='FALSE'?'Only an exact match counts; if there is none, the result is #N/A.':'Approximate match returns the closest smaller value, so the first column must be sorted in ascending order.'}`,
    example:{...SALES,values:{lookup:'"Plums"',table:'A2:D6',col:'4',match:'FALSE'},result:where(r=>r[0]==='Plums')[0][3]}},
  {id:'hlookup',name:'HLOOKUP',category:'Lookup',summary:'Find a value in the top row of a table and return a value from a row below it.',
    args:[A('lookup','Lookup value','value','The value to find in the first row.',{placeholder:'"Q3"'}),
      A('table','Table range','range','The table to search, with the lookup values in its top row.',{placeholder:'$B$1:$M$5'}),
      A('row','Row number','number','Which row of the table to return, counting from 1.',{placeholder:'2'}),
      A('match','Match type','select','Exact match is right for labels.',{options:MATCH_TYPE,initial:'FALSE'})],
    build:(f,s)=>call('HLOOKUP',[f.args.lookup,f.args.table,f.args.row,f.args.match],s),
    explain:f=>`Looks for ${f.args.lookup} in the top row of ${f.args.table} and returns the value in row ${f.args.row} of that column. ${f.args.match==='FALSE'?'Only an exact match counts.':'Approximate match needs the top row sorted from smallest to largest.'}`},
  {id:'xlookup',name:'XLOOKUP',category:'Lookup',summary:'Look up a value in one range and return the matching item from another range, in any direction.',
    compat:'XLOOKUP needs Excel for Microsoft 365, Excel 2021 or later, Excel for the web, Google Sheets or LibreOffice 24.8+. It is not available in Excel 2019 or older; use INDEX and MATCH there.',
    args:[A('lookup','Lookup value','value','The value to find.',{placeholder:'F2'}),
      A('lookupRange','Lookup range','range','The column or row to search.',{placeholder:'A2:A100'}),
      A('returnRange','Return range','range','The column or row to return from. Same size as the lookup range.',{placeholder:'D2:D100'}),
      opt('notFound','If not found','text','Text or value to show instead of #N/A, e.g. Not found.',{placeholder:'Not found'}),
      opt('mode','Match mode','select','Exact match is the default.',{options:[{value:'0',label:'Exact match (0)'},{value:'-1',label:'Exact or next smaller (-1)'},{value:'1',label:'Exact or next larger (1)'},{value:'2',label:'Wildcard match * ? (2)'}]}),
      opt('search','Search mode','select','Search direction.',{options:[{value:'1',label:'First to last (1)'},{value:'-1',label:'Last to first (-1)'}]})],
    build:(f,s)=>call('XLOOKUP',[f.args.lookup,f.args.lookupRange,f.args.returnRange,f.args.notFound,f.args.mode,f.args.search],s),
    explain:f=>`Searches ${f.args.lookupRange} for ${f.args.lookup} and returns the matching item from ${f.args.returnRange}.${f.args.notFound?` If nothing matches, it shows ${f.args.notFound} instead of #N/A.`:' If nothing matches, the result is #N/A.'}${f.args.search==='-1'?' It searches from the last item backwards, so it finds the last match.':''}`,
    example:{...SALES,values:{lookup:'"Cherries"',lookupRange:'A2:A6',returnRange:'C2:C6',notFound:'"Not found"'},result:where(r=>r[0]==='Cherries')[0][2]}},
  {id:'index-match',name:'INDEX and MATCH',category:'Lookup',summary:'Return the value from one column where another column matches, in every Excel version.',
    args:[A('returnRange','Return range','range','The column that holds the answer.',{placeholder:'D2:D100'}),
      A('lookup','Lookup value','value','The value to find.',{placeholder:'F2'}),
      A('lookupRange','Lookup range','range','The column to search. Same height as the return range.',{placeholder:'A2:A100'}),
      A('match','Match type','select','0 finds an exact match.',{options:[{value:'0',label:'Exact match (0)'},{value:'1',label:'Largest value ≤ lookup, sorted ascending (1)'},{value:'-1',label:'Smallest value ≥ lookup, sorted descending (-1)'}],initial:'0'})],
    build:(f,s)=>`INDEX(${f.args.returnRange}${s}${call('MATCH',[f.args.lookup,f.args.lookupRange,f.args.match],s)})`,
    explain:f=>`MATCH finds the position of ${f.args.lookup} in ${f.args.lookupRange}${f.args.match==='0'?' (exact match)':''}, and INDEX returns the item at the same position in ${f.args.returnRange}. Unlike VLOOKUP, the answer column can be to the left of the lookup column.`,
    example:{...SALES,values:{returnRange:'B2:B6',lookup:'"Pears"',lookupRange:'A2:A6',match:'0'},result:where(r=>r[0]==='Pears')[0][1]}},

  // ----- Logical -----
  {id:'if',name:'IF',category:'Logical',summary:'Return one value when a condition is true and another when it is false.',
    args:[A('test','Condition','expr','A comparison such as B2>=50 or C2="Paid".',{placeholder:'C2>=100'}),
      A('yes','Value if true','value','Shown when the condition is true. Text is quoted for you.',{placeholder:'Pass'}),
      opt('no','Value if false','value','Shown when the condition is false. Leave empty to return FALSE.',{placeholder:'Fail'})],
    build:(f,s)=>call('IF',[f.args.test,f.args.yes,f.args.no],s),
    explain:f=>`If ${f.args.test} is true, the result is ${f.args.yes}; otherwise it is ${f.args.no??'FALSE'}.`,
    example:{...SALES,values:{test:'C2>=100',yes:'"High"',no:'"Low"'},result:units[0]>=100?'High':'Low',note:'Checks row 2 (Apples, 120 units).'}},
  {id:'ifs',name:'IFS',category:'Logical',summary:'Check several conditions in order and return the value for the first one that is true.',
    compat:'IFS needs Excel 2019 or later (including Microsoft 365), Google Sheets or LibreOffice. In older Excel use the nested IF builder.',
    args:[opt('otherwise','Otherwise (optional)','value','Returned when no condition is true. Without it, IFS shows #N/A.',{placeholder:'F'})],
    group:{label:'Condition',min:1,max:20,fields:[A('test','Condition','expr','e.g. B2>=90',{placeholder:'B2>=90'}),A('value','Result','value','e.g. A',{placeholder:'A'})]},
    build:(f,s)=>call('IFS',[...f.rows.flatMap(r=>[r.test,r.value]),...(f.args.otherwise?['TRUE',f.args.otherwise]:[])],s),
    explain:f=>`Checks ${f.rows.length} condition${f.rows.length>1?'s':''} in order and returns the result of the first true one: ${f.rows.map(r=>`${r.test} → ${r.value}`).join('; ')}.${f.args.otherwise?` If none is true, the result is ${f.args.otherwise}.`:' If none is true, the result is #N/A.'}`},
  {id:'nested-if',name:'Nested IF',category:'Logical',summary:'Build IF inside IF for several conditions. Works in every spreadsheet version.',
    args:[A('otherwise','Otherwise','value','Returned when no condition is true.',{placeholder:'F'})],
    group:{label:'Condition',min:1,max:20,fields:[A('test','Condition','expr','e.g. B2>=90',{placeholder:'B2>=90'}),A('value','Result','value','e.g. A',{placeholder:'A'})]},
    build:(f,s)=>f.rows.reduceRight((inner,row)=>`IF(${row.test}${s}${row.value}${s}${inner})`,f.args.otherwise),
    explain:f=>`Checks the conditions in order: ${f.rows.map(r=>`if ${r.test}, the result is ${r.value}`).join('; otherwise ')}; if none is true, the result is ${f.args.otherwise}.`},
  {id:'and',name:'AND',category:'Logical',summary:'TRUE only when every condition is true.',args:[],
    group:{label:'Condition',min:2,max:30,fields:[A('test','Condition','expr','e.g. B2>0',{placeholder:'B2>0'})]},
    build:(f,s)=>call('AND',f.rows.map(r=>r.test),s),
    explain:f=>`Returns TRUE when ${list(f.rows.map(r=>r.test))} are all true, otherwise FALSE. Often used as the condition inside IF.`},
  {id:'or',name:'OR',category:'Logical',summary:'TRUE when at least one condition is true.',args:[],
    group:{label:'Condition',min:2,max:30,fields:[A('test','Condition','expr','e.g. C2="Late"',{placeholder:'C2="Late"'})]},
    build:(f,s)=>call('OR',f.rows.map(r=>r.test),s),
    explain:f=>`Returns TRUE when at least one of ${list(f.rows.map(r=>r.test))} is true, otherwise FALSE.`},
  {id:'iferror',name:'IFERROR',category:'Logical',summary:'Show a friendly value instead of an error such as #N/A or #DIV/0!.',
    args:[A('value','Formula to check','expr','The formula that might return an error, without the leading =.',{placeholder:'B2/C2'}),
      A('fallback','Value if error','value','Shown instead of the error.',{placeholder:'0'})],
    build:(f,s)=>call('IFERROR',[f.args.value,f.args.fallback],s),
    explain:f=>`Calculates ${f.args.value}. If that gives any error, the result is ${f.args.fallback} instead. Note that this also hides mistakes such as a wrong range, so check the formula first.`},

  // ----- Math -----
  {id:'sum',name:'SUM',category:'Math',summary:'Add up numbers in one or more ranges.',args:[],
    group:{label:'Range',min:1,max:30,fields:[A('range','Range','range','e.g. C2:C100',{placeholder:'C2:C100'})]},
    build:(f,s)=>call('SUM',ranges(f),s),
    explain:f=>`Adds every number in ${list(ranges(f))}. Text and empty cells are ignored.`,
    example:{...SALES,values:{},rowsValues:[{range:'C2:C6'}],result:sumOf(units)}},
  {id:'sumif',name:'SUMIF',category:'Math',summary:'Add the numbers whose row meets one condition.',
    args:[A('range','Criteria range','range','The cells to test.',{placeholder:'A2:A100'}),
      A('criteria','Criteria','criteria','Which cells count.',{placeholder:'Apples'}),
      opt('sumRange','Sum range','range','The numbers to add. Leave empty to add the criteria range itself.',{placeholder:'C2:C100'})],
    build:(f,s)=>call('SUMIF',[f.args.range,f.args.criteria,f.args.sumRange],s),
    explain:f=>`Adds the values in ${f.args.sumRange??f.args.range} where ${f.args.range} matches ${f.args.criteria}.`,
    example:{...SALES,values:{range:'A2:A6',criteria:'Apples',criteriaOp:'=',sumRange:'C2:C6'},result:sumOf(column(where(r=>r[0]==='Apples'),2))}},
  {id:'sumifs',name:'SUMIFS',category:'Math',summary:'Add the numbers whose row meets several conditions.',
    args:[A('sumRange','Sum range','range','The numbers to add.',{placeholder:'C2:C100'})],
    group:{label:'Condition',min:1,max:127,fields:[A('range','Criteria range','range','Same size as the sum range.',{placeholder:'B2:B100'}),A('criteria','Criteria','criteria','Which cells count.',{placeholder:'North'})]},
    build:(f,s)=>call('SUMIFS',[f.args.sumRange,...f.rows.flatMap(r=>[r.range,r.criteria])],s),
    explain:f=>`Adds the values in ${f.args.sumRange} for rows where ${f.rows.map(r=>`${r.range} matches ${r.criteria}`).join(' and ')}.`,
    example:{...SALES,values:{sumRange:'C2:C6'},rowsValues:[{range:'A2:A6',criteria:'Apples',criteriaOp:'='},{range:'B2:B6',criteria:'South',criteriaOp:'='}],result:sumOf(column(where(r=>r[0]==='Apples'&&r[1]==='South'),2))}},
  {id:'average',name:'AVERAGE',category:'Math',summary:'The arithmetic mean of the numbers in one or more ranges.',args:[],
    group:{label:'Range',min:1,max:30,fields:[A('range','Range','range','e.g. C2:C100',{placeholder:'C2:C100'})]},
    build:(f,s)=>call('AVERAGE',ranges(f),s),
    explain:f=>`Adds the numbers in ${list(ranges(f))} and divides by how many numbers there are. Empty cells and text are skipped, but zeros count.`,
    example:{...SALES,values:{},rowsValues:[{range:'C2:C6'}],result:round(sumOf(units)/units.length,2)}},
  {id:'averageif',name:'AVERAGEIF',category:'Math',summary:'The average of the numbers whose row meets one condition.',
    args:[A('range','Criteria range','range','The cells to test.',{placeholder:'B2:B100'}),A('criteria','Criteria','criteria','Which cells count.',{placeholder:'North'}),
      opt('avgRange','Average range','range','The numbers to average. Leave empty to use the criteria range.',{placeholder:'C2:C100'})],
    build:(f,s)=>call('AVERAGEIF',[f.args.range,f.args.criteria,f.args.avgRange],s),
    explain:f=>`Averages the values in ${f.args.avgRange??f.args.range} where ${f.args.range} matches ${f.args.criteria}. With no matching cells the result is #DIV/0!.`,
    example:{...SALES,values:{range:'B2:B6',criteria:'North',criteriaOp:'=',avgRange:'C2:C6'},result:sumOf(column(where(r=>r[1]==='North'),2))/where(r=>r[1]==='North').length}},
  {id:'averageifs',name:'AVERAGEIFS',category:'Math',summary:'The average of the numbers whose row meets several conditions.',
    args:[A('avgRange','Average range','range','The numbers to average.',{placeholder:'C2:C100'})],
    group:{label:'Condition',min:1,max:127,fields:[A('range','Criteria range','range','Same size as the average range.',{placeholder:'B2:B100'}),A('criteria','Criteria','criteria','Which cells count.',{placeholder:'North'})]},
    build:(f,s)=>call('AVERAGEIFS',[f.args.avgRange,...f.rows.flatMap(r=>[r.range,r.criteria])],s),
    explain:f=>`Averages the values in ${f.args.avgRange} for rows where ${f.rows.map(r=>`${r.range} matches ${r.criteria}`).join(' and ')}.`},
  ...(['ROUND','ROUNDUP','ROUNDDOWN'] as const).map((name):FormulaDef=>({id:name.toLowerCase(),name,category:'Math',
    summary:name==='ROUND'?'Round a number to a set number of decimal places.':name==='ROUNDUP'?'Round a number up, away from zero.':'Round a number down, towards zero.',
    args:[A('number','Number','number','A number, cell or formula (start a formula with =).',{placeholder:'B2'}),A('digits','Decimal places','number','2 for cents; 0 for whole numbers; -2 for hundreds.',{placeholder:'2',initial:'2'})],
    build:(f,s)=>call(name,[f.args.number,f.args.digits],s),
    explain:f=>`${name==='ROUND'?'Rounds':name==='ROUNDUP'?'Rounds up (away from zero)':'Rounds down (towards zero)'} ${f.args.number} to ${f.args.digits} ${f.args.digits==='1'?'decimal place':'decimal places'}${f.args.digits.startsWith('-')?' (to the left of the decimal point)':''}.`,
    example:{columns:['Value'],rows:[[3.14159]],values:{number:'A2',digits:'2'},result:name==='ROUND'?round(3.14159,2):name==='ROUNDUP'?Math.ceil(314.159)/100:Math.floor(314.159)/100}})),
  ...(['MIN','MAX'] as const).map((name):FormulaDef=>({id:name.toLowerCase(),name,category:'Math',
    summary:name==='MIN'?'The smallest number in one or more ranges.':'The largest number in one or more ranges.',args:[],
    group:{label:'Range',min:1,max:30,fields:[A('range','Range','range','e.g. C2:C100',{placeholder:'C2:C100'})]},
    build:(f,s)=>call(name,ranges(f),s),
    explain:f=>`Returns the ${name==='MIN'?'smallest':'largest'} number in ${list(ranges(f))}. Text and empty cells are ignored.`,
    example:{...SALES,values:{},rowsValues:[{range:'C2:C6'}],result:name==='MIN'?Math.min(...units):Math.max(...units)}})),

  // ----- Count -----
  ...(['COUNT','COUNTA'] as const).map((name):FormulaDef=>({id:name.toLowerCase(),name,category:'Count',
    summary:name==='COUNT'?'Count the cells that contain numbers.':'Count the cells that are not empty.',args:[],
    group:{label:'Range',min:1,max:30,fields:[A('range','Range','range','e.g. A2:A100',{placeholder:'A2:A100'})]},
    build:(f,s)=>call(name,ranges(f),s),
    explain:f=>name==='COUNT'?`Counts how many cells in ${list(ranges(f))} contain numbers (dates count as numbers).`:`Counts how many cells in ${list(ranges(f))} are not empty, including text, numbers and formulas that return "".`,
    example:{...SALES,values:{},rowsValues:[{range:name==='COUNT'?'C2:C6':'A2:A6'}],result:name==='COUNT'?units.filter(Number.isFinite).length:SALES.rows.filter(r=>r[0]!=='').length}})),
  {id:'countif',name:'COUNTIF',category:'Count',summary:'Count the cells that meet one condition.',
    args:[A('range','Range','range','The cells to test.',{placeholder:'A2:A100'}),A('criteria','Criteria','criteria','Which cells count.',{placeholder:'Apples'})],
    build:(f,s)=>call('COUNTIF',[f.args.range,f.args.criteria],s),
    explain:f=>`Counts the cells in ${f.args.range} that match ${f.args.criteria}. Text criteria ignore upper and lower case, and * and ? work as wildcards.`,
    example:{...SALES,values:{range:'C2:C6',criteria:'100',criteriaOp:'>'},result:units.filter(u=>u>100).length}},
  {id:'countifs',name:'COUNTIFS',category:'Count',summary:'Count the rows that meet several conditions.',args:[],
    group:{label:'Condition',min:1,max:127,fields:[A('range','Range','range','All ranges must be the same size.',{placeholder:'B2:B100'}),A('criteria','Criteria','criteria','Which cells count.',{placeholder:'North'})]},
    build:(f,s)=>call('COUNTIFS',f.rows.flatMap(r=>[r.range,r.criteria]),s),
    explain:f=>`Counts the rows where ${f.rows.map(r=>`${r.range} matches ${r.criteria}`).join(' and ')}.`,
    example:{...SALES,values:{},rowsValues:[{range:'B2:B6',criteria:'North',criteriaOp:'='},{range:'C2:C6',criteria:'50',criteriaOp:'>='}],result:where(r=>r[1]==='North'&&(r[2] as number)>=50).length}},
  {id:'countblank',name:'COUNTBLANK',category:'Count',summary:'Count the empty cells in a range.',
    args:[A('range','Range','range','The cells to check.',{placeholder:'A2:A100'})],
    build:(f,s)=>call('COUNTBLANK',[f.args.range],s),
    explain:f=>`Counts the empty cells in ${f.args.range}. Cells with a formula that returns "" also count as blank.`},

  // ----- Text -----
  {id:'concat',name:'CONCAT',category:'Text',summary:'Join text from several cells or values into one.',
    compat:'CONCAT needs Excel 2019 or later, Google Sheets or LibreOffice. Older Excel has CONCATENATE, or join with &.',args:[],
    group:{label:'Item',min:2,max:30,fields:[A('text','Text or cell','value','A cell such as A2, or text such as a space.',{placeholder:'A2'})]},
    build:(f,s)=>call('CONCAT',f.rows.map(r=>r.text),s),
    explain:f=>`Joins ${list(f.rows.map(r=>r.text))} into one piece of text, with nothing added between them.`,
    example:{columns:['First','Last'],rows:[['Ada','Lovelace']],values:{},rowsValues:[{text:'A2'},{text:'" "'},{text:'B2'}],result:['Ada',' ','Lovelace'].join('')}},
  {id:'textjoin',name:'TEXTJOIN',category:'Text',summary:'Join text with a separator, optionally skipping empty cells.',
    compat:'TEXTJOIN needs Excel 2019 or later, Google Sheets or LibreOffice.',
    args:[A('delimiter','Separator','text','Placed between items, e.g. a comma and a space.',{placeholder:', ',initial:', '}),
      A('ignore','Skip empty cells','bool','TRUE skips empty cells.',{initial:'TRUE'})],
    group:{label:'Item',min:1,max:30,fields:[A('text','Text, cell or range','value','e.g. A2:A10',{placeholder:'A2:A10'})]},
    build:(f,s)=>call('TEXTJOIN',[f.args.delimiter,f.args.ignore,...f.rows.map(r=>r.text)],s),
    explain:f=>`Joins ${list(f.rows.map(r=>r.text))} with ${f.args.delimiter} between items${f.args.ignore==='TRUE'?', skipping empty cells':''}.`,
    example:{...SALES,values:{delimiter:', ',ignore:'TRUE'},rowsValues:[{text:'A2:A4'}],result:SALES.rows.slice(0,3).map(r=>r[0]).join(', ')}},
  ...(['LEFT','RIGHT'] as const).map((name):FormulaDef=>({id:name.toLowerCase(),name,category:'Text',
    summary:`Take characters from the ${name==='LEFT'?'start':'end'} of a text.`,
    args:[A('text','Text','value','A cell such as A2.',{placeholder:'A2'}),opt('chars','Number of characters','number','How many characters. Defaults to 1.',{placeholder:'3'})],
    build:(f,s)=>call(name,[f.args.text,f.args.chars],s),
    explain:f=>`Returns the ${name==='LEFT'?'first':'last'} ${f.args.chars??'1'} character${f.args.chars==='1'||!f.args.chars?'':'s'} of ${f.args.text}.`,
    example:{columns:['Code'],rows:[[CODE]],values:{text:'A2',chars:'2'},result:name==='LEFT'?CODE.slice(0,2):CODE.slice(-2)}})),
  {id:'mid',name:'MID',category:'Text',summary:'Take characters from the middle of a text.',
    args:[A('text','Text','value','A cell such as A2.',{placeholder:'A2'}),A('start','Start position','number','1 is the first character.',{placeholder:'4'}),A('chars','Number of characters','number','How many characters to take.',{placeholder:'4'})],
    build:(f,s)=>call('MID',[f.args.text,f.args.start,f.args.chars],s),
    explain:f=>`Returns ${f.args.chars} characters of ${f.args.text}, starting at character ${f.args.start}.`,
    example:{columns:['Code'],rows:[[CODE]],values:{text:'A2',start:'4',chars:'4'},result:CODE.slice(3,7)}},
  {id:'len',name:'LEN',category:'Text',summary:'Count the characters in a text, including spaces.',
    args:[A('text','Text','value','A cell such as A2.',{placeholder:'A2'})],
    build:(f,s)=>call('LEN',[f.args.text],s),
    explain:f=>`Counts the characters in ${f.args.text}, including spaces and punctuation.`,
    example:{columns:['Code'],rows:[[CODE]],values:{text:'A2'},result:CODE.length}},
  {id:'trim',name:'TRIM',category:'Text',summary:'Remove extra spaces, leaving single spaces between words.',
    args:[A('text','Text','value','A cell such as A2.',{placeholder:'A2'})],
    build:(f,s)=>call('TRIM',[f.args.text],s),
    explain:f=>`Removes spaces at the start and end of ${f.args.text} and reduces runs of spaces between words to one. Non-breaking spaces from web pages are not removed; use SUBSTITUTE with CHAR(160) for those.`},
  ...(['UPPER','LOWER','PROPER'] as const).map((name):FormulaDef=>({id:name.toLowerCase(),name,category:'Text',
    summary:name==='UPPER'?'Convert text to capital letters.':name==='LOWER'?'Convert text to small letters.':'Capitalise the first letter of each word.',
    args:[A('text','Text','value','A cell such as A2.',{placeholder:'A2'})],
    build:(f,s)=>call(name,[f.args.text],s),
    explain:f=>`Returns ${f.args.text} ${name==='UPPER'?'in capital letters':name==='LOWER'?'in small letters':'with the first letter of each word capitalised and the rest in small letters'}.`})),
  {id:'substitute',name:'SUBSTITUTE',category:'Text',summary:'Replace specific text inside a cell.',
    args:[A('text','Text','value','A cell such as A2.',{placeholder:'A2'}),A('old','Find','text','The text to replace (case-sensitive).',{placeholder:'-'}),
      A('new','Replace with','text','The new text. Leave as "" to delete.',{placeholder:'/'}),opt('instance','Which occurrence','number','Only replace this occurrence (1 = first). Leave empty for all.',{placeholder:'1'})],
    build:(f,s)=>call('SUBSTITUTE',[f.args.text,f.args.old,f.args.new,f.args.instance],s),
    explain:f=>`Replaces ${f.args.instance?`occurrence number ${f.args.instance} of`:'every'} ${f.args.old} in ${f.args.text} with ${f.args.new}. Matching is case-sensitive.`,
    example:{columns:['Code'],rows:[[CODE]],values:{text:'A2',old:'-',new:'/'},result:CODE.split('-').join('/')}},
  {id:'text',name:'TEXT',category:'Text',summary:'Show a number or date in a chosen format, as text.',
    args:[A('value','Value','value','A number or date cell.',{placeholder:'B2'}),
      A('format','Format code','format','Choose a preset or type your own code.',{placeholder:'dd/mm/yyyy',options:[
        {value:'0.00',label:'0.00 (two decimals)'},{value:'#,##0',label:'#,##0 (thousands separator)'},{value:'0%',label:'0% (percentage)'},
        {value:'dd/mm/yyyy',label:'dd/mm/yyyy'},{value:'mm/dd/yyyy',label:'mm/dd/yyyy'},{value:'yyyy-mm-dd',label:'yyyy-mm-dd'},
        {value:'d mmmm yyyy',label:'d mmmm yyyy'},{value:'dddd',label:'dddd (weekday name)'},{value:'hh:mm',label:'hh:mm (time)'}]})],
    compat:'Format codes depend on the spreadsheet language: some languages use other letters for days, months and years.',
    build:(f,s)=>call('TEXT',[f.args.value,f.args.format],s),
    explain:f=>`Shows ${f.args.value} using the format ${f.args.format}. The result is text, so it can no longer be used in calculations.`},

  // ----- Date -----
  {id:'today',name:'TODAY',category:'Date',summary:'Today’s date, updated whenever the sheet recalculates.',args:[],
    build:()=>'TODAY()',explain:()=>'Returns the current date. It changes every day, so copy and paste as values if you need a fixed date.'},
  {id:'date',name:'DATE',category:'Date',summary:'Build a date from a year, month and day.',
    args:[A('year','Year','number','Four digits, e.g. 2026.',{placeholder:'2026'}),A('month','Month','number','1 to 12 (larger values roll into the next year).',{placeholder:'11'}),A('day','Day','number','1 to 31.',{placeholder:'30'})],
    build:(f,s)=>call('DATE',[f.args.year,f.args.month,f.args.day],s),
    explain:f=>`Creates the date for year ${f.args.year}, month ${f.args.month}, day ${f.args.day}. Format the cell as a date to see it as one.`},
  {id:'datedif',name:'DATEDIF',category:'Date',summary:'The difference between two dates in years, months or days.',
    compat:'DATEDIF works in Excel but is not listed in its function wizard; Google Sheets and LibreOffice support it too. The "MD" unit can give wrong results in Excel.',
    args:[A('start','Start date','date','A cell, YYYY-MM-DD, or a formula such as =TODAY().',{placeholder:'B2'}),
      A('end','End date','date','Must be on or after the start date.',{placeholder:'=TODAY()'}),
      A('unit','Unit','select','What to count.',{initial:'"Y"',options:[{value:'"Y"',label:'Complete years (Y)'},{value:'"M"',label:'Complete months (M)'},{value:'"D"',label:'Days (D)'},{value:'"YM"',label:'Months ignoring years (YM)'},{value:'"MD"',label:'Days ignoring months and years (MD)'},{value:'"YD"',label:'Days ignoring years (YD)'}]})],
    build:(f,s)=>call('DATEDIF',[f.args.start,f.args.end,f.args.unit],s),
    explain:f=>`Counts the ${({'"Y"':'complete years','"M"':'complete months','"D"':'days','"YM"':'months left over after complete years','"MD"':'days left over after complete months','"YD"':'days left over after complete years'} as Record<string,string>)[f.args.unit]} between ${f.args.start} and ${f.args.end}. If the end date is earlier than the start date, the result is #NUM!.`},
  {id:'eomonth',name:'EOMONTH',category:'Date',summary:'The last day of a month, a number of months before or after a date.',
    args:[A('start','Start date','date','A cell, YYYY-MM-DD or a formula.',{placeholder:'B2'}),A('months','Months to add','number','0 for the same month, 1 for next month, -1 for last month.',{placeholder:'0',initial:'0'})],
    build:(f,s)=>call('EOMONTH',[f.args.start,f.args.months],s),
    explain:f=>`Returns the last day of the month ${f.args.months==='0'?'that contains':`${f.args.months.replace('-','')} month(s) ${f.args.months.startsWith('-')?'before':'after'}`} ${f.args.start}. Format the cell as a date.`},
  {id:'networkdays',name:'NETWORKDAYS',category:'Date',summary:'Count working days (Monday to Friday) between two dates.',
    args:[A('start','Start date','date','A cell, YYYY-MM-DD or a formula.',{placeholder:'B2'}),A('end','End date','date','Counted inclusively.',{placeholder:'C2'}),opt('holidays','Holidays','range','Optional range of holiday dates to leave out.',{placeholder:'$H$2:$H$20'})],
    build:(f,s)=>call('NETWORKDAYS',[f.args.start,f.args.end,f.args.holidays],s),
    explain:f=>`Counts the weekdays from ${f.args.start} to ${f.args.end}, including both dates${f.args.holidays?` and leaving out the dates in ${f.args.holidays}`:''}. Use NETWORKDAYS.INTL for other weekends.`},
  {id:'workday',name:'WORKDAY',category:'Date',summary:'The date a number of working days before or after a start date.',
    args:[A('start','Start date','date','A cell, YYYY-MM-DD or a formula.',{placeholder:'B2'}),A('days','Working days','number','Negative numbers count backwards.',{placeholder:'10'}),opt('holidays','Holidays','range','Optional range of holiday dates to skip.',{placeholder:'$H$2:$H$20'})],
    build:(f,s)=>call('WORKDAY',[f.args.start,f.args.days,f.args.holidays],s),
    explain:f=>`Returns the date ${f.args.days} working days after ${f.args.start}, skipping Saturdays and Sundays${f.args.holidays?` and the dates in ${f.args.holidays}`:''}. Format the cell as a date.`},
  ...(['YEAR','MONTH','DAY'] as const).map((name):FormulaDef=>({id:name.toLowerCase(),name,category:'Date',
    summary:`The ${name.toLowerCase()} of a date as a number.`,
    args:[A('date','Date','date','A cell, YYYY-MM-DD or a formula.',{placeholder:'B2'})],
    build:(f,s)=>call(name,[f.args.date],s),
    explain:f=>`Returns the ${name.toLowerCase()} of ${f.args.date} as a number${name==='MONTH'?' from 1 to 12':name==='DAY'?' from 1 to 31':''}.`})),

  // ----- Financial -----
  {id:'pmt',name:'PMT',category:'Financial',summary:'The regular payment for a loan with a fixed interest rate.',
    args:[A('rate','Interest rate per period','number','Annual rate ÷ 12 for monthly payments, e.g. =5%/12.',{placeholder:'=5%/12'}),
      A('nper','Number of payments','number','e.g. 5 years × 12 = 60.',{placeholder:'60'}),
      A('pv','Loan amount (present value)','number','The amount borrowed.',{placeholder:'20000'}),
      opt('fv','Future value','number','Balance left after the last payment. Usually 0.',{placeholder:'0'}),
      opt('type','Payment timing','select','When payments are made.',{options:[{value:'0',label:'End of each period (0)'},{value:'1',label:'Start of each period (1)'}]})],
    build:(f,s)=>call('PMT',[f.args.rate,f.args.nper,f.args.pv,f.args.fv,f.args.type],s),
    explain:f=>`Works out the payment per period for a loan of ${f.args.pv} over ${f.args.nper} payments at ${f.args.rate} interest per period. The result is negative because it is money you pay out; put a minus sign before the loan amount to show it as positive.`,
    example:{columns:['Rate','Months','Loan'],rows:[[0.05/12,60,20000]],values:{rate:'A2',nper:'B2',pv:'C2'},result:round(pmt(0.05/12,60,20000),2),note:'Rate 5% a year, paid monthly. Result rounded to 2 decimals.'}},
  {id:'fv',name:'FV',category:'Financial',summary:'The future value of regular payments with a fixed interest rate.',
    args:[A('rate','Interest rate per period','number','e.g. =4%/12 for monthly.',{placeholder:'=4%/12'}),A('nper','Number of periods','number','e.g. 120 for 10 years monthly.',{placeholder:'120'}),
      A('pmt','Payment per period','number','Money paid in each period, as a negative number.',{placeholder:'-200'}),opt('pv','Starting amount','number','Optional amount already invested, as a negative number.',{placeholder:'-1000'}),
      opt('type','Payment timing','select','When payments are made.',{options:[{value:'0',label:'End of each period (0)'},{value:'1',label:'Start of each period (1)'}]})],
    build:(f,s)=>call('FV',[f.args.rate,f.args.nper,f.args.pmt,f.args.pv,f.args.type],s),
    explain:f=>`Calculates how much ${f.args.nper} payments of ${f.args.pmt}${f.args.pv?` plus a starting amount of ${f.args.pv}`:''} grow to at ${f.args.rate} interest per period. Money paid in is negative, money received is positive.`},
  {id:'pv',name:'PV',category:'Financial',summary:'The present value of a series of future payments.',
    args:[A('rate','Interest rate per period','number','e.g. =6%/12.',{placeholder:'=6%/12'}),A('nper','Number of periods','number','e.g. 360.',{placeholder:'360'}),
      A('pmt','Payment per period','number','e.g. -1200.',{placeholder:'-1200'}),opt('fv','Future value','number','Usually 0.',{placeholder:'0'}),
      opt('type','Payment timing','select','When payments are made.',{options:[{value:'0',label:'End of each period (0)'},{value:'1',label:'Start of each period (1)'}]})],
    build:(f,s)=>call('PV',[f.args.rate,f.args.nper,f.args.pmt,f.args.fv,f.args.type],s),
    explain:f=>`Calculates what ${f.args.nper} payments of ${f.args.pmt} at ${f.args.rate} interest per period are worth today.`},
  {id:'npv',name:'NPV',category:'Financial',summary:'Net present value of future cash flows at a discount rate.',
    args:[A('rate','Discount rate per period','number','e.g. 8% as 0.08 or 8%.',{placeholder:'8%'})],
    group:{label:'Cash flows',min:1,max:254,fields:[A('range','Values or range','range','Cash flows from period 1, e.g. B3:B8.',{placeholder:'B3:B8'})]},
    build:(f,s)=>call('NPV',[f.args.rate,...ranges(f)],s),
    explain:f=>`Discounts the cash flows in ${list(ranges(f))} at ${f.args.rate} per period, starting one period from now. Add the initial investment (period 0) separately, e.g. =NPV(…)+B2.`},
  {id:'irr',name:'IRR',category:'Financial',summary:'Internal rate of return of a series of cash flows.',
    args:[A('values','Cash flows','range','Including the first, usually negative, investment, e.g. B2:B8.',{placeholder:'B2:B8'}),opt('guess','Guess','number','Optional starting guess, e.g. 10%.',{placeholder:'10%'})],
    build:(f,s)=>call('IRR',[f.args.values,f.args.guess],s),
    explain:f=>`Finds the interest rate at which the cash flows in ${f.args.values} have a net present value of zero. The range needs at least one negative and one positive value; otherwise the result is #NUM!.`}
];

/** Loan payment as Excel's PMT with type 0 and fv 0 (positive input, negative result). */
export function pmt(rate:number,nper:number,pv:number){
  if(rate===0)return -pv/nper;
  return -(rate*pv*(1+rate)**nper)/((1+rate)**nper-1);
}

export function formulaById(id:string){return FORMULAS.find(f=>f.id===id)}
export function searchFormulas(query:string,category?:Category|'All'){
  const words=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return FORMULAS.filter(f=>(!category||category==='All'||f.category===category)&&words.every(w=>(f.name+' '+f.summary+' '+f.category).toLowerCase().includes(w)));
}
/** Default field values for a function: initial values and the minimum number of group rows. */
export function initialValues(def:FormulaDef):Values{
  const args:Record<string,string>={};
  for(const a of def.args){if(a.initial!==undefined)args[a.key]=a.initial;if(a.kind==='criteria')args[a.key+'Op']='='}
  const rows=Array.from({length:def.group?Math.max(def.group.min,1):0},()=>{
    const row:Record<string,string>={};for(const field of def.group!.fields){if(field.initial)row[field.key]=field.initial;if(field.kind==='criteria')row[field.key+'Op']='='}return row;
  });
  return {args,rows};
}
/** The example's values in the form buildFormula expects. */
export function exampleValues(def:FormulaDef):Values|null{
  if(!def.example)return null;
  const base=initialValues(def);
  return {args:{...base.args,...def.example.values},rows:def.example.rowsValues?def.example.rowsValues.map(r=>({...r})):base.rows};
}
export const separatorLabel=(sep:Separator)=>sep===','?'Comma (US, UK and most English settings)':'Semicolon (many European settings)';
