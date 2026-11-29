import Link from 'next/link';
import ToolPage,{toolMetadata} from '@/components/everyday-tools/ToolPage';
import Mp4ToMp3 from '@/components/everyday-tools/Mp4ToMp3';

const slug='mp4-to-mp3';
const description='Convert MP4 video to MP3 audio in your browser. Choose 128 to 320 kbps, preview the sound and download the MP3. Your video is never uploaded.';
export const metadata=toolMetadata(slug,'MP4 to MP3 Converter - Extract Audio from Video Free',description);

const faqs:[string,string][]=[
  ['Is my video uploaded?','No. The sound is decoded and encoded to MP3 inside your browser, so the video stays on your device.'],
  ['Which bitrate should I choose?','192 kbps is a good default for music and speech. Choose 128 kbps for smaller files such as voice recordings, or 320 kbps for the highest MP3 quality. A higher bitrate than the original sound cannot add quality that was not there.'],
  ['Does converting lose quality?','MP3 is a compressed format, and the audio in an MP4 is usually compressed too, so the sound is re-encoded. At 192 kbps or more, most people cannot hear a difference from the original.'],
  ['Which files can I convert?','MP4 and M4V files, plus MOV and WebM videos, up to 2 GB. The video must contain a sound track; the tool tells you when it does not.'],
  ['Can I keep only part of the audio?','Convert the whole sound track first, then open the MP3 in the Audio Cutter to trim it to the part you need.'],
  ['Which browsers are supported?','Current Chrome, Edge and Safari, and recent Firefox. The browser decodes the video’s sound; the MP3 encoding uses the open-source LAME encoder, which runs in the page.']
];

export default function Page(){
  return <ToolPage slug={slug} description={description} applicationCategory="MultimediaApplication"
    features={['Extracts the sound from MP4, M4V, MOV and WebM videos','MP3 at 128, 192, 256 or 320 kbps','Shows the audio codec, sample rate, channels and duration','Video preview and MP3 playback','Progress and cancel','Runs in the browser with no upload']}
    faqs={faqs} related={['audio-cutter','video-compressor','audio-to-text']}
    article={<>
      <h2>Turn a video into an MP3</h2>
      <p>Sometimes you only need the sound of a video: a talk, a lecture, an interview, a song you recorded or the audio of a meeting. MP3 files are small and play on every phone, car stereo and music app. This converter reads the sound track of your MP4 and saves it as an MP3 file.</p>
      <h2>How to convert MP4 to MP3</h2>
      <ol>
        <li>Select <strong>Choose video</strong> and pick an MP4 file (MOV and WebM work too).</li>
        <li>Check the audio details shown below the preview.</li>
        <li>Choose the MP3 quality. 192 kbps suits most uses.</li>
        <li>Select <strong>Convert to MP3</strong>, then play the result and download it.</li>
      </ol>
      <h2>Choosing the MP3 bitrate</h2>
      <ul>
        <li><strong>128 kbps</strong>: smaller files, fine for speech and podcasts.</li>
        <li><strong>192 kbps</strong>: a good balance for music and video sound.</li>
        <li><strong>256 to 320 kbps</strong>: the highest MP3 quality, with larger files.</li>
      </ul>
      <p>One minute of audio at 192 kbps is about 1.4 MB.</p>
      <h2>What to do next</h2>
      <p>Trim the MP3 to the part you want with the <Link href="/audio-cutter">Audio Cutter</Link>, or turn the speech into text with <Link href="/audio-to-text">Audio to Text</Link>. To keep the video but make it smaller, use the <Link href="/video-compressor">Video Compressor</Link>.</p>
    </>}
    aside={<>
      <h2>At a glance</h2>
      <p>MP4, M4V, MOV or WebM in; MP3 out.</p>
      <p>128 to 320 kbps, 192 recommended.</p>
      <p>Converted on your device.</p>
      <Link href="/audio-cutter">Trim the MP3 →</Link>
    </>}>
    <Mp4ToMp3/>
  </ToolPage>;
}
