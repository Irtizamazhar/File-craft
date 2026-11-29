import Link from 'next/link';
import ToolPage,{toolMetadata} from '@/components/everyday-tools/ToolPage';
import VideoCompressor from '@/components/everyday-tools/VideoCompressor';

const slug='video-compressor';
const description='Compress MP4, MOV and WebM videos in your browser. Choose the quality and resolution, compare file sizes and download a smaller MP4, with no upload.';
export const metadata=toolMetadata(slug,'Video Compressor - Reduce MP4 and MOV File Size Online',description);

const faqs:[string,string][]=[
  ['Is my video uploaded?','No. The video is read and re-encoded inside your browser with its built-in video encoder (WebCodecs). It never leaves your device, so private recordings stay private.'],
  ['How much smaller will my video get?','It depends on the original. Phone recordings and screen captures often shrink by 50 to 80% at the Balanced setting, especially when you also lower the resolution. A video that is already heavily compressed may barely change; the tool tells you when the result is not smaller.'],
  ['Which setting should I choose?','Balanced suits sharing by email or messaging apps. Choose High quality to keep fine detail, or Smallest file when size matters most. Lowering the resolution, for example from 4K to 1080p or 720p, saves the most space.'],
  ['Which browsers can compress video?','Current versions of Chrome, Edge and Safari on computers and phones, and recent Firefox on computers. The browser must be able to encode H.264 (MP4) video; if it cannot, the tool tells you.'],
  ['Is there a size limit?','Videos up to 2 GB can be chosen. Long or high-resolution videos take longer and need more memory, so a computer is faster than a phone for big files. Keep the tab open until it finishes.'],
  ['What format is the result?','An MP4 file with H.264 video and, if you keep the sound, AAC audio. It plays on almost every phone, computer, TV and website.']
];

export default function Page(){
  return <ToolPage slug={slug} description={description} applicationCategory="MultimediaApplication"
    features={['Compresses MP4, MOV, WebM and MKV videos','High quality, Balanced and Smallest file settings','Resolution options from 4K down to 360p','Original and compressed size with the percentage saved','Preview before downloading','Runs in the browser with hardware encoding where available']}
    faqs={faqs} related={['mp4-to-mp3','video-to-gif','file-compressor']}
    article={<>
      <h2>Why compress a video?</h2>
      <p>Phones record video at high bitrates, so a few minutes can take hundreds of megabytes. Large files are slow to upload, fill up storage and are often rejected by email, chat apps and online forms. Compressing re-encodes the video at a lower bitrate, and optionally a lower resolution, so it keeps looking good on screen while taking much less space.</p>
      <h2>How to compress a video</h2>
      <ol>
        <li>Select <strong>Choose video</strong> and pick an MP4, MOV, WebM or MKV file.</li>
        <li>Watch the preview and check the original size and resolution.</li>
        <li>Choose a quality setting and, if you like, a lower resolution.</li>
        <li>Select <strong>Compress video</strong> and follow the progress.</li>
        <li>Compare the sizes, play the result and select <strong>Download MP4</strong>.</li>
      </ol>
      <h2>Quality, resolution and file size</h2>
      <p>File size depends mainly on bitrate: the amount of data used for each second of video. The quality settings choose a bitrate suited to the resolution, and lowering the resolution from 1080p to 720p removes more than half of the pixels in every frame. For most sharing, 720p at the Balanced setting is a good compromise. Keep the sound unless you only need the picture; removing it saves a little more space.</p>
      <h2>Private and fast</h2>
      <p>Compression uses your browser’s own video encoder, which often uses the graphics hardware in your computer or phone. Nothing is uploaded and there is no queue. To get only the sound of a video, use <Link href="/mp4-to-mp3">MP4 to MP3</Link>, and to share a short moment as an animation, try <Link href="/video-to-gif">Video to GIF</Link>.</p>
    </>}
    aside={<>
      <h2>At a glance</h2>
      <p>MP4, MOV, WebM or MKV in; MP4 (H.264) out.</p>
      <p>Videos up to 2 GB, processed on your device.</p>
      <p>Lowering the resolution saves the most space.</p>
      <Link href="/mp4-to-mp3">Extract the audio →</Link>
    </>}>
    <VideoCompressor/>
  </ToolPage>;
}
