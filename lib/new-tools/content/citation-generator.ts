import type {ToolContent} from './types';

const content:ToolContent={
  title:'Free Citation Generator - APA, MLA & Harvard',
  metaDescription:'Use Editgoo’s free citation generator to format sources in APA 7, MLA 9 or Harvard. Copy references and in-text citations, or export your reference list.',
  h1:'Free Online Citation Generator',
  applicationCategory:'EducationalApplication',
  features:['APA 7th, MLA 9th and Harvard (Cite Them Right)','Six source types','Reference and in-text citation output','Formatted and plain-text copying','Alphabetical reference list with TXT and HTML export'],
  intro:[
    'Use this free citation generator to turn source details into a reference and its matching in-text citation. Choose APA 7th edition, MLA 9th edition or the Cite Them Right variant of Harvard, then enter the details from the source itself.',
    'You can cite a book, chapter in an edited book, journal article, web page, newspaper or magazine article, or online video. The reference generator formats what you enter in your browser. It does not retrieve source details from a URL or DOI.'
  ],
  howToHeading:'How to generate a citation and build a reference list',
  steps:[
    'Choose the style required by your course or publisher. Check which Harvard variant they expect if they ask for Harvard.',
    'Select the source type. Enter the title and any named authors. Use an organisation name when it is credited as the author.',
    'Copy the publication date, publisher, journal, volume, issue and page range where they apply. Enter a DOI or URL only when it belongs to the source.',
    'Review the reference and in-text example. Copy the formatted version to keep italics where your editor supports them, or copy plain text.',
    'Select Add to list for each source. Copy the alphabetical list or export it as TXT or HTML.'
  ],
  sections:[
    {heading:'Reference, bibliography and in-text citation',paragraphs:[
      'A reference is the full entry that helps readers find a source. An in-text citation is the short pointer beside a quotation or paraphrase. Add a page locator when your style calls for one and your source supplies it.',
      'The list tool collects the entries you add. Check whether your assignment calls for only the works you cited or a bibliography that also includes works you consulted.'
    ]},
    {heading:'Citation examples for the same web page',paragraphs:[
      'These plain-text examples cite the IANA help page Example Domains, revised on 27 September 2026 and accessed on 7 December 2026. Use sentence case for the APA page title. The formatted output also includes italics.'
    ],listHeading:'APA 7 and Harvard (Cite Them Right)',list:[
      'APA 7: Internet Assigned Numbers Authority. (2026, September 27). Example domains. https://www.iana.org/help/example-domains',
      'Harvard: Internet Assigned Numbers Authority (2026) Example Domains. Available at: https://www.iana.org/help/example-domains (Accessed: 7 December 2026).',
      'In-text for both examples: (Internet Assigned Numbers Authority, 2026). MLA usually uses the author or shortened title and a page number where available.'
    ]},
    {heading:'Review missing details before submitting',paragraphs:[
      'Check the source itself before leaving a field blank. With no credited author, the generator starts the reference with the title. With no publication date, it uses n.d. in APA, no date in Harvard, and omits the date in MLA.',
      'Check author order, title capitalisation, dates and links against your style guide. Use the [Text Difference Checker](/text-difference-checker) to compare a corrected plain-text reference, or the [Word Counter](/word-counter) to check your draft.'
    ]}
  ],
  faqs:[
    ['Which citation styles does Editgoo support?','The generator supports APA 7th edition, MLA 9th edition and Harvard (Cite Them Right). Check the style and edition your course requires.'],
    ['Can I look up a citation by DOI or URL?','No. Enter your source details manually. A DOI or URL you supply is formatted as part of the reference where the chosen style uses it.'],
    ['What if I cannot find an author or date?','Leave the missing field blank after checking the source. The generator uses the title when no author is credited and handles a missing date according to the selected style.'],
    ['Can I make a bibliography from several citations?','Yes. Add each reference to the list, then copy the list or download it as TXT or HTML. Review which sources your assignment requires you to include.'],
    ['Where is my reference list saved?','It is kept in your current browser on this device. Download a copy before clearing browser data or switching devices.']
  ],
  related:['word-counter','text-difference-checker','pdf-to-text'],
  aside:['APA 7th, MLA 9th and Harvard (Cite Them Right).','Six source types, from books to online videos.','Need selectable text from a PDF source? Try [PDF to Text](/tools/pdf-to-text).']
};
export default content;
