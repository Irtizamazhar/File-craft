import type {ToolContent} from './types';

const content:ToolContent={
  title:'Photo to Sticker Maker - Die-Cut Stickers with Outline',
  metaDescription:'Turn any photo into a sticker: AI cuts out the subject on your device, adds a white die-cut outline and saves a transparent PNG or a 512 × 512 WebP sticker.',
  h1:'Photo to Sticker Maker',
  applicationCategory:'DesignApplication',
  features:['On-device AI cutout of the subject','Die-cut outline, circle badge or rounded square','Adjustable outline thickness, colour and padding','Optional drop shadow','Erase and restore brush for edges','Transparent PNG at full size or 512 × 512','512 × 512 WebP compressed to try to stay under 100 KB'],
  intro:[
    'A good sticker is the subject on its own, with a clean white border that follows its shape. The Photo to Sticker Maker cuts out the person, pet or object in your photo, trims away the empty space, adds a smooth outline and saves the result with a transparent background.',
    'Use the stickers in messaging apps, on printable sticker sheets or in your own designs. The cutout runs in your browser with the same AI model as Editgoo’s [Remove Background](/remove-background) tool.'
  ],
  howToHeading:'How to turn a photo into a sticker',
  steps:[
    'Choose a photo with one clear subject (JPG, PNG or WebP, up to 25 MB).',
    'Wait for the cutout. The first use downloads the AI model (about 190 MB) once; afterwards it is much faster.',
    'Pick a shape (die-cut outline, circle or rounded square), the outline thickness and colour, the padding and whether to add a shadow.',
    'If the AI missed something, choose Erase or Restore and paint on the preview.',
    'Download a full-size transparent PNG, a 512 × 512 PNG, or a 512 × 512 WebP for messaging apps.'
  ],
  sections:[
    {heading:'Tips for better stickers',list:[
      'Photos where the subject stands out clearly from the background give the cleanest cutouts.',
      'A thicker outline hides small imperfections at the edge and makes the sticker easier to see on dark chat backgrounds.',
      'Fine hair and fur can lose detail. Zoom the page and use Restore with a small brush on missing tips.',
      'For printing, download the full-size PNG; for chat apps, use the 512 × 512 versions.'
    ]},
    {heading:'Sticker sizes for messaging apps',paragraphs:[
      'Many messaging apps use square 512 × 512 pixel stickers. WhatsApp, for example, asks for 512 × 512 WebP files no larger than 100 KB for static stickers, with transparent backgrounds. The WebP download lowers the compression quality step by step to try to stay under 100 KB and tells you the final size. App rules change, so check the current requirements of the app or sticker maker you use.'
    ]},
    {heading:'Privacy',paragraphs:['Your photo is cut out and turned into a sticker inside your browser tab. It is not uploaded to Editgoo or to an AI service. To make a product image instead of a sticker, try the [Product Photo Maker](/product-photo-maker).']}
  ],
  faqs:[
    ['Is the sticker maker free?','Yes, with no sign-up and no watermark. Everything runs on your device.'],
    ['Why is the first sticker slow?','Your browser first downloads the AI model (about 190 MB). It is stored in the browser cache, so your next stickers start much faster.'],
    ['Does the sticker have a transparent background?','Yes. All three downloads keep transparency. The checkered pattern in the preview only shows where the sticker is transparent; it is not part of the file.'],
    ['Will the WebP file work as a WhatsApp sticker?','It is 512 × 512 pixels with a transparent background and is compressed to try to stay under 100 KB, which matches WhatsApp’s published guidance for static stickers. You still need a sticker app or pack maker to add it to WhatsApp, and very detailed stickers can stay above 100 KB; the tool tells you the final size.'],
    ['Can I make a sticker from a picture with several people?','Yes, if they are close together the AI usually keeps them as one subject. Use Erase to remove anyone you do not want, then the outline follows the remaining shape.'],
    ['What can I do if part of the subject is missing?','Choose Restore and paint over the missing part on the preview. Reset edits goes back to the AI’s original cutout.']
  ],
  related:['remove-background','product-photo-maker','crop-image'],
  aside:['Cutout, trim, outline and shadow in one step.','Transparent PNG or 512 × 512 WebP.','The AI model (about 190 MB) downloads once.','[Need only the cutout? Remove Background →](/remove-background)']
};
export default content;
