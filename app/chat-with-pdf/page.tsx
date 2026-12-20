import Link from 'next/link';
import AiPdfPage from '@/components/new-tools/ai-pdf/AiPdfPage';
import {chatbotsEnabled} from '@/lib/chatbot/server/ai';
import {pageMetadata} from '@/lib/seo';

// Read on every request, so the page follows the server's AI configuration without a new build.
export const dynamic='force-dynamic';
export function generateMetadata(){
  return {
    ...pageMetadata({title:'Chat with PDF',description:'Ask questions about a PDF and get answers taken from its own text, with the page numbers they come from. Free with an Editgoo account.',path:'/chat-with-pdf'}),
    ...(chatbotsEnabled()?{}:{robots:{index:false,follow:true}}),
  };
}

export default function Page(){
  const enabled=chatbotsEnabled();
  return <>
    <section className="subpage-hero"><div className="container">
      <span className="eyebrow">EDITGOO / AI</span>
      <h1>Chat with PDF{enabled?'.':', coming soon.'}</h1>
      <p>{enabled?'Ask questions about a PDF and get answers taken from its own text, with the page numbers they come from. Free with an Editgoo account.':'This tool is not available yet. It will open here once its AI service is connected and real answers have been checked.'}</p>
    </div></section>
    <section className="simple-section"><div className="container">
      {enabled?<AiPdfPage tool="chat" path="/chat-with-pdf"/>:<p><Link className="btn btn-primary" href="/pdf-tools">Browse the available PDF tools</Link></p>}
    </div></section>
  </>;
}
