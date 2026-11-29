import Link from 'next/link';
import ToolPage,{toolMetadata} from '@/components/everyday-tools/ToolPage';
import CropImage from '@/components/everyday-tools/CropImage';

const slug='crop-image';
const description='Crop JPG, PNG and WebP images online. Drag and resize the crop box, use free, 1:1, 4:3, 16:9 or 3:4 ratios, rotate, preview and download as JPG or PNG.';
export const metadata=toolMetadata(slug,'Crop Image Online - Photo Cropper with Aspect Ratios',description);

const faqs:[string,string][]=[
  ['Does cropping reduce image quality?','No. The crop is cut from the full-size image without resizing, so the pixels you keep are unchanged. PNG output is lossless. JPG output is compressed again; the default quality of 92% keeps it visually identical for most photos, and you can raise it to 100%.'],
  ['Can I crop to an exact size in pixels?','The size of the crop in pixels is shown as you drag. For an exact width and height, crop to the ratio you need first, then set the final size with the Resize Image tool.'],
  ['Why does my JPG have a white background?','JPG cannot store transparency, so transparent areas of a PNG or WebP image become white when you save as JPG. Choose PNG to keep transparency.'],
  ['Which images can I crop?','JPG, PNG and WebP images up to 30 MB and 50 megapixels. The orientation saved by your camera is applied when the image opens, so photos appear the right way up.'],
  ['Can I rotate the image?','Yes. Rotate left or right in 90° steps before or after choosing the crop. Turning by 90° moves pixels without recalculating them, so no detail is lost. Free-angle rotation is not available.'],
  ['Is my image uploaded?','No. The image is opened, cropped and saved in your browser. It is never sent to Editgoo.']
];

export default function Page(){
  return <ToolPage slug={slug} description={description} applicationCategory="MultimediaApplication"
    features={['Interactive crop box: drag to move, drag edges and corners to resize','Free, 1:1, 4:3, 16:9 and 3:4 ratios','Rotate in 90° steps','Live preview with the size in pixels','Download as PNG or JPG','Full-resolution output without resizing']}
    faqs={faqs} related={['resize-image','rotate-image','compress-image']}
    article={<>
      <h2>How to crop an image</h2>
      <ol>
        <li>Select <strong>Choose image</strong>, drag a JPG, PNG or WebP image onto the box, or paste one with Ctrl+V.</li>
        <li>Choose an aspect ratio, or keep <strong>Free</strong> to crop any shape.</li>
        <li>Drag the crop box to move it, and drag its edges or corners to resize it. With the box focused, the arrow keys move it too.</li>
        <li>Rotate the image if needed and check the preview and the size in pixels.</li>
        <li>Choose PNG or JPG and select <strong>Download</strong>.</li>
      </ol>
      <h2>Choosing an aspect ratio</h2>
      <ul>
        <li><strong>1:1 (square)</strong>: profile pictures, avatars and square social posts.</li>
        <li><strong>4:3</strong>: classic photo and tablet proportions, and many presentations.</li>
        <li><strong>16:9</strong>: widescreen video thumbnails, banners and slides.</li>
        <li><strong>3:4</strong>: portrait photos and posts viewed on a phone.</li>
        <li><strong>Free</strong>: any shape, for example to cut out a detail or a signature.</li>
      </ul>
      <h2>Keeping the best quality</h2>
      <p>The editor shows a scaled-down copy of large images so it stays fast, but the download is cut from the original at full resolution. Choose PNG when you need a lossless file or transparency, and JPG for smaller photo files. Rotation in 90° steps keeps every pixel. If you also need a smaller file, use <Link href="/tools/compress-image">Compress Image</Link> after cropping.</p>
      <h2>Private by design</h2>
      <p>Cropping happens entirely in your browser, so personal photos and screenshots are not uploaded. To crop an iPhone HEIC photo, convert it with <Link href="/heic-to-jpg">HEIC to JPG</Link> first.</p>
    </>}
    aside={<>
      <h2>At a glance</h2>
      <p>Ratios: free, 1:1, 4:3, 16:9 and 3:4.</p>
      <p>Full-resolution output, PNG or JPG.</p>
      <p>Your image never leaves your device.</p>
      <Link href="/tools/resize-image">Resize to an exact size →</Link>
    </>}>
    <CropImage/>
  </ToolPage>;
}
