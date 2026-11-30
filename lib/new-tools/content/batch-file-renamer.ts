import type {ToolContent} from './types';

const content:ToolContent={
  title:'Batch File Renamer - Rename Multiple Files Online',
  metaDescription:'Rename many files at once with find and replace, prefixes, numbering, case changes and extension rules. Preview every new name, then download a ZIP of renamed copies.',
  h1:'Batch File Renamer',
  applicationCategory:'UtilitiesApplication',
  features:['Rules applied in order: find and replace (text or regular expression), remove, prefix and suffix, numbering, case, spaces, extension','Tokens for the position, original name, file date and today','Sort by name, size or date before numbering','Live preview of every old and new name','Checks for duplicate, empty and invalid names, with automatic fixes','Download the renamed copies as a ZIP and a CSV list of old and new names','Up to 2,000 files, processed in your browser'],
  intro:[
    'Renaming photos, scans or downloads one at a time is slow. The Batch File Renamer applies a list of rules to every file at once and shows the result before anything is saved, so you can tune the rules until every name is right.',
    'Web pages are not allowed to rename files on your disk. Instead, you get a ZIP file containing renamed copies of your files, plus a CSV list that records each old and new name. Your original files are not changed, and nothing is uploaded.'
  ],
  howToHeading:'How to rename multiple files at once',
  steps:[
    'Select Choose files and pick the files you want to rename. You can add up to 2,000.',
    'Set up the first rule, for example Find and replace “IMG_” with “Holiday-”. Add more rules, such as numbering or a case change, with Add rule.',
    'Use the arrows to change the order of the rules. They run from top to bottom.',
    'Choose the order used for numbering (order added, name, size or date) and check the preview table.',
    'Fix any names marked in red, or keep “Fix problems automatically” on, then select Download renamed files (ZIP).',
    'Extract the ZIP to get your files with their new names. Download the CSV list if you want a record of the changes.'
  ],
  sections:[
    {heading:'The rules',list:[
      'Find and replace: plain text, or a regular expression with groups such as $1. Match case is optional.',
      'Remove: a piece of text, a number of characters from the start or end, all digits or all symbols.',
      'Prefix and suffix: add text before or after the name. {n} is the position, {name} the original name, {ext} the extension, {date} the file date and {today} today’s date.',
      'Numbering: start, step, zero padding (001, 002…), a separator, and whether the number goes before, after or instead of the name.',
      'Case: lowercase, UPPERCASE, Title Case, Sentence case, kebab-case or snake_case.',
      'Spaces: trim, collapse repeated spaces, or replace spaces with - or _.',
      'Extension: keep it, change its case, replace it or remove it. Rules only touch the extension when you turn on “Apply the rules to the extension too”.'
    ]},
    {heading:'Names that work everywhere',paragraphs:[
      'The preview flags names that Windows, macOS or Linux would refuse: empty names, characters such as : * ? " < > |, reserved names like CON or NUL, names ending in a dot or space, and two files that would end up with the same name. With automatic fixes on, invalid characters become underscores and duplicates get “ (2)”, “ (3)” and so on.',
      'Bundling files for someone else? The [Online ZIP File Creator](/zip-file-creator) lets you arrange files and folders before zipping.'
    ]}
  ],
  faqs:[
    ['Why do I get a ZIP instead of renamed files on my computer?','For security, browsers do not let websites rename or change files on your disk. The renamer therefore creates renamed copies and packs them into a ZIP. Extract it, and you have the files with their new names; your originals stay as they were.'],
    ['Are my files uploaded?','No. The names are worked out in your browser and the ZIP is created on your device. File contents are copied into the ZIP unchanged.'],
    ['How do I number files in date order?','Add a Numbering rule and set the order to Date modified. The file date is the “last modified” date your browser reports, which for photos copied from a phone is often, but not always, the date they were taken.'],
    ['Can I use regular expressions?','Yes. In a Find and replace rule, turn on Regular expression. You can use groups and refer to them in the replacement with $1, $2 and so on. If the expression is invalid, the rule shows the error and is skipped.'],
    ['What does the CSV list contain?','Two columns: the original name and the new name, one row per file, in the order shown in the preview. It opens in Excel, Google Sheets or any text editor.'],
    ['Is there a limit?','You can rename up to 2,000 files totalling up to 1 GB at once, because the ZIP of copies is built in browser memory.']
  ],
  related:['zip-file-creator','zip-rar-extractor','file-compressor'],
  aside:['Rules run in order, with a live preview.','Numbering, find and replace, case and extension rules.','Duplicate and invalid names are caught before download.','You get renamed copies in a ZIP; originals are untouched.']
};
export default content;
