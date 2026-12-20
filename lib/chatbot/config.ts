/** AI Chatbot Builder: limits and file rules shared by the browser and the server. Free during the beta. */
/** Successful AI replies per account and UTC day, shared by all its chatbots, test chats and embedded widgets.
 *  The server reads it through dailyReplyLimit() in lib/chatbot/server/usage.ts. */
export const DAILY_REPLY_LIMIT=20;
export const MAX_UPLOAD_BYTES=500*1024*1024;
export const UPLOAD_CHUNK_BYTES=4*1024*1024;
export const MAX_CHATBOTS=10;
export const MAX_DOCUMENTS_PER_BOT=50;
export const MAX_LOGO_BYTES=200*1024;
export const MAX_QUESTION_CHARS=1000;
/** Text indexed from one document (about 3 million characters) and passages indexed per chatbot. */
export const MAX_INDEXED_CHARS=3_000_000;
export const MAX_CHUNKS_PER_BOT=20_000;

export type DocKind='pdf'|'docx'|'txt';
const KINDS:Record<DocKind,{ext:string;mimes:string[]}>={
  pdf:{ext:'.pdf',mimes:['application/pdf']},
  docx:{ext:'.docx',mimes:['application/vnd.openxmlformats-officedocument.wordprocessingml.document']},
  txt:{ext:'.txt',mimes:['text/plain']},
};
export const ACCEPT='.pdf,.docx,.txt,'+Object.values(KINDS).flatMap(k=>k.mimes).join(',');

/** The document kind from its name, or null. A browser MIME type, when given, must agree (empty is allowed: some
 * systems report none for .docx or .txt). */
export function docKind(name:string,mime=''):DocKind|null{
  const lower=name.toLowerCase();
  const kind=(Object.keys(KINDS) as DocKind[]).find(k=>lower.endsWith(KINDS[k].ext));
  if(!kind)return null;
  if(mime&&!KINDS[kind].mimes.includes(mime.split(';')[0].trim().toLowerCase())&&mime!=='application/octet-stream')return null;
  return kind;
}

/** Error text for a file the builder cannot take, or null when it is fine. */
export function uploadProblem(name:string,size:number,mime=''):string|null{
  if(!docKind(name,mime))return 'Only PDF, DOCX and TXT files can be added.';
  if(!Number.isSafeInteger(size)||size<=0)return 'The file is empty.';
  if(size>MAX_UPLOAD_BYTES)return 'The file is larger than 500 MB.';
  return null;
}

export const HEX_COLOR=/^#[0-9a-f]{6}$/i;

export function formatBytes(bytes:number){
  if(bytes<1024)return bytes+' B';
  if(bytes<1048576)return (bytes/1024).toFixed(1)+' KB';
  if(bytes<1073741824)return (bytes/1048576).toFixed(1)+' MB';
  return (bytes/1073741824).toFixed(2)+' GB';
}
