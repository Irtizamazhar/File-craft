/**
 * Registry of the 37 tools added on 2026-11-30 (see PROGRESS.md). Each tool has its own route at app/<slug>/page.tsx,
 * rendered with components/new-tools/NewToolPage.tsx from the page content in lib/new-tools/content/.
 *
 * This file is light on purpose: lib/directory.ts imports it into the client-side All Tools directory, so long page
 * content lives in lib/new-tools/content/ (server-only) instead.
 *
 * - category: the directory category. 'Utilities' tools are listed under the Utilities filter (kind 'utility');
 *   'Image' tools under Images; 'PDF', 'Excel' and 'PowerPoint' under PDF and Office (kind 'file').
 * - Existing tools are not registered here and are not changed by it.
 * - Search keywords must not contain words that existing directory tests rely on: typing, wpm, bandwidth, repair, ocr,
 *   "remove" together with "background", or "merge" together with "pdf" (tests/new-tools.test.mjs checks this).
 */
export type NewToolCategory='Utilities'|'Image'|'PDF'|'Excel'|'PowerPoint';
export type NewToolBatch=1|2|3|4|5|6;
export type NewTool={
  slug:string;name:string;description:string;path:string;keywords:string;category:NewToolCategory;
  accept:string;multi:boolean;batch:NewToolBatch;
};

function tool(slug:string,name:string,category:NewToolCategory,batch:NewToolBatch,description:string,keywords:string,accept='',multi=false):NewTool{
  return {slug,name,category,batch,description,keywords,accept,multi,path:'/'+slug};
}

