import type {ToolContent} from './types';

const content:ToolContent={
  title:'Certificate Designer - Free Printable Certificate Maker',
  metaDescription:'Design certificates of achievement, completion or appreciation with templates, logos, signatures and a seal, then download a print-ready PDF or PNG.',
  h1:'Certificate Designer',
  applicationCategory:'DesignApplication',
  features:['Classic, modern, elegant and academic templates','A4 and US Letter, landscape or portrait','Editable heading, recipient, description, date and organisation','Logo, up to two signature blocks with signature images, and a seal','PDF and PNG downloads at 300 or 150 dpi','Many names mode: one PDF page or PNG per name'],
  intro:[
    'Create a certificate of achievement, completion, participation or appreciation in a few minutes. Choose a template, type your wording, add your logo and signatures, and download a PDF sized exactly to A4 or US Letter for printing, or a high-resolution PNG for email.',
    'Giving certificates to a whole class or team? Paste a list of names and download one PDF with a page for each person. Everything is created in your browser, so names and logos are not uploaded.'
  ],
  howToHeading:'How to make a certificate',
  steps:[
    'Choose a template, then the page size, orientation, border and colours.',
    'Edit the organisation, heading, presentation line, recipient name, description and date.',
    'Add a logo, choose how many signature blocks you need, and add a name, title and optional signature image to each. Switch the seal on or off.',
    'Select Print (300 dpi) for printing or Screen (150 dpi) for smaller files.',
    'Download the PDF or PNG. For many recipients, switch on Many names, paste one name per line and download a multi-page PDF or a ZIP of PNG files.'
  ],
  sections:[
    {heading:'Printing tips',list:[
      'Print the PDF at "Actual size" or 100% so the border is not scaled.',
      'Most home printers cannot print to the very edge of the page; the templates keep borders inside a safe margin.',
      'Use heavier paper or card (160–250 gsm) for a certificate that feels official.',
      'For signatures, a scanned signature on a transparent PNG gives the cleanest result. You can also [sign a PDF](/sign-pdf) after downloading it.'
    ]},
    {heading:'About the files',paragraphs:[
      'The certificate is drawn as an image and placed on a PDF page of the exact paper size. At 300 dpi, an A4 landscape certificate is 3508 × 2480 pixels. Text in the PDF is part of the image, so it is not selectable; keep a copy of your wording if you need to change it later.',
      'In Many names mode, the design is stored once in the PDF and only the name changes on each page, which keeps the file much smaller than separate certificates.'
    ]}
  ],
  faqs:[
    ['Is the certificate designer free?','Yes. There is no watermark and no account is needed. You can use the certificates you create for your school, business or event.'],
    ['Are the names and logos I enter uploaded?','No. The certificate is drawn on your device and the PDF or PNG is created in your browser. Editgoo does not receive the names, logos or signature images.'],
    ['How many names can I add at once?','Up to 200 names, one per line. Each name gets its own PDF page, or its own PNG file in the ZIP download. Long names are reduced in size to fit the line.'],
    ['Can I edit the text in the PDF afterwards?','No. The certificate is placed on the PDF page as a high-resolution image, so the text cannot be edited or selected in a PDF reader. Change the wording here and download again.'],
    ['Which fonts are used?','Headings use Georgia or Arial. For the recipient name you can choose the Great Vibes or Dancing Script script fonts, which load from Editgoo, or Georgia italic or Arial bold.'],
    ['Does a certificate made here prove a qualification?','No. This tool designs the document; it does not verify or accredit anything. Only issue certificates you are entitled to issue.']
  ],
  related:['sign-pdf','add-text-to-image','invoice-generator'],
  aside:[
    'Four templates, A4 or US Letter.',
    'Print-ready PDF or 300 dpi PNG.',
    'Many names: one page per person, up to 200.',
    '[Sign the PDF afterwards →](/sign-pdf)'
  ]
};
export default content;
