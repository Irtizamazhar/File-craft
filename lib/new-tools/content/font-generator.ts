import type {ToolContent} from './types';

const content:ToolContent={
  title:'Font Generator - Fancy Text Fonts to Copy and Paste',
  metaDescription:'Turn text into fancy Unicode fonts such as bold, italic, cursive script, gothic, bubble and small caps, then copy and paste them into bios, posts and names.',
  h1:'Font Generator',
  applicationCategory:'UtilitiesApplication',
  features:['25 Unicode text styles','Bold, italic, script, gothic, outline and monospace letters','Bubble, squared, small caps, wide and upside-down text','Strikethrough and underline effects','One-click copy for each style'],
  intro:[
    'Type a word or sentence and see it in 25 decorative styles at once: bold, italic, cursive script, gothic Fraktur, double-struck, bubble letters, small capitals, upside-down text and more. Copy the one you like and paste it into an Instagram or TikTok bio, a WhatsApp status, a game name or a post.',
    'These styles are not font files. Each letter is swapped for a look-alike character from the Unicode standard, which is why the text keeps its style wherever you paste it. Everything runs in your browser.'
  ],
  howToHeading:'How to make fancy text',
  steps:[
    'Type or paste your text into the box. The styles update as you type.',
    'Scroll through the list and find the style you like.',
    'Select Copy next to it, then paste the text wherever you need it.'
  ],
  sections:[
    {heading:'Where fancy fonts work',paragraphs:[
      'Most modern apps and websites show these characters, including Instagram, Facebook, X, TikTok, Discord and WhatsApp. Some older devices or special fields, such as user names that only accept plain letters, may show boxes or refuse them.'
    ]},
    {heading:'Accessibility tips',list:[
      'Screen readers may read styled letters one by one or skip them, so keep important information in plain text.',
      'Use a fancy style for a name or heading, not for whole paragraphs.',
      'Search engines and hashtags may not match styled letters to normal words.'
    ]}
  ],
  faqs:[
    ['Are these real fonts?','No. They are Unicode characters that look like styled letters, such as the mathematical bold or script alphabets. Because they are characters, not a font setting, they keep their look when you paste them.'],
    ['Why do some letters stay plain?','A few styles do not exist for every character. For example, small capitals have no form for some letters, and bubble or squared styles have no punctuation, so those characters are kept as you typed them.'],
    ['Can I use fancy text in my Instagram bio?','Yes. Copy a style and paste it into your bio or name field. If a character shows as a box on a friend’s phone, their device does not have that symbol; try another style.'],
    ['Is my text sent anywhere?','No. The styles are created in your browser as you type, and nothing is uploaded or saved.'],
    ['How do I make upside-down text?','Type your text and copy the Upside down style. The letters are flipped and the order is reversed, so it reads correctly when the screen is turned around.']
  ],
  related:['word-counter','text-to-gif','password-generator'],
  aside:[
    '25 styles, updated as you type.',
    'Copy and paste into any app that supports Unicode.',
    'Need a count of your characters? Use the [Word Counter](/word-counter).'
  ]
};
export default content;
