import type {ToolContent} from './types';

const content:ToolContent={
  title:'QR Code Scanner - Read QR Codes from Images or Camera',
  metaDescription:'Scan a QR code from a photo, screenshot or your camera and see the link, Wi-Fi password, contact or text inside. Free, private and links never open by themselves.',
  h1:'QR Code Scanner',
  applicationCategory:'UtilitiesApplication',
  features:['Scan QR codes in JPG, PNG, WebP, GIF and BMP images','Paste a screenshot with Ctrl+V','Live camera scanning with camera switching','Recognises links, Wi-Fi, vCard and MECARD contacts, email, phone, SMS and map locations','Links open only after you confirm the address','Copy or download decoded text without saving scan history','Shows supported merchant payment fields when the checksum matches'],
  intro:[
    'A QR code can hold a web link, Wi-Fi login, contact card or plain text. Phones read them through the camera app, but sometimes the code is in a screenshot, an email attachment or a PDF on your computer, where there is no camera to point.',
    'This scanner reads QR codes from images you upload or paste, or live through your device camera. The image is decoded in your browser using native QR detection when supported and an open-source jsQR fallback, and the camera video never leaves your device.'
  ],
  howToHeading:'How to scan a QR code from an image',
  steps:[
    'Select Upload Image, then choose an image, drop it onto the upload area or paste a screenshot.',
    'Wait a moment while the scanner looks for the code. It tries several sizes and both dark-on-light and light-on-dark codes.',
    'Read the result: the type of content (link, Wi-Fi, contact and so on) and any fields the scanner can reliably interpret.',
    'Copy the text, show and copy a Wi-Fi password, or select Open link and check the address before opening it in a new tab.',
    'To use the camera instead, select Start camera, allow camera access and hold the code inside the frame. The camera stops as soon as a code is found.'
  ],
  sections:[
    {heading:'Scan safely',paragraphs:['A QR code is just text, so anyone can print one that points to a fake login page. The scanner never opens links by itself. Before you open one, check that the domain shown is the site you expect, and be careful with codes on stickers placed over posters, parking meters or menus.']},
    {heading:'If the code is not found',list:[
      'Crop the image closer to the code, or take a sharper photo in good light.',
      'Make sure the whole code is visible, including the three corner squares and a light border around it.',
      'Very small codes in large screenshots scan better after zooming in and taking a new screenshot.',
      'Damaged, heavily stylised or curved codes may not decode. Try the camera at a slight distance.'
    ]},
    {heading:'Make your own codes',paragraphs:['To create a code for a link, Wi-Fi network or contact card, use the [QR Code Generator](/qr-code-generator). For product labels with numbers, try the [Barcode Generator](/barcode-generator).']}
  ],
  faqs:[
    ['Is my image or camera video uploaded?','No. Images are decoded in your browser and the camera feed is processed frame by frame on your device. Nothing is sent to Editgoo, and the scanner does not keep a scan history.'],
    ['Why does the browser ask for camera permission?','Browsers only let a page use the camera after you allow it. The camera starts only when you select Start camera, and it stops when a code is found, when you select Stop camera or when you leave the page. You can scan images without giving camera access.'],
    ['The camera does not start. What can I do?','Check that no other app or tab is using the camera, and that the camera is allowed for this site in your browser settings. Camera scanning needs a secure https connection. You can always upload a photo or screenshot instead.'],
    ['Can it read barcodes such as EAN or UPC?','No. This tool reads QR codes only. One-dimensional barcodes use a different format.'],
    ['How do I connect to a Wi-Fi network from a QR code?','The scanner shows the network name, security type and password. On a computer, select the network in your Wi-Fi settings and paste the password. Phones can usually join directly when you scan the code with the camera app.'],
    ['Why does a link show a warning?','The scanner warns about links that use unencrypted http://, that hide a user name before the address, or that use internationalised domains which can imitate well-known sites. Check the address carefully before opening it.']
  ],
  related:['qr-code-generator','barcode-generator','crop-image'],
  aside:['Upload, paste or use your camera.','Links open only after you check the address.','Wi-Fi passwords stay hidden until you show them.','[Create a QR code](/qr-code-generator) →']
};
export default content;
