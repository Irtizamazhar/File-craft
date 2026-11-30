import type {ToolContent} from './types';

const content:ToolContent={
  title:'Base64 Encoder & Decoder - Text, Files and Data URIs',
  metaDescription:'Encode text or files to Base64 and decode Base64 or data URIs back to text or a downloadable file. UTF-8, URL-safe Base64 and file type detection, in your browser.',
  h1:'Base64 Encoder & Decoder',
  applicationCategory:'DeveloperApplication',
  features:['Text to Base64 and Base64 to text with UTF-8','URL-safe alphabet, optional padding and 76-character lines','Files up to 10 MB to Base64 or a data URI','Base64 or data URI back to a downloadable file','File type detection from the decoded bytes','Clear errors for invalid characters, padding and length'],
  intro:[
    'Base64 writes any data, including images, PDFs and other binary files, using only 64 safe characters: A–Z, a–z, 0–9, + and /. It is used to put binary data inside text formats such as JSON, email, HTML and CSS, for example as a data: URI.',
    'This tool encodes and decodes text using UTF-8, so accents and emoji survive the round trip, and it converts whole files to Base64 and back. Everything happens in your browser: files are not uploaded.'
  ],
  howToHeading:'How to encode or decode Base64',
  steps:[
    'Choose Text to convert words, or File to convert a file.',
    'In Text mode, choose Encode text or Decode Base64, then type or paste your input. The result updates as you type.',
    'To encode, choose the URL-safe alphabet, padding and line wrapping your system expects.',
    'In File mode, choose a file to get its Base64 or data URI, or paste Base64 under Base64 to file and select Decode to file.',
    'Copy the result or download it. Decoded files are saved with the extension of the detected file type.'
  ],
  sections:[
    {heading:'Standard and URL-safe Base64',list:[
      'Standard Base64 (RFC 4648) uses + and / and pads the end with = so the length is a multiple of 4.',
      'URL-safe Base64 uses - and _ instead, so it can be used in web addresses and file names. JSON Web Tokens use it without padding.',
      'MIME email wraps Base64 into lines of 76 characters. The decoder ignores spaces and line breaks, so wrapped input works too.'
    ]},
    {heading:'Safety when decoding files',paragraphs:['Decoded data is identified from its first bytes (its “magic number”) rather than trusted blindly. Only images whose bytes match their format are previewed, and HTML or SVG content is never displayed on the page; it can only be downloaded. Open downloaded files only if you trust where the Base64 came from.']},
    {heading:'Base64 is not encryption',paragraphs:['Anyone can decode Base64, so it does not protect secrets. To create a secret, use the [Password Generator](/password-generator). Base64 also makes data about a third larger: every 3 bytes become 4 characters.']}
  ],
  faqs:[
    ['Why is my decoded text full of strange characters?','The data was probably not text, or it used an encoding other than UTF-8. If the decoder says the data is not UTF-8 text, switch to File mode and decode it to a file to see what it is.'],
    ['What does “padding” mean?','Base64 turns every 3 bytes into 4 characters. When the input is not a multiple of 3 bytes, one or two = signs are added so the length is a multiple of 4. Many systems accept Base64 without padding, and this decoder adds it back automatically.'],
    ['What is a data URI?','A data URI puts a file directly inside a web address, in the form data:image/png;base64,…. It is used to embed small images in HTML or CSS. Tick “Output as a data URI” when encoding a file, or paste a data URI to decode it.'],
    ['How large can files be?','You can encode files up to 10 MB. The Base64 is about 33% larger than the file. Very large Base64 is shown in part on screen, but Copy and Download always include all of it.'],
    ['Why is a decoded file not previewed?','Previews are only shown for PNG, JPEG, GIF, WebP, BMP and ICO images whose bytes match the format. Other files, including SVG and HTML, can be downloaded but are not displayed, which keeps the page safe from embedded scripts.'],
    ['Is my data uploaded?','No. Encoding and decoding run in your browser. Nothing you paste or choose is sent to Editgoo.']
  ],
  related:['binary-to-text','qr-code-generator','password-generator'],
  aside:['Text is encoded as UTF-8.','Accepts standard Base64, URL-safe Base64 and data URIs.','Files up to 10 MB, processed on your device.','[Convert binary to text](/binary-to-text) →']
};
export default content;
