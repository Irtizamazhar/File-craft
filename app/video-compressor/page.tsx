import Link from 'next/link';
import ToolPage,{toolMetadata} from '@/components/everyday-tools/ToolPage';
import VideoCompressor from '@/components/everyday-tools/VideoCompressor';

const slug='video-compressor';
const description='Compress MP4, MOV, WebM or MKV in your browser. Adjust quality or resolution, preview the H.264 MP4 result and compare it with the original size.';
export const metadata=toolMetadata(slug,'Video Compressor - Reduce Video File Size Online',description);

const faqs:[string,string][]=[
  ['Is my video uploaded?','No. The video is read and re-encoded inside your browser with its built-in video encoder (WebCodecs). The tool processes the source video on your device.'],
  ['How much smaller will my video get?','Savings depend on bitrate, resolution, duration and the source. Check the displayed sizes after encoding. A video that is already heavily compressed may produce a file of the same size or larger.'],
  ['Which setting should I choose?','Balanced suits sharing by email or messaging apps. Choose High quality to keep fine detail, or Smallest file when size matters most. Lowering the resolution can help when the source has more detail than you need.'],
  ['Which browsers can compress video?','The browser must be able to decode the source and encode H.264 at the chosen output size. Support varies by device, browser and codec. If encoding fails, try a supported browser or a lower resolution.'],
  ['Is there a size limit?','Videos up to 2 GB can be chosen. Long or high-resolution videos take longer and need more memory, so a computer is faster than a phone for big files. Keep the tab open until it finishes.'],
  ['What format is the result?','An MP4 file with H.264 video and, if you keep the sound, AAC audio. Check playback in the app or device where you plan to share it.']
];

export default function Page(){
  return <ToolPage slug={slug} description={description} applicationCategory="MultimediaApplication"
    features={['Compresses MP4, MOV, WebM and MKV videos','High quality, Balanced and Smallest file settings','Resolution options from 4K down to 360p','Original and compressed size with the percentage saved','Preview before downloading','Runs in the browser with hardware encoding where available']}
    faqs={faqs} related={['mp4-to-mp3','video-to-gif','file-compressor']}
    article={<>
      <h2>When to reduce video file size</h2>
      <p>Phones record video at high bitrates, so a few minutes can take hundreds of megabytes. Large files are slow to upload, fill up storage and are often rejected by email, chat apps and online forms. Re-encoding at a lower bitrate or resolution can make a video easier to send. Preview the result to see if small text or fine detail is still readable.</p>
      <h2>How to compress a video</h2>
      <ol>
        <li>Select <strong>Choose video</strong> and pick an MP4, MOV, WebM or MKV file.</li>
        <li>Watch the preview and check the original size and resolution.</li>
        <li>Choose a quality setting and, if you like, a lower resolution.</li>
        <li>Select <strong>Compress video</strong> and follow the progress.</li>
        <li>Compare the sizes, play the result and select <strong>Download MP4</strong>.</li>
      </ol>
      <h2>Quality, resolution and file size</h2>
      <p>File size depends mainly on bitrate: the amount of data used for each second of video. The quality settings choose a bitrate suited to the resolution, and lowering the resolution from 1080p to 720p removes more than half of the pixels in every frame. For a first pass, try Balanced and keep the original resolution if small text needs to remain legible. Keep the sound unless you only need the picture; removing it saves a little more space.</p>
      <h2>Check the compressed MP4 before sharing</h2>
      <p>Compression uses your browser’s own video encoder, which often uses the graphics hardware in your computer or phone. The tool processes the file on your device. Play the result, check the audio and compare the final size against the upload limit. If the upload is still slow, <Link href="/internet-speed-test">check your upload speed</Link>. To get only the sound of a video, use <Link href="/mp4-to-mp3">MP4 to MP3</Link>, and to share a short moment as an animation, try <Link href="/video-to-gif">Video to GIF</Link>.</p>
    </>}
    aside={<>
      <h2>At a glance</h2>
      <p>MP4, MOV, WebM or MKV in; MP4 (H.264) out.</p>
      <p>Videos up to 2 GB, processed on your device.</p>
      <p>A lower resolution can reduce file size.</p>
      <Link href="/mp4-to-mp3">Extract the audio →</Link>
    </>}>
    <VideoCompressor/>
  </ToolPage>;
}
