import Link from 'next/link';
import ToolPage,{toolMetadata} from '@/components/everyday-tools/ToolPage';
import InvoiceGenerator from '@/components/everyday-tools/InvoiceGenerator';

const slug='invoice-generator';
const description='Create invoices online for free. Add business and client details, enter line items and review calculated totals, then download a PDF or print the invoice.';
export const metadata=toolMetadata(slug,'Free Invoice Generator - Create Invoices Online',description);

const faqs:[string,string][]=[
  ['Is the invoice generator free?','Yes. Create, download and print an invoice without an account. Editgoo does not add a watermark.'],
  ['Does the invoice maker collect payments?','No. Include your payment instructions on the invoice and send the PDF to the client. The tool does not accept or track payments.'],
  ['Is my invoice data saved or sent anywhere?','No. Everything you type stays in this browser tab and the PDF is created on your device. Nothing is stored, so download your invoice before closing the page.'],
  ['How are tax and discounts calculated?','The subtotal is the sum of all line totals (quantity × unit price). A discount, as a percentage or a fixed amount, is taken off the subtotal, tax is calculated on the discounted amount, and shipping is added at the end. All amounts are rounded to the currency’s smallest unit.'],
  ['Which currencies can I use?','16 currencies, including US dollars, euros, pounds, rupees, dirhams, riyals and yen. In the PDF, symbols that the standard font cannot show (such as ₹ or ₦) are written with the currency code instead.'],
  ['Can I add my logo?','Yes. Add a PNG, JPG or WebP logo; it appears in the top corner of the invoice and in the PDF.'],
  ['Why can’t I use some characters in the PDF?','The PDF uses the standard Helvetica font, which covers English and Western European letters. Text in other scripts shows in the preview and the printout, but the PDF download asks you to replace those characters.']
];

export default function Page(){
  return <ToolPage slug={slug} heading="Free Online Invoice Generator" description={description} applicationCategory="BusinessApplication"
    features={['Business and client details with logo','Line items with automatic totals','Tax, percentage or fixed discount and shipping','16 currencies','Classic, Modern and Minimal templates','Live preview, PDF download and printing']}
    faqs={faqs} related={['sign-pdf','percentage-calculator','merge-pdf']}
    article={<>
      <h2>Make a professional invoice for free</h2>
      <p>A clear invoice helps you get paid on time. It tells your client who is billing them, for what, how much is due, and when and how to pay. This invoice generator lays everything out for you, calculates every total, and produces a clean PDF you can email or print, without spreadsheets, sign-ups or watermarks.</p>
      <h2>How to create an invoice</h2>
      <ol>
        <li>Enter your business name, address and contact details, and add your logo if you have one.</li>
        <li>Enter your client’s details under <strong>Bill to</strong>.</li>
        <li>Check the invoice number, dates and currency.</li>
        <li>Add a line for each product or service with its quantity and unit price.</li>
        <li>Add any discount, tax rate and shipping, plus payment instructions and notes.</li>
        <li>Pick a template and accent colour, then select <strong>Download PDF</strong> or <strong>Print</strong>.</li>
      </ol>
      <h2>What to include on an invoice</h2>
      <h3>Example: a freelance design invoice</h3>
      <p>Fictional example: Cedar Studio bills Juniper Books for two design revisions at $75 each. The subtotal is $150. With a 10% discount and no tax or shipping in this example, the amount due is $135. Add an invoice number, due date and payment instructions before downloading the PDF.</p>
      <ul>
        <li>A unique invoice number, so each invoice can be identified and tracked.</li>
        <li>The invoice date and a due date, for example 14 or 30 days later.</li>
        <li>A clear description, quantity and price for each item.</li>
        <li>Tax details where they apply, such as a VAT or GST number and rate.</li>
        <li>How to pay: bank details, a payment link or accepted methods.</li>
      </ul>
      <p>Tax rules differ between countries, so check which details your invoices must show where you work.</p>
      <p>To keep supporting documents together, combine the invoice and a PDF delivery note with <Link href="/tools/merge-pdf">Merge PDF</Link>.</p>
      <h2>Templates and printing</h2>
      <p>Classic uses a coloured table header, Modern a full-width colour band, and Minimal plain black lines. The preview updates as you type and matches the printout. If a client needs a signed copy, sign the downloaded PDF with <Link href="/sign-pdf">Sign PDF</Link>; to check a percentage, use the <Link href="/percentage-calculator">Percentage Calculator</Link>.</p>
    </>}
    aside={<>
      <h2>At a glance</h2>
      <p>Totals, tax and discounts are calculated for you.</p>
      <p>PDF download and printing.</p>
      <p>Nothing is stored or uploaded.</p>
      <Link href="/sign-pdf">Sign a PDF →</Link>
    </>}>
    <InvoiceGenerator/>
  </ToolPage>;
}
