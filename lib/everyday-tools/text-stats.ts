/**
 * Word and character counting rules for the Word Counter.
 * - A word is a run of letters, marks or numbers. Apostrophes, hyphens and dots inside a run keep it
 *   together ("don't", "e-mail", "3.14"). Chinese and Japanese characters count as one word each.
 * - Characters are user-perceived characters (grapheme clusters), so an emoji or an accented letter counts once.
 * - A paragraph is a line that contains text.
 */
const CJK='\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}';
const PART=`[^\\s\\p{P}\\p{S}\\p{C}${CJK}]`;
const WORD=new RegExp(`[${CJK}]|${PART}+(?:['’\\-‐.]${PART}+)*`,'gu');
const HAS_WORD=/[\p{L}\p{N}]/u;
// A sentence ends at . ! ? … followed by a space or the end of the text (so "3.14" and "e-mail.com" are not split),
// or at a full-width Chinese or Japanese terminator. Closing quotes and brackets stay with their sentence.
const SENTENCE_END=/[.!?…‽]+['"”’»)\]]*(?=\s|$)|[。！？]+['"”’」』)\]]*/gu;
/** Average silent reading speed of adults reading English non-fiction (Brysbaert, 2019). */
export const READING_WPM=238;

export type TextStats={words:number;characters:number;charactersNoSpaces:number;sentences:number;paragraphs:number;readingSeconds:number};

type Segmenter={segment(text:string):Iterable<unknown>};
function graphemes(text:string):string[]{
  const Seg=(Intl as unknown as {Segmenter?:new(locale?:string,options?:{granularity:'grapheme'})=>Segmenter}).Segmenter;
  if(Seg)return Array.from(new Seg(undefined,{granularity:'grapheme'}).segment(text),part=>(part as {segment:string}).segment);
  return Array.from(text);
}

export function countWords(text:string){return text.match(WORD)?.length??0}

export function countSentences(text:string){
  let count=0,start=0;
  for(const match of text.matchAll(SENTENCE_END)){
    const end=(match.index??0)+match[0].length;
    if(HAS_WORD.test(text.slice(start,end)))count++;
    start=end;
  }
  if(HAS_WORD.test(text.slice(start)))count++;
  return count;
}

export function countParagraphs(text:string){return text.split(/\r\n|\r|\n/).filter(line=>/\S/u.test(line)).length}

export function textStats(input:string):TextStats{
  const text=input.replace(/\r\n?/g,'\n');
  const chars=graphemes(text);
  const words=countWords(text);
  return {
    words,
    characters:chars.length,
    charactersNoSpaces:chars.filter(ch=>!/^\s+$/u.test(ch)).length,
    sentences:countSentences(text),
    paragraphs:countParagraphs(text),
    readingSeconds:words?Math.max(1,Math.round(words/READING_WPM*60)):0
  };
}

/** "0 sec", "45 sec", "3 min", "3 min 20 sec", "1 hr 5 min". */
export function formatDuration(seconds:number){
  if(!Number.isFinite(seconds)||seconds<=0)return '0 sec';
  const s=Math.round(seconds);
  if(s<60)return s+' sec';
  const hours=Math.floor(s/3600),minutes=Math.floor((s%3600)/60),rest=s%60;
  if(hours)return hours+' hr'+(minutes?' '+minutes+' min':'');
  return minutes+' min'+(rest?' '+rest+' sec':'');
}
