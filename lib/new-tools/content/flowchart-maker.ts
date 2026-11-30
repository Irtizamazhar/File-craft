import type {ToolContent} from './types';

const content:ToolContent={
  title:'Flowchart Maker - Draw Flowcharts Online, Export PNG & SVG',
  metaDescription:'Draw flowcharts in your browser with start, process, decision and input/output shapes, connect them with labelled arrows and export PNG, SVG or JSON for free.',
  h1:'Flowchart Maker',
  applicationCategory:'DesignApplication',
  features:['Start/end, process, decision, input/output, document and note shapes','Drag-to-connect arrows with editable labels such as Yes and No','Resizable shapes with custom fill, border and text colours','Undo and redo, snap to grid, minimap and fit view','Export PNG and SVG images, save and import JSON','Draft saved in your browser'],
  intro:[
    'A flowchart shows a process as a series of steps connected by arrows: where it starts, what happens next, where a decision splits the path and where it ends. It is one of the quickest ways to explain a procedure, plan a program or agree how a task should be done.',
    'The Flowchart Maker gives you the standard flowchart shapes on a canvas you can pan and zoom. Add shapes, drag between their connection points to draw arrows, label the branches and export a clean image for documents, slides or wikis.'
  ],
  howToHeading:'How to make a flowchart',
  steps:[
    'Start from the example or select Clear, then add shapes with the buttons above the canvas: a Start shape, then Process steps and Decision diamonds.',
    'Double-click a shape, or select it, to type its text. Change its shape and colours in the side panel, and drag its corners to resize it.',
    'Drag from a dot on the edge of one shape to another shape to connect them. On a touch screen or with the keyboard, select a shape and use Connect to another shape in the side panel.',
    'Select an arrow to label it, for example Yes or No after a decision.',
    'Download the flowchart as a PNG or SVG image, or save it as JSON so you can import it and keep editing later.'
  ],
  sections:[
    {heading:'What the flowchart shapes mean',list:[
      'Start / end (rounded): where the process begins and every place it can finish.',
      'Process (rectangle): an action or step, written as a short instruction.',
      'Decision (diamond): a question with two or more answers; label each outgoing arrow.',
      'Input / output (parallelogram): data that enters or leaves the process, such as an order or a report.',
      'Document: a paper or digital document the process produces.',
      'Note: a comment that explains a step without being part of the flow.'
    ]},
    {heading:'Tips for clear flowcharts',list:[
      'Keep the main path flowing in one direction, usually top to bottom.',
      'Use one verb per process box (“Check stock”, not “Stock checking and ordering”).',
      'Give every decision clearly labelled exits so no branch is left hanging.',
      'Split very large processes into several smaller charts.'
    ]},
    {heading:'Using your flowchart elsewhere',paragraphs:['SVG files stay sharp at any size and can be edited in vector programs; PNG works almost everywhere. To add the chart to a slide deck, use the [Presentation Maker](/presentation-maker), or put it in a PDF with [Image to PDF](/tools/image-to-pdf).']}
  ],
  faqs:[
    ['Is the Flowchart Maker free?','Yes. You can create and export as many flowcharts as you like without an account or watermark.'],
    ['Where is my flowchart saved?','In your browser’s local storage on this device, so it is still there when you come back. It is never uploaded to Editgoo. Export JSON to keep a copy or move it to another device.'],
    ['Can I undo a mistake?','Yes. Undo and Redo keep up to 60 steps, including moving, resizing, deleting and editing text. Use the buttons or Ctrl+Z and Ctrl+Y (Cmd on a Mac).'],
    ['Does it work on a phone or tablet?','Yes. You can add, move and resize shapes by touch, pinch to zoom, and connect shapes from the side panel if dragging between small points is awkward.'],
    ['Can I open the export in other diagram programs?','The SVG and PNG images can be used anywhere. The JSON file is Editgoo’s own format, for re-importing here; other diagram programs cannot open it.'],
    ['Why does the exported image look slightly different?','The export redraws the chart from its shapes and text, so it does not include the grid, selection outlines or controls. Text wraps the same way, but fonts can render a little differently between browsers.']
  ],
  related:['presentation-maker','png-to-svg','resume-builder'],
  aside:['Six standard flowchart shapes.','Labelled arrows for yes/no decisions.','Export PNG, SVG or JSON.','Saved in your browser, never uploaded.']
};
export default content;
