import type {ToolContent} from './types';

const content:ToolContent={
  title:'PNG to SVG Converter - Vectorise PNG and JPG Images',
  metaDescription:'Convert PNG and JPG images to real vector SVG paths in your browser. Pick a style for logos, line art or photos, adjust colours and download the SVG.',
  h1:'PNG/JPG to SVG Converter',
  applicationCategory:'DesignApplication',
  features:['True vectorisation into SVG paths','Six styles: logo, line art, detailed, posterised, grayscale and smoothed','Adjustable colours, speck removal, curve precision and blur','Filled shapes or outlines only','Transparent white areas','Side-by-side preview with path and colour counts','Runs in the browser without uploading'],
  intro:[
    'A PNG or JPG is a grid of coloured pixels. Enlarge it and the edges turn blurry or blocky. An SVG made of vector paths describes shapes instead: outlines, curves and fill colours that stay crisp at any size, from a favicon to a billboard.',
    'This converter traces your image into those shapes. It reduces the picture to a set of colours, follows the edge of every colour area and writes each area as an SVG path. The result is a real vector file you can scale, recolour and edit in Inkscape, Illustrator, Figma or a cutting-machine program.'
  ],
  howToHeading:'How to convert a PNG or JPG to SVG',
  steps:[
    'Choose or drop a PNG, JPG or WebP image up to 20 MB. You can also paste a screenshot with Ctrl+V.',
    'Pick a style: Logo for flat artwork, Line art for black-and-white drawings and text, or Detailed, Posterised, Grayscale or Smoothed for photos.',
    'Select Convert to SVG and compare the vector preview with the original.',
    'Adjust the colours, speck size, curve precision or blur and convert again until the shapes look right.',
    'Select Download SVG to save the vector file.'
  ],
  sections:[
    {heading:'Vectorising versus embedding',paragraphs:[
      'Some converters simply wrap the original pixels inside an SVG file. The file ends in .svg, but it still contains a bitmap and blurs when enlarged. Editgoo’s main download is different: it contains only <path> shapes, never the original pixels.',
      'If a website or program insists on an .svg file but you need the photo to stay exactly as it is, the separate “Embed original as SVG (not vectorised)” button does the wrapping instead. It is labelled clearly so you always know which kind of file you are getting.'
    ]},
    {heading:'Tips for clean vector results',list:[
      'Start from the largest, sharpest version of the image you have. Compression artefacts in small JPGs become extra shapes.',
      'For logos, set the colour count to the number of colours in the design, plus one for the background.',
      'Raise “Ignore specks smaller than” to remove noise; lower it if fine details disappear.',
      'Turn on “Leave white areas transparent” to drop a white background, which is handy for cutting machines and stickers.',
      'Photos make large, complex SVGs. Posterised or Smoothed with a few colours gives a graphic look that stays manageable.',
      'To prepare a logo first, [crop the image](/crop-image) or [cut out the subject](/remove-background).'
    ]},
    {heading:'Limits',paragraphs:['Tracing happens in your browser, so very large images are reduced to at most 1,600 pixels on the long side before tracing; the SVG is drawn back at the original size. Gradients, soft shadows and photographic detail are approximated with flat colour areas, and small text can lose sharp corners. Always check the result at the size you plan to use it.']}
  ],
  faqs:[
    ['Is the SVG a real vector file?','Yes. The main download contains only SVG path elements traced from your image, grouped by colour. You can open it in any vector editor and change individual shapes and colours. The optional embedded file is the only output that contains pixels, and it is labelled “not vectorised”.'],
    ['Which images work best?','Logos, icons, clip art, signatures, line drawings and flat illustrations with clear edges and few colours. Photos can be traced too, but they become stylised artwork rather than a faithful copy.'],
    ['Why is my SVG file so large?','Every colour area becomes a path, so many colours or a noisy photo create thousands of shapes. Lower the colour count, raise the speck size, add a little blur or use the faster tracing size to get a simpler file.'],
    ['Can I get a transparent background?','Yes. Turn on “Leave white areas transparent” and white or near-white areas are left out of the SVG. Line art uses this by default. Transparent areas in a PNG are never drawn.'],
    ['Are my images uploaded?','No. The image is read and traced in your browser tab with the open-source imagetracerjs library. Nothing is sent to Editgoo.'],
    ['Can I convert SVG back to PNG?','This tool converts in one direction only. Most browsers and image editors can open an SVG and export it as PNG at the size you need.']
  ],
  related:['remove-background','crop-image','favicon-generator'],
  aside:['Real vector paths: no pixels inside the main SVG.','Six tracing styles for logos, line art and photos.','Large images are traced at up to 1,600 px on your device.','[Make a favicon from your logo](/favicon-generator) →']
};
export default content;
