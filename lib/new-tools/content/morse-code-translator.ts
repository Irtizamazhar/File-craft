import type {ToolContent} from './types';

const content:ToolContent={
  title:'Morse Code Translator - Text to Morse with Sound',
  metaDescription:'Translate text to Morse code and Morse code to text, then play it as sound with a flashing light or download a WAV file. Adjustable speed and Farnsworth spacing.',
  h1:'Morse Code Translator',
  applicationCategory:'UtilitiesApplication',
  features:['Text to Morse and Morse to text with automatic detection','International (ITU) letters, numbers and punctuation','Sound playback with adjustable speed and tone','Farnsworth spacing for learners','Visual signal light synced with the sound','WAV audio download and a full Morse chart'],
  intro:[
    'Morse code writes letters as short and long signals, called dots and dashes (or dits and dahs). It was designed for the telegraph and is still used by radio amateurs, in aviation and navigation beacons, and as a simple way to signal with sound or light.',
    'Type text to get Morse code, or paste Morse code to read it as text. The translator detects which one you entered, and you can play the result as tones, watch it as a flashing light or save it as an audio file.'
  ],
  howToHeading:'How to translate Morse code',
  steps:[
    'Type or paste your message. The translator detects whether it is text or Morse, or you can choose the direction yourself.',
    'For Morse input, separate letters with a space and words with a slash (/), a vertical bar (|) or three spaces. Dots and dashes can be typed as . and - or pasted as • and –.',
    'Read or copy the translation. Characters that have no Morse code are listed so nothing is lost silently.',
    'Set the speed in words per minute and the tone, then select Play sound. Turn on Farnsworth spacing to hear letters at full speed with longer pauses between them.',
    'Select Download WAV to save the audio.'
  ],
  sections:[
    {heading:'Morse code timing',paragraphs:['Timing is measured in units. A dot is one unit, a dash is three, the gap inside a letter is one unit, the gap between letters is three and the gap between words is seven. Speed uses the standard word “PARIS”, which is exactly 50 units long, so at 20 words per minute one unit lasts 60 milliseconds.'],
      list:['Farnsworth timing keeps each letter at the character speed but stretches the gaps, so learners hear the rhythm of each letter while having time to think.','The audio has short fades at the start and end of each tone so it does not click.']},
    {heading:'Prosigns and special signals',paragraphs:['Some procedural signals, such as SOS (· · · – – – · · ·), are sent as one run without the usual gaps between letters. Others share their code with a punctuation mark: AR (end of message) is the same as +, and BT (pause) is the same as =. The chart under the tool lists them. For other ways of encoding text, see the [Binary to Text Converter](/binary-to-text).']}
  ],
  faqs:[
    ['Which version of Morse code does this use?','International Morse code as defined by the ITU, with the 26 letters A–Z, the digits 0–9 and common punctuation including . , ? \' ! / ( ) & : ; = + - _ " $ and @. American (railroad) Morse is not supported.'],
    ['Why are some characters missing from the translation?','Letters with accents, symbols such as # or % and characters from other alphabets have no standard International Morse code. They are listed in a message under the translation instead of being changed silently.'],
    ['How do I separate words in Morse code?','Use a slash (/) between words, as in “.... .. / - .... . .-. .”. A vertical bar (|), a new line or three or more spaces also work. A single space separates letters.'],
    ['What does the speed setting mean?','It is the number of times the standard word “PARIS” could be sent in a minute. Beginners often start around 5 to 12 words per minute with Farnsworth spacing, and experienced operators send 20 or more.'],
    ['Why is there no sound?','Check that your device is not muted and that the tab is allowed to play audio. Some browsers only start audio after you select a button, which Play sound does. If Web Audio is not available, you can still download the WAV file.'],
    ['Is the flashing light safe?','The light switches on and off at the speed of the code. If your device asks for reduced motion, the light stays on while playing instead of flashing, and the letter being sent is shown instead.']
  ],
  related:['binary-to-text','base64-encoder-decoder','word-counter'],
  aside:['Letters are separated by a space, words by /.','Speed follows the PARIS standard.','Download the code as a WAV audio file.','[Convert text to binary](/binary-to-text) →']
};
export default content;
