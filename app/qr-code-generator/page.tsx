import Link from 'next/link';
import ToolPage,{toolMetadata} from '@/components/everyday-tools/ToolPage';
import QrCodeGenerator from '@/components/everyday-tools/QrCodeGenerator';

const slug='qr-code-generator';
const description='Create a free QR code for a website link, Wi-Fi network or contact card. Customize the design, check that it scans and download PNG, SVG or JPG.';
export const metadata=toolMetadata(slug,'Free QR Code Generator for Links, Wi-Fi & Contacts',description);

const faqs:[string,string][]=[
  ['Do these QR codes expire?','No. These are static QR codes: your content is stored in the code itself, not on a server, so the code keeps working for as long as the content does. A link code can stop being useful if the destination moves, requires access or no longer responds.'],
  ['Can I change a QR code after printing it?','A static code cannot be edited. If the destination URL changes, create and print a new code unless the original URL still forwards visitors to the right place.'],
  ['Are scans tracked?','No. Editgoo does not put a redirect or tracking link inside your code. Scanning opens your content directly, and Editgoo never learns that the code was scanned.'],
  ['Why did the error correction change to High when I added a logo?','A logo covers part of the code. Error correction stores extra data so a scanner can rebuild the hidden part: High (H) adds more redundancy than Medium. The scan check confirms whether the generated image decodes correctly with your logo.'],
  ['What does the scan check do?','After drawing your code, the tool reads the image back with an independent QR decoder and compares the result with your content, byte for byte. If the code does not scan or the content differs, downloads are turned off and the tool suggests what to change.'],
  ['How do Wi-Fi QR codes work?','They use the standard WIFI: format that the camera apps on current iPhones and Android phones recognise. Scanning offers to join the network without typing the password. The password is stored in the code, so anyone who can scan it can read it.'],
  ['Which size and format should I choose?','Use 512 or 1024 px for print and large screens, or download the SVG, which scales to any size without blurring. PNG is best for websites and documents, and JPG is there for services that do not accept PNG. A larger size makes the code sharper but does not change its content.'],
  ['Is my content uploaded?','No. The code is created in your browser, and your content and logo never leave your device.']
];

export default function Page(){
  return <ToolPage slug={slug} description={description} applicationCategory="UtilitiesApplication"
    features={['URL, text, phone, email, Wi-Fi, vCard, SMS, WhatsApp and location QR codes','Custom foreground and background colours','128, 256, 512 and 1024 px sizes','Optional centre logo','Adjustable margin and error correction','Automatic scan check before download','PNG, SVG and JPG downloads']}
    faqs={faqs} related={['password-generator','crop-image','word-counter']}
    article={<>
      <h2>What can a QR code contain?</h2>
      <ul>
        <li><strong>URL</strong>: opens a web page. Addresses without http:// or https:// get https:// added.</li>
        <li><strong>Text</strong>: shows a short note, code or message on the screen.</li>
        <li><strong>Phone</strong>: offers to call the number. Include the country code.</li>
        <li><strong>Email</strong>: opens a new email with the address, and optionally a subject and message, filled in.</li>
        <li><strong>Wi-Fi</strong>: offers to join a network with its name, password and security type.</li>
        <li><strong>vCard</strong>: offers to save a contact with name, phone, email, company, website and address.</li>
        <li><strong>SMS</strong>: opens a text message to a number, with an optional message.</li>
        <li><strong>WhatsApp</strong>: opens a WhatsApp chat with a number through a wa.me link, with an optional message.</li>
        <li><strong>Location</strong>: opens a map at a latitude and longitude, as a Google Maps link or a geo: location.</li>
      </ul>
      <h2>How to turn a link into a QR code</h2>
      <ol>
        <li>Choose URL and paste the full page address. For Wi-Fi, a contact card or another type, choose the matching mode and fill in its fields.</li>
        <li>Pick colours, a size, the margin and the error correction level, and add a logo if you like.</li>
        <li>Wait for the green “Checked” message, which confirms the code scans and contains exactly your content.</li>
        <li>Download the code as PNG, SVG or JPG.</li>
        <li>Before printing many copies, test the code with the camera of one or two phones.</li>
      </ol>
      <p>Printing a flyer? Read the <Link href="/guides/how-to-create-a-qr-code-for-a-link">guide to QR codes for website links</Link> for a destination and print checklist.</p>
      <h2>Choose a QR code format for print or screens</h2>
      <p>Use SVG when a print layout needs to scale the code, or PNG for most digital documents. The <Link href="/guides/image-formats-jpg-png-webp-explained">image format guide</Link> explains why PNG preserves sharp edges better than JPEG in graphics.</p>
      <h2>Design tips for codes that scan</h2>
      <ul>
        <li>Keep a dark code on a light background with strong contrast. Very light colours are refused because they do not scan reliably.</li>
        <li>Leave a quiet zone (empty margin) around the code, ideally 4 modules wide.</li>
        <li>Use High error correction when you add a logo, and prefer a simple, square logo.</li>
        <li>Print the code at least about 2 cm (0.8 in) wide, and larger if people will scan it from a distance.</li>
        <li>Shorter content makes a simpler code with bigger modules, which is easier to scan.</li>
      </ul>
      <h2>Static codes and privacy</h2>
      <p>Static QR codes contain the content itself. They need no account, they never expire and nobody can switch off or redirect your code later. The trade-off is that you cannot edit a static code after printing it: to change the content, create a new code. Because everything runs in your browser, the information you encode, including Wi-Fi passwords and contact details, is not sent to Editgoo. If you need a strong Wi-Fi password first, use the <Link href="/password-generator">password generator</Link>.</p>
    </>}
    aside={<>
      <h2>At a glance</h2>
      <p>Nine content types, from links to Wi-Fi and contact cards.</p>
      <p>Each code is scan-checked before download.</p>
      <p>SVG downloads scale to any size for print.</p>
      <p>Static codes: no expiry and no tracking.</p>
      <Link href="/crop-image">Crop a logo before adding it →</Link>
    </>}>
    <QrCodeGenerator/>
  </ToolPage>;
}
