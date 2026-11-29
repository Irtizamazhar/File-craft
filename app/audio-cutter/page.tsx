import Link from 'next/link';
import ToolPage,{toolMetadata} from '@/components/everyday-tools/ToolPage';
import AudioCutter from '@/components/everyday-tools/AudioCutter';

const slug='audio-cutter';
const description='Cut MP3, WAV, M4A and OGG files online. Drag the start and end on the waveform, play the selection and download it without quality loss where possible.';
export const metadata=toolMetadata(slug,'Audio Cutter - Trim MP3 and Audio Files Online',description);

const faqs:[string,string][]=[
  ['Does cutting reduce the audio quality?','Not when you keep the original format. For MP3, M4A, OGG, FLAC and WAV files the tool copies the original audio data for the part you keep instead of re-encoding it, so the sound is unchanged. Converting to MP3 re-encodes the audio; WAV output is uncompressed.'],
  ['How precise is the cut?','You can set times to a hundredth of a second. When the original format is kept, compressed audio is cut at whole audio frames inside your selection, so the cut can be a few hundredths of a second shorter than selected.'],
  ['Which audio files can I cut?','MP3, WAV, M4A, AAC, OGG/Opus and FLAC files up to 500 MB and 3 hours, as long as your browser can decode the format.'],
  ['Can I make a ringtone?','Yes. Select up to 30 seconds, then download it. iPhones use M4A ringtones and most Android phones accept MP3, so keep an M4A original or choose MP3.'],
  ['Is my audio uploaded?','No. The waveform, playback and cutting all happen in your browser.'],
  ['Can I cut the sound from a video?','Convert the video to MP3 first with MP4 to MP3, then open the MP3 here.']
];

export default function Page(){
  return <ToolPage slug={slug} description={description} applicationCategory="MultimediaApplication"
    features={['Waveform with draggable start and end handles','Exact start and end times, keyboard adjustable','Play the selection before saving','Keep the original format without re-encoding, or save as MP3 or WAV','MP3, WAV, M4A, AAC, OGG and FLAC input','Runs in the browser with no upload']}
    faqs={faqs} related={['mp4-to-mp3','audio-to-text','video-compressor']}
    article={<>
      <h2>Cut audio in a few seconds</h2>
      <p>An audio cutter keeps the part of a recording you want and drops the rest: the silence before a voice memo, the intro of a podcast clip, or the chorus of a song for a ringtone. This tool shows the recording as a waveform so you can see where the sound starts and stops, and lets you listen to your selection before you save it.</p>
      <h2>How to trim an MP3 or other audio file</h2>
      <ol>
        <li>Select <strong>Choose audio</strong> and pick an MP3, WAV, M4A, AAC, OGG or FLAC file.</li>
        <li>Drag the two handles on the waveform, or type the start and end times.</li>
        <li>Select <strong>Play selection</strong> to check the cut, and adjust if needed.</li>
        <li>Choose the format: the original (no quality loss), MP3 or WAV.</li>
        <li>Select <strong>Cut audio</strong>, listen to the result and download it.</li>
      </ol>
      <h2>Keyboard controls</h2>
      <p>Focus a handle with the Tab key, then use the left and right arrow keys to move it by a tenth of a second, or hold Shift to move by a full second. Home and End jump to the limits.</p>
      <h2>Lossless cutting</h2>
      <p>Compressed formats such as MP3 store sound in short frames. When you keep the original format, the tool copies the frames inside your selection directly, so no quality is lost and saving is almost instant. To get audio out of a video first, use <Link href="/mp4-to-mp3">MP4 to MP3</Link>; to write down what is said, use <Link href="/audio-to-text">Audio to Text</Link>.</p>
    </>}
    aside={<>
      <h2>At a glance</h2>
      <p>Original format copy: no quality loss.</p>
      <p>Times to 1/100 of a second.</p>
      <p>Audio stays on your device.</p>
      <Link href="/mp4-to-mp3">Get audio from a video →</Link>
    </>}>
    <AudioCutter/>
  </ToolPage>;
}
