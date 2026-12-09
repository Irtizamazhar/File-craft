import type {ToolContent} from './types';

const content:ToolContent={
  title:"Free Online Presentation Maker - Create Slides",
  metaDescription:"Create slides with layouts, themes, images and speaker notes. Present in your browser or export an editable PowerPoint-compatible PPTX or a PDF.",
  h1:"Free Online Presentation Maker",
  applicationCategory:'BusinessApplication',
  features:['Seven layouts: title, bullets, image, two columns, section header, quote and image only','Five themes with a custom accent colour','Bullet points with sub-levels','Images with fit or fill, and speaker notes','Full-screen present mode with keyboard and swipe navigation','Export editable PPTX and PDF, save and import JSON'],
  intro:[
    'Use the free online presentation maker to build slides for a talk, class assignment or team update. Choose a layout for each slide, type your title and points, add pictures and notes, and pick a theme. The preview shows each 16:9 slide as you edit.',
    'When the deck is ready, present it full screen straight from your browser, or export it. The PPTX file contains real text boxes, bullet points, images and speaker notes, so you can keep editing it in PowerPoint, Keynote, Google Slides or LibreOffice Impress.'
  ],
  howToHeading:'How to make a presentation',
  steps:[
    'Start from the example or select New. Give the presentation a title and choose a theme and accent colour.',
    'Select a slide in the list and pick its layout. Type the title and the points, one per line; start a line with two spaces, or use Indent, for a sub-point.',
    'Use Add slide to insert a slide after the current one, and Duplicate, Up, Down and Delete to organise the deck.',
    'Add images to Title and image or Image only slides, and write speaker notes for yourself.',
    'Select Present to rehearse full screen, then download a PPTX or PDF, or Save JSON to continue later.'
  ],
  sections:[
    {heading:"Example: build a five-slide project update",paragraphs:["Use a title slide, a short goals slide, a progress slide with an image, a two-column risks-and-actions slide, and a final next-steps slide. Put details in speaker notes and give each slide a title that states its main conclusion."]},
    {heading:"Prepare slide assets",paragraphs:["Create a process diagram with the [Flowchart Maker](/flowchart-maker), or use [Compress Image](/tools/compress-image) to reduce a large image before adding it."]},
    {heading:'PPTX or PDF?',list:[
      'PPTX: an editable presentation file. Text, bullets, images, colours and notes stay editable. Fonts are the common Arial, Georgia, Trebuchet MS and Verdana; if a computer lacks one, the program substitutes a similar font.',
      'PDF: one page per slide, ready to share or print. Each slide is saved as a high-resolution image, to preserve the slide layout for viewing, but its text cannot be selected or searched. Send the PPTX if people need to edit or copy the text.'
    ]},
    {heading:'Tips for clear slides',list:[
      'One idea per slide, with a title that states the point.',
      'Keep to about six short bullet points; put the detail in your speaker notes.',
      'Use large, clear images, and choose Fill only when cropping the edges is acceptable.',
      'Check contrast: light text on dark themes and dark text on light themes are easiest to read.'
    ]},
    {heading:'Related tools',paragraphs:['Explain a process on a slide with a diagram from the [Flowchart Maker](/flowchart-maker), or add a graph from the [Chart Maker](/chart-maker). Already have a set of pictures? [Images to PPTX](/tools/images-to-pptx) turns them into slides in one step.']}
  ],
  faqs:[
    ["Can I continue editing the presentation later?","Save JSON to reopen the complete deck in Editgoo. Export PPTX when the next editor will work in PowerPoint, or PDF when they only need to view the slides."],
    ['Is the Presentation Maker free?','Yes. You can create, present and export as many presentations as you like, without an account or watermark.'],
    ['Can I edit the exported PPTX in PowerPoint or Google Slides?','Yes. The PPTX contains normal text boxes, bullet lists, images, shapes and speaker notes. Layouts are made of individual boxes rather than PowerPoint master layouts, so changing the theme later is a manual job.'],
    ['Why can I not select text in the PDF?','The PDF stores each slide as an image to preserve the slide layout. If you need selectable text, export the PPTX and save it as PDF from your presentation program.'],
    ['Where is my presentation saved?','In this browser’s local storage, so it is there when you come back on the same device. If storage is full, the auto-saved draft leaves out images; Save JSON keeps everything, including images.'],
    ['How do I present full screen?','Select Present. Use the arrow keys, Space or a click to move forward, swipe on touch screens, and press Esc to finish. Some phones do not allow full screen for web pages; the slides then fill the browser window instead.'],
    ['Are my slides or images uploaded?','No. Slides, images and exports are created in your browser. Nothing is sent to Editgoo.']
  ],
  related:['flowchart-maker','chart-maker','images-to-pptx'],
  aside:['Seven layouts and five themes.','Present full screen with keys or swipes.','Editable PPTX or print-ready PDF.','Nothing leaves your browser.']
};
export default content;
