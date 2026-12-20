import Link from 'next/link';
import ChatbotBuilder from '@/components/new-tools/ai-chatbot-builder/ChatbotBuilder';
import {dailyReplyLimit} from '@/lib/chatbot/server/usage';
import {chatbotsEnabled} from '@/lib/chatbot/server/ai';
import {pageMetadata} from '@/lib/seo';

// Read on every request, so the page follows the server's AI configuration without a new build.
export const dynamic='force-dynamic';
export function generateMetadata(){
  return {
    ...pageMetadata({title:'AI Chatbot Builder',description:'Build a chatbot that answers from your own documents or website and embed it on your pages. Free during the Editgoo beta.',path:'/ai-chatbot-builder'}),
    ...(chatbotsEnabled()?{}:{robots:{index:false,follow:true}}),
  };
}

export default function Page(){
  const enabled=chatbotsEnabled();
  return <>
    <section className="subpage-hero"><div className="container">
      <span className="eyebrow">EDITGOO / AI</span>
      <h1>AI Chatbot Builder{enabled?'.':', coming soon.'}</h1>
      <p>{enabled?`Build a chatbot from your documents or website and embed it. Free for signed-in accounts, with ${dailyReplyLimit()} AI replies a day.`
        :'The builder is not available yet. It will open here once its AI service is connected and real answers have been checked.'}</p>
    </div></section>
    <section className="simple-section"><div className="container">
      {enabled?<><ChatbotBuilder/><p>More AI tools: <Link className="inline-link" href="/chat-with-pdf">Chat with PDF</Link> · <Link className="inline-link" href="/pdf-summarizer">PDF Summarizer</Link></p></>:<p><Link className="btn btn-primary" href="/tools">Browse the available tools</Link></p>}
    </div></section>
  </>;
}
