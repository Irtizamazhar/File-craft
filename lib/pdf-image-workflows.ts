type Workflow = {
  heading: string;
  explanation: string;
  href: string;
  label: string;
};

export const pdfImageWorkflows: Readonly<Partial<Record<string, Workflow>>> = {
  'extract-pdf-pages': {
    heading: 'Share an excerpt in a different page order',
    explanation: 'Enter 5,1-3 to put page 5 first, followed by pages 1 through 3, in one new PDF. Count from the first physical page, including any cover, even if the printed page numbers start later.',
    href: '/tools/merge-pdf',
    label: 'Combine the excerpt with a separate PDF',
  },
  'remove-blank-pages': {
    heading: 'Remove empty scan backs before reducing file size',
    explanation: 'Duplex scans sometimes include an empty image for the back of each sheet. Remove blank pages first and check faint stamps or pencil marks in the result. If the remaining PDF still exceeds an attachment limit, compare its size and readability after compression.',
    href: '/guides/how-to-compress-pdf-without-losing-readability',
    label: 'Choose a PDF compression method that keeps the pages readable',
  },
  'pdf-to-text': {
    heading: 'Check why a TXT export is missing words',
    explanation: 'Try selecting and copying a line from a page that came out blank. If other pages copy successfully, the document may contain a mix of selectable text and scanned pages. Keep the TXT for the selectable pages and recognize the scanned pages separately.',
    href: '/guides/scanned-pdf-vs-searchable-pdf',
    label: 'Identify scanned pages before choosing an OCR workflow',
  },
  'pdf-to-png': {
    heading: 'Recognize text from a page saved as PNG',
    explanation: 'To copy words from an image-only PDF, export the pages and open the PNG you need. Unzip the result first if it contains several pages. Run image OCR on the individual page and check similar-looking characters before copying the result.',
    href: '/image-to-text',
    label: 'Extract text from the exported PNG',
  },
  'pdf-to-excel': {
    heading: 'Choose a workflow for a table in a PDF',
    explanation: 'For a table with selectable text, export to XLSX and compare a few source rows with the workbook. A wide gap in a description can create an extra column, and space between adjacent values can be missed. If the source table is a scan, export that page as an image first and use table OCR on the saved image.',
    href: '/tools/pdf-to-png',
    label: 'Render the scanned PDF page as PNG',
  },
  'image-to-pdf': {
    heading: 'Make one PDF from photos and screenshots',
    explanation: 'Add the cover photo and screenshots in reading order, then check the PDF at normal zoom. Pages are fitted to the image dimensions within a size bound, so a mix of portrait photos and landscape screenshots can produce different page shapes. Save any text you need to edit separately before combining the images.',
    href: '/image-to-text',
    label: 'Copy editable text from a source photo or screenshot',
  },
  'png-to-webp': {
    heading: 'Check a transparent cutout before publishing',
    explanation: 'After converting a transparent PNG, view the WebP over the background color your site will use. Look for a visible box, halos around the edges, or missing fine detail. Compare the two file sizes and keep the PNG if your destination does not accept WebP.',
    href: '/guides/how-to-remove-an-image-background',
    label: 'Prepare and check the transparent PNG before converting',
  },
  'png-to-jpg': {
    heading: 'Decide whether a JPEG will work over your background',
    explanation: 'Converting a transparent PNG here fills the clear areas with white. That can suit a white product listing, but it will show as a white box on a dark page. If the destination supports WebP and needs transparency, convert from the original PNG and inspect the exported edges.',
    href: '/tools/png-to-webp',
    label: 'Try WebP from the original transparent PNG',
  },
  'rotate-image': {
    heading: 'Fix orientation before resizing for an upload',
    explanation: 'Rotate a sideways image and save the result before choosing an upload width. A quarter turn swaps the width and height, which changes the dimensions you should check against the upload requirements. Use the rotated image for the next step.',
    href: '/tools/resize-image',
    label: 'Reduce the rotated image to the required width',
  },
};
