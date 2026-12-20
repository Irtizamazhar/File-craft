import Link from 'next/link';
import ToolPage,{toolMetadata} from '@/components/everyday-tools/ToolPage';
import AiImageTool from '@/components/everyday-tools/AiImageTool';

const slug='ai-photo-enhancer';
const description='Enhance photos with Real-ESRGAN AI restoration in your browser: reduce noise, blur and JPEG artifacts, set the strength, compare before and after and download.';
export const metadata=toolMetadata(slug,'AI Photo Enhancer - Reduce Noise and Blur in Photos',description);

const faqs:[string,string][]=[
  ['What does the photo enhancer improve?','It restores image quality with a neural network: it removes noise and grain, reduces blur, cleans up JPEG compression blocks and sharpens edges. It does not change colours, brightness or the content of the photo.'],
  ['Is this genuine AI enhancement?','Yes. The photo is processed by Real-ESRGAN, a restoration and super-resolution network, running in your browser. The result is then scaled back to the size you choose, so you get a cleaner image at the original size or at 2×. It is not a sharpening or contrast filter.'],
  ['What do the settings do?','Noise reduction chooses between two versions of the model: Light keeps more natural texture and grain, Strong removes more noise, and Balanced combines both. Enhancement strength blends the AI result with your original, so you can tone the effect down.'],
  ['Which photos work best?','Phone photos taken in low light, compressed images from messaging apps and the web, old scans and slightly soft pictures. Heavily blurred or very small images improve less, and faces or small text can look different from the real thing.'],
  ['How large can my photo be?','Up to 4 megapixels at the original size, or 2 megapixels when you also enlarge it to 2×. Larger photos can be cropped first.'],
  ['Is my photo uploaded?','No. The model (about 5 MB per version) is downloaded once and your photo is enhanced on your device.']
];

export default function Page(){
  return <ToolPage slug={slug} description={description} applicationCategory="MultimediaApplication"
    features={['Real-ESRGAN AI restoration','Light, Balanced and Strong noise reduction','Adjustable enhancement strength','Original size or 2× output','Before and after comparison slider','Runs in the browser with no upload']}
    faqs={faqs} related={['ai-image-upscaler','crop-image','compress-image']}
    article={<>
      <h2>Restore photo quality with AI</h2>
      <p>Photos often lose quality before they reach you: low light adds noise, small phone lenses soften detail, and apps compress images until blocks and halos appear. The AI Photo Enhancer runs a restoration network that recognises these problems and rebuilds a cleaner version of the picture, while keeping its colours and composition.</p>
      <h2>How to enhance a photo</h2>
      <ol>
        <li>Select <strong>Choose image</strong> and pick a JPG, PNG or WebP photo.</li>
        <li>Choose the output size and the amount of noise reduction.</li>
        <li>Optionally lower the enhancement strength for a subtler result.</li>
        <li>Select <strong>Enhance photo</strong>, compare before and after with the slider and download.</li>
      </ol>
      <h2>How it works</h2>
      <p>The enhancer uses Real-ESRGAN general v3 (BSD 3-Clause licence), which internally works at four times the resolution of your photo. That extra resolution lets it reconstruct clean edges and textures; the result is then reduced to the size you chose, which also removes leftover noise. Two versions of the model are available, with stronger or lighter noise removal, and Balanced averages both.</p>
      <h2>Honest expectations</h2>
      <p>AI restoration predicts detail rather than recovering it, so it works best on mild problems. Strongly out-of-focus photos stay soft, and the model can invent texture in hair, foliage or fabric. Always compare with the original before using an enhanced photo for anything important. To enlarge a small image, the <Link href="/ai-image-upscaler">AI Image Upscaler</Link> is the better choice.</p>
    </>}
    aside={<>
      <h2>At a glance</h2>
      <p>Removes noise, blur and JPEG blocks.</p>
      <p>Up to 4 MP at the original size.</p>
      <p>Your photo stays on your device.</p>
      <Link href="/ai-image-upscaler">Upscale an image →</Link>
    </>}>
    <AiImageTool variant="enhance"/>
  </ToolPage>;
}
