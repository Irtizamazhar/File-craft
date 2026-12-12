import type {ToolContent} from './types';

const content:ToolContent={
  title:'PDF Summarizer - Summarize a PDF Into Key Points',
  metaDescription:'Summarize a PDF into a short overview and its key points, in a short or detailed version you can copy or download. The PDF is read on your device.',
  h1:'PDF Summarizer',
  applicationCategory:'BusinessApplication',
  features:['A short overview followed by the key points','Short (5 points) or detailed (10 points) summaries','Copy the summary or download it as a text file','The PDF is read in your browser; nothing is stored'],
  intro:[
    'Get the gist of a long report, paper, contract or manual in a minute. The PDF Summarizer reads the document part by part, summarizes each part and combines them into one overview with the key points.',
    'The PDF Summarizer is part of Editgoo Pro. Summaries are written by a self-hosted open-source AI model, so your document is not sent to a third-party AI service.'
  ],
  howToHeading:'How to summarize a PDF',
  steps:[
    'Sign in with a Pro account and choose a PDF.',
    'Choose a short or detailed summary.',
    'Select Summarize PDF and wait while each part is summarized.',
    'Copy the summary or download it as a text file.'
  ],
  sections:[
    {heading:'How the summary is made',paragraphs:[
      'The text is split into parts of a few pages. Each part is summarized on its own, keeping names, numbers, dates and decisions, and the part summaries are then combined into one summary. Long PDFs take more steps, and the progress bar shows each one.'
    ]},
    {heading:'Privacy',list:[
      'The PDF itself stays on your device; your browser reads its text.',
      'The text is sent to Editgoo’s AI server part by part to be summarized, and it is not stored.'
    ]},
    {heading:'Limits',list:[
      'PDFs up to 100 MB and 500 pages. Very long PDFs are summarized from their first 200,000 characters of text, and the page says which pages were covered.',
      'Scanned PDFs without selectable text cannot be read.'
    ]}
  ],
  faqs:[
    ['Do I need Pro to summarize a PDF?','Yes. The PDF Summarizer is part of Editgoo Pro ($3.99 for one month). You can read this guide without an account.'],
    ['How long does it take?','A few seconds to a few minutes, depending on the length of the PDF and how busy the AI server is. Each part of the document is one step.'],
    ['Can the summary miss things?','Yes. A summary leaves details out, and AI can misread a passage. Use it to get the gist and check important facts in the PDF.'],
    ['Which language is the summary in?','The summary is written in the language of the document.'],
    ['Does it work with scanned PDFs?','No. A scanned PDF has no selectable text to read. PDFs with selectable text work.']
  ],
  related:['chat-with-pdf','word-counter','ai-chatbot-builder'],
  aside:[
    'Overview plus key points.',
    'The PDF is read on your device.',
    'Part of Editgoo Pro. See [All tools](/tools).'
  ]
};
export default content;
