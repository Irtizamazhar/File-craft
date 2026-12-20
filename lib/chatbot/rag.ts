/** Pure retrieval helpers for the AI Chatbot Builder (unit tested in tests/chatbot.test.mjs). */

/** Splits extracted text into overlapping chunks of about `size` characters, breaking at paragraph or sentence ends. */
export function chunkText(text:string,size=1000,overlap=150):string[]{
  const clean=text.replace(/\r\n?/g,'\n').replace(/[ \t\f\v]+/g,' ').replace(/\n{3,}/g,'\n\n').trim();
  const chunks:string[]=[];
  let start=0;
  while(start<clean.length){
    let end=Math.min(start+size,clean.length);
    if(end<clean.length){
      const window=clean.slice(start+Math.floor(size*.6),end);
      const cut=Math.max(window.lastIndexOf('\n\n'),window.lastIndexOf('. '),window.lastIndexOf('\n'));
      if(cut>0)end=start+Math.floor(size*.6)+cut+1;
    }
    const piece=clean.slice(start,end).trim();
    if(piece.length>=20)chunks.push(piece);
    if(end>=clean.length)break;
    start=Math.max(end-overlap,start+1);
  }
  return chunks;
}

export function toBlob(vector:number[]):Uint8Array{
  const floats=Float32Array.from(vector);
  return new Uint8Array(floats.buffer);
}
export function fromBlob(bytes:Uint8Array):Float32Array{
  const copy=new Uint8Array(bytes.byteLength);copy.set(bytes);
  return new Float32Array(copy.buffer);
}

export function cosine(a:ArrayLike<number>,b:ArrayLike<number>){
  if(a.length!==b.length||!a.length)return 0;
  let dot=0,na=0,nb=0;
  for(let i=0;i<a.length;i++){dot+=a[i]*b[i];na+=a[i]*a[i];nb+=b[i]*b[i]}
  return na&&nb?dot/Math.sqrt(na*nb):0;
}

/** Weaker matches than this have nothing to do with the question (measured with nomic-embed-text). */
export const MIN_SCORE=.38;
/** Ends every grounded prompt: small models follow the rule better when it is repeated after the context. */
export const CONTEXT_END='\n\nEnd of context. You do not know anything that is not in the context.';

/** The `k` best matches at or above `minScore`, best first. */
export function topMatches<T extends {vector:ArrayLike<number>}>(query:ArrayLike<number>,items:T[],k=5,minScore=MIN_SCORE){
  return items.map(item=>({item,score:cosine(query,item.vector)}))
    .filter(m=>m.score>=minScore).sort((a,b)=>b.score-a.score).slice(0,k);
}

export const NO_ANSWER='I could not find that in the documents I was given. Please try rephrasing, or contact the site owner.';

/** System prompt that keeps answers grounded in the retrieved passages. */
export function systemPrompt(botName:string,passages:string[]){
  const context=passages.map((p,i)=>`[${i+1}] ${p}`).join('\n\n');
  return `You are "${botName}", a helpful assistant on a website. Answer the visitor using ONLY the context below. `+
    `If the context does not contain the answer, reply exactly: "${NO_ANSWER}" `+
    'Be concise and friendly, answer in the visitor\'s language, and never invent facts, prices, links or contact details.\n\n'+
    `Context:\n${context||'(no context)'}`+CONTEXT_END;
}
