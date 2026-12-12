import type {ToolContent} from './types';

const content:ToolContent={
  title:'AI Chatbot Builder - Chatbot From Your Documents',
  metaDescription:'Build an AI chatbot that answers from your PDF, DOCX and TXT files. Add your colors, logo and welcome message, test it, then embed it on your website.',
  h1:'AI Chatbot Builder',
  applicationCategory:'BusinessApplication',
  features:['Chatbots that answer from your own PDF, DOCX and TXT documents or your website','Document uploads up to 500 MB with resumable chunked upload','Branding: colors, logo and welcome message','Test mode before publishing','Embed script, optionally limited to your own websites','Chat history, analytics and CSV export'],
  intro:[
    'Turn your help pages, product manuals, policies or price lists into a chatbot that answers visitors’ questions. Upload the documents, and the chatbot searches them for the passages that match each question and answers from those passages only.',
    'The AI Chatbot Builder is part of Editgoo Pro, $3.99 for one month with no automatic renewal. The answers are generated on a self-hosted open-source model, so your documents are not sent to a third-party AI service.'
  ],
  howToHeading:'How to build a chatbot from your documents',
  steps:[
    'Sign in with a Pro account and select New chatbot.',
    'Upload PDF, DOCX or TXT files of up to 500 MB each, or add your website’s address, and wait until each one shows Ready.',
    'Set the chatbot’s name, colors, logo and welcome message.',
    'Ask questions in Test mode to check the answers.',
    'Select Publish, copy the embed code and paste it into your website before the closing </body> tag.'
  ],
  sections:[
    {heading:'How the chatbot answers',paragraphs:[
      'Each document is split into short passages and indexed when you upload it. When a visitor asks a question, the chatbot finds the passages that match best and writes an answer from them. If the documents do not cover the question, it says so instead of guessing.'
    ]},
    {heading:'What is stored',list:[
      'The uploaded file is deleted from the server once its text has been extracted. For a website, only the text of its pages is kept.',
      'The extracted text and its search index are kept so the chatbot can answer, until you delete the document or the chatbot.',
      'Visitor conversations are kept for your chat history and analytics. Test chats are not counted.'
    ]},
    {heading:'Limits',list:[
      'Up to 10 chatbots per Pro account and 50 documents per chatbot.',
      'For a website, Editgoo finds the pages by itself and reads up to 200 pages of the same site in the background. robots.txt is respected and private network addresses are refused. Adding the same website again replaces the earlier copy.',
      'PDF, DOCX and TXT files up to 500 MB each. Scanned PDFs without a text layer cannot be read.',
      'About 3 million characters of text are indexed per document.'
    ]}
  ],
  faqs:[
    ['Do I need Pro to use the AI Chatbot Builder?','Yes. The builder is part of Editgoo Pro ($3.99 for one month). You can read this guide without an account.'],
    ['Which files can I upload?','PDF, DOCX and TXT files of up to 500 MB each. Large uploads are sent in parts, so an interrupted upload can be resumed.'],
    ['Will the chatbot make up answers?','It is instructed to answer only from your documents and to say when they do not cover a question. Check its answers in Test mode before you publish.'],
    ['How do I add the chatbot to my website?','Publish the chatbot, copy the one-line embed script and paste it into your site’s HTML. A chat button then appears in the corner of your pages.'],
    ['Can I see what visitors ask?','Yes. The builder shows the number of conversations and questions, the questions it could not answer, and the full chat history. You can download the history and the unanswered questions as CSV files.'],
    ['Can I stop others from using my chatbot on their site?','Yes. Under Publish & embed, list your own websites. The widget then answers only on those sites.']
  ],
  related:['sitemap-generator','broken-link-checker','word-counter'],
  aside:[
    'Answers come only from your documents.',
    'Uploads up to 500 MB per file.',
    'Pro is $3.99 for one month. See [Pricing](/pricing).'
  ]
};
export default content;
