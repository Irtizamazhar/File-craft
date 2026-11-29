import Link from 'next/link';
import ToolPage,{toolMetadata} from '@/components/everyday-tools/ToolPage';
import WebpToPng from '@/components/everyday-tools/WebpToPng';

const slug='webp-to-png';
const description='Convert WebP images to PNG in your browser. Keeps transparency and the original width and height. Convert many files at once and download them as a ZIP.';
export const metadata=toolMetadata(slug,'WebP to PNG Converter - Keep Transparency, Free Online',description);

const faqs:[string,string][]=[
  ['Does it keep transparency?','Yes. PNG supports transparency, so transparent and semi-transparent areas of your WebP image stay transparent in the PNG.'],
  ['Will the image size change?','The width and height stay exactly the same; the tool checks the PNG after conversion. The file size usually grows, because PNG compression is lossless and less efficient than WebP. That is expected and not a loss of quality.'],
  ['What happens to animated WebP images?','PNG holds a single image, so only the first frame of an animated WebP is converted. The tool tells you when a file is animated.'],
  ['Are my images uploaded?','No. Your browser decodes the WebP image and creates the PNG on your device. Nothing is sent to Editgoo.'],
  ['How many images can I convert?','Up to 30 images at a time, each up to 30 MB and 50 megapixels. Download them one by one or all together as a ZIP file.'],
  ['What if I need a JPG instead?','Use the WebP to JPG tool. JPG files are smaller than PNG for photos, but they do not support transparency.']
];

export default function Page(){
  return <ToolPage slug={slug} description={description} applicationCategory="MultimediaApplication"
    features={['Converts WebP image data to PNG','Keeps transparency','Keeps the original width and height','Batch conversion of up to 30 images','Original and converted previews','Download each PNG or all as a ZIP']}
    faqs={faqs} related={['webp-to-jpg','heic-to-jpg','png-to-webp']}
    article={<>
      <h2>Why convert WebP to PNG?</h2>
      <p>WebP is a modern image format that many websites use because the files are small. Saving an image from a web page often gives you a .webp file, and some image editors, office programs, printing services and upload forms still do not accept it. PNG is supported almost everywhere, is lossless and keeps transparency, which makes it a safe choice for editing and for graphics such as logos and screenshots.</p>
      <h2>How to convert WebP to PNG</h2>
      <ol>
        <li>Select <strong>Choose images</strong>, or drag WebP files onto the box. You can add up to 30.</li>
        <li>Conversion starts straight away. Each image shows its original and converted preview.</li>
        <li>Download each PNG, or select <strong>Download all (ZIP)</strong>.</li>
      </ol>
      <h2>What is preserved</h2>
      <ul>
        <li>Width and height: identical to the original, checked after conversion.</li>
        <li>Transparency: kept, including soft edges.</li>
        <li>Colours: converted to standard sRGB, as your browser displays them.</li>
        <li>Animation: only the first frame, because PNG holds one image.</li>
        <li>Metadata such as EXIF is not copied.</li>
      </ul>
      <h2>Real conversion, not renaming</h2>
      <p>Changing the extension of a file from .webp to .png does not convert it, and many programs refuse such a file. This tool decodes the WebP image data and encodes a genuine PNG file. Files are checked by their content, so a JPG renamed to .webp is identified and rejected with an explanation.</p>
      <p>Prefer a smaller photo file? Use <Link href="/tools/webp-to-jpg">WebP to JPG</Link>. Going the other way, <Link href="/tools/png-to-webp">PNG to WebP</Link> makes images smaller for websites.</p>
    </>}
    aside={<>
      <h2>At a glance</h2>
      <p>Transparency and dimensions are kept.</p>
      <p>Up to 30 images at once, ZIP download.</p>
      <p>Images never leave your device.</p>
      <Link href="/heic-to-jpg">Convert HEIC to JPG →</Link>
    </>}>
    <WebpToPng/>
  </ToolPage>;
}
