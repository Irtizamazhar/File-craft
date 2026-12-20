import Link from 'next/link';
import AiPdfPage from '@/components/new-tools/ai-pdf/AiPdfPage';
import {chatbotsEnabled} from '@/lib/chatbot/server/ai';
import {pageMetadata} from '@/lib/seo';

// Read on every request, so the page follows the server's AI configuration without a new build.
export const dynamic='force-dynamic';
export function generateMetadata(){
  return {
    ...pageMetadata({title:'PDF Summarizer',description:'Summarize a PDF into a short overview and its key points, then copy or download the summary. Free with an Editgoo account.',path:'/pdf-summarizer'}),
    ...(chatbotsEnabled()?{}:{robots:{index:false,follow:true}}),
  };
}

export default function Page(){
  const enabled=chatbotsEnabled();
  return <>
    <section className="subpage-hero"><div className="container">
      <span className="eyebrow">EDITGOO / AI</span>
      <h1>PDF Summarizer{enabled?'.':', coming soon.'}</h1>
      <p>{enabled?'Summarize a PDF into a short overview and its key points, then copy or download the summary. Free with an Editgoo account.':'This tool is not available yet. It will open here once its AI service is connected and real answers have been checked.'}</p>
    </div></section>
    <section className="simple-section"><div className="container">
      {enabled?<AiPdfPage tool="summary" path="/pdf-summarizer"/>:<p><Link className="btn btn-primary" href="/pdf-tools">Browse the available PDF tools</Link></p>}
    </div></section>
  </>;
}
