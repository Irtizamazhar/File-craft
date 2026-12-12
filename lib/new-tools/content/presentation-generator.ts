import type {ToolContent} from './types';

const content:ToolContent={
  title:'Presentation Generator - Topic to Slides, Export PPTX & PDF',
  metaDescription:'Enter a topic and get a ready-made slide deck with bullet points and speaker notes from smart templates. Edit every slide, then export an editable PPTX or a PDF.',
  h1:'Presentation Generator',
  applicationCategory:'BusinessApplication',
  features:[
    'Smart Generate: a full deck from a topic, with a title slide, introduction or agenda, content slides and a conclusion',
    'Five categories: Business, Education, Marketing, Technology and General, with 5 to 20 slides',
    'Speaker notes for every slide and an optional tone and audience',
    'Ten templates with their own colours, fonts and accents (three free)',
    'Inline editing, slide layouts, drag-and-drop reordering and a full-screen slideshow',
    'Export an editable PPTX with notes, or a PDF with real, selectable text'
  ],
  intro:[
    'The Presentation Generator turns a topic into a first draft of a slide deck. Type the topic, add a few key points if you like, choose a category, the number of slides and a template, and select Smart Generate. You get a title slide, an introduction or agenda, content slides with three to five bullet points each, a conclusion and speaker notes for every slide.',
    'The slides come from smart templates, not from an AI model. The generator picks the key words and phrases of your description, follows an outline for the category and fills in phrases from its template library, so the same settings always give the same deck. It never makes up statistics, quotes or facts: where a real number belongs, the slide says [Add your data here] for you to fill in.'
  ],
  howToHeading:'How to generate a presentation',
  steps:[
    'Enter your topic. Optionally describe the key points, separated by commas: each key phrase can get its own slide.',
    'Choose a category, the number of slides (5 to 10 free, up to 20 with Pro), a template, and optionally a tone and an audience.',
    'Select Smart Generate. The slides appear at once; select Regenerate for a different version from the same settings.',
    'Click any title, bullet point or speaker note to edit it. Add, duplicate, delete and reorder slides, or switch the theme without losing your text.',
    'Select Present to rehearse full screen, then download the presentation as PPTX or PDF.'
  ],
  sections:[
    {heading:'How Smart Generate works',paragraphs:[
      'Smart Generate is rule-based and runs entirely in your browser. It splits your description into phrases, ranks them by how often and how early they appear, and scales an outline for the chosen category to the number of slides: a 5-slide deck covers the essentials, a 20-slide deck adds an agenda, section headers and more content slides. Bullet points never repeat across slides.',
      'Because it works from templates, the content is a solid starting structure rather than finished research. Read each slide, replace general points with your own specifics and fill in every [Add your data here] with figures from your own sources.'
    ]},
    {heading:'Free and Pro',list:[
      'Free: the Clean, Slate and Classic templates, presentations of up to 10 slides and 3 Smart Generate runs a day. Exports have no watermark.',
      'Pro: all ten templates, up to 20 slides, unlimited Smart Generate runs, undo and redo, and every slide layout (two columns, title, section header and closing slides). See the [pricing page](/pricing).'
    ]},
    {heading:'PPTX or PDF?',list:[
      'PPTX: text boxes, bullet points and speaker notes stay editable in PowerPoint, Keynote, Google Slides or LibreOffice Impress. The templates use Arial, Calibri, Cambria and Georgia, which PowerPoint has everywhere.',
      'PDF: one 16:9 page per slide that looks like the preview, with real text you can select and search.'
    ]},
    {heading:'Related tools',paragraphs:['Want to build every slide by hand, with images? Use the [Presentation Maker](/presentation-maker). Add a diagram from the [Flowchart Maker](/flowchart-maker) or a graph from the [Chart Maker](/chart-maker).']}
  ],
  faqs:[
    ['Does the Presentation Generator use AI?','No. It is a rule-based generator: it builds slides from smart templates and the key words of your topic and description. No AI model is involved, nothing is sent to a server, and the same settings give the same slides. Regenerate gives a different version.'],
    ['Will the slides contain facts or statistics?','No invented ones. The generator writes structure and talking points, never statistics, quotes or claims about your topic. Where a number belongs, the slide shows [Add your data here] so you can add a figure from your own sources.'],
    ['Is it free?','Yes. Free use includes three templates, presentations of up to 10 slides and 3 generations a day, with PPTX and PDF exports without a watermark. Editgoo Pro adds all ten templates, up to 20 slides, unlimited generations, undo and redo, and all slide layouts.'],
    ['Can I edit the PPTX in PowerPoint or Google Slides?','Yes. Every title and bullet point is a normal text box, the bullets are real list bullets and each slide carries its speaker notes. The fonts are Arial, Calibri, Cambria and Georgia, which PowerPoint always has.'],
    ['Where is my presentation saved?','In this browser’s local storage, so it is still there when you come back on the same device. Clear the browser data or use another device and it is gone, so download the PPTX to keep a copy.'],
    ['Are my topic and slides uploaded?','No. Generating, editing, presenting and exporting all happen in your browser. Your topic and slides are not sent to Editgoo.']
  ],
  related:['presentation-maker','flowchart-maker','chart-maker'],
  aside:['A full slide deck from one topic.','Speaker notes on every slide.','Smart templates, no AI, no made-up facts.','Editable PPTX or a PDF with real text.']
};
export default content;
