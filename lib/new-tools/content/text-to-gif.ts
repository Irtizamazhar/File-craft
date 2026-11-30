import type {ToolContent} from './types';

const content:ToolContent={
  title:'Text to Animated GIF Maker - Typewriter, Fade & Scroll',
  metaDescription:'Turn words into an animated GIF with typewriter, fade, blink, bounce, scrolling, pulse or rainbow effects. Choose the font, colours and size, then download free.',
  h1:'Text to Animated GIF',
  applicationCategory:'MultimediaApplication',
  features:['Seven effects: typewriter, fade, blink, bounce, scrolling marquee, zoom pulse and rainbow colours','Font, weight, size, text colour and background colour','Size presets and custom sizes up to 800 × 800 px','Length, frame rate and looping options','Live animated preview','GIF encoding in your browser with progress'],
  intro:[
    'Animated text grabs attention in chats, forums, emails, banners and presentations. This tool turns a word, a greeting or a short message into an animated GIF that plays almost everywhere, without video players or special apps.',
    'Type your text, choose an effect and colours, watch the live preview and create the GIF. The frames are drawn and encoded in your browser, so your text is not uploaded.'
  ],
  howToHeading:'How to make an animated text GIF',
  steps:[
    'Type your text. Use up to six lines; press Enter for a new line.',
    'Pick an animation effect, then choose the font, weight, size and colours.',
    'Choose a size preset or a custom size, then set the length, frame rate and whether the GIF loops.',
    'Check the live preview, then select Create GIF and wait while the frames are encoded.',
    'Download the GIF and share it or add it to your page, email or slides.'
  ],
  sections:[
    {heading:'Tips for small, smooth GIFs',list:[
      'Shorter animations and lower frame rates make smaller files. 10–15 frames per second is smooth enough for text.',
      'Large sizes and the rainbow effect use more colours, which makes the file bigger.',
      'GIF backgrounds are solid colours: match the background to the page or chat where the GIF will appear.',
      'Text that is too long for the canvas is scaled down automatically, except in the scrolling marquee.'
    ]},
    {heading:'More GIF tools',paragraphs:['To animate photos instead of text, use the [GIF Maker](/gif-maker). To turn part of a video into a GIF, use [Video to GIF](/video-to-gif). For captions on a still picture, try [Add Text to Image](/add-text-to-image).']}
  ],
  faqs:[
    ['Can the GIF have a transparent background?','No. This tool creates GIFs with a solid background colour. Choose the colour of the page or app where you will use it so the edges blend in.'],
    ['Why is the font different from what I chose?','Fonts come from your device. If a font such as Impact or Comic Sans is not installed, the browser uses a similar one, and that is what goes into the GIF. The preview always shows exactly what you will get.'],
    ['How long can the GIF be?','Up to 10 seconds, with at most 200 frames. If the length and frame rate would need more frames, the tool keeps 200 and spaces them out over the whole length.'],
    ['Why is my GIF file large?','GIF stores every frame as a full picture with up to 256 colours. Bigger sizes, more frames and colourful effects all add to the size. Reduce the size, length or frame rate for a smaller file.'],
    ['Does the preview move for people who prefer reduced motion?','If your device asks for reduced motion, the preview starts paused. Select Play preview to watch it. The GIF itself always animates.'],
    ['Is my text uploaded?','No. Every frame is drawn and encoded in your browser.']
  ],
  related:['gif-maker','video-to-gif','add-text-to-image'],
  aside:['Seven effects with a live preview.','Up to 800 × 800 pixels and 200 frames.','Encoded on your device, nothing uploaded.','[Make a GIF from photos](/gif-maker) →']
};
export default content;
