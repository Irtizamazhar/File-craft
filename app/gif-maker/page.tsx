import Link from 'next/link';
import ToolPage,{toolMetadata} from '@/components/everyday-tools/ToolPage';
import GifMaker from '@/components/everyday-tools/GifMaker';

const slug='gif-maker';
const description="Make animated GIFs from your photos with Editgoo's free online GIF maker. Arrange your images, customize animation speed and download your GIF.";
export const metadata=toolMetadata(slug,'Free GIF Maker - Make a GIF Online',description);

const faqs:[string,string][]=[
  ['How do I make a GIF from photos?','Add at least two photos, arrange them with the arrow buttons and set the time per frame. Select Create GIF to preview the animation, then select Download GIF.'],
  ['Is Editgoo’s GIF Maker free?','Yes. You can create, preview and download a GIF for free without signing in.'],
  ['Can I control the animation speed?','Set Time per frame from 0.05 to 3 seconds. The delay applies to every frame. A shorter delay makes the sequence play faster.'],
  ['Which image formats are supported?','You can add JPG, PNG, WebP and GIF images. Each image contributes one frame. Each picture can be up to 25 MB and 40 megapixels.'],
  ['Can I make a GIF without installing software?','Yes. Open the GIF Maker in a browser with JavaScript enabled. Your browser needs to be able to decode the files you choose.'],
  ['Does the GIF Maker add a watermark?','The downloaded animation contains the frames you added without an Editgoo watermark.'],
  ['Are my images uploaded to a server?','Your browser decodes the images and creates the GIF on your device. The page does not upload your source images or your finished GIF.']
];

export default function Page(){
  return <ToolPage slug={slug} heading="Free Online GIF Maker" description={description} applicationCategory="MultimediaApplication"
    features={['JPG, PNG, WebP and GIF pictures as frames','Frames from a video clip','Reorder and remove frames','Time per frame from 0.05 to 3 seconds','Loop forever, once or a set number of times','Size, fit, background and quality options']}
    faqs={faqs} related={['video-to-gif','text-to-gif','resize-image']}
    article={<>
      <h2>How to make a GIF online</h2>
      <ol>
        <li>Select <strong>Choose pictures</strong>, drop images onto the box, or paste a screenshot. Add at least two images.</li>
        <li>Use the up and down arrows to arrange the frames. The GIF plays them from top to bottom. Remove any frame you want to leave out.</li>
        <li>Set <strong>Time per frame</strong> and choose how often it loops. Pick a width, fit and colour setting.</li>
        <li>Select <strong>Create GIF</strong> to preview your animation. If you change the settings, create it again before selecting <strong>Download GIF</strong>.</li>
      </ol>
      <h2>Create an animated GIF from images</h2>
      <p>Use JPG, PNG, WebP or GIF images for a sequence of 2 to 150 frames. Each image adds one still frame, even if the source file is animated. If you need a separate still PNG from a photo for the same project, use <Link href="/tools/jpg-to-png">JPG to PNG</Link>. You can add the JPG directly to the animation.</p>
      <p>The first frame sets the aspect ratio. The width selector offers caps from 240 to 800 pixels and keeps smaller first frames at their original size. Use Fit whole picture to keep the edges of each frame or Fill and crop to cover the full canvas. <Link href="/tools/resize-image">Resize Image</Link> can help prepare an oversized source or make the starting dimensions consistent.</p>
      <h3>Set the speed and loop</h3>
      <p>Try 0.15 seconds per frame for quick motion or one second for a sequence of screenshots. All frames share the selected delay. The GIF can loop continuously or be set to play once, three times or five times. Some viewers may ignore the loop setting.</p>
      <h2>Make a smaller GIF</h2>
      <p>Start with a smaller output width, fewer frames or a lower colour setting, then compare the file size shown below the preview. Timing changes playback duration. With the same frames and dimensions, shortening the delay by itself does little to reduce file size. For separate JPG assets on the same web page, use <Link href="/tools/compress-image">Compress Image</Link>.</p>
      <h2>Where animated GIFs work well</h2>
      <p>Use a few screenshots to show steps in a presentation, compare two product photos on a website or make a simple looping reaction for a chat. GIF has no audio, and the encoder uses up to 256 colours per frame. Gradients and photos may show colour bands, and this maker renders frames on a background colour.</p>
      <h2>Start with a video clip or text</h2>
      <p>To mix still images with frames from a compatible video, choose Add frames from a video. The video limit is 500 MB, and its sampled frames count toward the same 150-frame limit. For a clip-only conversion, use <Link href="/video-to-gif">Video to GIF</Link>. To animate words directly, use <Link href="/text-to-gif">Text to GIF</Link>.</p>
    </>}
    aside={<>
      <h2>At a glance</h2>
      <p>2 to 150 frames, with one delay for the entire sequence.</p>
      <p>Preview the animation and download it as a GIF file.</p>
    </>}>
    <GifMaker/>
  </ToolPage>;
}
