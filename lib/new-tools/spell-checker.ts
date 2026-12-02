/**
 * Spell Checker helpers: finds the words to check in a text and splits it into plain and flagged parts.
 * The dictionary itself (nspell + the English Hunspell files in public/dictionaries/en) is loaded by the component.
 * Pure functions, no I/O.
 */
export type WordToken={word:string;start:number;end:number};
export type Issue=WordToken&{key:string};
export type Segment={text:string;issue?:number};
export type CheckOptions={ignoreUppercase:boolean;ignoreCapitalized?:boolean};

const WORD=/[A-Za-zÀ-ɏ]+(?:['’][A-Za-zÀ-ɏ]+)*/g;
/** Text that is not prose: web addresses, e-mail addresses, file names with paths, @handles and #tags. */
const SKIP=/(?:https?:\/\/|www\.)[^\s<>"]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|[@#][\w-]+|\b[\w-]+\.(?:com|org|net|io|dev|pdf|docx?|xlsx?|png|jpe?g|txt)\b/gi;

export const MAX_TEXT=50_000;

/** The word as the dictionary expects it: curly apostrophes become straight ones. */
export const normalizeWord=(word:string)=>word.replace(/’/g,"'");

/** Words to check, with their positions, skipping URLs, e-mail addresses and (optionally) words in capitals. */
export function wordsToCheck(text:string,options:CheckOptions):WordToken[]{
  const skipped:[number,number][]=[];
  for(const match of text.matchAll(SKIP))skipped.push([match.index,match.index+match[0].length]);
  const out:WordToken[]=[];
  for(const match of text.matchAll(WORD)){
    const start=match.index,end=start+match[0].length;
    if(skipped.some(([s,e])=>start<e&&end>s))continue;
    // Letters glued to digits or underscores (version numbers, identifiers) are not words.
    if(/[\d_]/.test(text[end]??'')||/[\d_]/.test(text[start-1]??''))continue;
    const word=match[0].replace(/['’]$/,'');
    if(word.length<2&&!/^[aI]$/.test(word))continue;
    if(options.ignoreUppercase&&word.length>1&&word===word.toUpperCase())continue;
    if(options.ignoreCapitalized&&/^[A-Z]/.test(word))continue;
    out.push({word,start,end:start+word.length});
  }
  return out;
}

/** Flags the words `isCorrect` rejects, unless they are on the ignore list (compared case-insensitively). */
export function findIssues(text:string,isCorrect:(word:string)=>boolean,options:CheckOptions,ignored:ReadonlySet<string>=new Set()):Issue[]{
  const cache=new Map<string,boolean>();
  const issues:Issue[]=[];
  for(const token of wordsToCheck(text,options)){
    const word=normalizeWord(token.word);
    const key=word.toLowerCase();
    if(ignored.has(key))continue;
    let ok=cache.get(word);
    if(ok===undefined){ok=isCorrect(word);cache.set(word,ok)}
    if(!ok)issues.push({...token,key});
  }
  return issues;
}

/** Splits the text into unflagged runs and flagged words (by index into `issues`) for rendering. */
export function segments(text:string,issues:readonly Issue[]):Segment[]{
  const out:Segment[]=[];let last=0;
  issues.forEach((issue,index)=>{
    if(issue.start>last)out.push({text:text.slice(last,issue.start)});
    out.push({text:text.slice(issue.start,issue.end),issue:index});
    last=issue.end;
  });
  if(last<text.length)out.push({text:text.slice(last)});
  return out;
}

/** Replaces one occurrence (by position) and keeps the case pattern of the original word. */
export function replaceAt(text:string,issue:WordToken,replacement:string){
  return text.slice(0,issue.start)+matchCase(issue.word,replacement)+text.slice(issue.end);
}

/** Replaces every flagged occurrence of the same word, working from the end so earlier positions stay valid. */
export function replaceAll(text:string,issues:readonly Issue[],key:string,replacement:string){
  let out=text;
  for(const issue of [...issues].reverse())if(issue.key===key)out=replaceAt(out,issue,replacement);
  return out;
}

export function matchCase(original:string,replacement:string){
  if(original.length>1&&original===original.toUpperCase())return replacement.toUpperCase();
  if(/^[A-Z]/.test(original)&&replacement===replacement.toLowerCase())return replacement[0].toUpperCase()+replacement.slice(1);
  return replacement;
}

/** Reads the personal dictionary saved in the browser: an array of words, anything else ignored. */
export function parsePersonal(raw:string|null){
  try{
    const list=JSON.parse(raw??'[]');
    return Array.isArray(list)?list.filter((w):w is string=>typeof w==='string'&&w.length>0&&w.length<=60).slice(0,2000):[];
  }catch{return []}
}
