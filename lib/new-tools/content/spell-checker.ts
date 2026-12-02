import type {ToolContent} from './types';

const content:ToolContent={
  title:'Spell Checker - Check English Spelling Online Free',
  metaDescription:'Check English spelling online: mistakes are highlighted as you type, with suggestions you can apply in one click. Runs in your browser with a Hunspell dictionary.',
  h1:'Spell Checker',
  applicationCategory:'UtilitiesApplication',
  features:['Highlights misspelled words as you type','Suggestions for every mistake','Fix one or every occurrence of a word','Ignore words and keep a personal dictionary','Runs in your browser with an English Hunspell dictionary'],
  intro:[
    'Paste an email, essay or post and every word the dictionary does not recognise is underlined. Click a highlighted word to see suggestions and fix it, change every occurrence at once, or tell the checker to ignore it.',
    'The checker uses an American English Hunspell dictionary (the same kind of word list used by LibreOffice and Firefox) and runs in your browser, so your text is never uploaded.'
  ],
  howToHeading:'How to check spelling',
  steps:[
    'Type or paste your text into the box. Mistakes are highlighted in the results as soon as the dictionary has loaded.',
    'Click a highlighted word to see suggestions, then select the right spelling to replace it.',
    'Choose Ignore for names or terms that are spelled correctly, or add them to your dictionary so they are never flagged again on this device.',
    'Copy the corrected text when you are done.'
  ],
  sections:[
    {heading:'What the spell checker skips',list:[
      'Web addresses, email addresses, @handles and #hashtags.',
      'Words in CAPITALS such as acronyms (you can turn this off).',
      'Words joined to numbers, such as version numbers and codes.'
    ]},
    {heading:'Limits of spell checking',paragraphs:[
      'A spell checker finds words that are not in its dictionary. It does not check grammar or meaning, so a real word used in the wrong place, such as “their” instead of “there”, is not flagged. Read your text once more after fixing the highlighted words.',
      'The dictionary follows American spelling, so British forms such as “colour” or “organise” may be flagged. Add them to your dictionary if you use them.'
    ]}
  ],
  faqs:[
    ['Is my text uploaded?','No. The dictionary is downloaded to your browser and every word is checked on your device. Your text is not sent to Editgoo or anyone else.'],
    ['Which dictionary is used?','An American English Hunspell dictionary based on the SCOWL word lists, used with the nspell library. It contains about 50,000 base words plus their plural and verb forms.'],
    ['Why is a correct word highlighted?','Names, brand names, technical terms and new words may not be in the dictionary. Select the word and choose Ignore, or add it to your dictionary so it is accepted next time.'],
    ['Where is my personal dictionary saved?','In this browser’s local storage on this device only. Clearing your browser data removes it.'],
    ['Does it check grammar?','No. It checks spelling only. Words that are spelled correctly but used wrongly are not flagged.']
  ],
  related:['word-counter','text-difference-checker','citation-generator'],
  aside:[
    'Mistakes highlighted as you type.',
    'Your text stays in your browser.',
    'Comparing two drafts? Use the [Text Difference Checker](/text-difference-checker).'
  ]
};
export default content;
