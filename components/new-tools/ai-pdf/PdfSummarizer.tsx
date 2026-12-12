'use client';
import {useRef,useState} from 'react';
import {Copy,Download,FileText,ListChecks} from 'lucide-react';
import ui from '@/components/everyday-tools/tools.module.css';
import FileDrop from '@/components/everyday-tools/FileDrop';
import {AI_PDF_LIMITS,mergeGroups,summaryParts,type PageText} from '@/lib/ai-pdf';
import AiPdfGate from './AiPdfGate';
import {PdfTextError,aiPost,readPdfText} from './pdf-text';

type Phase={step:'idle'}|{step:'reading';done:number;total:number}|{step:'loaded'}|{step:'summarizing';done:number;total:number;label:string}|{step:'done';summary:string}|{step:'error';message:string};

export default function PdfSummarizer(){
  return <AiPdfGate icon={ListChecks} name="PDF Summarizer"><SummaryTool/></AiPdfGate>;
}

function SummaryTool(){
  const [file,setFile]=useState<File|null>(null);
  const [pages,setPages]=useState<PageText[]>([]);
  const [length,setLength]=useState<'short'|'detailed'>('short');
  const [phase,setPhase]=useState<Phase>({step:'idle'});
  const [note,setNote]=useState('');
  const [copied,setCopied]=useState(false);
  const run=useRef(0);

  async function open(files:File[]){
    const next=files[0];if(!next)return;
    const id=++run.current;
    setFile(next);setPages([]);setNote('');
    try{
      setPhase({step:'reading',done:0,total:0});
      const read=await readPdfText(next,(done,total)=>{if(id===run.current)setPhase({step:'reading',done,total})});
      if(id!==run.current)return;
      setPages(read);setPhase({step:'loaded'});
    }catch(e){if(id===run.current)setPhase({step:'error',message:e instanceof PdfTextError||e instanceof Error?e.message:'This PDF could not be read.'})}
  }

  async function summarize(){
    const id=++run.current;setCopied(false);
    const {parts,truncated,lastPage}=summaryParts(pages);
    setNote(truncated?`This PDF is long, so the summary covers pages 1 to ${lastPage} of ${pages.length}.`:'');
    try{
      const range=(from:number,to:number)=>from===to?`page ${from}`:`pages ${from}-${to}`;
      // One step per part, then combine the part summaries (in groups, so each step fits the AI's context).
      let summaries:string[]=[];
      const total=parts.length+(parts.length>1?mergeGroups(parts).length+(parts.length>6?1:0):0);
      let done=0;
      for(const part of parts){
        if(id!==run.current)return;
        setPhase({step:'summarizing',done,total,label:`Summarizing ${range(part.from,part.to)}`});
        const {summary}=await aiPost<{summary:string}>('summarize',{stage:'part',length,pages:range(part.from,part.to),text:part.text});
        summaries.push(`(${range(part.from,part.to)})\n${summary}`);done++;
      }
      if(summaries.length===1){
        // A short PDF: combine once so the result has the same overview + key points layout.
        setPhase({step:'summarizing',done,total:total+1,label:'Writing the summary'});
        summaries=[(await aiPost<{summary:string}>('summarize',{stage:'merge',length,text:summaries[0]})).summary];
      }
      while(summaries.length>1){
        const next:string[]=[];
        for(const group of mergeGroups(summaries)){
          if(id!==run.current)return;
          setPhase({step:'summarizing',done,total:Math.max(total,done+1),label:'Combining the summaries'});
          next.push((await aiPost<{summary:string}>('summarize',{stage:'merge',length,text:group.join('\n\n').slice(0,12000)})).summary);done++;
        }
        summaries=next;
      }
      if(id===run.current)setPhase({step:'done',summary:summaries[0]});
    }catch(e){if(id===run.current)setPhase({step:'error',message:e instanceof Error?e.message:'The summary could not be written.'})}
  }

  function download(text:string){
    const url=URL.createObjectURL(new Blob([text+'\n'],{type:'text/plain;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download=(file?.name.replace(/\.pdf$/i,'')||'document')+'-summary.txt';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  const busy=phase.step==='reading'||phase.step==='summarizing';
  return <div className={ui.stack}>
    {!file||(phase.step==='error'&&!pages.length)?<FileDrop accept=".pdf,application/pdf" title="Choose a PDF to summarize" button="Choose PDF" inputLabel="Choose a PDF"
      hint={`PDF up to ${AI_PDF_LIMITS.fileBytes/1048576} MB. The text is read on your device and sent to Editgoo's AI server part by part; nothing is stored.`}
      onFiles={files=>void open(files)}/>
      :<div className={ui.panel+' '+ui.stack}>
        <p className={ui.fileName}><FileText size={16} aria-hidden="true" style={{verticalAlign:'-3px',marginRight:6}}/>{file.name}{pages.length?` · ${pages.length} ${pages.length===1?'page':'pages'}`:''}</p>
        {phase.step==='reading'&&<><progress className={ui.progress} max={phase.total||1} value={phase.done} aria-label="Reading the PDF"/><p className={ui.muted} role="status">Reading page {phase.done} of {phase.total||'…'}</p></>}
        {pages.length>0&&<fieldset className={ui.choices} disabled={busy} style={{border:0,padding:0,margin:0}}>
          <legend className={ui.small}>Summary length</legend>
          {(['short','detailed'] as const).map(value=><button key={value} type="button" className={ui.choice} aria-pressed={length===value} onClick={()=>setLength(value)}>{value==='short'?'Short (5 key points)':'Detailed (10 key points)'}</button>)}
        </fieldset>}
        {pages.length>0&&<div className={ui.row}>
          <button type="button" className={'btn btn-primary '+ui.button} disabled={busy} onClick={()=>void summarize()}>{phase.step==='done'?'Summarize again':'Summarize PDF'}</button>
          <button type="button" className={ui.linkButton} disabled={busy} onClick={()=>{run.current++;setFile(null);setPages([]);setPhase({step:'idle'})}}>Choose another PDF</button>
        </div>}
        {phase.step==='summarizing'&&<><progress className={ui.progress} max={phase.total||1} value={phase.done} aria-label="Summary progress"/><p className={ui.muted} role="status">{phase.label}… ({phase.done} of {phase.total} steps)</p></>}
        {note&&<p className={ui.notice}>{note}</p>}
      </div>}
    {phase.step==='error'&&<p className={ui.error} role="alert">{phase.message}</p>}
    {phase.step==='done'&&<div className={ui.panel+' '+ui.stack}>
      <h2 className={ui.heading}>Summary</h2>
      <div className={ui.result} style={{whiteSpace:'pre-wrap',lineHeight:1.6}}>{phase.summary}</div>
      <div className={ui.row}>
        <button type="button" className={'btn btn-outline '+ui.buttonSmall} onClick={async()=>{try{await navigator.clipboard.writeText(phase.summary);setCopied(true)}catch{setCopied(false)}}}><Copy size={14} aria-hidden="true"/> Copy</button>
        <button type="button" className={'btn btn-outline '+ui.buttonSmall} onClick={()=>download(phase.summary)}><Download size={14} aria-hidden="true"/> Download .txt</button>
        {copied&&<span className={ui.small} role="status">Copied.</span>}
      </div>
      <p className={ui.small}>AI summaries can miss or misread details. Check important facts in the PDF.</p>
    </div>}
  </div>;
}
