import type {ToolContent} from './types';

const content:ToolContent={
  title:'EPUB to PDF Converter - Convert Ebooks Online',
  metaDescription:'Convert DRM-free EPUB ebooks to PDF in your browser. Keeps chapters, headings, lists and images, adds a cover, linked contents page, page numbers and bookmarks.',
  h1:'EPUB to PDF Converter',
  applicationCategory:'UtilitiesApplication',
  features:['EPUB 2 and EPUB 3 support','Chapters, headings, paragraphs, lists, quotes, preformatted text and images','Bold and italic text','A4, US Letter and A5 pages with adjustable text size and margins','Cover or title page and a contents page with links','Page numbers, PDF bookmarks, title and author metadata','Clear warning for characters the font cannot show','Converted on your device; nothing is uploaded'],
  intro:[
    'EPUB is the standard format for ebooks, but some readers, printers and e-learning platforms only accept PDF. This converter reads the EPUB in your browser and lays the book out on real pages: every chapter starts on a new page, headings and lists keep their structure, and images are placed in the text.',
    'Because EPUB text reflows, there is no single “original” page layout to copy. You choose the page size, text size and margins, and the converter builds a clean, readable PDF from the book’s content. The ebook is never uploaded.'
  ],
  howToHeading:'How to convert EPUB to PDF',
  steps:[
    'Select Choose EPUB and pick a DRM-free .epub file (up to 100 MB).',
    'Choose the page size (A4, US Letter or A5), the font, the text size and the margins.',
    'Decide whether to start with the cover and whether to add a contents page.',
    'Select Convert to PDF and wait while the chapters are read and the pages are laid out.',
    'Check any notes in the result panel, then select Download PDF.'
  ],
  sections:[
    {heading:'What is kept, and what is not',list:[
      'Kept: chapter order, headings, paragraphs, line breaks, bold and italic text, bulleted and numbered lists, block quotes, preformatted text, horizontal rules, tables (as simple rows) and JPG, PNG, GIF, WebP and SVG images.',
      'Added: a cover page (or a title page when the book has no cover image), a contents page with clickable links, page numbers, PDF bookmarks and the book’s title and author.',
      'Not kept: the book’s own fonts, colours, CSS layout, footnote pop-ups, audio, video, scripts and interactive content. Links inside the text are not clickable in the PDF.'
    ]},
    {heading:'Fonts and languages',paragraphs:[
      'Liberation Sans (SIL Open Font License) is embedded by default and covers Latin, Greek and Cyrillic alphabets. Times, a standard PDF font, covers Western European languages only. Characters the chosen font cannot show, such as Chinese, Japanese, Arabic or emoji, appear as “?” and the result panel lists them, so nothing goes missing without a warning.',
      'Books protected with DRM (for example many store-bought Kindle, Apple Books or Adobe-protected EPUBs) are encrypted and cannot be converted. Only DRM-free EPUB files work.'
    ]},
    {heading:'Related tools',paragraphs:['Want a smaller file for email? Run the result through [Compress PDF](/tools/compress-pdf). To pull the plain text out of a PDF, use [PDF to Text](/tools/pdf-to-text).']}
  ],
  faqs:[
    ['Is my ebook uploaded?','No. The EPUB is unpacked and converted to PDF by JavaScript in your browser. The book and the finished PDF stay on your device.'],
    ['Why does the PDF have a different number of pages from my e-reader?','EPUB text reflows to fit the screen, so it has no fixed pages. The converter lays the text out on the page size and text size you choose. Smaller text or larger pages give fewer pages.'],
    ['Can I convert DRM-protected ebooks?','No. If an EPUB’s content is encrypted with DRM, the converter cannot read it and says so. Only DRM-free EPUB files, such as those from Project Gutenberg, Standard Ebooks or publishers that sell without DRM, can be converted.'],
    ['Why are some characters shown as question marks?','The PDF can only show characters the embedded font contains. Liberation Sans covers Latin, Greek and Cyrillic; Times covers Western European languages. Other scripts and emoji appear as “?”, and the converter lists exactly which characters were affected.'],
    ['Does it keep the book’s fonts and layout?','No. The PDF uses one clear font with bold and italic, and a simple book layout. Publisher fonts, colours and custom styling are not copied, which also keeps the PDF small and readable when printed.'],
    ['Is there a size limit?','EPUB files up to 100 MB and PDFs up to 2,000 pages can be created in the browser. Very large, image-heavy books need a computer with plenty of memory.'],
    ['Does it work with Kindle files?','Only EPUB files are supported. Kindle formats such as AZW, AZW3 and MOBI are different formats and are not accepted.']
  ],
  related:['compress-pdf','pdf-to-text','zip-rar-extractor'],
  aside:['DRM-free EPUB 2 and EPUB 3.','A4, US Letter or A5 with your text size.','Cover, linked contents page, page numbers and bookmarks.','Converted on your device; nothing is uploaded.']
};
export default content;
