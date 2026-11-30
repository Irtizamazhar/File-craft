import type {ToolContent} from './types';

const content:ToolContent={
  title:'Add Text to Image Online - Free Photo Caption Maker',
  metaDescription:'Add text to a photo in your browser. Choose the font, size, colour, outline, shadow and position, drag captions into place and download PNG, JPG or WebP.',
  h1:'Add Text to Image',
  applicationCategory:'MultimediaApplication',
  features:['Multiple text layers on one photo','Font, size, colour, bold, italic and alignment','Outline, drop shadow and background box','Line height, letter spacing, opacity and rotation','Drag to position with mouse or touch, arrow keys to nudge','PNG, JPG or WebP download at the original resolution'],
  intro:[
    'Put a caption, title, date or short message on a photo without installing an editor. Add as many text layers as you need, style each one, drag it into place on the preview and download the finished picture at the same size as your original.',
    'Everything happens in your browser tab: your photo is opened on your device and is not uploaded to Editgoo.'
  ],
  howToHeading:'How to add text to a picture',
  steps:[
    'Choose a JPG, PNG or WebP image, drag it onto the upload area or paste it with Ctrl+V.',
    'Edit the first caption in the Text box, or select Add text for another layer.',
    'Pick a font, size and colour, and open Outline, Shadow or Background box for extra contrast.',
    'Drag the text on the preview, use the Top, Centre and Bottom buttons, or select the preview and nudge with the arrow keys.',
    'Choose PNG, JPG or WebP and select Download. The image keeps its original width and height.'
  ],
  sections:[
    {heading:'Tips for text that is easy to read',list:[
      'Light text on a busy photo needs an outline, a shadow or a semi-transparent background box.',
      'Keep captions short and leave a margin from the edges, especially for images that will be cropped into a square or a story frame.',
      'Use a bold sans-serif font such as Arial Black or Impact for headlines and a script font only for a word or two.',
      'Check the preview at a small size: if you can read it there, it will work in a feed.'
    ]},
    {heading:'Formats and quality',paragraphs:[
      'PNG keeps every pixel sharp and supports transparency, so it suits graphics and screenshots. JPG makes smaller files for photos; transparent areas become white. WebP is smaller still and works in current browsers, although some older apps cannot open it. Read the [image format guide](/guides/image-formats-jpg-png-webp-explained) for more detail.',
      'Need a different shape or size first? [Crop the image](/crop-image) or [resize it](/tools/resize-image), then add your text.'
    ]}
  ],
  faqs:[
    ['Is my photo uploaded?','No. The image is decoded and edited in your browser, and the download is created on your device. Editgoo does not receive or store your picture or your text.'],
    ['Will the downloaded image be smaller than the original?','No. The text is drawn onto a canvas the same size as your photo, so the download has the same pixel dimensions. The preview is only scaled to fit your screen.'],
    ['Which fonts can I use?','Common fonts such as Arial, Georgia, Impact, Verdana and Courier New, plus the Dancing Script and Great Vibes script fonts that load from Editgoo. If a common font is not installed on your device, your browser uses a similar fallback font, and the download matches what you see in the preview.'],
    ['How do I move text on a phone?','Touch the text on the preview and drag it with one finger. You can also select the layer and use the Top, Centre and Bottom buttons to snap it into place.'],
    ['Can I add more than one caption?','Yes. Select Add text for each new layer, or duplicate an existing one. The layer list lets you select, reorder and delete layers; the top layer in the list is drawn last, in front of the others.'],
    ['What are the size limits?','Images up to 25 MB and 40 megapixels. Very large photos need a lot of memory, so a desktop browser works best for them.']
  ],
  related:['crop-image','youtube-thumbnail-maker','text-to-gif'],
  aside:[
    'Multiple text layers with outline, shadow and background box.',
    'Downloads keep the original resolution.',
    'Your photo never leaves your device.',
    '[Make an animated text GIF instead →](/text-to-gif)'
  ]
};
export default content;
