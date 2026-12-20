'use client';
import Link from 'next/link';
import ui from '@/components/everyday-tools/tools.module.css';
import {useSession} from '@/lib/session-client';
import ChatWithPdf from './ChatWithPdf';
import PdfSummarizer from './PdfSummarizer';

/** The AI PDF tools need an account; the server checks it again on every AI request. */
export default function AiPdfPage({tool,path}:{tool:'chat'|'summary';path:string}){
  const session=useSession();
  if(session.status==='loading')return <p className={ui.muted} role="status">Loading…</p>;
  if(session.status==='guest')return <div className={ui.panel+' '+ui.stack}>
    <h2 className={ui.heading}>Sign in to continue</h2>
    <p className={ui.muted}>This tool is free. It needs an Editgoo account.</p>
    <div className={ui.row}><Link className="btn btn-primary" href={'/login?next='+encodeURIComponent(path)}>Sign in</Link><Link className="btn btn-outline" href="/register">Create account</Link></div>
  </div>;
  return tool==='chat'?<ChatWithPdf/>:<PdfSummarizer/>;
}
