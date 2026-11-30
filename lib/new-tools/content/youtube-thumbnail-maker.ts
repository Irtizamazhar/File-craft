import type {ToolContent} from './types';

const content:ToolContent={
  title:'YouTube Thumbnail Maker - Free 1280 × 720 Designer',
  metaDescription:'Design a 1280 × 720 YouTube thumbnail in your browser with bold text, photos, shapes and gradients, then download a JPG under the 2 MB limit or a PNG.',
  h1:'YouTube Thumbnail Maker',
  applicationCategory:'DesignApplication',
  features:['Fixed 1280 × 720 (16:9) canvas','Solid, gradient or photo backgrounds with a darken control','Text, photo and shape layers you can drag, resize and rotate','Four starter layouts','Overlay showing where the video length badge sits','JPG automatically kept under 2 MB, or PNG'],
  intro:[
    'A thumbnail is the first thing people see before they decide to watch. This maker gives you a canvas at the recommended 1280 × 720 pixel size, big readable text with outlines and shadows, your own photos and simple shapes such as arrows and circles.',
    'The design is drawn in your browser. Your photos are not uploaded, and the download is created on your device.'
  ],
  howToHeading:'How to make a video thumbnail',
  steps:[
    'Pick a starter layout, or start from the default headline layout.',
    'Set the background: a colour, a two-colour gradient or your own photo (fill or fit), and darken it if the text needs more contrast.',
    'Edit the text layers, add a photo of yourself or your product, and add arrows, circles or boxes to draw attention.',
    'Drag layers on the preview to place them and use the sliders for size and rotation. Keep important details away from the bottom-right corner, where the video length badge appears.',
    'Download a JPG (kept under 2 MB) or a PNG, then upload it as the custom thumbnail of your video.'
  ],
  sections:[
    {heading:'What makes a thumbnail work',list:[
      'Three to five large words are easier to read on a phone than a full sentence.',
      'High contrast between text and background: an outline or a shadow helps on photos.',
      'One clear subject, such as a face with an expression or the product, rather than a busy scene.',
      'A consistent colour scheme across your videos so viewers recognise your channel.'
    ]},
    {heading:'Size and file requirements',paragraphs:[
      'YouTube recommends 1280 × 720 pixels (16:9) with a minimum width of 640 pixels, and accepts JPG, GIF and PNG files up to 2 MB. The JPG download starts at high quality and steps the quality down only if the file would be larger than 2 MB. Check YouTube Help for the current requirements, as they can change.',
      'To put a caption on an existing photo at its own size instead, use [Add Text to Image](/add-text-to-image).'
    ]}
  ],
  faqs:[
    ['Is Editgoo affiliated with YouTube?','No. Editgoo is an independent website. YouTube is a trademark of Google LLC, and the name is used here only to describe the thumbnail size this tool makes.'],
    ['What size is the thumbnail?','Always 1280 × 720 pixels, the recommended 16:9 size. The preview is scaled to fit your screen, but the download is full size.'],
    ['Why does my JPG have a lower quality setting?','The tool keeps JPG files at or under 2 MB, the upload limit for thumbnails. Most designs fit at 92% quality; a detailed background photo may need a lower setting, which the status message shows.'],
    ['What does the box in the bottom-right corner mean?','It marks roughly where the video length badge is shown on top of thumbnails. It only appears in the preview, never in the download, and you can switch it off.'],
    ['Are my photos uploaded?','No. Photos are decoded in your browser and drawn on a canvas on your device. Editgoo does not receive or keep them.'],
    ['Can I use the starter layouts commercially?','Yes. The layouts are simple arrangements of your own text, colours and shapes. Make sure you have the rights to any photo you add.']
  ],
  related:['add-text-to-image','crop-image','ai-image-upscaler'],
  aside:[
    'Always 1280 × 720 pixels, ready to upload.',
    'JPG downloads stay under the 2 MB limit.',
    'Not affiliated with YouTube.',
    '[Crop a photo before adding it →](/crop-image)'
  ]
};
export default content;
