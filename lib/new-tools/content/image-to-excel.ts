import type {ToolContent} from './types';

const content:ToolContent={
  title:'Image to Excel Converter - Table Photo to XLSX with OCR',
  metaDescription:'Turn a photo or screenshot of a table into an editable Excel file. OCR reads the cells in your browser, you fix anything it missed and download XLSX or CSV.',
  h1:'Image to Excel Converter',
  applicationCategory:'BusinessApplication',
  features:['Table recognition from JPG, PNG and WebP images','16 recognition languages','Image clean-up: contrast boost and black and white','Editable grid with row and column insert and delete','Low-confidence cells highlighted for checking','Numbers, percentages and currencies saved as real numbers','XLSX and CSV downloads','Runs in the browser without uploading'],
  intro:[
    'Retyping a table from a photo, a scanned page or a screenshot is slow and easy to get wrong. This converter reads the table with optical character recognition (OCR), rebuilds its rows and columns and gives you a spreadsheet you can edit and download as an Excel file.',
    'Recognition runs on your own device with Tesseract, the open-source OCR engine. You see the result as an editable grid first, so you can correct a cell, add a missing column or delete a stray row before saving.'
  ],
  howToHeading:'How to convert an image of a table to Excel',
  steps:[
    'Choose or drop a JPG, PNG or WebP image of the table, or paste a screenshot with Ctrl+V.',
    'Pick the language of the text. Change the image clean-up if the photo is faded, shadowed or has coloured rows.',
    'Select Convert to Excel and wait while the engine reads the table. The first run downloads the recognition engine and language data.',
    'Check the grid against the image. Highlighted cells were read with low confidence. Edit cells and insert or delete rows and columns as needed.',
    'Select Download Excel (XLSX), or Download CSV for other spreadsheet programs.'
  ],
  sections:[
    {heading:'Getting an accurate table',list:[
      'Crop the image to the table only. Text around it becomes extra rows. [Crop Image](/crop-image) can help.',
      'Photograph the page straight on, in even light. Tilted rows can split or merge.',
      'Screenshots of spreadsheets and printed tables work best. Handwriting is usually not recognised reliably.',
      'If two columns are merged into one, choose “Narrow gaps”; if one column is split in two, choose “Wide gaps”, then apply the spacing.',
      'Set the number format to match the image (1,234.56 or 1.234,56) so values become real numbers in Excel.'
    ]},
    {heading:'What the converter cannot do',paragraphs:[
      'It recognises text, not formatting: cell colours, borders, fonts and formulas are not copied, and merged cells become ordinary cells. Characters that look alike, such as 0 and O or 1 and l, can be misread. Always compare important figures with the original before you rely on them.',
      'For a table inside a PDF that already contains selectable text, [PDF to Excel](/tools/pdf-to-excel) is faster and more accurate. To get plain text from an image rather than a table, use [Image to Text](/image-to-text).'
    ]}
  ],
  faqs:[
    ['Is my image uploaded to a server?','No. The image is read in your browser with the Tesseract OCR engine, which is served from Editgoo and runs on your device. The image and the table never leave it.'],
    ['Which languages can it read?','English, Spanish, French, German, Italian, Portuguese, Dutch, Turkish, Indonesian, Russian, Arabic, Hindi, Urdu, Chinese (Simplified), Japanese and Korean. Choose the language before converting.'],
    ['Why are some cells highlighted?','The engine reports how sure it is about each word. Cells containing a word it was less than 60% sure about are highlighted so you can check them. The highlight disappears when you edit the cell.'],
    ['Are numbers saved as numbers?','Yes, when “Save numbers as numbers” is on. Values such as 1,250.00, 45% or $99 become numeric cells with a matching format, so you can sum and sort them. Codes with leading zeros, dates and phone numbers stay as text.'],
    ['Can it convert handwritten tables?','Usually not reliably. The engine is trained on printed text. Neat block capitals sometimes work, but expect to correct many cells.'],
    ['Does it keep merged cells and colours?','No. Only the text is recognised. A heading that spans several columns is placed in the column where it starts, and formatting is not copied.']
  ],
  related:['image-to-text','pdf-to-excel','csv-to-xlsx'],
  aside:['Reads tables from photos, scans and screenshots.','Edit every cell before you download.','XLSX with real numbers, or CSV.','Recognition runs on your device.','[Extract plain text instead](/image-to-text) →']
};
export default content;
