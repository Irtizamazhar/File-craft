import Link from 'next/link';
import ToolPage,{toolMetadata} from '@/components/everyday-tools/ToolPage';
import HeicToJpg from '@/components/everyday-tools/HeicToJpg';

const slug='heic-to-jpg';
const description='Convert HEIC and HEIF photos from iPhone or iPad to JPG in your browser. Batch convert, choose the JPG quality and download each photo or a ZIP.';
export const metadata=toolMetadata(slug,'HEIC to JPG Converter - Convert iPhone Photos Online',description);

const faqs:[string,string][]=[
  ['Are my photos uploaded?','No. The converter runs libheif, an open-source HEIF decoder, inside your browser. Your photos are read and converted on your device and are never sent to Editgoo. The decoder itself is downloaded once from Editgoo when you start converting.'],
  ['Does converting reduce quality?','JPG is a compressed format, so the photo is re-encoded. Start at the default 90% and check fine details in the JPG. Lower settings generally produce smaller files. Even 100% re-encodes the image.'],
  ['Is the location and camera information kept?','No. The JPG contains the picture only. Location, date and camera details stored in the HEIC file (EXIF metadata) are not copied, which can be useful before you share a photo. Orientation supported by the decoder is applied to the output pixels. Check the preview before sharing.'],
  ['Why is there no preview of my original photo?','Most browsers except Safari cannot display HEIC images, so the original may show “no preview”. The converter does not need the browser to display HEIC, and the converted JPG preview appears after conversion.'],
  ['How many photos can I convert at once?','Up to 30 photos at a time, each up to 50 MB and 50 megapixels, which covers photos from current iPhones. Photos are converted one after another. Very large photos need a lot of memory and may fail on phones with little memory available; a computer handles them more easily.'],
  ['Why was my .heic file rejected?','The converter checks the content of each file, not just its name. Files renamed to .heic that are really JPG, PNG or another format are rejected with an explanation. AVIF images, which use the same container as HEIF, are not supported by this tool.']
];

export default function Page(){
  return <ToolPage slug={slug} heading="Free HEIC to JPG Converter" description={description} applicationCategory="MultimediaApplication"
    features={['Converts HEIC and HEIF photos to JPG','Batch conversion of up to 30 photos','Adjustable JPG quality','Original and converted previews','Download each JPG or all as a ZIP','Runs in the browser with no upload']}
    faqs={faqs} related={['webp-to-png','crop-image','compress-image']}
    article={<>
      <h2>What is a HEIC file?</h2>
      <p>HEIC is the format iPhones and iPads use for photos by default. HEIC stores photos compressed with HEVC (H.265) in a HEIF container. Some Windows apps and online forms expect JPEG, so exporting a JPG is useful when your original will not open or upload.</p>
      <h2>How to convert HEIC to JPG</h2>
      <ol>
        <li>Select <strong>Choose photos</strong> or drag HEIC or HEIF files onto the box. You can add up to 30 at a time.</li>
        <li>Set the JPG quality. 90% is a good balance of quality and file size.</li>
        <li>Select the <strong>Convert</strong> button, which shows how many photos are queued. Follow the progress for each photo.</li>
        <li>Download photos one at a time, or select <strong>Download all (ZIP)</strong>.</li>
      </ol>
      <h2>Convert iPhone photos on Windows</h2>
      <p>Copy the HEIC files from your iPhone to a folder on your PC and choose those files above. The converter can open them even if your Windows app cannot preview the originals. Save the JPGs in a separate folder and open one in the app you need to check its orientation and detail.</p>
      <h2>What the converter keeps and changes</h2>
      <ul>
        <li>The converter keeps the decoded pixel dimensions and applies the orientation supported by the decoder.</li>
        <li>Location, date and camera details (EXIF metadata) are not copied into the JPG.</li>
        <li>Wide-colour (Display P3) photos are saved without their colour profile, so very saturated colours can look slightly less vivid.</li>
        <li>JPG has no transparency, so any transparent areas become white.</li>
        <li>If a file holds several images, such as a burst, the main image is converted.</li>
      </ul>
      <h2>Tip: take JPG photos on your iPhone</h2>
      <p>If you often need JPG files, open <strong>Settings</strong> on your iPhone, go to <strong>Camera</strong>, then <strong>Formats</strong>, and choose <strong>Most Compatible</strong>. New photos are then saved as JPG, at the cost of larger files. Photos you already took stay in HEIC, and this converter handles those.</p>
      <p>Need a smaller file after converting? Use <Link href="/tools/compress-image">Compress Image</Link>, or trim the edges with <Link href="/crop-image">Crop Image</Link>. See the <Link href="/guides/image-formats-jpg-png-webp-explained">image format guide</Link> if you can choose a different output format for your next step.</p>
    </>}
    aside={<>
      <h2>At a glance</h2>
      <p>Up to 30 photos, 50 MB and 50 megapixels each.</p>
      <p>Location and camera metadata are removed.</p>
      <p>Photos never leave your device.</p>
      <Link href="/webp-to-png">Convert WebP to PNG →</Link>
    </>}>
    <HeicToJpg/>
  </ToolPage>;
}
