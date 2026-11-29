import Link from 'next/link';
import ToolPage,{toolMetadata} from '@/components/everyday-tools/ToolPage';
import SignPdf from '@/components/everyday-tools/SignPdf';

const slug='sign-pdf';
const description='Sign a PDF online: draw, type or upload your signature, drag it onto any page, resize it and download the signed PDF. Your document is never uploaded.';
export const metadata=toolMetadata(slug,'Sign PDF Online - Add Your Signature to a PDF Free',description);

const faqs:[string,string][]=[
  ['Is this a legally binding signature?','This tool adds an image of your signature to the PDF, like signing a printed page. Many everyday documents accept this, but some contracts and official forms require a certified digital signature or identity verification, which this tool does not provide. Check what the recipient requires.'],
  ['Is my PDF uploaded?','No. The PDF is opened, signed and saved in your browser. Your document and signature never leave your device.'],
  ['Can I sign several pages?','Yes. Go to another page and select your signature again to place it there. You can place as many signatures, initials or copies as you need before downloading.'],
  ['How do I move or resize the signature?','Drag it to move it, and drag the square handle at its corner to resize it. With the signature selected, the arrow keys move it, plus and minus change its size, and Delete removes it.'],
  ['Will the rest of my PDF change?','No. The original pages, text and images stay as they are; the signature is added on top. Password-protected PDFs and PDFs that already contain a digital signature are not edited, because signing them would invalidate or require removing that protection.'],
  ['Can I use a photo of my handwritten signature?','Yes. Choose Upload and pick a photo or scan. Keep “Make the white background transparent” on so only the ink is placed on the page.']
];

export default function Page(){
  return <ToolPage slug={slug} description={description} applicationCategory="BusinessApplication"
    features={['Draw, type or upload a signature','Place signatures on any page','Drag to move and resize, with keyboard controls','Multiple signatures and pages','Keeps the original PDF content','Runs in the browser with no upload']}
    faqs={faqs} related={['fill-pdf-form','edit-pdf','merge-pdf']}
    article={<>
      <h2>Sign a PDF without printing it</h2>
      <p>Printing a document just to sign it and scan it back wastes time and paper. With Sign PDF you create your signature once, by drawing it, typing your name in a handwriting font or uploading a photo, and place it exactly where it belongs on the page. The signed PDF downloads immediately, ready to email or upload.</p>
      <h2>How to sign a PDF</h2>
      <ol>
        <li>Select <strong>Choose PDF</strong> and pick your document.</li>
        <li>Create your signature under <strong>Draw</strong>, <strong>Type</strong> or <strong>Upload</strong>.</li>
        <li>Select <strong>Add signature to page</strong>. It appears on the page you are viewing.</li>
        <li>Drag the signature into place and resize it with the corner handle. Repeat on other pages if needed.</li>
        <li>Select <strong>Download signed PDF</strong>.</li>
      </ol>
      <h2>Three ways to create your signature</h2>
      <ul>
        <li><strong>Draw</strong> with a mouse, a finger on a touch screen or a stylus. Choose black or blue ink and the pen thickness.</li>
        <li><strong>Type</strong> your name and pick one of two handwriting styles.</li>
        <li><strong>Upload</strong> a photo or scan of your handwritten signature; the white background can be made transparent.</li>
      </ul>
      <h2>Electronic and digital signatures</h2>
      <p>An image of a signature is often called an electronic signature, and it is widely used for everyday agreements, forms and approvals. A certified digital signature is different: it uses a certificate to prove who signed and that nothing changed afterwards. Editgoo does not create certified digital signatures or verify identity. To fill in form fields before signing, use <Link href="/tools/fill-pdf-form">Fill PDF Form</Link>; to edit text or add other content, use <Link href="/edit-pdf">Edit PDF</Link>.</p>
    </>}
    aside={<>
      <h2>At a glance</h2>
      <p>Draw, type or upload your signature.</p>
      <p>PDFs up to 100 MB and 300 pages.</p>
      <p>Signed on your device.</p>
      <Link href="/tools/fill-pdf-form">Fill in a PDF form →</Link>
    </>}>
    <SignPdf/>
  </ToolPage>;
}
