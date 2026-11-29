import Link from 'next/link';
import ToolPage,{toolMetadata} from '@/components/everyday-tools/ToolPage';
import VideoToGif from '@/components/everyday-tools/VideoToGif';

const slug='video-to-gif';
const description='Turn MP4, MOV and WebM clips into animated GIFs. Pick the start and end, frame rate, width and quality, preview the GIF and download it, all in your browser.';
export const metadata=toolMetadata(slug,'Video to GIF Converter - Make GIFs from MP4 Clips',description);

const faqs:[string,string][]=[
  ['How long can the GIF be?','Up to 30 seconds and 300 frames. GIFs get large quickly, so short clips of 2 to 6 seconds work best for sharing.'],
  ['Why is my GIF bigger than the video?','GIF is an old format that stores every frame with up to 256 colours and simple compression, so it is much less efficient than video. Lower the frame rate, the width or the number of colours to make the file smaller.'],
  ['Which frame rate should I use?','10 frames per second looks smooth for most clips and keeps the file reasonable. Use 15 or 20 for fast motion, or 5 to 8 for small files and slow scenes.'],
  ['Does the GIF have sound?','No. GIF images cannot contain sound. To keep the audio, share a short video instead, which you can make smaller with the Video Compressor.'],
  ['Which videos work?','MP4, MOV and WebM videos up to 500 MB that your browser can play. If a video does not play in the preview, it cannot be converted in this browser.'],
  ['Is my video uploaded?','No. Frames are read from the video and encoded into a GIF inside your browser.']
];

export default function Page(){
  return <ToolPage slug={slug} description={description} applicationCategory="MultimediaApplication"
    features={['MP4, MOV and WebM input','Start and end selection from the preview','5 to 20 frames per second','Width from 240 px up to the original (max 800 px)','Quality and looping options','GIF preview and download']}
    faqs={faqs} related={['gif-maker','video-compressor','crop-image']}
    article={<>
      <h2>Make a GIF from any video clip</h2>
      <p>Animated GIFs play automatically and silently almost everywhere: in chats, emails, documents, presentations and websites that do not accept video. Turning a short moment of a video into a GIF is a quick way to share a reaction, a product demo or a step in a tutorial.</p>
      <h2>How to convert a video to GIF</h2>
      <ol>
        <li>Select <strong>Choose video</strong> and pick an MP4, MOV or WebM file.</li>
        <li>Play the preview, pause where the GIF should start and select <strong>Use current</strong> under Start. Do the same for the end, or type the times.</li>
        <li>Choose the frame rate, width and quality, and whether the GIF loops.</li>
        <li>Select <strong>Create GIF</strong>, check the preview and download it.</li>
      </ol>
      <h2>Keeping GIFs small</h2>
      <ul>
        <li>Keep clips short: every extra second adds many frames.</li>
        <li>480 px wide is plenty for chats and most web pages.</li>
        <li>10 frames per second is smooth enough for most motion.</li>
        <li>Fewer colours make smaller files; simple graphics often look fine at 64.</li>
      </ul>
      <h2>More ways to make GIFs</h2>
      <p>To build an animation from photos or screenshots, use the <Link href="/gif-maker">GIF Maker</Link>, which can also take frames from a video. To share the full video with sound in a smaller file, use the <Link href="/video-compressor">Video Compressor</Link>.</p>
    </>}
    aside={<>
      <h2>At a glance</h2>
      <p>Up to 30 seconds and 300 frames.</p>
      <p>480 px at 10 fps suits most uses.</p>
      <p>Made on your device.</p>
      <Link href="/gif-maker">Make a GIF from pictures →</Link>
    </>}>
    <VideoToGif/>
  </ToolPage>;
}
