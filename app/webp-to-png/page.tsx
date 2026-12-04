import Link from 'next/link';
import ToolPage,{toolMetadata} from '@/components/everyday-tools/ToolPage';
import WebpToPng from '@/components/everyday-tools/WebpToPng';

const slug='webp-to-png';
const description='Convert WebP images to PNG online for free with Editgoo. Choose your WebP file, convert it in your browser and download your PNG image.';
export const metadata=toolMetadata(slug,'WebP to PNG Converter - Convert Images Online Free',description);

const faqs:[string,string][]=[
  ['Does it keep transparency?','Yes. PNG supports transparency, so transparent and semi-transparent areas of your WebP image stay transparent in the PNG.'],
  ['Will the image size change?','The converter checks that the PNG has the same width and height as the decoded WebP. The PNG can take up more disk space, even when the pixel dimensions stay the same.'],
  ['What happens to animated WebP images?','The converter flags animated inputs and exports a single still PNG. Your browser must be able to decode the WebP.'],
  ['Are my images uploaded?','No. Your browser decodes the WebP image and creates the PNG on your device. Nothing is sent to Editgoo.'],
  ['How many images can I convert?','Up to 30 images at a time, each up to 30 MB and 50 megapixels. Download them one by one or all together as a ZIP file.'],
  ['What if I need a JPG instead?','Use the WebP to JPG tool. JPG files are smaller than PNG for photos, but they do not support transparency.']
];

export default function Page(){
  return <ToolPage slug={slug} heading="Free WebP to PNG Converter" description={description} applicationCategory="MultimediaApplication"
    features={['Converts WebP image data to PNG','Keeps transparency','Keeps the decoded width and height','Batch conversion of up to 30 images','Original and converted previews','Download each PNG or all as a ZIP']}
    faqs={faqs} related={['webp-to-jpg','jpg-to-png','png-to-jpg','compress-image']}
    article={<>
      <h2>Why convert WebP to PNG?</h2>
      <p>Use PNG when an editor or upload form requires it, or when you need to keep the transparent edges of a logo. PNG encodes the decoded image losslessly. Converting cannot recover detail already lost through lossy WebP compression.</p>
      <h2>How to convert WebP to PNG</h2>
      <ol>
        <li>Select <strong>Choose images</strong>, or drag WebP files onto the box. You can add up to 30.</li>
        <li>Conversion starts straight away. Each image shows its original and converted preview.</li>
        <li>Download each PNG, or select <strong>Download all (ZIP)</strong>.</li>
      </ol>
      <h2>What the PNG contains</h2>
      <ul>
        <li>Width and height: the converter checks the PNG against the WebP dimensions as decoded by the browser, including any orientation it applies.</li>
        <li>Transparency: kept, including soft edges.</li>
        <li>Colours: converted to standard sRGB, as your browser displays them.</li>
        <li>Animation: the output is a still image.</li>
        <li>Metadata such as EXIF is not copied.</li>
      </ul>
      <h3>Browser requirements</h3>
      <p>Conversion uses your browser’s WebP decoder and canvas PNG export. Large images can still exceed the memory or canvas limits of your browser, even when the file is within the converter’s stated limits.</p>
      <h2>Choose an output for your next step</h2>
      <p>Use <Link href="/tools/webp-to-jpg">WebP to JPG</Link> when a form asks for JPEG and the image can use an opaque background. For files already in another format, use <Link href="/tools/jpg-to-png">JPG to PNG</Link> or <Link href="/tools/png-to-jpg">PNG to JPG</Link>. If a file is over an upload limit, try <Link href="/tools/compress-image">Compress Image</Link>.</p>
    </>}
    aside={<>
      <h2>At a glance</h2>
      <p>Transparency and dimensions are kept.</p>
      <p>Up to 30 images at once, ZIP download.</p>
      <p>Images never leave your device.</p>
    </>}>
    <WebpToPng/>
  </ToolPage>;
}
