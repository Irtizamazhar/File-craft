import Link from 'next/link';
import ToolPage,{toolMetadata} from '@/components/everyday-tools/ToolPage';
import AiImageTool from '@/components/everyday-tools/AiImageTool';

const slug='ai-image-upscaler';
const description='Upscale JPG, PNG and WebP images 2× or 4× with Real-ESRGAN AI super-resolution in your browser. Compare before and after and download the larger image.';
export const metadata=toolMetadata(slug,'AI Image Upscaler - Enlarge Photos 2x or 4x Free',description);

const faqs:[string,string][]=[
  ['Is this real AI upscaling?','Yes. The image is processed by Real-ESRGAN, a neural network trained to rebuild detail when enlarging photos, running in your browser with ONNX Runtime. It is not a simple resize: edges stay sharp and blur, noise and JPEG blocks are reduced instead of being enlarged.'],
  ['How large can my image be?','For 2× upscaling, images up to 4 megapixels (for example 2400 × 1600); for 4×, up to 2 megapixels (for example 1600 × 1200). These limits keep processing time and memory reasonable in a browser.'],
  ['How long does it take?','On computers with a supported graphics card it usually takes a few seconds. Without one, the AI runs on the processor and a 1-megapixel image can take one to a few minutes. Progress is shown while it works.'],
  ['Can AI recover details that are not in the photo?','No tool can recover information that was never captured. The model predicts plausible fine detail and texture, which looks natural for most photos, but small text, faces and fine patterns may differ from reality. Check important images carefully.'],
  ['Is my image uploaded?','No. The AI model is downloaded to your browser (about 5 MB, cached afterwards) and your image is processed on your device.'],
  ['What format is the result?','PNG for PNG images and images with transparency, and high-quality JPG for photos. Transparency is kept.']
];

export default function Page(){
  return <ToolPage slug={slug} description={description} applicationCategory="MultimediaApplication"
    features={['Real-ESRGAN AI super-resolution','2× and 4× upscaling','Before and after comparison slider','Keeps transparency','Uses the graphics card when available','Runs in the browser with no upload']}
    faqs={faqs} related={['ai-photo-enhancer','crop-image','resize-image']}
    article={<>
      <h2>What does an AI image upscaler do?</h2>
      <p>Enlarging a small image normally makes it soft and blocky, because a simple resize can only spread the existing pixels over a bigger area. An AI upscaler uses a neural network trained on millions of image patches to predict what the missing detail should look like. Edges stay crisp, textures look natural and compression artifacts are cleaned up rather than magnified.</p>
      <h2>How to upscale an image</h2>
      <ol>
        <li>Select <strong>Choose image</strong> and pick a JPG, PNG or WebP picture, or paste one.</li>
        <li>Choose <strong>2×</strong> or <strong>4×</strong>. The result size is shown below.</li>
        <li>Select <strong>Upscale image</strong> and wait while the AI processes it tile by tile.</li>
        <li>Drag the comparison slider to see the difference, then download the image.</li>
      </ol>
      <h2>About the AI model</h2>
      <p>Editgoo uses Real-ESRGAN general v3 by Xintao Wang and colleagues, released under the BSD 3-Clause licence. It is trained on real-world photos with blur, noise and JPEG compression, so it handles phone pictures, screenshots and images saved from the web well. The model is small enough to run in a browser, and it runs on your graphics card when your browser supports WebGPU.</p>
      <h2>Getting the best results</h2>
      <ul>
        <li>Start from the best original you have; a less compressed file gives a better result.</li>
        <li>Crop to the subject first with <Link href="/crop-image">Crop Image</Link> so the size limit goes further.</li>
        <li>For photos that are already large enough but noisy or soft, use the <Link href="/ai-photo-enhancer">AI Photo Enhancer</Link> instead.</li>
        <li>To change the size without AI, for example to make an image smaller, use <Link href="/tools/resize-image">Resize Image</Link>.</li>
      </ul>
    </>}
    aside={<>
      <h2>At a glance</h2>
      <p>2× up to 4 MP, 4× up to 2 MP.</p>
      <p>Real-ESRGAN, BSD 3-Clause.</p>
      <p>Your image stays on your device.</p>
      <Link href="/ai-photo-enhancer">Enhance a photo →</Link>
    </>}>
    <AiImageTool variant="upscale"/>
  </ToolPage>;
}
