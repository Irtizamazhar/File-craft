import type {Guide} from './guides';

const published = '2026-12-11';

export const phase12eGuides: Guide[] = [
  {
    slug:'extract-tables-from-pdf-to-excel',
    title:'How to Extract Tables From a PDF to Excel',
    description:'Turn selectable PDF table text into an XLSX file, check split or merged columns, and choose a different workflow for scanned tables.',
    updated:published,category:'Spreadsheet workflow',
    related:['pdf-to-excel','pdf-to-png','image-to-excel'],
    sections:[
      {heading:'Test a row before converting',paragraphs:[
        'Try copying a complete row from the PDF into a text editor. If the values are selectable and mostly in order, start with PDF to Excel. If you can only select the page as a picture, export that page as an image and use table OCR. If you already have the original spreadsheet, it will preserve more of the source data than extracting it from a PDF.',
      ],links:[{href:'/guides/convert-scanned-images-to-excel',label:'Follow the scanned-table workflow'}]},
      {heading:'Export the text to a workbook',paragraphs:[
        'PDF to Excel places extracted lines into worksheet rows and uses spacing to guess where cells begin. It cannot recover the original formulas or cell coordinates. A wide gap in a product description can split one cell, while a narrow gap between two prices can leave them together.',
      ],steps:[
        'Open PDF to Excel and choose the PDF with selectable text. For a report with several unrelated tables, extract the relevant pages first.',
        'Process the file, download the XLSX and compare the header, first data row and last data row with the PDF.',
        'Fix misaligned columns and remove repeated page headers or footers before sorting, summing, or importing the data.',
      ],links:[{href:'/tools/pdf-to-excel',label:'Open PDF to Excel'}]},
      {heading:'Reconcile a small sample first',paragraphs:[
        'For a stock list with Item, Quantity and Price columns, pick a row with a long item name and another with an empty quantity. Check that the price is still in the right column for both rows. Then compare row counts and totals with the source. If the XLSX is empty, confirm that the original page has selectable text before retrying.',
      ],links:[{href:'/document-tools',label:'Browse related spreadsheet and document tools'}]},
    ],
  },
  {
    slug:'prepare-images-for-upload-requirements',
    title:'How to Prepare an Image for Specific Upload Requirements',
    description:'Meet an upload form’s aspect ratio, pixel width, file format and size limit by cropping, resizing and checking the final image in order.',
    updated:published,category:'Image editing',
    related:['crop-image','resize-image','compress-image'],
    sections:[
      {heading:'Write down the four upload rules',paragraphs:[
        'Check the required shape, minimum or maximum pixel dimensions, accepted file extensions and byte limit. A form that asks for a square 600-pixel JPG under 250 KB is giving you four separate checks. A 600-pixel-wide landscape image can still fail the shape requirement.',
      ],links:[{href:'/guides/image-formats-jpg-png-webp-explained',label:'Compare common upload formats'}]},
      {heading:'Crop first, then resize and check the file size',paragraphs:[
        'Start with the clearest original. Keep it available so you can retry from the source if the exported image looks too soft.',
      ],steps:[
        'Rotate the image if needed. Crop a square around the subject, keeping a little room at the edges.',
        'Set the maximum width to 600 pixels. A square crop at least 600 pixels wide can be reduced to 600 by 600. Start with a larger source if the current crop is already too small.',
        'If the form requires JPG, save a JPG and check its size. Use Image Compressor and a lower JPEG quality setting if it exceeds the limit. Inspect the result and repeat only as needed.',
        'Open the exact file you plan to upload and confirm its dimensions, extension and size.',
      ],links:[{href:'/image-tools',label:'Find the right crop, resize or conversion tool'}]},
      {heading:'Use a compatible format when edges matter',paragraphs:[
        'The JPEG compressor fills transparent areas with white. If the destination requires transparency, use an allowed format such as PNG or WebP and check the export over the intended background. If the form still rejects your file, recheck any minimum dimension and whether the form actually accepts the file type.',
      ],links:[{href:'/tools/compress-image',label:'Adjust JPEG quality'}]},
    ],
  },
  {
    slug:'fill-sign-and-flatten-a-pdf',
    title:'How to Fill, Sign and Flatten a PDF Form',
    description:'Fill supported PDF text fields, add a visible signature, and flatten form fields when a recipient needs a fixed copy.',
    updated:published,category:'PDF editing',
    related:['fill-pdf-form','sign-pdf','flatten-pdf'],
    sections:[
      {heading:'Find out what kind of form you have',paragraphs:[
        'Try clicking a text box in a PDF viewer. A field you can type into can be part of an interactive form. An empty line printed on a scan is part of the page image. Editgoo’s PDF form filler updates a supported existing text field by its exact name; it does not create fields or fill checkboxes.',
      ],links:[{href:'/tools/fill-pdf-form',label:'Open Fill PDF Form for supported text fields'}]},
      {heading:'Fill the fields and add the visible signature',paragraphs:[
        'For example, on a form with a Contact name field and a signature line, fill the named field first and then place the signature on the downloaded copy. If the receiver requires a certificate-based signature, use their specified signing process. The visible mark in Sign PDF does not provide that certificate.',
      ],steps:[
        'Save an untouched original. Enter the exact internal text field name and value in Fill PDF Form. Open the downloaded copy to verify the value.',
        'Only if the recipient needs a fixed copy, flatten the supported form fields on a separate copy, then check their appearance.',
        'Open the filled or flattened copy in Sign PDF, create or upload your signature and place it on the line. Download and inspect the finished PDF.',
      ],links:[{href:'/sign-pdf',label:'Add a visible signature to the prepared copy'}]},
      {heading:'Keep an editable copy and check the final output',paragraphs:[
        'Flatten PDF turns supported AcroForm fields into page content. It can make those fields unavailable for editing, but it does not lock the entire document or flatten every annotation. Keep the unflattened version for corrections. If the document is a scan, check whether the recipient accepts an overlay; adding text over the page does not make it a fillable form.',
      ],links:[{href:'/guides/how-to-edit-text-in-a-pdf',label:'See how text overlays differ from replacing PDF text'},{href:'/pdf-tools',label:'Browse PDF editing and form tools'}]},
    ],
  },
  {
    slug:'convert-scanned-images-to-excel',
    title:'How to Convert a Scanned Table Image to Excel',
    description:'Read a photographed or scanned table into an editable grid, correct row and column errors, and download XLSX or CSV.',
    updated:published,category:'Table OCR',
    related:['image-to-excel','crop-image','pdf-to-png'],
    sections:[
      {heading:'Start with one clear table image',paragraphs:[
        'For a photographed order list or scanned inventory sheet, crop to the table with every header and row still visible. A straight, evenly lit image with separable columns is easier to read. Image to Excel accepts JPG, PNG and WebP up to 20 MB and 50 megapixels. If the source is a PDF scan, export the relevant page to PNG first.',
      ],links:[{href:'/tools/pdf-to-png',label:'Make a PNG from a scanned PDF page'}]},
      {heading:'Review the grid before exporting',paragraphs:[
        'A correctly recognized number can still end up in the wrong cell. For example, on a table with Item ID, Quantity and Unit Price, compare all three cells on the same row before checking totals.',
      ],steps:[
        'Open Image to Excel, select the image and choose the recognition language. Run the table extraction.',
        'Compare the editable grid with the scan. Correct misread values and edit the grid if a row or column is missing or extra.',
        'Check numeric conversion if the table includes identifiers such as 0018. Keep identifier cells as text where leading zeros matter and verify how your spreadsheet imports them.',
        'Download XLSX for a workbook or CSV for delimited values. Open the file and compare headers, row counts and totals before reusing it.',
      ],links:[{href:'/image-to-excel',label:'Open Image to Excel and review the detected cells'}]},
      {heading:'Choose the tool by source and output',paragraphs:[
        'If a PDF already contains selectable table text, try a text-based PDF export first. If you only need a paragraph from a scan, plain-text OCR is simpler. For a blurry table with missed cells, re-scan or crop to one section and try again before correcting the grid.',
      ],links:[{href:'/guides/extract-tables-from-pdf-to-excel',label:'Extract a table from a PDF with selectable text'},{href:'/document-tools',label:'Browse spreadsheet and document tools'}]},
    ],
  },
  {
    slug:'extract-text-from-mixed-scanned-pdf',
    title:'How to Extract Text From a PDF With Scanned and Selectable Pages',
    description:'Copy selectable PDF text, recognize scanned pages separately, then combine the results in order into a checked text transcript.',
    updated:published,category:'OCR and accessibility',
    related:['pdf-to-text','extract-pdf-pages','pdf-to-png','image-to-text'],
    sections:[
      {heading:'Mark the pages that actually need OCR',paragraphs:[
        'A digital report can have selectable paragraphs and scanned appendices in the same PDF. Try selecting a line on each page you need. If you can copy the body of the report but cannot select anything in its scanned appendix, only the appendix needs image recognition. Test the clipboard text as well, because an existing text layer can have errors.',
      ],links:[{href:'/guides/scanned-pdf-vs-searchable-pdf',label:'Identify searchable text and image-only pages'}]},
      {heading:'Build the transcript in page order',paragraphs:[
        'For a three-page report with a scanned second page, keep the text from pages 1 and 3 and add the recognized second page between them. Put page labels in your notes before you start so blank or missing pages are easy to spot.',
      ],steps:[
        'Copy text from the selectable pages, or extract those pages and run PDF to Text. Keep track of their original page numbers.',
        'Extract the scanned pages you need and export them to PNG. Unzip a multi-page export and open each required image separately.',
        'Run Image to Text with the matching language, then paste the corrected result under the original page label in your transcript.',
        'Read the combined text back against the PDF. Check page order, names and reference numbers before saving or sharing it.',
      ],links:[
        {href:'/image-to-text',label:'Recognize text on an exported page image'},
        {href:'/guides/how-to-extract-text-from-an-image',label:'Follow the OCR steps for each exported page image'},
      ]},
      {heading:'When a transcript is the wrong output',paragraphs:[
        'This workflow produces text you can copy or save. It does not add a searchable text layer to the original PDF or preserve its page layout. If you need a searchable facsimile for an archive, use a full-document OCR workflow that writes a text layer and validate it against the source.',
      ],links:[{href:'/pdf-tools',label:'Choose a PDF tool for extracting or exporting selected pages'}]},
    ],
  },
];
