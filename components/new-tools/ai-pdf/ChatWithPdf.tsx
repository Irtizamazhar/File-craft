'use client';
import {useRef,useState,type FormEvent} from 'react';
import {FileText,MessagesSquare,Send} from 'lucide-react';
import ui from '@/components/everyday-tools/tools.module.css';
import css from '@/components/new-tools/ai-chatbot-builder/builder.module.css';
import FileDrop from '@/components/everyday-tools/FileDrop';
import {AI_PDF_LIMITS,pageList,pdfPassages,type Passage} from '@/lib/ai-pdf';
import {topMatches} from '@/lib/chatbot/rag';
import AiPdfGate from './AiPdfGate';
import {PdfTextError,aiPost,readPdfText} from './pdf-text';

type Indexed=Passage&{vector:number[]};
type Line={role:'user'|'assistant';text:string;pages?:string;answered?:boolean};
type Phase={step:'idle'}|{step:'reading';done:number;total:number}|{step:'indexing';done:number;total:number}|{step:'ready'}|{step:'error';message:string};
const NO_MATCH='I could not find that in this PDF. Try asking in another way, or about another part of the document.';

export default function ChatWithPdf(){
  return <AiPdfGate icon={MessagesSquare} name="Chat with PDF"><ChatTool/></AiPdfGate>;
}

function ChatTool(){
  const [file,setFile]=useState<File|null>(null);
  const [phase,setPhase]=useState<Phase>({step:'idle'});
  const [note,setNote]=useState('');
  const [lines,setLines]=useState<Line[]>([]);
  const [question,setQuestion]=useState('');
  const [asking,setAsking]=useState(false);
  const index=useRef<Indexed[]>([]);
  const run=useRef(0);

  async function open(files:File[]){
    const next=files[0];if(!next)return;
    const id=++run.current;
    setFile(next);setLines([]);setNote('');index.current=[];
    try{
      setPhase({step:'reading',done:0,total:0});
      const pages=await readPdfText(next,(done,total)=>{if(id===run.current)setPhase({step:'reading',done,total})});
      const {passages,truncated,lastPage}=pdfPassages(pages);
      if(truncated)setNote(`This PDF is long, so questions are answered from pages 1 to ${lastPage} of ${pages.length}.`);
      const out:Indexed[]=[];
      for(let i=0;i<passages.length;i+=AI_PDF_LIMITS.embedBatch){
        if(id!==run.current)return;
        setPhase({step:'indexing',done:i,total:passages.length});
        const batch=passages.slice(i,i+AI_PDF_LIMITS.embedBatch);
        const {vectors}=await aiPost<{vectors:number[][]}>('embed',{texts:batch.map(p=>p.text),kind:'document'});
        batch.forEach((p,j)=>out.push({...p,vector:vectors[j]}));
      }
      if(id!==run.current)return;
      index.current=out;setPhase({step:'ready'});
    }catch(e){if(id===run.current)setPhase({step:'error',message:e instanceof PdfTextError||e instanceof Error?e.message:'This PDF could not be prepared.'})}
  }

  async function ask(e:FormEvent){
    e.preventDefault();
    const q=question.trim();if(!q||asking||phase.step!=='ready')return;
    setQuestion('');setAsking(true);
    setLines(l=>[...l,{role:'user',text:q}]);
    try{
      const {vectors:[qv]}=await aiPost<{vectors:number[][]}>('embed',{texts:[q.slice(0,AI_PDF_LIMITS.passageChars)],kind:'query'});
      const matches=topMatches(qv,index.current,AI_PDF_LIMITS.passages,.3).map(m=>m.item);
      if(!matches.length){setLines(l=>[...l,{role:'assistant',text:NO_MATCH,answered:false}]);return}
      const {answer,answered}=await aiPost<{answer:string;answered:boolean}>('answer',{question:q,fileName:file?.name,passages:matches.map(m=>({page:m.page,text:m.text}))});
      setLines(l=>[...l,{role:'assistant',text:answer,answered,pages:answered?pageList(matches.map(m=>m.page)):''}]);
    }catch(err){setLines(l=>[...l,{role:'assistant',text:err instanceof Error?err.message:'The answer could not be loaded.',answered:false}])}
    finally{setAsking(false)}
  }

  const busy=phase.step==='reading'||phase.step==='indexing';
  return <div className={ui.stack}>
    {!file||phase.step==='error'?<FileDrop accept=".pdf,application/pdf" title="Choose a PDF to chat with" button="Choose PDF" inputLabel="Choose a PDF"
      hint={`PDF up to ${AI_PDF_LIMITS.fileBytes/1048576} MB and ${AI_PDF_LIMITS.pages} pages. The text is read on your device; only the passages needed for each answer are sent to Editgoo's AI server, and nothing is stored.`}
      onFiles={files=>void open(files)}/>
      :<div className={ui.panel+' '+ui.stack}>
        <p className={ui.fileName}><FileText size={16} aria-hidden="true" style={{verticalAlign:'-3px',marginRight:6}}/>{file.name}</p>
        {busy&&<>
          <progress className={ui.progress} max={phase.total||1} value={phase.done} aria-label="Preparing the PDF"/>
          <p className={ui.muted} role="status">{phase.step==='reading'?`Reading page ${phase.done} of ${phase.total||'…'}`:`Preparing the AI index: ${phase.done} of ${phase.total} passages`}</p>
        </>}
        {note&&<p className={ui.notice}>{note}</p>}
        <div><button type="button" className={ui.linkButton} disabled={busy} onClick={()=>{run.current++;setFile(null);setPhase({step:'idle'});setLines([])}}>Choose another PDF</button></div>
      </div>}
    {phase.step==='error'&&<p className={ui.error} role="alert">{phase.message}</p>}
    {phase.step==='ready'&&<div className={ui.panel+' '+ui.stack}>
      <h2 className={ui.heading}>Ask about this PDF</h2>
      <div className={css.chat} aria-live="polite">
        {!lines.length&&<p className={ui.muted}>Ask a question, for example “What is the deadline?” or “Summarize section 3”. Answers name the pages they come from.</p>}
        {lines.map((line,i)=><div key={i} className={css.msg+' '+(line.role==='user'?css.me:css.bot)+(line.role==='assistant'&&line.answered===false?' '+css.unanswered:'')} style={line.role==='user'?{background:'var(--coral-dark)'}:undefined}>
          {line.text}{line.pages&&<span className={ui.small} style={{display:'block',marginTop:4}}>Source: {line.pages}</span>}
        </div>)}
        {asking&&<div className={css.msg+' '+css.bot} role="status">Thinking…</div>}
      </div>
      <form className={ui.row} onSubmit={ask}>
        <label className={ui.srOnly} htmlFor="pdf-question">Your question</label>
        <input id="pdf-question" className={ui.input} style={{flex:'1 1 240px'}} maxLength={AI_PDF_LIMITS.questionChars} value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Ask a question about the PDF" disabled={asking}/>
        <button type="submit" className={'btn btn-primary '+ui.button} disabled={asking||!question.trim()}><Send size={15} aria-hidden="true"/> Ask</button>
      </form>
      <p className={ui.small}>AI answers can be wrong. Check important facts on the page shown.</p>
    </div>}
  </div>;
}
