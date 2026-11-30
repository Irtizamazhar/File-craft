import type {ToolContent} from './types';

const content:ToolContent={
  title:'Citation Generator - APA, MLA and Harvard References',
  metaDescription:'Create APA 7, MLA 9 and Harvard citations for books, journal articles, web pages, news and videos, with in-text citations and a reference list to copy.',
  h1:'Citation Generator',
  applicationCategory:'EducationalApplication',
  features:['APA 7th edition, MLA 9th edition and Harvard (Cite Them Right) styles','Books, book chapters, journal articles, web pages, news articles and online videos','Multiple authors, organisations and editors with each style’s rules','In-text citation example for every reference','Copy with italics or as plain text','Alphabetical reference list to copy or download as TXT or HTML'],
  intro:[
    'Every referencing style orders the same facts differently: where the year goes, how authors are abbreviated, what is italic and when to write “et al.”. Enter the details of your source once and this generator formats the reference in APA, MLA or Harvard, along with the matching in-text citation.',
    'You type the details yourself, so nothing is looked up or guessed. The references are built in your browser.'
  ],
  howToHeading:'How to create a citation',
  steps:[
    'Choose the citation style your course or publisher asks for: APA 7th, MLA 9th or Harvard.',
    'Choose the source type, then enter the authors (people or an organisation) and the title.',
    'Fill in the other details you have, such as the journal, volume, pages, publisher, date, DOI or URL. Required fields are marked with an asterisk.',
    'Check the reference and the in-text citation, then select Copy citation to paste it with italics into your document.',
    'Select Add to list to build your reference list. It is sorted alphabetically and can be copied or downloaded in one go.'
  ],
  sections:[
    {heading:'How the styles differ',list:[
      'APA 7th: author surnames with initials, the year in brackets straight after the authors, sentence case for article and book titles, and DOIs as https://doi.org/ links. Up to 20 authors are listed.',
      'MLA 9th: full first names, the title of a part (such as an article) in quotation marks and the container (such as the journal) in italics. Three or more authors become the first author and “et al.”.',
      'Harvard (Cite Them Right): surname and initials, the year in brackets without a full stop, and “Available at:” with an access date for online sources. Four or more authors become “et al.”.'
    ]},
    {heading:'Check before you submit',paragraphs:[
      'Universities often adapt these styles, for example with a different Harvard variant or extra rules for page numbers. Compare the result with your own style guide. Automatic capitalisation cannot recognise names of people, places or organisations, so check titles if you use it. To count the words in your finished essay, use the [Word Counter](/word-counter).'
    ]}
  ],
  faqs:[
    ['Which citation style should I use?','Use the style your teacher, university or publisher specifies. Psychology, education and many social sciences use APA; languages and the humanities often use MLA; many UK and Australian universities use a Harvard variant such as Cite Them Right.'],
    ['Does the generator find source details automatically?','No. It formats the details you enter and does not search the internet, so check the title, authors and dates against the source itself. This also means nothing you type is sent anywhere.'],
    ['How do I cite a source with no author?','Leave the author fields empty. Each style then moves the title to the start of the reference, and the in-text citation uses a shortened title.'],
    ['What if there is no date?','Leave the year empty. APA uses “n.d.” and Harvard uses “no date”; MLA simply leaves the date out.'],
    ['Will the italics survive when I paste?','Copy citation places a formatted version on the clipboard, which word processors such as Word and Google Docs keep. If a program only accepts plain text, the italics are lost; use Copy as plain text and add them yourself.'],
    ['Is my reference list saved?','The list is kept in this browser on this device so it is still there when you return. It is not uploaded. Clearing your browser data removes it, so download a copy you want to keep.']
  ],
  related:['word-counter','resume-builder','pdf-to-text'],
  aside:[
    'APA 7th, MLA 9th and Harvard (Cite Them Right).',
    'Six source types, including web pages and videos.',
    'Italics are kept when you paste into Word or Google Docs.',
    'Need text from a PDF source? Try [PDF to Text](/tools/pdf-to-text).'
  ]
};
export default content;
