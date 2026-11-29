import Link from 'next/link';
import ToolPage,{toolMetadata} from '@/components/everyday-tools/ToolPage';
import GifMaker from '@/components/everyday-tools/GifMaker';

const slug='gif-maker';
const description='Make an animated GIF from JPG, PNG or WebP pictures, or from frames of a video. Set the order, frame time, looping and size, then download your GIF.';
export const metadata=toolMetadata(slug,'GIF Maker - Create Animated GIFs from Images Free',description);

const faqs:[string,string][]=[
  ['How many pictures can I use?','Up to 150 frames, from JPG, PNG, WebP or GIF images (the first frame of an animated GIF is used). You can also add frames from a video clip.'],
  ['How do I change the order?','Use the up and down arrows next to each frame. The GIF plays the frames from top to bottom.'],
  ['What size will the GIF be?','The width you choose, from 240 to 800 px, with the shape of the first frame. Other frames are fitted inside that shape with a background colour, or cropped to fill it if you choose Fill and crop.'],
  ['How do I make the animation faster or slower?','Change the time per frame. 0.1 seconds per frame gives smooth motion; 1 to 2 seconds per frame suits a slideshow of photos.'],
  ['Can the GIF play only once?','Yes. Choose Play once, Play 3 times or Play 5 times under Looping. Some apps always loop GIFs regardless of this setting.'],
  ['Are my pictures uploaded?','No. The GIF is created in your browser and your pictures stay on your device.']
];

export default function Page(){
  return <ToolPage slug={slug} description={description} applicationCategory="MultimediaApplication"
    features={['JPG, PNG, WebP and GIF pictures as frames','Frames from a video clip','Reorder and remove frames','Time per frame from 0.05 to 3 seconds','Loop forever, once or a set number of times','Size, fit, background and quality options']}
    faqs={faqs} related={['video-to-gif','crop-image','webp-to-png']}
    article={<>
      <h2>Create your own animated GIF</h2>
      <p>A GIF maker joins several pictures into one animated image that plays by itself. Use it for a before-and-after, a step-by-step how-to from screenshots, a short slideshow of photos, a simple logo animation or a looping sticker for chats.</p>
      <h2>How to make a GIF</h2>
      <ol>
        <li>Select <strong>Choose pictures</strong>, drag images onto the box or paste a screenshot. To use part of a video, select <strong>Add frames from a video</strong>.</li>
        <li>Put the frames in order with the arrow buttons and remove any you do not need.</li>
        <li>Set the time per frame, looping, width, fit and quality.</li>
        <li>Select <strong>Create GIF</strong>, watch the preview and download the file.</li>
      </ol>
      <h2>Tips for good-looking GIFs</h2>
      <ul>
        <li>Use pictures with the same shape, or crop them first with <Link href="/crop-image">Crop Image</Link>.</li>
        <li>Choose Fit whole picture to keep every image complete, or Fill and crop for a full frame without borders.</li>
        <li>Fewer colours and a smaller width make lighter files for sharing.</li>
      </ul>
      <h2>From video to GIF</h2>
      <p>If your animation comes from a single video, <Link href="/video-to-gif">Video to GIF</Link> is quicker: pick a start and end and it takes every frame for you.</p>
    </>}
    aside={<>
      <h2>At a glance</h2>
      <p>Up to 150 frames.</p>
      <p>Pictures or video frames.</p>
      <p>Made on your device.</p>
      <Link href="/video-to-gif">Convert a video clip →</Link>
    </>}>
    <GifMaker/>
  </ToolPage>;
}