export const newTools:readonly NewTool[]=[
  // Batch 1: simple tools that run in the page
  tool('online-timer','Online Timer','Utilities',1,'Set a countdown timer with start, pause and reset, and get an alarm sound and notification when time is up.','countdown alarm clock minutes seconds kitchen study pomodoro'),
  tool('online-stopwatch','Online Stopwatch','Utilities',1,'Time anything with a millisecond stopwatch that records laps and splits you can copy or download.','stop watch lap split timer chronograph milliseconds race'),
  tool('scientific-calculator','Scientific Calculator','Utilities',1,'Calculate with trigonometry, logarithms, powers, roots, factorials and brackets, with a history of your answers.','math sin cos tan log ln square root exponent factorial degrees radians'),
  tool('unit-converter','Unit Converter','Utilities',1,'Convert length, weight, temperature, area, volume, speed, time, data size, pressure and energy units.','metric imperial length weight mass temperature celsius fahrenheit km miles kg lb liters gallons'),
  tool('binary-to-text','Binary to Text Converter','Utilities',1,'Translate binary code to readable text and text to binary, with UTF-8 support and input checking.','binary code decoder encoder 0 1 bits bytes ascii utf-8 translator'),
  tool('morse-code-translator','Morse Code Translator','Utilities',1,'Translate text to Morse code and Morse code to text, then play it as sound or flashes.','morse code dots dashes telegraph sos audio translator decoder'),
  tool('base64-encoder-decoder','Base64 Encoder & Decoder','Utilities',1,'Encode text or files to Base64 and decode Base64 back to text or a downloadable file, including URL-safe Base64.','base64 encode decode data uri url safe string file developer'),
  tool('gpa-calculator','GPA & CGPA Calculator','Utilities',1,'Work out your semester GPA and cumulative CGPA with credit hours and the grading scale your school uses.','grade point average cgpa semester credit hours university college 4.0 scale'),
  tool('grade-calculator','Grade Calculator','Utilities',1,'Calculate your weighted course grade and percentage, and find the score you need on the final exam.','weighted grade percentage final exam score needed marks course average'),
  tool('mouse-tester','Mouse Tester','Utilities',1,'Check that every mouse button, the scroll wheel, double-click speed and pointer movement work correctly.','mouse test click button scroll wheel double click polling rate pointer'),
  tool('dead-pixel-test','Dead Pixel & Monitor Test','Utilities',1,'Find dead, stuck and hot pixels with full-screen solid colours, and check gradients, uniformity and sharpness.','dead pixel stuck pixel monitor screen display test full screen color backlight bleed'),

  // Batch 2: canvas and design tools
  tool('add-text-to-image','Add Text to Image','Image',2,'Put captions and titles on a photo with your choice of font, size, colour, outline and position, then download it.','caption title words write photo picture font overlay meme','.jpg,.jpeg,.png,.webp'),
  tool('youtube-thumbnail-maker','YouTube Thumbnail Maker','Image',2,'Design a 1280 × 720 video thumbnail with your own image, bold text, colours and shapes, then download it.','video thumbnail cover 1280x720 channel creator design template','.jpg,.jpeg,.png,.webp'),
  tool('certificate-designer','Certificate Designer','Image',2,'Design certificates of achievement, completion or appreciation with templates, logos and borders, and export PDF or PNG.','certificate award achievement completion appreciation diploma template printable'),
  tool('chart-maker','Online Chart & Graph Maker','Utilities',2,'Turn your numbers into bar, line, pie, doughnut, radar and scatter charts and download them as PNG or JPG images.','chart graph bar line pie doughnut radar scatter data visualization plot'),
  tool('favicon-generator','Favicon Generator','Image',2,'Make a full favicon set from an image or text: ICO, PNG sizes, Apple touch icon and web manifest in one ZIP.','favicon ico icon website browser tab apple touch icon manifest','.jpg,.jpeg,.png,.webp,.svg'),
  tool('text-to-gif','Text to Animated GIF','Image',2,'Turn words into an animated GIF with typewriter, fade, bounce, blink and scrolling effects.','animated gif text animation typewriter banner sticker words moving'),
  tool('barcode-generator','Barcode Generator','Utilities',2,'Create Code 128, EAN-13, UPC-A, Code 39, ITF-14 and other barcodes and download them as PNG or SVG.','barcode ean upc code 128 code 39 itf product label sku'),
  tool('qr-code-scanner','QR Code Scanner','Utilities',2,'Read a QR code from an image or with your camera and see the link, text, Wi-Fi details or contact inside.','qr code reader scan decode camera image screenshot','.jpg,.jpeg,.png,.webp,.gif,.bmp'),

  // Batch 3: file processing
  tool('zip-file-creator','Online ZIP File Creator','Utilities',3,'Put several files and folders into one ZIP archive in your browser, choose the order and download it.','zip archive create compress folder bundle files package','',true),
  tool('zip-rar-extractor','ZIP & RAR File Extractor','Utilities',3,'Open ZIP, RAR, 7Z and TAR archives in your browser, preview the contents and download single files.','unzip unrar extract open archive zip rar 7z tar gz files','.zip,.rar,.7z,.tar,.gz,.tgz,.bz2,.xz'),
  tool('batch-file-renamer','Batch File Renamer','Utilities',3,'Rename many files at once with prefixes, suffixes, numbering, find-and-replace and case rules, previewed first.','bulk rename files numbering prefix suffix sequence change names','',true),
  tool('epub-to-pdf','EPUB to PDF Converter','PDF',3,'Convert EPUB ebooks to PDF with chapters, headings, paragraphs and images laid out for reading and printing.','ebook epub convert pdf book reader print chapters','.epub'),
  tool('png-to-svg','PNG/JPG to SVG Converter','Image',3,'Trace PNG and JPG images into real vector SVG paths with colour and detail settings for logos and icons.','vector vectorize trace svg png jpg logo icon convert scalable','.jpg,.jpeg,.png,.webp'),
  tool('3d-model-viewer','Online 3D Model Viewer','Utilities',3,'Open GLB, glTF, OBJ and STL 3D models in your browser and rotate, zoom and light them.','3d model viewer glb gltf obj stl mesh preview rotate','.glb,.gltf,.obj,.stl'),
  tool('image-to-excel','Image to Excel Converter','Excel',3,'Turn a photo or screenshot of a table into an editable Excel spreadsheet you can check and download.','table picture photo screenshot spreadsheet xlsx convert extract cells','.jpg,.jpeg,.png,.webp'),

  // Batch 4: editors and builders
  tool('resume-builder','Resume Builder','Utilities',4,'Write your resume with editable sections and professional templates, see it update live and download a PDF.','cv resume curriculum vitae template job application builder'),
  tool('flowchart-maker','Flowchart Maker','Utilities',4,'Draw flowcharts with process, decision and start/end shapes, connect them and export PNG, SVG or JSON.','flowchart diagram flow chart process decision boxes arrows'),
  tool('presentation-maker','Presentation Maker','PowerPoint',4,'Build a slide presentation with titles, bullet points, images and themes, then present it or export PPTX and PDF.','slides presentation slideshow deck pptx powerpoint export'),
  tool('excel-formula-builder','Excel Formula Builder','Excel',4,'Build Excel and Google Sheets formulas such as VLOOKUP, IF, SUMIFS and XLOOKUP from guided fields with examples.','formula spreadsheet vlookup xlookup sumif countif if index match function'),
  tool('citation-generator','Citation Generator','Utilities',4,'Create APA, MLA and Harvard citations for books, articles, websites and more from details you can edit.','citation reference bibliography apa mla harvard works cited source'),
  tool('time-zone-converter','Time Zone Converter','Utilities',4,'Convert a date and time between time zones around the world, with daylight saving time applied.','time zone timezone converter utc gmt dst daylight saving world clock meeting'),

  // Batch 5: on-device AI image tools and server-side crawlers
  tool('ai-object-remover','AI Object Remover','Image',5,'Brush over people, text or objects you do not want, and AI inpainting fills the area to match the photo.','erase unwanted object people text inpainting cleanup photo retouch eraser','.jpg,.jpeg,.png,.webp'),
  tool('product-photo-maker','E-commerce Product Photo Maker','Image',5,'Cut out your product, place it on a clean white or coloured backdrop, add a shadow and export marketplace sizes.','product photo ecommerce white backdrop amazon shopify etsy listing marketplace cutout','.jpg,.jpeg,.png,.webp'),
  tool('photo-to-sticker','Photo to Sticker Maker','Image',5,'Turn a photo into a die-cut sticker: the subject is cut out, given a white outline and saved as a transparent PNG.','sticker die cut outline transparent png whatsapp telegram cutout','.jpg,.jpeg,.png,.webp'),
  tool('sitemap-generator','Online Sitemap Generator','Utilities',5,'Crawl a public website within safe limits and download a valid XML sitemap of the pages it finds.','xml sitemap crawler seo website pages generator search engines'),
  tool('broken-link-checker','Broken Link Checker','Utilities',5,'Scan public web pages for broken links and see the HTTP status code and page of every failing link.','dead links 404 link checker website crawler seo http status'),

  // Batch 6 (added 2026-12-03): utility tools
  tool('font-generator','Font Generator','Utilities',6,'Turn plain text into fancy Unicode fonts such as bold, italic, script, bubble and small caps, and copy them anywhere.','fancy text fonts unicode bold italic cursive instagram bio stylish letters copy paste'),
  tool('spell-checker','Spell Checker','Utilities',6,'Find spelling mistakes in English text, see suggestions for each one and fix them with a click.','spelling check misspelled words english dictionary proofread corrections suggestions'),
  tool('world-clock','World Clock','Utilities',6,'See the live local time in cities around the world, add the places you need and keep your list.','world time cities live clock local time countries time zones utc'),
  tool('text-difference-checker','Text Difference Checker','Utilities',6,'Compare two texts and see what was added and deleted, by word, character or line, highlighted side by side.','diff checker compare text difference changes added deleted versions'),
  tool('loan-calculator','Loan Calculator','Utilities',6,'Work out the monthly EMI, total interest and total payment of a loan, with a month-by-month amortization table.','emi loan calculator monthly payment interest mortgage car home personal amortization schedule'),
  tool('avatar-maker','Avatar & Character Maker','Utilities',6,'Build a cartoon avatar from faces, hair, eyes, mouths and outfits in your own colours, and download it as PNG or SVG.','avatar character cartoon profile picture creator face hair svg png'),
  tool('online-ruler','Actual Size Online Ruler','Utilities',6,'Measure in centimetres and inches with an on-screen ruler you calibrate to real size with a bank card.','ruler cm inch mm measure actual size screen scale calibrate credit card'),
  tool('currency-converter','Currency Converter','Utilities',6,'Convert between more than 160 world currencies, including PKR, AED and SAR, with the latest mid-market exchange rates.','currency exchange rate money forex usd eur gbp pkr inr aed sar rupee dirham riyal dollar convert'),
  tool('what-is-my-ip','What Is My IP','Utilities',6,'See the public IP address your connection uses, whether it is IPv4 or IPv6, and copy it in one click.','my ip address public ip ipv4 ipv6 network internet lookup'),
  tool('website-outage-checker','Website Outage Checker','Utilities',6,'Check if a website is up or down right now and see its HTTP status code and response time.','is it down website status uptime outage server up down http response time'),
  tool('dns-checker','DNS Checker','Utilities',6,'Look up the A, AAAA, CNAME, MX, TXT and NS records of a domain through public DNS-over-HTTPS resolvers.','dns lookup records a aaaa cname mx txt ns domain nameserver propagation'),
  // Pro: the tools themselves need a Pro account; the pages and guides are public.
  tool('ai-chatbot-builder','AI Chatbot Builder','Utilities',6,'Build an AI chatbot that answers from your PDF, DOCX and TXT documents, brand it and embed it on your website (Pro).','ai chatbot builder chat bot assistant website widget embed customer support faq documents knowledge base pro'),
  tool('chat-with-pdf','Chat with PDF','PDF',6,'Ask questions about a PDF and get answers from its own text, with the pages they come from (Pro).','ask questions document answers ai assistant talk pdf reader search contract report manual pro','.pdf'),
  tool('pdf-summarizer','PDF Summarizer','PDF',6,'Get a short or detailed summary of a PDF with an overview and the key points (Pro).','summary summarize key points tldr overview ai document report article pro','.pdf'),
  // Added 2026-12-09: free, with Pro templates and limits inside the tool.
  tool('presentation-generator','Presentation Generator','PowerPoint',6,'Turn a topic into a ready-made slide deck with speaker notes, then edit it and export PPTX or PDF. Free to start; Pro unlocks all templates and 20 slides.','slides presentation deck generator outline topic speaker notes templates pptx powerpoint auto generate')
];

export function newTool(slug:string){
  const found=newTools.find(t=>t.slug===slug);
  if(!found)throw Error('Unknown new tool '+slug);
  return found;
}
