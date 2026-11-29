import Link from 'next/link';
import AdvancedToolShell from '@/components/AdvancedToolShell';
import {pageMetadata} from '@/lib/seo';
import BackgroundRemover from '@/components/BackgroundRemover';
import {usesWorkspace} from '@/lib/tool-workspace';

const path='/remove-background';
const description='Remove image backgrounds from product photos and portraits. Refine the edges with erase and restore brushes, then export a transparent PNG.';
export const metadata=pageMetadata({title:'AI Background Remover - Export a Transparent PNG',description,path});

const faqs=[
  ['Which images can I use?','Choose a JPG, PNG or WebP image up to 15 MB. Photos with a clear subject and contrasting background are easier to separate. Check fine edges on hair, glass or overlapping objects.'],
  ['Where is my image processed?','If the server engine is enabled, the image is sent to Editgoo for processing in memory and is not stored by that engine. Otherwise background removal runs in your browser. Portrait mode runs on your device.'],
  ['Will removing the background change the image size?','The editor may downscale very large images when opening them. Cropping and resizing also change the dimensions. Check the current width and height in the preview before export.'],
  ['How do I keep the background transparent?','Choose Transparent and export PNG. JPG does not support transparency, so a JPG export fills an empty background with white.'],
];

export default function Page(){
  const workspace=usesWorkspace('remove-background');
  return <AdvancedToolShell path={path} workspace={workspace} title="AI Background Remover" description={description} faqs={faqs}
    guide={<>
      <h2>How to remove an image background</h2>
      <ol>
        <li>Choose a photo and select Remove background.</li>
        <li>Zoom in on the cutout. Use Erase for leftover background and Restore to bring back part of the subject.</li>
        <li>Choose Transparent, export PNG and download the result.</li>
      </ol>
      <h2>Check the cutout before you export</h2>
      <p>Inspect the edges against both light and dark backgrounds to catch leftover halos. Follow the <Link href="/guides/how-to-remove-an-image-background">guide to refining background edges</Link> for difficult details. If you need different pixel dimensions for a listing or layout, use <Link href="/tools/resize-image">Resize Image</Link>.</p>
    </>}>
    <BackgroundRemover layout={workspace?'workspace':'classic'}/>
  </AdvancedToolShell>;
}
