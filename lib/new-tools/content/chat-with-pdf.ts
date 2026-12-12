import type {ToolContent} from './types';

const content:ToolContent={
  title:'Chat with PDF - Ask Questions About Any PDF',
  metaDescription:'Ask questions about a PDF and get answers taken from its own text, with the page numbers they come from. The PDF is read on your device.',
  h1:'Chat with PDF',
  applicationCategory:'BusinessApplication',
  features:['Answers taken only from the PDF’s own text','The page numbers behind every answer','PDFs up to 100 MB and 500 pages','The PDF is read in your browser; nothing is stored'],
  intro:[
    'Open a contract, report, manual or paper and ask what you need to know: the deadline, the price, what section 4 says. Chat with PDF finds the passages that match your question and answers from them, naming the pages so you can check.',
    'Chat with PDF is part of Editgoo Pro. Answers are written by a self-hosted open-source AI model, so your document is not sent to a third-party AI service.'
  ],
  howToHeading:'How to chat with a PDF',
  steps:[
    'Sign in with a Pro account and choose a PDF.',
    'Wait while the text is read and the AI index is prepared. Longer PDFs take a little longer.',
    'Type a question and select Ask.',
    'Read the answer and check the pages it names.'
  ],
  sections:[
    {heading:'How it answers',paragraphs:[
      'The PDF’s text is split into short passages and indexed when you open it. For each question, the passages that match best are given to the AI, which answers from them only. If the PDF does not cover the question, it says so instead of guessing.'
    ]},
    {heading:'Privacy',list:[
      'The PDF itself stays on your device; your browser reads its text.',
      'Only the passages needed for each step are sent to Editgoo’s AI server, and they are not stored.',
      'The conversation is kept in the page only and is gone when you close it.'
    ]},
    {heading:'Limits',list:[
      'PDFs up to 100 MB and 500 pages. Very long PDFs are answered from their first 600,000 characters of text.',
      'Scanned PDFs without selectable text cannot be read.',
      'Password-protected PDFs must be unlocked first.'
    ]}
  ],
  faqs:[
    ['Do I need Pro to chat with a PDF?','Yes. Chat with PDF is part of Editgoo Pro ($3.99 for one month). You can read this guide without an account.'],
    ['Is my PDF uploaded?','No. Your browser reads the PDF. Only the short passages needed to answer each question are sent to Editgoo’s self-hosted AI server, and nothing is stored there.'],
    ['Can the answers be wrong?','Yes, AI answers can be wrong or incomplete. Each answer names the pages it is based on, so check important facts there.'],
    ['Why does it say it could not find the answer?','The answer is only taken from the PDF. If no passage matches the question, ask it in another way or about another part of the document.'],
    ['Does it work with scanned PDFs?','No. A scanned PDF is a picture of text, so there is no text to read. PDFs with selectable text work.']
  ],
  related:['pdf-summarizer','ai-chatbot-builder','word-counter'],
  aside:[
    'Answers name the pages they come from.',
    'The PDF is read on your device.',
    'Part of Editgoo Pro. See [All tools](/tools).'
  ]
};
export default content;
