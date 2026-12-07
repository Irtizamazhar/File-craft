import Link from 'next/link';
import ToolPage,{toolMetadata} from '@/components/everyday-tools/ToolPage';
import SignPdf from '@/components/everyday-tools/SignPdf';

const slug='sign-pdf';
const description='Sign a PDF online for free. Draw, type or upload a signature, position it on the page, then download the signed PDF from Editgoo.';
export const metadata=toolMetadata(slug,'Free PDF Signer - Sign PDF Online',description);

const faqs:[string,string][]=[
  ['How do I add a signature to more than one page?','Use the page controls to go to the next page you need to sign. Select Add signature to page again, then position that copy before downloading.'],
  ['Can I use a photo of my handwritten signature?','Yes. Upload a PNG, JPG or WebP image. You can choose to make its white background transparent. Check the preview so faint ink remains visible.'],
  ['Does the PDF signer upload my file?','The signing tool opens your PDF, builds the signature and saves the result in your browser. It does not send the PDF or signature image to a server for processing.'],
  ['Can I sign a protected or digitally signed PDF?','This tool does not edit password-protected PDFs or PDFs that already contain a digital signature. Use a document and signing workflow permitted by the sender.'],
  ['Will the recipient accept my signature?','Check the recipient’s instructions before signing. This tool adds a visible signature image. It does not verify identity, use a signing certificate or determine legal validity.']
];

export default function Page(){
  return <ToolPage slug={slug} heading="Sign PDF Online for Free" description={description} applicationCategory="BusinessApplication"
    features={['Draw, type or upload a visual signature','Position and resize signatures on PDF pages','Place signatures on multiple pages','Download a signed copy','Processes the PDF in your browser']}
    faqs={faqs} related={['fill-pdf-form','edit-pdf','merge-pdf']}
    article={<>
      <h2>Add your signature to a PDF without printing</h2>
      <p>Use Editgoo’s free PDF signer when you need to place a visible signature on a form, approval or other document. Create the signature, place it on the correct page and download a copy to review before sending. The original file on your device stays unchanged.</p>
      <h2>How to sign a PDF online</h2>
      <ol>
        <li>Select <strong>Choose PDF</strong> and open a document up to 100 MB and 300 pages.</li>
        <li>Open the page you want to sign. Choose <strong>Draw</strong>, <strong>Type</strong> or <strong>Upload</strong> and create your signature.</li>
        <li>Select <strong>Add signature to page</strong>. Drag the signature over the signature line and use the corner handle to resize it. Add a copy on another page if needed.</li>
        <li>Select <strong>Download signed PDF</strong>. Open the downloaded copy and check every signed page before sharing.</li>
      </ol>
      <h2>Choose a signing method</h2>
      <h3>Draw with a mouse, finger or stylus</h3>
      <p>On desktop, draw in the signature box with your mouse. On a phone or tablet, use a finger or stylus. On the page preview, drag the signature and its resize handle to align it with the form.</p>
      <h3>Type your name or upload an image</h3>
      <p>Choose one of the handwriting styles for a typed signature, or upload a PNG, JPG or WebP scan or photo. If a white rectangle covers the form behind the ink, try the transparent-background option and check the result.</p>
      <h2>Visual electronic signatures and certificate-based digital signatures</h2>
      <p>Editgoo adds a visual electronic signature as an image on the page. Certificate-based digital signing uses cryptography so a recipient can verify the certificate and detect later alterations. Check whether the recipient requires that workflow or identity verification before sharing your copy.</p>
      <p>Prepare the document first with <Link href="/tools/fill-pdf-form">Fill PDF Form</Link> for supported text fields or <Link href="/edit-pdf">Edit PDF</Link> for text changes. If you need to sign only selected pages, use <Link href="/tools/extract-pdf-pages">Extract PDF Pages</Link> and sign the resulting file.</p>
    </>}
    aside={<>
      <h2>At a glance</h2>
      <p>Draw, type or upload a visual signature.</p>
      <p>PDFs up to 100 MB and 300 pages.</p>
      <p>Download a signed copy from your browser.</p>
    </>}>
    <SignPdf/>
  </ToolPage>;
}
