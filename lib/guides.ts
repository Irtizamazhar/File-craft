import {phase12eGuides} from './phase12e-guides';

export type Guide = {
 slug:string; title:string; description:string; updated:string; category:string;
 sections:{heading:string; paragraphs:string[]; steps?:string[]; links?:{href:string;label:string}[]}[];
 related:string[];
 toolSlug?:string;
 faqs?:{question:string;answer:string}[];
};
export const guides: Guide[] = [
 {
  slug:'how-to-remove-an-image-background',title:'How to remove an image background and refine the edges',description:'Choose a suitable source image, inspect your cutout and save a transparent PNG for another layout.',updated:'2026-11-21',category:'Image editing',related:['resize-image','compress-image','png-to-webp'],
  sections:[
   {heading:'Choose an image with a clear subject',paragraphs:['Start with the original photo if you have it. A clearly separated subject against a simple background is usually easier to isolate. Hair, transparent objects and shadows can blend into the surroundings, so look closely at those areas in the result.']},
   {heading:'Inspect the cutout at full size',paragraphs:['Open Remove Background, choose an image and run the automatic removal. Zoom into the outline to find missing details or background left around the subject. Use Restore to bring back a missing area and Erase to clean up the edge. Work with small strokes near narrow details.']},
   {heading:'Save and check the transparent image',paragraphs:['Export a PNG to keep transparency. Place it on both light and dark backgrounds to reveal bright outlines, dark halos or stray pixels. Keep the original photo so you can make a different cutout later.']}
  ]
 },

 {
  slug:'how-to-compress-pdf-without-losing-readability',title:'How to compress a PDF and keep it readable',description:'Understand why PDFs become large, which compression setting to choose, and what to check before sharing the output.',updated:'2026-11-12',category:'PDF optimization',related:['compress-pdf','pdf-to-jpg','split-pdf'],
  sections:[
   {heading:'Why a PDF becomes large',paragraphs:['Photographs and scans are often the biggest source of PDF file size. A document made mostly from text can be relatively small, while a scanned packet of the same number of pages may be much larger because every page contains an image. Embedded fonts, illustrations and repeated graphics can add further weight.','Compression is not a single operation that behaves identically on every PDF. The available reductions depend on how the source was generated, how much image detail it contains and whether it was optimized previously.']},
   {heading:'Choose the right compression setting',paragraphs:['Use a screen-oriented setting if the document will mostly be read on mobile or desktop and fine image detail is not essential. For a report with diagrams, the balanced setting is usually a better starting point. A print-oriented option can retain more detail while producing less dramatic reductions.','Always compare the original and the processed output visually. Zoom into small text, diagrams, signatures and stamps. If detail becomes difficult to read, retry using a higher-quality setting.'],steps:['Open Compress PDF and upload a PDF you are authorized to process.','Choose screen, ebook or printer compression based on the intended use.','Process the file and download the result.','Check the new size and visually review the important pages.']},
   {heading:'When compression is not the answer',paragraphs:['If your PDF is already optimized, further compression may give little benefit or even make it larger. Splitting a document into smaller files can help when you only need to share selected sections. For confidential documents, confirm your organization permits use of the chosen online processor.','Editgoo uses best-effort PDF compression. It cannot promise a particular percentage reduction.']}]
 },
 {
  slug:'merge-pdf-files-in-the-right-order',title:'How to merge PDF files in the right order',description:'A practical checklist for combining multiple PDFs while keeping the page sequence and final document organized.',updated:'2026-11-12',category:'PDF organization',related:['merge-pdf','split-pdf','rotate-pdf'],
  sections:[
   {heading:'Start with a clear sequence',paragraphs:['Merging documents is useful for application packets, project reports, meeting notes and supporting attachments. The most common mistake is not a failed conversion: it is putting a correct document in the wrong place. Decide on the order before you upload.','If a document contains cover pages, an index or appendices, check where each section belongs. Give source files descriptive names so you can recognize them while assembling the packet.']},
   {heading:'Merge and review',paragraphs:['Editgoo combines PDF pages into a single output based on the order provided to the merge tool. The resulting document should be reviewed for unexpected duplicate pages, rotated pages and missing sections. Editgoo currently does not provide a full drag-and-drop page-by-page visual organizer.'],steps:['Prepare the source PDFs and decide their intended sequence.','Open Merge PDF and select at least two files in the order required.','Process and download the merged PDF.','Open the result and inspect its start, transitions and final pages.']},
   {heading:'Common problems',paragraphs:['A password-protected PDF usually needs to be unlocked using its valid password before it can be merged. Poorly scanned pages may have very different sizes or orientations. Rotate those files first if necessary.','For important formal submissions, do not assume the output is correct solely because processing succeeded. Check the final page count and make sure no attachment is missing.']}]
 },
 {
  slug:'pdf-to-word-what-stays-editable',title:'PDF to Word: what can you really edit?',description:'Learn why PDF-to-DOCX formatting varies and how to check text, tables and scanned documents after conversion.',updated:'2026-11-12',category:'Document conversion',related:['pdf-to-word','docx-to-pdf','image-to-text'],
  sections:[
   {heading:'PDF and Word store documents differently',paragraphs:['A PDF emphasizes stable appearance. Word documents emphasize editable structure such as paragraphs, tables, fonts and styles. This is why conversion cannot reliably reconstruct every source layout. A PDF may contain individually positioned text blocks rather than paragraphs that correspond to the original Word document.','A simple text document often converts more usefully than a brochure with columns, complicated typography and layered illustrations. Some tools focus on extracting text; others attempt to reproduce visual structure.']},
   {heading:'What Editgoo currently does',paragraphs:['Editgoo PDF to Word extracts embedded text into an editable DOCX. It does not promise to reconstruct the original design. Tables, headers, multiple columns and exact line spacing may need manual repair. A scan without embedded text should first go through OCR.'],steps:['Open PDF to Word and upload a PDF that contains selectable text.','Convert it and download the DOCX file.','Check paragraph order, missing symbols and page breaks in Word.','For scanned input, run OCR first, then inspect the recognized text.']},
   {heading:'How to reduce correction work',paragraphs:['If you still have the original DOCX, use that instead of converting a PDF back to Word. For a form or a small document, extracting text may be sufficient; for a professionally laid-out report, plan time for edits.','Never rely on automatic conversion alone for documents with important numeric tables, legal formatting or complex diagrams. Compare critical values against the original PDF before sharing.']}]
 },
 {
  slug:'scanned-pdf-vs-searchable-pdf',title:'Scanned PDF vs searchable PDF: a useful guide',description:'How to identify image-only pages, choose OCR and check recognition errors on documents.',updated:'2026-11-12',category:'OCR and accessibility',related:['image-to-text','pdf-to-text','pdf-to-word'],
  sections:[
   {heading:'A scanned page is usually just an image',paragraphs:['Scanning a document creates a picture of the page. The page can look clear while containing no selectable text. Search, copy and text extraction are limited because the PDF does not contain ordinary character information.','OCR stands for optical character recognition. It tries to interpret visible characters and add machine-readable text. OCR does not guarantee accuracy: handwriting, low resolution, stamps, unusual fonts and skewed pages can create recognition errors.']},
   {heading:'How to use OCR responsibly',paragraphs:['Start by opening the original PDF and attempting to select a sentence. If you cannot select text, or a PDF to Text tool returns nothing, OCR may help. Use a clean, straight scan where possible.'],steps:['Check that the PDF does not already contain usable text.','Use an OCR tool from a provider you trust, subject to its privacy policy.','Download the OCR result after processing completes.','Search several phrases and check names, dates and numbers against the original.']},
   {heading:'OCR limitations and privacy',paragraphs:['OCR is not a proofreading service. Even high-quality results can misread similar characters such as 0 and O or 1 and I. Any high-stakes document needs human verification.','Editgoo does not currently offer OCR for PDF files. For a single page saved as a JPG, PNG or WebP image, the Editgoo Image to Text tool can recognise the text in your browser. For a whole PDF, use an established, privacy-appropriate OCR service; check the results for errors.']}]
 },
 {
  slug:'convert-spreadsheets-to-pdf-correctly',title:'How to convert spreadsheets to PDF without cutting off data',description:'Prepare Excel worksheets for a PDF export that keeps important columns and tables easy to read.',updated:'2026-11-12',category:'Spreadsheet workflow',related:['xlsx-to-pdf','xlsx-to-csv','csv-to-xlsx'],
  sections:[
   {heading:'Page layout matters',paragraphs:['Spreadsheets are designed for flexible grids, while PDFs divide content into fixed pages. A wide worksheet may be split across pages or become too small to read. Before export, decide which cells belong in the printed report and which sheets should be included.','Use the spreadsheet program to set print areas, orientation, scaling and page breaks when layout is critical. A useful PDF preserves clarity, not just every cell.']},
   {heading:'Export and verify',paragraphs:['Editgoo creates a text-based PDF from workbook cell values. It is not an exact Excel print-layout conversion and should not be used when original formatting must be retained.'],steps:['Inspect the workbook and check printable areas in the source file.','Open Excel to PDF, upload XLSX or XLS and process it.','Download the result and review all pages at a readable zoom.','Compare totals, important formulas and column headings to the source.']},
   {heading:'Alternatives',paragraphs:['If recipients need to edit the data, share the original spreadsheet rather than a PDF. For simple text-only data interchange, CSV may be more convenient, although CSV cannot preserve formulas, multiple sheets or visual formatting.','When workbook layout or formula results are critical, inspect the export manually before circulating it.']}]
 },
 {
  slug:'image-formats-jpg-png-webp-explained',title:'JPG, PNG and WebP: which file format should you use?',description:'A plain-language guide to image formats, transparency and file-size decisions.',updated:'2026-11-12',category:'Image conversion',related:['jpg-to-png','png-to-jpg','jpg-to-webp'],
  sections:[
   {heading:'JPG is commonly used for photographs',paragraphs:['JPEG uses lossy compression, which means it reduces size by discarding some visual information. That makes it useful for photographs, but less suitable for artwork with sharp small text or images that need perfect transparency.','Repeated editing and re-saving as JPEG can reduce quality. Keep an original copy when it matters.']},
   {heading:'PNG handles transparency and sharp graphics',paragraphs:['PNG is useful for screenshots, charts, diagrams and graphics with transparent areas. A PNG photograph may be larger than a visually similar JPEG. Converting a PNG with transparency to JPG requires a background color because JPG does not preserve alpha transparency.'],steps:['Choose JPG for a photograph where smaller size is useful.','Choose PNG for screenshots, crisp graphics or transparency.','Choose WebP when the receiving website or application supports it.','After conversion, inspect fine edges, transparency and output size.']},
   {heading:'WebP is useful for web delivery',paragraphs:['WebP is designed for efficient web images and supports transparency. It can be a good choice for website assets, though some older programs may need JPG or PNG instead.','An image converter cannot magically improve blurry source detail. Resizing a small image to a larger width does not restore missing pixels. Editgoo resize uses a maximum-width setting to avoid needless upscaling.']}]
 },
 {
  slug:'how-to-check-internet-speed',title:'How to Check Your Internet Speed and Understand the Results',
  description:'Run a repeatable internet speed test, then use download, upload, ping and jitter to narrow down Wi-Fi and connection problems.',
  updated:'2026-11-29',category:'Internet troubleshooting',toolSlug:'internet-speed-test',related:[],
  sections:[
   {heading:'Run a test you can repeat',paragraphs:['Decide where the problem happens before testing. A run beside the router may answer a different question from a run at the desk where calls keep breaking up. Note the device, room, time and whether you are on Wi-Fi or Ethernet.'],
    steps:['Connect to the network you want to measure. Pause any large downloads, cloud backups or video uploads for a baseline run.','Read the data notice before choosing Start Test. The test uses internet data and lets Cloudflare and M-Lab receive test data, including your public IP. M-Lab publishes any test it runs.','Keep the tab open through download and upload. Record the readings and note any value shown as N/A. Repeat under the same conditions before treating an unusual result as typical.']},
   {heading:'Match each reading to the problem',paragraphs:['Download and upload are transfer rates in megabits per second (Mbps). Download matters when receiving a file. Upload matters when sending one. Ping measures round-trip delay in milliseconds. Jitter measures how much that delay varies, which can matter during a live call even if the connection transfers files quickly.','For example, a 100 MB file contains about 800 megabits. A steady 20 Mbps upload would take about 40 seconds before overhead, server limits or other traffic. This is a calculation, not a promised upload time.']},
   {heading:'Compare one change at a time',paragraphs:['If a call breaks up in one room, repeat the test closer to the router without changing devices or starting other transfers. If possible, also try Ethernet. A consistent difference points you toward the local Wi-Fi link. If both readings are poor, the issue could be elsewhere, and a speed test alone cannot identify the cause.','If the issue only occurs while someone is uploading, compare an idle run with one under that normal load. Keep the results separate so you can see which conditions changed. A test measures the path to its test servers, which may differ from the path to the app you are troubleshooting.']},
  ],
  faqs:[
   {question:'Why does the test show N/A?',answer:'A measurement may be unavailable if a test stage did not complete or the measurement source did not provide that metric. N/A is not a zero reading. Keep the completed values and retry if you need the missing one.'},
   {question:'Does a single test show whether I am getting my plan speed?',answer:'It measures one device and network path at a particular moment. For a closer comparison, use a capable wired device, pause other traffic and repeat at different times.'},
  ],
 },
 {
  slug:'what-is-a-good-typing-speed',title:'What Is a Good Typing Speed in WPM?',
  description:'Use WPM and accuracy to set a typing goal for your own work, compare results fairly and pick a practice drill that addresses your mistakes.',
  updated:'2026-11-29',category:'Typing practice',toolSlug:'typing-test',related:[],
  sections:[
   {heading:'Set a baseline before choosing a target',paragraphs:['A good typing speed is one you can sustain with enough accuracy for the task. A timed hiring assessment may have a stated cutoff. For everyday writing, look for a pace that lets you keep your train of thought without frequent corrections. A single universal target misses those differences.'],
    steps:['Choose Time mode and a 60-second test on the keyboard you normally use.','Start typing the prompt. The timer begins on the first typed character, so you can position your hands before you start.','Record net WPM, accuracy and the kinds of mistakes you made. Run the same duration with another prompt of comparable difficulty to see whether the first result was typical.']},
   {heading:'Read speed and accuracy together',paragraphs:['WPM means words per minute. Editgoo uses five characters per standard word, including spaces. In a one-minute example, 275 typed characters make 55 raw WPM. With six mistakes still uncorrected, the result is 49 net WPM.','Imagine another run gives 51 raw WPM with only one uncorrected error, for 50 net WPM. The raw speed fell, but the usable speed rose. Check keystroke accuracy as well if you corrected many slips before finishing.']},
   {heading:'Choose the next practice session from your mistakes',paragraphs:['If numbers account for most of your errors, try a number drill before repeating your baseline. If punctuation causes you to pause, use a quote with punctuation rather than practising only short words. Compare like with like when tracking improvement. Keep the keyboard, mode and duration consistent.','A timed copying test measures how quickly you reproduce a prompt. Taking notes, drafting an email or using an unfamiliar keyboard adds different demands. For a formal assessment, follow its published instructions and scoring rules.']},
  ],
  faqs:[
   {question:'Should I try to type faster or make fewer mistakes?',answer:'If extra speed creates more errors or corrections, slow down until you can hold a steady pace. Watch both net WPM and accuracy when you repeat the baseline.'},
   {question:'Does a practice drill count toward my personal best?',answer:'Practice and Custom text results are excluded from the personal best. Use a regular test mode when you want a comparable saved score.'},
  ],
 },
 {
  slug:'how-to-create-a-qr-code-for-a-link',title:'How to Create a QR Code for a Website Link',
  description:'Turn a website URL into a static QR code, choose PNG or SVG, and test the destination and print layout before sharing it.',
  updated:'2026-11-29',category:'QR codes',toolSlug:'qr-code-generator',related:[],
  sections:[
   {heading:'Generate a code from the exact URL you want to share',paragraphs:['Copy the address of the page a visitor should land on. For a workshop flyer, that might be the public registration page rather than the homepage. Open the address in a private browsing window to check what someone without your login can see.'],
    steps:['Choose URL and paste the address into Web address. Include the page path and any query parameters the destination needs.','Keep the first version simple. Use a dark code on a light background and keep the clear margin around the code.','Wait for the Checked message. The generator has decoded the rendered code and compared it with the supplied address.','Download PNG for a digital document, or SVG for a print layout that needs to resize the code.']},
   {heading:'Test the finished flyer or document',paragraphs:['The generator checks the code image. Your layout can still crop its margin or make it too small. Scan the placed code from a second device or a proof print at the distance people will use it. Open the link and make sure it goes to the intended page and works without a private account.','On a flyer, put a short human-readable address or clear destination label near the code. That gives readers another way to reach the page if they cannot use a camera.']},
   {heading:'Choose a destination that will last',paragraphs:['The code is static and stores your URL. If you expect to replace a menu or event form later, link to a stable page you control that can point visitors to the current version. If the original URL disappears or starts requiring a login, the code can still scan while failing to take people where you intended.']},
  ],
  faqs:[
   {question:'Can I change the URL after printing the QR code?',answer:'The URL inside the image is fixed. You can update the page at that address or, if you control it, redirect visitors from there. Otherwise generate a new code and replace the printed one.'},
   {question:'Is the scan check enough before printing?',answer:'Check the final design too. Print size, glare, cropping or a busy background can affect scanning, and decoding the image does not confirm that the website is reachable.'},
  ],
 },
 {
  slug:'how-to-edit-text-in-a-pdf',title:'How to Edit Text in a PDF Online',
  description:'Replace supported PDF text with Editgoo, review the edited page and exported text, and learn when a scan or a font needs another approach.',
  updated:'2026-11-29',category:'PDF editing',toolSlug:'edit-pdf',related:['pdf-to-word','pdf-to-text'],
  sections:[
   {heading:'Replace one piece of text and export a copy',paragraphs:['Start with the original document if you have it. Updating a source file is usually easier when several paragraphs need to reflow. Use the PDF editor for a small change on a supported page, such as correcting a time on a notice you are authorized to edit.'],
    steps:['Select PDF and open the page with the text you want to change. The editor accepts PDFs up to 15 MB and 40 pages. Signed or encrypted files are not supported.','Select the original text object. Check what the selection contains before editing it. It may include a whole line rather than just one word.','Change the Text content field and choose Replace selected text. If a line reads “Doors open at 18:00”, keep the rest of the line when changing the time to 18:30.','Compare the preview with the original. Check that the new text fits its space and does not cover neighboring content. Use Review searchable page text to check the updated text.','Choose Export edited PDF and then Download edited PDF. Open the downloaded copy to check both the visible page and the expected searchable text.']},
   {heading:'Work around scans and font differences',paragraphs:['When a page is an image, its words are pixels. You can add a text object over it, but the words in the underlying scan remain part of the image. An editable source or an OCR workflow may be a better fit if you need to change the actual wording.','The editor replaces a supported object with new text in a standard Helvetica style. New text supports ASCII characters. It will not reproduce every font, accent or layout. Check any important change at the zoom or print size people will use.']},
  ],
  faqs:[
   {question:'Why can I copy text in a PDF viewer but not edit it here?',answer:'A PDF can include a searchable text layer whose objects are nested or otherwise unsupported by this editor. If you need the wording for a rewrite, try extracting selectable text to Word.'},
   {question:'Does replacing text securely redact a PDF?',answer:'Object replacement is an editing action. Sensitive information may still exist in annotations, metadata or other parts of a file. Use a dedicated redaction workflow and verify the result before sharing.'},
  ],
 },
 {
  slug:'how-to-extract-text-from-an-image',title:'How to Extract Text From an Image Using OCR',
  description:'Extract editable text from a photo or screenshot using OCR, then check reading order, names and numbers before copying or saving the result.',
  updated:'2026-11-29',category:'Image OCR',toolSlug:'image-to-text',related:['pdf-to-jpg','pdf-to-text'],
  sections:[
   {heading:'Extract a first draft from the image',paragraphs:['OCR is useful when the words you need are trapped in pixels, such as a photographed notice or a screenshot. If you can still copy text from the original webpage or document, start there to avoid recognition errors.'],
    steps:['Choose a JPG, PNG or WebP image up to 20 MB and 50 megapixels. Use the clearest original available.','Select the language used in the text and choose Extract text. The first run may need to load the OCR engine and language data. The image is processed in your browser.','Compare the extracted text with the image. Correct it in the result box, then use Copy text or Download TXT.']},
   {heading:'Check the parts where one mistake matters',paragraphs:['Suppose a photo shows the reference number AB-1080. Check each character against the image instead of trusting the first result. Zero can be mistaken for the letter O, and 1 for a narrow I or l. Read back dates, prices and names character by character before pasting them into another system.','If a photo has two columns, try cropping and recognizing one column at a time. For glare or perspective distortion, retake the photo straight on in even light if you can. Keep all the words in view and give the lines a little space around the edges.']},
   {heading:'Know what the TXT result will preserve',paragraphs:['The result is plain text. You can reuse the words, but you may need to rebuild tables or restore headings and line breaks. Printed text is typically a better input than cursive handwriting. For a PDF with selectable text, use PDF to Text. For a single scanned PDF page, export that page to an image first.']},
  ],
  faqs:[
   {question:'Can I use OCR on a screenshot of a table?',answer:'You can try it, but the output does not preserve table cells. Crop one column or row group at a time and compare the numbers against the screenshot before rebuilding the table.'},
   {question:'What if the image contains two languages?',answer:'Choose one language per run. If the languages are in separate blocks, crop each block and run it with the matching setting. Proofread mixed-script words, names and numbers manually.'},
  ],
 },
 ...phase12eGuides,
];
export function getGuide(slug:string){return guides.find(g=>g.slug===slug)}
