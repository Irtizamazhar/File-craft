import type {ToolContent} from './types';

const content:ToolContent={
  title:'Text Difference Checker - Compare Two Texts Online',
  metaDescription:'Compare two texts and see exactly what changed. Added and deleted words, characters or lines are highlighted side by side or inline, right in your browser.',
  h1:'Text Difference Checker',
  applicationCategory:'UtilitiesApplication',
  features:['Compare by word, character or line','Side-by-side and inline views','Added text in green, deleted text in red','Counts of added, deleted and unchanged text with a similarity score','Ignore case and trailing spaces; copy a line-by-line report'],
  intro:[
    'Paste an original and a changed version of any text, such as a contract, an essay, code or a list, and the checker highlights every difference. Deleted text is struck through in red and added text is shown in green.',
    'Comparison uses jsdiff, a well-tested open-source diff library, and runs in your browser, so your documents are never uploaded.'
  ],
  howToHeading:'How to compare two texts',
  steps:[
    'Paste the original text in the left box and the changed text in the right box.',
    'Choose how to compare: by words for prose, by characters for small edits, or by lines for code and lists.',
    'Read the highlighted differences side by side or inline, and check the counts and similarity score.',
    'In line mode, copy a report that marks deleted lines with − and added lines with +.'
  ],
  sections:[
    {heading:'Which comparison mode to use',list:[
      'Words: best for articles, essays and emails. Shows which words were changed.',
      'Characters: finds single-letter edits, punctuation and spacing changes.',
      'Lines: best for code, configuration files, lists and data; each changed line is shown whole.'
    ]},
    {heading:'Privacy',paragraphs:[
      'The two texts never leave your device. You can compare confidential drafts or private code safely; close the page to clear them.'
    ]}
  ],
  faqs:[
    ['Is my text uploaded to a server?','No. The comparison runs entirely in your browser and nothing is sent or saved.'],
    ['How is the similarity score calculated?','It is the share of words, characters or lines (depending on the mode) that are the same in both texts, counted across both versions. Identical texts score 100%.'],
    ['Can I compare code?','Yes. Choose Lines for code; turn on Ignore spaces at line ends to skip whitespace-only changes.'],
    ['Is there a size limit?','Each box accepts up to 200,000 characters. Very long texts that differ a lot are best compared by line, which is much faster than by character.'],
    ['Can I compare Word or PDF files?','Copy the text out of the document and paste it here. To compare PDF files directly, use [Compare PDF](/tools/compare-pdf).']
  ],
  related:['spell-checker','word-counter','compare-pdf'],
  aside:[
    'Highlights added and deleted text.',
    'Words, characters or lines.',
    'Runs in your browser; nothing is uploaded.'
  ]
};
export default content;
