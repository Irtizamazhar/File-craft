import type {ToolContent} from './types';

const content:ToolContent={
  title:'Binary to Text Converter - Decode and Encode Binary',
  metaDescription:'Convert binary code to readable text and text to binary online. Supports UTF-8 accents and emoji, flags invalid digits and shows each byte in hex and decimal.',
  h1:'Binary to Text Converter',
  applicationCategory:'DeveloperApplication',
  features:['Binary to text and text to binary','UTF-8 encoding for accents, symbols and emoji','Accepts spaced, comma-separated or continuous binary','Errors that name the invalid digit and its position','Byte table in binary, hexadecimal and decimal','Copy or download the result as a text file'],
  intro:[
    'Computers store every character as numbers, and binary writes those numbers with only two digits: 0 and 1. Eight binary digits (bits) make one byte. This converter turns binary back into readable text, or turns any text into binary, as you type.',
    'Text is encoded as UTF-8, the encoding used by almost every web page. Plain English letters take one byte each, while accented letters such as é take two bytes and most emoji take four, so the converter handles them correctly instead of showing garbled characters.'
  ],
  howToHeading:'How to convert binary to text',
  steps:[
    'Choose Binary → Text to decode, or Text → Binary to encode.',
    'Paste or type your input. Binary can be split into bytes with spaces, commas or new lines, or written as one continuous string.',
    'Read the result in the right-hand box. It updates as you type, and any problem is explained in red.',
    'For text to binary, pick a separator, or switch the output to hexadecimal or decimal.',
    'Select Copy result or Download .txt. Use Swap to send the result back the other way.'
  ],
  sections:[
    {heading:'How the conversion works',list:[
      'Each group of 8 bits is one byte. For example, 01001000 is 72 in decimal, which is the letter “H”.',
      'When bytes are separated, shorter groups such as 1001000 (7-bit ASCII) are padded with leading zeros.',
      'A continuous string must have a length that is a multiple of 8, otherwise the last byte would be incomplete.',
      'Bytes that do not form valid UTF-8, such as a lone 11000011, are reported rather than replaced with question marks.'
    ]},
    {heading:'Related encodings',paragraphs:['Binary is one way of writing bytes. For sending binary data inside text, such as email attachments or data URIs, the [Base64 Encoder & Decoder](/base64-encoder-decoder) is more compact. For a code you can hear or flash with a light, try the [Morse Code Translator](/morse-code-translator).']}
  ],
  faqs:[
    ['Why do some characters turn into 16 or 32 bits?','UTF-8 uses one byte for basic Latin letters, digits and punctuation, two bytes for most accented and Greek or Cyrillic letters, three bytes for most Chinese, Japanese and Korean characters, and four bytes for emoji. Each byte is 8 bits, so “é” becomes two groups and “😀” becomes four.'],
    ['What does “not valid UTF-8” mean?','The bytes do not form a complete UTF-8 character. Usually a multi-byte character was cut short or one byte was mistyped. Check the last few groups, or the groups around characters such as accented letters.'],
    ['Can I convert binary that has no spaces?','Yes. Paste it as one string and it is split into 8-bit bytes from the left. The total number of digits must be a multiple of 8.'],
    ['Does it support 7-bit ASCII?','Yes, when the bytes are separated by spaces, commas or new lines. Each group of fewer than 8 bits is padded with leading zeros, so 1001000 is read as 01001000.'],
    ['Is there a size limit?','The input box accepts up to 100,000 characters, which is about 12,000 bytes of spaced binary. Split larger data into parts.'],
    ['Is my text sent anywhere?','No. The conversion runs in your browser. Nothing you type is uploaded to Editgoo or stored.']
  ],
  related:['base64-encoder-decoder','morse-code-translator','word-counter'],
  aside:['8 bits make one byte; UTF-8 uses 1 to 4 bytes per character.','Spaces, commas and new lines between bytes are all accepted.','Invalid digits are reported with their position.','[Encode text as Base64](/base64-encoder-decoder) →']
};
export default content;
