import Link from 'next/link';
import ToolPage,{toolMetadata} from '@/components/everyday-tools/ToolPage';
import ImageToText from '@/components/everyday-tools/ImageToText';
import {OCR_LANGUAGES} from '@/lib/everyday-tools/ocr-languages';

const slug='image-to-text';
const description=`Extract text from JPG, PNG or WebP with browser-based OCR. Choose from ${OCR_LANGUAGES.length} languages, then edit, copy or download the result as TXT.`;
export const metadata=toolMetadata(slug,'Image to Text Converter - OCR for JPG, PNG & WebP',description);

const faqs:[string,string][]=[
  ['Is my image uploaded?','No. Text recognition runs in your browser with Tesseract, an open-source OCR engine. The engine and the language data are downloaded from Editgoo the first time you use them, and your browser keeps the language data for next time, but your image never leaves your device.'],
  ['Can I convert a JPG photo to text?','Yes. JPG, PNG and WebP images up to 20 MB and 50 megapixels are supported, including screenshots, photos of documents and scans. For an iPhone HEIC photo, convert it first with the HEIC to JPG tool.'],
  ['Can it read handwriting?','It is designed for printed and typed text. Neat block capitals are sometimes recognised, but joined-up handwriting usually gives poor results.'],
  ['Why is the text wrong or missing?','The most common causes are a blurry or low-resolution image, text that is very small, tilted or curved, low contrast, decorative fonts or the wrong language setting. Choose the language the text is written in, use a sharp, straight, well-lit image and crop it to the text you need.'],
  ['Does it keep the formatting?','No. The result is plain text with line breaks. Fonts, colours, tables and the exact layout are not kept, and text in columns may be read across the columns. Check names, numbers and dates against the image before you use them.'],
  ['Can I extract text from a PDF?','This tool reads images. For a scanned PDF, save each page as an image with the PDF to JPG tool and then extract the text here. If the PDF already contains selectable text, PDF to Text extracts the existing text layer without OCR. Check the reading order when the PDF has columns.']
];

export default function Page(){
  return <ToolPage slug={slug} description={description} applicationCategory="UtilitiesApplication"
    features={['Optical character recognition (OCR) with Tesseract','JPG, PNG and WebP images',`${OCR_LANGUAGES.length} languages`,'Editable result','Copy text or download as TXT','Runs in the browser with no upload']}
    faqs={faqs} related={['pdf-to-jpg','crop-image','word-counter']}
    article={<>
      <h2>How image-to-text conversion works</h2>
      <p>Optical character recognition (OCR) turns a picture of text into text you can select, edit and search. A screenshot or a photo of a page is just a grid of pixels to a computer; OCR finds the lines and letters in that picture and works out which characters they are. Editgoo uses Tesseract, a widely used open-source OCR engine, compiled to run inside your browser.</p>
      <h2>How to extract text from an image</h2>
      <ol>
        <li>Select <strong>Choose image</strong>, drag an image onto the box, or paste a screenshot with Ctrl+V.</li>
        <li>Choose the language the text is written in.</li>
        <li>Select <strong>Extract text</strong>. The first run also loads the OCR engine and the language data.</li>
        <li>Check and edit the text, then copy it or download it as a TXT file.</li>
      </ol>
      <h2>Supported languages</h2>
      <p>{OCR_LANGUAGES.map(l=>l.label).join(', ')}. Choose one language per run. English letters and numbers are usually still recognised in text that mixes them with another script.</p>
      <h2>Prepare a photo for more readable OCR</h2>
      <ul>
        <li>Use a sharp image where the text is straight and evenly lit, without shadows or glare.</li>
        <li>Crop the image to the text you need with <Link href="/crop-image">Crop Image</Link>; less background means fewer mistakes.</li>
        <li>Dark text on a light background works best.</li>
        <li>Small text in a small image is hard to read. The tool enlarges small images automatically, but a higher-resolution original is better.</li>
        <li>Pick the right language, especially for accents and non-Latin scripts.</li>
      </ul>
      <p>For an example of checking an extracted reference number, read <Link href="/guides/how-to-extract-text-from-an-image">how to extract text from an image using OCR</Link>.</p>
      <h2>Limitations</h2>
      <p>OCR is not perfect. Similar characters such as 0 and O or 1 and l can be confused, and layouts with columns, tables or text over pictures may come out in an unexpected order. Always proofread the result, especially names, amounts and dates. To count the words in the extracted text, paste it into the <Link href="/word-counter">word counter</Link>. For a scanned PDF, convert pages to images with <Link href="/tools/pdf-to-jpg">PDF to JPG</Link> first. If you are unsure which method to use, check the <Link href="/guides/scanned-pdf-vs-searchable-pdf">guide to scanned and searchable PDFs</Link>.</p>
    </>}
    aside={<>
      <h2>At a glance</h2>
      <p>JPG, PNG and WebP, up to 20 MB.</p>
      <p>{OCR_LANGUAGES.length} languages, printed text works best.</p>
      <p>Your image is processed on your device.</p>
      <Link href="/heic-to-jpg">Convert iPhone photos first →</Link>
    </>}>
    <ImageToText/>
  </ToolPage>;
}
