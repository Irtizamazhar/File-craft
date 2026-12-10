type WorkflowLink=readonly [href:string,label:string];

export const workflowLinks:Readonly<Partial<Record<string,readonly WorkflowLink[]>>>={
  '/tools':[
    ['/pdf-tools','Browse PDF editing and organization tools'],
    ['/document-tools','Browse Word, Excel and PowerPoint tools'],
    ['/image-tools','Browse image editing tools'],
    ['/convert-tools','Browse file converters by format'],
  ],
  '/pdf-tools':[['/epub-to-pdf','Convert an EPUB to PDF for a fixed-page copy']],
  '/presentation-maker':[
    ['/certificate-designer','Create a completion certificate for a course or workshop'],
    ['/3d-model-viewer','Inspect a 3D model before choosing a view to illustrate your slides'],
    ['/resume-builder','Prepare a separate resume to share alongside a portfolio presentation'],
  ],
  '/add-text-to-image':[
    ['/certificate-designer','Design a certificate when you need a full page layout'],
    ['/font-generator','Try decorative Unicode text for a short caption'],
  ],
  '/file-compressor':[
    ['/epub-to-pdf','Convert an EPUB first if the recipient needs a PDF'],
    ['/tools/compress-pdf','Use the dedicated compressor when you only need to shrink a PDF'],
  ],
  '/edit-pdf':[
    ['/tools/fill-pdf-form','Fill in supported PDF form fields'],
    ['/tools/pdf-metadata','Edit the PDF title and author'],
  ],
  '/product-photo-maker':[
    ['/3d-model-viewer','Inspect a product model before preparing its rendered product photos'],
    ['/ai-object-remover','Remove a distracting object before preparing the product photo'],
  ],
  '/guides/convert-spreadsheets-to-pdf-correctly':[
    ['/excel-formula-builder','Draft or review an Excel formula before exporting its results'],
    ['/document-tools','Browse other spreadsheet and document tools'],
  ],
  '/remove-background':[
    ['/ai-object-remover','Remove a single object while keeping the surrounding background'],
    ['/image-tools','Browse image editing and conversion tools'],
  ],
  '/avatar-maker':[['/font-generator','Style a short display name to accompany your avatar']],
  '/photo-to-sticker':[['/avatar-maker','Create an illustrated profile picture from customizable parts']],
  '/youtube-thumbnail-maker':[['/avatar-maker','Create an illustrated avatar for your channel profile']],
  '/tools/resize-image':[['/online-ruler','Use a calibrated on-screen ruler to compare physical lengths']],
  '/dead-pixel-test':[['/online-ruler','Use a calibrated on-screen ruler for a separate physical measurement']],
  '/guides/how-to-edit-text-in-a-pdf':[['/pdf-tools','Browse PDF tools for page changes and follow-up edits']],
  '/guides/image-formats-jpg-png-webp-explained':[['/convert-tools','Browse converters when you know the output format']],
  '/guides/how-to-remove-an-image-background':[['/image-tools','Browse image tools for preparing the finished cutout']],
  '/internet-speed-test':[['/dns-checker','Check DNS records when one domain fails to resolve']],
  '/website-outage-checker':[['/guides/how-to-check-internet-speed','Compare Wi-Fi and wired speed results when troubleshooting your connection']],
  '/spell-checker':[['/guides/what-is-a-good-typing-speed','Learn how typing speed and accuracy are measured']],
  '/qr-code-scanner':[['/guides/how-to-create-a-qr-code-for-a-link','Create a test QR code for a link and check that it scans']],
  '/guides/how-to-create-a-qr-code-for-a-link':[['/qr-code-scanner','Scan your finished QR code before sharing it']],
  '/guides/what-is-a-good-typing-speed':[['/mouse-tester','Check mouse input separately when comparing input devices']],
  '/citation-generator':[['/spell-checker','Review the spelling of your own notes before you submit them']],
  '/time-zone-converter':[['/currency-converter','Convert a currency estimate separately when planning an international trip']],
  '/invoice-generator':[['/currency-converter','Check an approximate currency conversion before choosing the invoice currency']],
  '/percentage-calculator':[['/loan-calculator','Estimate installment payments when a borrowing calculation needs term and interest']],
  '/resume-builder':[['/citation-generator','Format references for an academic CV or portfolio bibliography']],
};
