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
  'split-pdf':{
    title:'Split PDF Online - Free PDF Splitter',
    description:'Split a PDF into individual pages online for free. Download one PDF per page in a ZIP, with up to 100 pages per file.',
    heading:'Split PDF Files Online for Free',
    intro:'Split a PDF when each page needs to be sent or filed separately. For example, split a four-page packet into four PDFs so each recipient gets only their own page.',
    steps:['Choose one PDF up to 50 MB and 100 pages.','Start processing. The splitter saves each page as its own PDF in the original order.','Download the ZIP and extract it. Open the individual PDFs to check them before sharing.'],
    outputHeading:'What the PDF splitter downloads',
    output:'A three-page PDF produces a ZIP containing three numbered PDFs, with one source page in each.',
    checksHeading:'Choose the right PDF page tool',
    checks:'Use Split PDF for every page. If you want pages 2–4 together in one file, extract those pages instead. Use Delete PDF Pages to keep everything except the pages you select, or Merge PDF to combine separate documents.',
    faqs:[
      ['Can I split a PDF by page range?','This splitter creates one PDF per page. Use Extract PDF Pages to select a range and keep it together in one PDF.'],
      ['How do I open the individual PDFs?','Extract the downloaded ZIP using your device’s archive tool. It contains numbered PDF files in source-page order.'],
    ],
    links:[{href:'/tools/extract-pdf-pages',label:'Extract a selected page range'},{href:'/tools/delete-pdf-pages',label:'Delete unwanted PDF pages'},{href:'/tools/merge-pdf',label:'Combine separate PDFs'}],
  },
  'webp-to-jpg':{
    title:'WebP to JPG Converter - Convert Images Online Free',
    description:'Convert a WebP image to JPG for free in your browser. Keep its pixel dimensions and save a JPEG with transparent areas filled white.',
    heading:'Free Online WebP to JPG Converter',
    intro:'Convert WebP to JPG when a form, older image editor or printing service asks for JPEG. Keep your WebP original if you still need its transparency or animation.',
    steps:['Choose one or more WebP images up to 50 MB each.','Start processing to convert it using the built-in JPEG quality setting.','Download the JPG and inspect fine details and any areas that were transparent.'],
    outputHeading:'What changes when WebP becomes JPG?',
    output:'The JPG keeps the decoded image’s width and height. Transparent areas are filled with white, and JPEG re-encoding can soften fine detail. The output may be larger than the original WebP.',
    checksHeading:'When to choose a different format',
    checks:'Use WebP to PNG for a still image that needs transparent areas. Keep the original animated WebP if the motion matters. A JPEG can contain only one still image.',
    faqs:[
      ['Can I set the JPG quality or change its dimensions here?','This converter uses a fixed JPEG quality setting and keeps the image dimensions. The input must be under 25 megapixels. Use Resize Image if you need a smaller width.'],
      ['Can JPG preserve WebP animation?','No. The converter can export only a still image if the browser can decode the source. Use the original file if you need the animation.'],
    ],
    links:[{href:'/webp-to-png',label:'Convert WebP to PNG to keep transparency'},{href:'/tools/resize-image',label:'Resize the image for an upload limit'},{href:'/guides/image-formats-jpg-png-webp-explained',label:'Compare JPG, PNG and WebP'}],
  },
  'pdf-to-word':{
    title:'PDF to Word Converter - Editable DOCX',
    description:'Convert selectable PDF text to an editable Word DOCX in your browser. Review paragraph order and formatting before using the result.',
    heading:'PDF to Word Converter',
    intro:'Use this PDF to Word converter when you need to revise or reuse the text from a PDF. Try highlighting a sentence before converting. To recognize pages without selectable text, explicitly choose a scan language.',
    steps:['Choose one PDF. Leave the default for selectable text or choose the scan language for pages without it.','Select Process 1 file and wait for the DOCX download.','Open the DOCX in Word or another compatible editor. Check the reading order and rebuild any figures or tables you need.'],
    outputHeading:'What becomes editable in Word?',
    output:'Selectable text is written to new Word paragraphs. The DOCX does not recreate the original page design, graphics, tables, fonts or multi-column layout.',
    checksHeading:'Check the text before sharing',
    checks:'Compare headings, names and numbers against your original. Check the reading order on pages with columns and re-insert diagrams or tables where needed.',
    faqs:[
      ['Can I convert a scanned PDF to Word?','Choose English, Arabic or Urdu scans to recognize up to 12 pages with no selectable text. OCR can misread words or their order. Check the results against the original.'],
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
  'jpg-to-pdf':{
    title:'JPG to PDF Converter - Convert Images to PDF Free',
    description:'Convert JPG and JPEG photos to a PDF in your browser. Put up to 12 images in order, then download one PDF with an image on each page.',
    heading:'Free JPG to PDF Converter',
    intro:'Use this JPG to PDF converter to turn photos of receipts, notes or paper forms into one document for sharing.',
    steps:['Choose one or more JPG or JPEG files.','Check the order of the selected images. Use the move controls to put the first photo where you want page one.','Process the files and download the PDF. Open it to check page order, orientation and readability.'],
    outputHeading:'How your photos become PDF pages',
    output:'Each photo goes on its own page. The image keeps its proportions and is scaled down if needed to fit within the page-size limits. Pages can have different dimensions.',
    checksHeading:'Prepare a photo before converting',
    checks:'Rotate a sideways photo first and check the edges for cut-off text. The resulting PDF contains the images, so the words in a photo do not become selectable text.',
    faqs:[
      ['Can I convert several JPEG photos to one PDF?','Yes. Select up to 12 images. The output places one photo per page in the order shown in the file list.'],
      ['Can I put JPG and PNG files in the same PDF?','Use the Images to PDF tool for mixed JPG, PNG and WebP files. This converter accepts JPG and JPEG only.'],
    ],
    links:[{href:'/tools/image-to-pdf',label:'Combine mixed image formats into a PDF'},{href:'/tools/rotate-image',label:'Rotate a sideways photo before converting'},{href:'/image-to-text',label:'Extract text from a photo with OCR'}],
  },
  'pdf-to-jpg':{
    title:'PDF to JPG Converter - Convert PDF to Image Free',
    description:'Convert PDF pages to JPG images in your browser. Download a single-page PDF as one JPG or get numbered images in a ZIP for up to 30 pages.',
    heading:'Free PDF to JPG Converter',
    intro:'Convert a PDF page to an image when you need to share a visible page in an app that takes JPG files. The converter renders the whole page, including its text and graphics.',
    steps:['Choose one PDF with up to 30 pages.','Process the file to render each page as a JPG. The tool uses a fixed screen-oriented resolution.','Download the JPG for a one-page PDF or the ZIP for several pages. Unzip it to find the numbered images in page order.'],
    outputHeading:'What is included in each JPG?',
    output:'The image captures the appearance of the page. It does not extract the original photos embedded in the PDF. Text becomes pixels, so you cannot select it as text in the output.',
    checksHeading:'Check fine text before sharing a page image',
    checks:'Open the JPG at its intended display size and check small print or fine lines. The tool does not have a quality or DPI selector. Keep the original PDF for zooming or printing.',
    faqs:[
      ['Can I convert only a few pages?','Use Extract PDF Pages first to make a PDF with the pages you need, then convert that smaller file.'],
      ['Can I export PNG instead of JPG?','Use PDF to PNG for a lossless image format. Both tools render the entire page.'],
    ],
    links:[{href:'/tools/extract-pdf-pages',label:'Extract selected PDF pages before converting'},{href:'/tools/split-pdf',label:'Split a PDF that exceeds the page limit'},{href:'/tools/pdf-to-png',label:'Render PDF pages as PNG images'}],
  },
  'docx-to-pdf':{
    title:'Word to PDF Converter - Convert DOCX to PDF Free',
    description:'Convert text from a Word DOCX into a basic PDF in your browser. Use it for readable paragraphs when the original Word layout is not needed.',
    heading:'Free Word to PDF Converter',
    intro:'Use this Word to PDF converter to create a readable copy of the text in a DOCX, such as short notes or a draft. The converter builds a new PDF from the extracted text.',
    steps:['Choose one or more Word documents saved as DOCX, up to 50 MB each.','Process the file and download the PDF.','Compare the PDF with the original. Check paragraph order, special characters and the places where the text wraps or breaks across pages.'],
    outputHeading:'What carries over from Word?',
    output:'The converter lays out searchable text and supported list labels using the source page settings. It handles explicit page breaks. Original fonts, images, table layout and complex formatting are not reconstructed. Unsupported characters are reported.',
    checksHeading:'When to export from the original Word document',
    checks:'Use your word processor’s PDF export if the original layout matters, such as a résumé or a report with images and tables. Keep the DOCX as your editable source.',
    faqs:[
      ['Can I convert a legacy DOC file?','This tool accepts DOCX only. If your word processor can open the DOC file, save a DOCX copy there before using this converter.'],
      ['Can I preserve a table or letterhead exactly?','This converter extracts text rather than reproducing the Word page. Export the document to PDF from your word processor if its layout must match.'],
    ],
    links:[{href:'/tools/docx-to-txt',label:'Extract plain text from a DOCX instead'},{href:'/tools/pdf-to-word',label:'Extract selectable PDF text into an editable DOCX'}],
  },
  'merge-pdf':{
    title:'Merge PDF Online - Combine PDF Files for Free',
    description:'Combine two or more PDFs into one document in your browser. Use the file-order controls, then download the merged PDF and check the page sequence.',
    heading:'Merge PDF Files Online for Free',
    intro:'Use the PDF merger to combine a cover sheet, report and attachments into one file. Decide the file order before merging so each section starts where readers expect it.',
    steps:['Choose two or more PDFs. You can add up to 30 files within the size limits below.','Use the move controls to arrange the files. In the compact workspace you can also drag a file card to reorder it.','Process the files and download the merged PDF. Check the first page, the transition between files and the final page.'],
    outputHeading:'How the PDF merger orders pages',
    output:'The tool copies all pages of each PDF in the order shown in the file list. It keeps the pages within each source file in their original sequence.',
    checksHeading:'Check the combined document before submitting it',
    checks:'Compare the final page count with the sum of the inputs and check any forms or navigation that matter to the recipient. Keep the original PDFs if you need to change the order later.',
    faqs:[
      ['Can I move individual pages while merging?','The ordering controls move whole files. Use the PDF Editor to rearrange individual pages, or Extract PDF Pages to make smaller inputs first.'],
      ['What if I only want pages from one attachment?','Extract the required pages into a new PDF first, then add that file to the merge.'],
    ],
    links:[{href:'/tools/extract-pdf-pages',label:'Extract only the pages you want to combine'},{href:'/edit-pdf',label:'Rearrange individual pages with the PDF Editor'}],
  },
  'resize-image':{
    title:'Free Image Resizer - Resize Images Online',
    description:'Resize a JPG, PNG or WebP image by maximum pixel width. Keep its proportions and download the result after checking its dimensions.',
    heading:'Free Online Image Resizer',
    intro:'Use the image resizer when a photo needs to fit a pixel-width limit, such as a profile or product listing. For a 1,800 × 1,200 photo, a maximum width of 900 px gives a 900 × 600 image.',
    steps:['Choose one JPG, JPEG, PNG or WebP image.','Enter a maximum width between 16 and 8,000 pixels. Height is calculated from the original proportions.','Process the image and download the result. Check its dimensions against the requirements of the site or document.'],
    outputHeading:'What changes when you resize an image?',
    output:'The resizer reduces width when the original is wider than the setting. It does not enlarge smaller originals or let you set height independently. PNG input produces PNG output. JPG and WebP inputs produce JPG.',
    checksHeading:'Choose dimensions or file size',
    checks:'Pixel dimensions and file size in KB are different limits. A narrower image may take less space, but the resizer does not target a specific KB value. Use the Image Compressor for adjustable JPG quality, then check the resulting size.',
    faqs:[
      ['Can I resize to an exact width and height?','This tool sets a maximum width and keeps the original aspect ratio. Use Crop Image first if you need a different shape.'],
      ['Will a larger width sharpen a small photo?','No. The resizer does not upscale, so a setting larger than the source width keeps its dimensions.'],
    ],
    links:[{href:'/tools/compress-image',label:'Reduce image file size with Image Compressor'},{href:'/crop-image',label:'Crop to a different aspect ratio before resizing'}],
  },
};
