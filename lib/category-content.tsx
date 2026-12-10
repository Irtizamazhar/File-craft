import Link from 'next/link';
import type {ReactNode} from 'react';

const categoryContent:Readonly<Partial<Record<string,{heading:string;description:string;article:ReactNode}>>>={
  'pdf-tools':{
    heading:'Online PDF Tools',
    description:'Find the right PDF tool to merge, split, extract, rotate, compress or edit pages. Compare PDF conversion options and check their format limits.',
    article:<>
      <h2>Choose a PDF tool for the job</h2>
      <p>Start with the change you want to make. Merge PDF combines documents into one file, while Split PDF creates separate files. If you only need pages 3–5 from a report, use <Link href="/tools/extract-pdf-pages" prefetch={false}>Extract pages</Link> to create a copy of that selection. Rotate PDF changes page orientation. Use <Link href="/edit-pdf" prefetch={false}>Edit PDF</Link> for supported text or image edits.</p>
      <h3>Check the output before sharing</h3>
      <p>Choose PDF to JPG or PDF to PNG when each page needs to become an image. For editable text, start with a PDF that already has selectable text. An image-only scan needs OCR before you can copy its words. For a smaller attachment, compare the original and compressed copy at normal zoom using <Link href="/guides/how-to-compress-pdf-without-losing-readability" prefetch={false}>the PDF compression guide</Link>. Check each tool’s file limits and keep the original if it contains important details.</p>
    </>,
  },
  'image-tools':{
    heading:'Online Image Tools',
    description:'Resize, crop, rotate, compress or convert images. Pick the right tool for JPG, PNG or WebP and check dimensions, transparency and output quality.',
    article:<>
      <h2>Choose an image tool for the result you need</h2>
      <p>Use <Link href="/tools/resize-image" prefetch={false}>Resize image</Link> when a form or website specifies a pixel width. If you need to remove the edges or change the framing, use <Link href="/crop-image" prefetch={false}>Crop Image</Link> first. To make a product cutout, choose <Link href="/remove-background" prefetch={false}>Remove Background</Link> and inspect fine edges before exporting the transparent PNG.</p>
      <h3>Balance file size and image quality</h3>
      <p>JPG suits photographs when a smaller file matters and transparency is unnecessary. PNG is useful for transparent graphics and screenshots. WebP can suit web graphics when the destination accepts it. Check the allowed formats before converting an image for a form, and compare the saved result with the original if you use lossy compression. For a practical comparison, read <Link href="/guides/image-formats-jpg-png-webp-explained" prefetch={false}>when to use JPG, PNG or WebP</Link>.</p>
    </>,
  },
  'document-tools':{
    heading:'Online Document Tools',
    description:'Choose tools for Word, Excel, PowerPoint, HTML and plain text. Convert or export documents and check what each output retains before sharing.',
    article:<>
      <h2>Pick a document tool by source and output</h2>
      <p>For Word files, use <Link href="/tools/docx-to-pdf" prefetch={false}>Word to PDF</Link> when you need a readable PDF copy of the text. Check the result if the source has tables, images or complex formatting. Choose Word to TXT instead when you only need plain text for notes or another editor.</p>
      <h3>Work with worksheet data and slides</h3>
      <p>Use <Link href="/tools/xlsx-to-csv" prefetch={false}>Excel to CSV</Link> to work with stored cell values outside Excel. A workbook with multiple sheets downloads as a ZIP containing separate CSV files. For a PDF that preserves spreadsheet print layout, follow <Link href="/guides/convert-spreadsheets-to-pdf-correctly" prefetch={false}>the spreadsheet PDF export guide</Link>. For PowerPoint files, Slides to TXT extracts slide text for review. It leaves images and speaker notes in the source. Keep the original when you need to edit the presentation later.</p>
    </>,
  },
  'convert-tools':{
    heading:'Online File Converters',
    description:'Find file converters by input and output, from PDF and Office documents to JPG, PNG and WebP. Check what formatting or image detail the result keeps.',
    article:<>
      <h2>Choose a converter by the format you want</h2>
      <p>Start with the file type your destination accepts. Use <Link href="/tools/image-to-pdf" prefetch={false}>Images to PDF</Link> to combine JPG, PNG or WebP images into a single document. Use PDF to JPG for the opposite job when you need a picture of each page. For a PNG graphic headed to a website that supports WebP, try <Link href="/tools/png-to-webp" prefetch={false}>PNG to WebP</Link> and check the result around transparent edges.</p>
      <h3>Check what survives a conversion</h3>
      <p>Use <Link href="/tools/pdf-to-word" prefetch={false}>PDF to Word</Link> when the source has selectable text and you want an editable DOCX. Complex layout, images and columns may need rebuilding, and image-only scans need OCR first. See <Link href="/guides/pdf-to-word-what-stays-editable" prefetch={false}>what stays editable when converting PDF to Word</Link> before choosing this format.</p>
    </>,
  },
};

export function getCategoryContent(section:string){
  return categoryContent[section];
}
