import type {ToolContent} from './types';

const content:ToolContent={
  title:'Favicon Generator - ICO, PNG & Apple Touch Icon',
  metaDescription:'Create a favicon from a logo, letters or an emoji. Get favicon.ico, PNG sizes, an Apple touch icon, a web manifest and the HTML tags in one free ZIP file.',
  h1:'Favicon Generator',
  applicationCategory:'DesignApplication',
  features:['Favicon from a PNG, JPG, WebP or SVG image, or from letters and emoji','Multi-size favicon.ico (16, 32 and 48 px)','PNG icons at 16, 32, 180, 192 and 512 px','Square, rounded or circle shapes with padding and background colour','site.webmanifest and copy-ready HTML link tags','Download every file or one ZIP package'],
  intro:[
    'A favicon is the small icon in the browser tab, bookmarks and history next to your site\'s name. Phones and tablets use larger versions of it when someone adds your site to their home screen, so a complete set needs several sizes and formats.',
    'This generator creates the whole set from one image or a couple of letters: a multi-size favicon.ico, PNG icons for browsers and Android, an Apple touch icon, a web manifest and the HTML to add to your pages. Everything is drawn in your browser.'
  ],
  howToHeading:'How to make a favicon',
  steps:[
    'Choose Letters or emoji and type one or two characters, or choose Image and upload your logo. A simple, square logo with a little space around it works best.',
    'Pick the shape, padding and background colour, or make the background transparent. Check the preview, especially the 16 px icon in the browser tab.',
    'Optionally enter your site name and theme colour for the web manifest.',
    'Select Create favicon package, then download the ZIP file or the individual files.',
    'Upload the files to the root folder of your website and paste the HTML tags into the <head> of your pages.'
  ],
  sections:[
    {heading:'What is in the package',list:[
      'favicon.ico: one file with 16, 32 and 48 px icons, for browsers and tools that look for /favicon.ico.',
      'favicon-16x16.png and favicon-32x32.png: PNG icons for browser tabs.',
      'apple-touch-icon.png (180 × 180): the icon iPhones and iPads use on the home screen. It is always a filled square.',
      'android-chrome-192x192.png and android-chrome-512x512.png: icons for Android and installable web apps.',
      'site.webmanifest: the name, colours and icons of your site for Android home screens.',
      'README.txt: the HTML link tags and installation steps.'
    ]},
    {heading:'Design tips for small icons',paragraphs:['At 16 pixels, fine detail disappears. Use a bold letter, a simple symbol or the most recognisable part of your logo, with strong contrast against the background. If your logo is wide, crop it to a square first with [Crop Image](/crop-image), or create a vector version with the [PNG to SVG Converter](/png-to-svg).']}
  ],
  faqs:[
    ['Which favicon files do I really need?','For current browsers, favicon.ico at the site root plus the 32 px PNG covers browser tabs, the Apple touch icon covers iPhones and iPads, and the manifest with the 192 and 512 px icons covers Android. The package includes all of them so you do not have to choose.'],
    ['Why is my new favicon not showing?','Browsers keep favicons in a long-lived cache. After uploading, open yoursite.com/favicon.ico directly and reload it, or check in a private window. It can take a while before bookmarks and history pick up the new icon.'],
    ['Can I use an SVG logo?','Yes. The SVG is drawn as an image in your browser and turned into PNG and ICO files at each size. Scripts or external files inside the SVG are not run or loaded.'],
    ['Why does the Apple touch icon have a solid background?','iOS does not support transparent home-screen icons and adds its own rounded corners, so the 180 px icon is always a filled square using your background colour.'],
    ['Is the ICO file a real multi-size icon?','Yes. favicon.ico contains three separate images (16, 32 and 48 px) stored as PNG data inside the ICO container, which every current browser and Windows supports.'],
    ['Are my images uploaded?','No. The icons are created in your browser and your image never leaves your device.']
  ],
  related:['png-to-svg','crop-image','resize-image'],
  aside:['One ZIP with ICO, PNG, Apple and Android icons.','Make a favicon from letters or emoji in seconds.','Includes the HTML tags to paste into your site.','[Crop your logo to a square first](/crop-image) →']
};
export default content;
