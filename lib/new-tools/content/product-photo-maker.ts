import type {ToolContent} from './types';

const content:ToolContent={
  title:'E-commerce Product Photo Maker - White Backdrop & Shadow',
  metaDescription:'Cut out product photos with on-device AI, place them on a white or coloured backdrop with a soft shadow, and export square listing images in JPG, PNG or WebP.',
  h1:'E-commerce Product Photo Maker',
  applicationCategory:'DesignApplication',
  features:['On-device AI cutout of the product','White, grey, colour, gradient, image or transparent backdrop','Product size and position controls','Ground shadow, drop shadow or reflection','Common listing sizes such as 2000 × 2000 and custom sizes up to 4000 px','Erase and restore brush for edges','Batch of up to 10 photos with ZIP download'],
  intro:[
    'Online shops and marketplaces look tidier when every product sits on the same clean backdrop, centred and at a similar size. The Product Photo Maker cuts your product out of the photo, places it on the backdrop you choose, adds a natural shadow and exports a ready-sized image.',
    'The cutout uses the same on-device AI model as Editgoo’s [Remove Background](/remove-background) tool, so your photos are processed in your browser and never uploaded.'
  ],
  howToHeading:'How to make a product photo with a white backdrop',
  steps:[
    'Add up to 10 product photos (JPG, PNG or WebP, up to 25 MB each).',
    'Select “Cut out”. The first use downloads the AI model (about 190 MB) once; each photo then takes a few seconds to a minute depending on your device.',
    'Pick an output size, the backdrop, how much of the frame the product fills and a shadow. The settings apply to every photo, so a whole set looks consistent.',
    'Check each photo. Use Erase or Restore to fix any edge the AI got wrong.',
    'Choose JPG, PNG or WebP and download one photo or all of them as a ZIP file.'
  ],
  sections:[
    {heading:'Getting a clean result',list:[
      'Shoot the product in good, even light against a background that contrasts with it. The AI separates subject and background more reliably when they differ in colour and brightness.',
      'Clear, transparent and very thin parts (glass, mesh, jewellery chains, hair) are the hardest to cut out. Zoom the preview and touch them up with the Restore and Erase brushes.',
      'A product fill of 80–90% leaves a small, even margin around the product, a layout many shops use for main images.',
      'Choose “Standing on the bottom” with a ground shadow for items that sit on a surface, such as shoes, bottles or furniture.'
    ]},
    {heading:'Sizes and marketplace rules',paragraphs:[
      'The size presets are commonly requested listing and social sizes. They are not tied to any marketplace’s rules, and those rules change, so check the current image requirements of the shop or marketplace you sell on (for example background colour, minimum size and how much of the frame the product must fill).',
      'Need a different shape or to trim an existing photo? Use [Crop Image](/crop-image) or [Resize Image](/tools/resize-image). To keep files small for your website, use [Compress Image](/tools/compress-image).'
    ]},
    {heading:'Privacy',paragraphs:['Product photos are cut out and composed in your browser tab. They are not uploaded to Editgoo or to an AI service, and they are gone when you close the page, so download your results first.']}
  ],
  faqs:[
    ['Is the product photo maker free?','Yes. There is no sign-up and no watermark. The processing happens on your own device, so it is slower on older phones and computers.'],
    ['Why does the first cutout take so long?','The first time, your browser downloads the AI model (about 190 MB). It is stored in the browser cache afterwards, so later photos and later visits start much faster.'],
    ['Will the image meet my marketplace’s requirements?','The tool makes it easy to create a centred product on a pure white (#FFFFFF) backdrop at sizes such as 2000 × 2000 pixels, but it cannot guarantee that a listing is accepted. Check the marketplace’s current image rules before uploading.'],
    ['Can I keep a transparent background?','Yes. Choose the Transparent backdrop and download as PNG or WebP. JPG cannot store transparency, so a transparent backdrop becomes white in JPG files.'],
    ['How many photos can I process at once?','Up to 10 photos per batch. They are cut out one after another with the same settings, and you can download all of them in one ZIP file.'],
    ['The cutout missed part of my product. What can I do?','Select Restore and paint over the missing part on the preview to bring it back, or Erase to hide leftover background. Reset edits returns to the AI’s original cutout.']
  ],
  related:['remove-background','photo-to-sticker','crop-image'],
  aside:['Cutout, backdrop, shadow and size in one step.','Up to 10 photos per batch, ZIP download.','The AI model (about 190 MB) downloads once.','[Need only the cutout? Remove Background →](/remove-background)']
};
export default content;
