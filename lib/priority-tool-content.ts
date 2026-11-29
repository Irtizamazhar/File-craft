type ToolContent={
  title:string;
  description:string;
  heading:string;
  intro:string;
  steps:string[];
  outputHeading:string;
  output:string;
  checksHeading:string;
  checks:string;
  faqs:[string,string][];
  links:{href:string;label:string}[];
};

export const priorityToolContent:Partial<Record<string,ToolContent>>={
  'pdf-to-word':{
    title:'PDF to Word Converter - Editable DOCX',
    description:'Convert selectable PDF text to an editable Word DOCX in your browser. Review paragraph order and formatting before using the result.',
    heading:'PDF to Word Converter',
    intro:'Use this PDF to Word converter when you need to revise or reuse the text from a PDF. Try highlighting a sentence in your PDF before converting. If you cannot select any text, use OCR on the scan first.',
    steps:['Choose one PDF with selectable text.','Select Process 1 file and wait for the DOCX download.','Open the DOCX in Word or another compatible editor. Check the reading order and rebuild any figures or tables you need.'],
    outputHeading:'What becomes editable in Word?',
    output:'Selectable text is written to new Word paragraphs. The DOCX does not recreate the original page design, graphics, tables, fonts or multi-column layout.',
    checksHeading:'Check the text before sharing',
    checks:'Compare headings, names and numbers against your original. Check the reading order on pages with columns and re-insert diagrams or tables where needed.',
    faqs:[
      ['Can I convert a scanned PDF to Word?','This converter needs selectable text. If a scan has no text layer, use OCR first. If you only need the text from a single page, export it as an image and use Image to Text.'],
      ['Can I keep the exact PDF layout in Word?','The DOCX is built from extracted text. Use it when editing the words matters more than keeping the page layout. For changes directly on supported PDF pages, use the PDF editor.'],
    ],
    links:[{href:'/edit-pdf',label:'Edit supported text directly in a PDF'},{href:'/image-to-text',label:'Extract text from an image with OCR'}],
  },
  'compress-pdf':{
    title:'Compress PDF Online - Reduce PDF File Size',
    description:'Reduce PDF file size in your browser. Try structural optimization or smaller image-based pages, then check readability and searchability.',
    heading:'Compress PDF',
    intro:'Use this PDF compressor when a document is too large for an attachment or upload. Keep the original so you can try a different setting or return to a searchable copy.',
    steps:['Choose one PDF and check its size.','Choose a compression preset. Screen favors size, eBook is a middle option, and Printer favors detail if pages must be rendered.','Select Process 1 file. If a smaller PDF is available, download it and check it before sharing.'],
    outputHeading:'How this PDF compressor reduces file size',
    output:'The tool tries structural optimization first. If that does not save enough space, it can render up to 30 pages as JPEG images inside a new PDF. Those rendered pages lose selectable text.',
    checksHeading:'Check readability and searchability',
    checks:'Zoom in on small print and try selecting a sentence. If the new PDF needs searchable text, keep the original or use the structural PDF mode in File Compressor.',
    faqs:[
      ['Why did my PDF not get smaller?','An already compact file may have little room to shrink. If rendering would make it larger, the tool reports that it could not reduce the size.'],
      ['When should I split a PDF first?','The image-based compression step is limited to 30 pages. Split a longer PDF if you need to compress it in smaller sections.'],
    ],
    links:[{href:'/file-compressor',label:'Try structural optimization in File Compressor'},{href:'/tools/split-pdf',label:'Split a long PDF before compressing'}],
  },
  'compress-image':{
    title:'Image Compressor - Compress JPEG and Photos',
    description:'Compress JPEG, PNG or WebP to JPG in your browser. Adjust image quality, compare file sizes and check the result before sharing.',
    heading:'Image Compressor',
    intro:'Use the image compressor when a photo exceeds an attachment or upload limit. JPEG quality controls the amount of detail kept in the output. The pixel dimensions stay the same.',
    steps:['Choose a JPG, JPEG, PNG or WebP image.','Start with the default JPEG quality of 75, or choose a lower setting for a smaller file.','Select Process 1 file and download the JPG. Compare its byte size and inspect fine detail before replacing the original.'],
    outputHeading:'What changes when you compress an image?',
    output:'The tool re-encodes the image as JPG. Lower quality can soften small text and fine detail. Transparent areas become white because JPG does not support transparency.',
    checksHeading:'If the JPG is still too large',
    checks:'Lower the quality a little and compare again, or resize the source first if you can use fewer pixels. Re-encoding a small or already compressed image can produce a larger file.',
    faqs:[
      ['Will the tool shrink the image dimensions?','The width and height stay the same. Use Resize Image first if you also need fewer pixels.'],
      ['Can I keep a transparent background?','The output here is always JPG. Use PNG to WebP if you need a different format that can keep transparency.'],
    ],
    links:[{href:'/tools/resize-image',label:'Resize the image before compressing'},{href:'/tools/png-to-webp',label:'Convert a transparent PNG to WebP'},{href:'/guides/image-formats-jpg-png-webp-explained',label:'Choose between JPG, PNG and WebP'}],
  },
};
