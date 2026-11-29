import Link from 'next/link';
import AdvancedToolShell from '@/components/AdvancedToolShell';
import {pageMetadata} from '@/lib/seo';
import PdfEditor from '@/components/PdfEditor';
import {usesWorkspace} from '@/lib/tool-workspace';

const path='/edit-pdf';
const description='Edit supported PDF text and images in your browser. Add highlights or shapes, rearrange pages and export your edited PDF.';
export const metadata=pageMetadata({title:'PDF Editor - Edit Text, Images and Pages Online',description,path});

const faqs=[
  ['Can I replace existing PDF text?','Yes, for supported text objects. New text uses the available standard fonts and Latin/ASCII characters. Embedded fonts, nested objects and complex layouts may limit what can be changed.'],
  ['Can I edit text on a scanned PDF?','You can add text, images and shapes over a scan. The words in the scanned image are not editable text, and this editor does not run OCR.'],
  ['Can I use this PDF editor to redact sensitive information?','Deleting a supported object removes that object from the exported page, but this is not a full redaction check. Metadata, annotations and other copies of the information may remain.'],
  ['Which PDFs can I open?','Choose a PDF up to 15 MB and 40 pages. Signed or encrypted PDFs are not supported. Keep your original before editing.'],
];

export default function Page(){
  const workspace=usesWorkspace('edit-pdf');
  return <AdvancedToolShell path={path} workspace={workspace} title="PDF Editor" description={description} faqs={faqs}
    guide={<>
      <h2>How to edit a PDF online</h2>
      <ol>
        <li>Select your PDF and open the page you want to change.</li>
        <li>Select a supported text or image object, or add new text, an image, a highlight or a shape.</li>
        <li>Review the page preview and order, then select Export edited PDF and download a copy.</li>
      </ol>
      <p>For a worked example and a searchable-text check, see <Link href="/guides/how-to-edit-text-in-a-pdf">how to edit text in a PDF online</Link>.</p>
      <h2>When to edit the PDF or convert it to Word</h2>
      <p>Use the PDF editor for changes on the original pages. If you need to rewrite several paragraphs, use the <Link href="/tools/pdf-to-word">PDF to Word converter</Link> to extract editable text into a DOCX. If the file is a scan, learn how to <Link href="/guides/scanned-pdf-vs-searchable-pdf">tell an image-only PDF from a searchable one</Link>.</p>
    </>}>
    <PdfEditor layout={workspace?'workspace':'classic'}/>
  </AdvancedToolShell>;
}
