import type {ToolContent} from './types';

const content:ToolContent={
  title:'Barcode Generator - EAN, UPC, Code 128 & Code 39',
  metaDescription:'Free barcode generator for EAN-13, UPC-A, Code 128, Code 39, ITF-14 and more. Check digits are calculated for you. Download SVG or PNG, or a ZIP of many.',
  h1:'Barcode Generator',
  applicationCategory:'UtilitiesApplication',
  features:['Code 128 (auto, A, B, C), EAN-13, EAN-8, UPC-A, UPC-E, Code 39, ITF-14, ITF, MSI, Codabar and Pharmacode','Automatic check digit calculation and verification','Bar width, height, quiet zone, text and colour settings','Contrast warnings for colours scanners cannot read','SVG and PNG downloads at up to 4× scale','Batch mode: up to 500 barcodes in one ZIP file'],
  intro:[
    'A barcode stores a short number or code as a pattern of bars that a scanner reads in a fraction of a second. Shops use EAN and UPC codes on products, warehouses use Code 128 and ITF-14 on cartons and labels, and many businesses use Code 39 or Code 128 for asset tags, tickets and ID cards.',
    'This generator draws barcodes in your browser with the open-source JsBarcode library. Choose a format, type the value and download a sharp SVG for print or a PNG for documents. Nothing you type is sent to Editgoo.'
  ],
  howToHeading:'How to create a barcode',
  steps:[
    'Choose the barcode format. If you are not sure, use Code 128 for your own labels, or EAN-13 / UPC-A for retail products with a registered number.',
    'Type the value. For EAN, UPC and ITF-14 you can leave out the last digit: the check digit is calculated and added for you. If you type it, the tool checks it.',
    'Adjust the bar width, height, quiet zone and text, and keep dark bars on a light background.',
    'Download the barcode as SVG (best for print and design software) or PNG. For many codes, switch to Batch, enter one value per line and download a ZIP file.',
    'Print a test label and scan it with the scanner or phone app you will use before printing in bulk.'
  ],
  sections:[
    {heading:'Which barcode format should I use?',list:[
      'EAN-13 and UPC-A: retail products sold in shops. The number must come from GS1 so that it is unique to your company.',
      'EAN-8 and UPC-E: shorter retail codes for very small packages.',
      'Code 128: letters, numbers and symbols in a compact code. A good default for shipping, inventory and internal labels.',
      'Code 39: upper-case letters, digits and a few symbols. Widely supported by older scanners, but wider than Code 128.',
      'ITF-14: 14-digit codes for outer cartons, often printed directly on corrugated board.',
      'Codabar, MSI and Pharmacode: older formats still used by libraries, blood banks, shelving and pharmaceutical packaging.'
    ]},
    {heading:'Tips for barcodes that scan',list:[
      'Use black or very dark bars on a white background. Light bars on a dark background are not read by many scanners.',
      'Leave a clear quiet zone on both sides, about ten times the width of the narrowest bar.',
      'Do not squeeze the barcode narrower than it was generated. Scale it up evenly if you need it larger.',
      'For print, download the SVG or a PNG at 3× or 4× scale so the bar edges stay sharp.'
    ]},
    {heading:'Need a QR code instead?',paragraphs:['Barcodes hold a short code. To share a web link, Wi-Fi details or a contact card, a 2D code holds much more: use the [QR Code Generator](/qr-code-generator), and read codes you receive with the [QR Code Scanner](/qr-code-scanner).']}
  ],
  faqs:[
    ['Can I use these barcodes on products I sell in shops?','The barcode image is valid, but retailers also need the number itself to be registered. EAN and UPC numbers are issued by GS1 to a company, and shops and marketplaces check them against the GS1 database. Making up a number, or reusing someone else\'s, can get your listings rejected.'],
    ['What is a check digit?','The last digit of EAN, UPC and ITF-14 codes is calculated from the other digits, so a scanner can detect a misread. If you enter the code without it, the generator adds the correct digit. If you enter it and it is wrong, you see the digit it should be.'],
    ['Why does my value show an error?','Each format accepts different characters and lengths. EAN-13 needs 12 or 13 digits, Code 39 has no lower-case letters, and Code 128 C and ITF need an even number of digits. The message under the field explains what to change.'],
    ['Should I download SVG or PNG?','SVG is a vector file: it stays perfectly sharp at any size, which makes it best for print, labels and design programs. PNG is an image with a fixed number of pixels, handy for documents and websites. Choose 3× or 4× scale for printing a PNG.'],
    ['Is there a limit on how many barcodes I can make?','No. In batch mode you can create up to 500 barcodes per ZIP file, and you can run it as often as you like.'],
    ['Are my values uploaded?','No. The barcodes are drawn in your browser and the files are created on your device.']
  ],
  related:['qr-code-generator','qr-code-scanner','invoice-generator'],
  aside:['Check digits for EAN, UPC and ITF-14 are calculated automatically.','SVG downloads stay sharp at any print size.','Batch mode makes up to 500 barcodes at once.','[Read a QR code from an image](/qr-code-scanner) →']
};
export default content;
