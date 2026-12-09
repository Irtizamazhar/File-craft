import Link from 'next/link';
import ToolPage,{toolMetadata} from '@/components/everyday-tools/ToolPage';
import AudioToText from '@/components/everyday-tools/AudioToText';

const slug='audio-to-text';
const description='Convert audio recordings to text in your browser. Transcribe supported MP3, WAV and other files, then edit, copy or download your transcript as TXT.';
export const metadata=toolMetadata(slug,'Audio to Text Converter - Transcribe Audio Online',description);

const faqs:[string,string][]=[
  ['Can I transcribe directly from my microphone?','No. Record the audio first, then select the saved recording. The converter does not provide live captions or microphone transcription.'],
  ['Is my recording uploaded?','No. Speech recognition runs in your browser with OpenAI’s Whisper model. The model files are downloaded from Editgoo the first time (about 77 MB, then cached by your browser), and your audio never leaves your device.'],
  ['How accurate is the transcript?','Clear speech with little background noise is usually transcribed well. Accuracy drops with music, several people talking at once, strong accents, poor microphones or specialist vocabulary, and names are often misspelled. Always read the transcript before relying on it.'],
  ['Which languages are supported?','Whisper recognises many languages. The list includes English, Urdu, Hindi, Arabic, Bengali, Spanish, French, German, Chinese, Japanese and more, and Detect automatically chooses the language from the first part of the recording. Accuracy is highest for widely spoken languages.'],
  ['How long can the recording be?','Up to 60 minutes. Transcription speed depends on your device: on a typical computer it takes a fraction of the recording’s length to a little longer than it. Text appears as each part is finished.'],
  ['Does it add punctuation and timestamps?','Whisper adds punctuation and capital letters automatically. Timestamps and speaker names are not included.'],
  ['Which files can I use?','MP3, WAV, M4A, AAC, OGG, Opus, FLAC and WebM audio, and the sound of MP4 videos, up to 300 MB, as long as your browser can decode the format.']
];

export default function Page(){
  return <ToolPage slug={slug} heading="Online Audio to Text Converter" description={description} applicationCategory="UtilitiesApplication"
    features={['Whisper speech recognition in the browser','25 languages with automatic detection','MP3, WAV, M4A, OGG, FLAC and MP4 sound','Live progress with text as it is recognised','Editable transcript, copy and TXT download','No upload']}
    faqs={faqs} related={['mp4-to-mp3','audio-cutter','word-counter']}
    article={<>
      <h2>Turn speech into text</h2>
      <p>Typing out a recording by hand takes several times its length. A speech-to-text tool listens for you: interviews, lectures, meetings, voice notes, podcasts and video narration become editable text you can search, quote, translate or summarise. Editgoo uses Whisper, a speech recognition model released by OpenAI under the MIT licence, which runs entirely in your browser.</p>
      <h2>How to transcribe audio</h2>
      <ol>
        <li>Select <strong>Choose audio</strong> and pick a recording.</li>
        <li>Choose the spoken language, or leave <strong>Detect automatically</strong>.</li>
        <li>Select <strong>Transcribe</strong>. The first time, the speech model downloads; later runs start straight away.</li>
        <li>Read and correct the transcript, then copy it or download it as a TXT file.</li>
      </ol>
      <h2>Tips for better transcripts</h2>
      <h3>Example: transcribe a recorded interview</h3>
      <p>Choose the recording and its spoken language. Once the transcript appears, replay any unclear passages and check names, numbers and specialist terms before sharing. To compare the draft and your corrected copy, use the <Link href="/text-difference-checker">Text Difference Checker</Link>.</p>
      <ul>
        <li>Choose the language instead of automatic detection when you know it.</li>
        <li>Recordings made close to the speaker, without music, give the best results.</li>
        <li>Cut long silences or the parts you do not need with the <Link href="/audio-cutter">Audio Cutter</Link> first.</li>
        <li>For a video, extract its sound with <Link href="/mp4-to-mp3">MP4 to MP3</Link>, or choose the MP4 directly.</li>
      </ul>
      <h2>How it works</h2>
      <p>The converter works from an existing file rather than a live microphone. The browser decodes the recording to mono audio and the recognition model processes it in segments. Review the editable text for mistakes and count the words with the <Link href="/word-counter">Word Counter</Link>.</p>
    </>}
    aside={<>
      <h2>At a glance</h2>
      <p>Whisper base, MIT licence.</p>
      <p>Up to 60 minutes per file.</p>
      <p>Audio is transcribed on your device.</p>
      <Link href="/audio-cutter">Trim the recording first →</Link>
    </>}>
    <AudioToText/>
  </ToolPage>;
}
