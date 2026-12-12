import {chunkText} from './chatbot/rag';

/**
 * Chat with PDF and PDF Summarizer (Pro): the PDF stays in the browser, which extracts its text. Only the text
 * needed for each step is sent to Editgoo's self-hosted AI server, and nothing is stored there.
 * These limits keep a browser tab and the AI server within what they handle comfortably.
 */
export const AI_PDF_LIMITS={
  fileBytes:100*1024*1024,
  pages:500,
  /** Text indexed for questions (about 300 pages of dense text). */
  chatChars:600_000,
  /** Text summarized (about 100 pages of dense text); longer PDFs are summarized from the start. */
  summaryChars:200_000,
  /** One summary step reads this much text. */
  partChars:6_000,
  /** Server request limits. */
  embedBatch:32,
  passageChars:1_600,
  passages:6,
  questionChars:1_000,
};

export type PageText={page:number;text:string};
export type Passage={page:number;text:string};

/** Passages for the question index, each tagged with its page, up to `maxChars` of text in page order. */
export function pdfPassages(pages:PageText[],maxChars=AI_PDF_LIMITS.chatChars){
  const out:Passage[]=[];let used=0,truncated=false,lastPage=0;
  for(const {page,text} of pages){
    const clean=text.replace(/[ \t]+/g,' ').trim();if(!clean)continue;
    if(used+clean.length>maxChars){truncated=true;break}
    for(const chunk of chunkText(clean))out.push({page,text:chunk.slice(0,AI_PDF_LIMITS.passageChars)});
    used+=clean.length;lastPage=page;
  }
  return {passages:out,truncated,lastPage};
}

/** Consecutive parts of about `partChars` for the summary, up to `maxChars`; each part notes its page range. */
export function summaryParts(pages:PageText[],partChars=AI_PDF_LIMITS.partChars,maxChars=AI_PDF_LIMITS.summaryChars){
  const parts:{from:number;to:number;text:string}[]=[];
  let current:{from:number;to:number;text:string}|null=null,used=0,truncated=false,lastPage=0;
  for(const {page,text} of pages){
    let clean=text.replace(/\s+/g,' ').trim();if(!clean)continue;
    if(used>=maxChars){truncated=true;break}
    if(used+clean.length>maxChars){clean=clean.slice(0,maxChars-used);truncated=true}
    while(clean){
      if(!current)current={from:page,to:page,text:''};
      const gap=current.text?1:0,room=partChars-current.text.length-gap;
      const piece=clean.slice(0,room);
      current.text+=(gap?' ':'')+piece;current.to=page;
      clean=clean.slice(piece.length).trim();
      if(current.text.length>=partChars-1){parts.push(current);current=null}
    }
    used+=text.length;lastPage=page;
    if(truncated)break;
  }
  if(current)parts.push(current);
  return {parts,truncated,lastPage};
}

/** Groups part summaries so each combining step stays within the AI server's context. */
export function mergeGroups<T>(items:T[],size=6):T[][]{
  const groups:T[][]=[];
  for(let i=0;i<items.length;i+=size)groups.push(items.slice(i,i+size));
  return groups;
}

/** "p. 3" or "pp. 3, 7, 12" for the pages behind an answer. */
export function pageList(pages:number[]){
  const unique=[...new Set(pages)].sort((a,b)=>a-b);
  return unique.length?(unique.length===1?'p. ':'pp. ')+unique.join(', '):'';
}
