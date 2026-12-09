import type {ToolContent} from './types';

const content:ToolContent={
  title:"Free ZIP File Creator - Create ZIP Files Online",
  metaDescription:"Create a ZIP file online for free. Add files or folders, choose a compression level and download a single archive built in your browser.",
  h1:"Free Online ZIP File Creator",
  applicationCategory:'UtilitiesApplication',
  features:['Add files and whole folders, keeping their structure','Reorder, rename, move into folders and remove files','Store, Normal (DEFLATE 6) and Maximum (DEFLATE 9) compression','Already-compressed photos, videos and archives stored as they are','Safe, unique file names inside the archive','Progress bar and size saving after creation','Runs in your browser: files are not uploaded'],
  intro:[
    'Use this free ZIP file creator to package multiple files or folders into one archive for sharing or storage. This tool builds the ZIP in your browser: the files you add are read on your device and are never sent to Editgoo.',
    'You can add single files or complete folders, change the order, rename entries, put them into folders inside the archive and choose how strongly to compress. Every name is checked so the archive opens cleanly on Windows, macOS and Linux.'
  ],
  howToHeading:'How to create a ZIP file',
  steps:[
    'Select Choose files or Choose a folder, or drag files and folders onto the box.',
    'Check the list. Use the arrows to change the order, the pencil to rename a file (type a slash to put it in a folder, for example docs/report.pdf) or the cross to remove it.',
    'To group files, select them, type a folder name and choose Move.',
    'Enter a name for the archive and pick Store, Normal or Maximum compression.',
    'Select Create ZIP, wait for the progress bar to finish, then select Download ZIP.'
  ],
  sections:[
    {heading:"Create a ZIP to share project files",paragraphs:["For a handoff, add a brief, a CSV report and a folder of screenshots. Give the archive a name such as project-handoff.zip and choose Normal compression. The CSV may shrink more than the screenshots; the main benefit is one download that keeps the files together."]},
    {heading:"Prepare files before archiving",paragraphs:["Use the [Batch File Renamer](/batch-file-renamer) when a group of photos needs consistent names before you add those files to the archive."]},
    {heading:'Which compression level should I use?',list:[
      'Normal (DEFLATE level 6) is the right choice for most files. It is fast and makes text, documents and spreadsheets much smaller.',
      'Maximum (DEFLATE level 9) squeezes out a little more, usually only a few per cent, and takes longer.',
      'Store adds files without compression. Use it when you only want one file to share, or when the files are already compressed.',
      'Photos (JPG, PNG, WebP), videos, MP3s and other archives are already compressed, so by default they are stored as they are. Recompressing them would cost time and save almost nothing.'
    ]},
    {heading:'Limits and privacy',paragraphs:[
      'A ZIP can hold up to 2,000 files and 1 GB in total here, because the archive is built in your browser memory. Phones and tablets may struggle above about 500 MB; a computer is more reliable for big archives. Empty folders are not added.',
      'Need to make a PDF or image smaller rather than bundle files? The [File Compressor](/file-compressor) optimises the files themselves. To open a ZIP you received, use the [ZIP & RAR File Extractor](/zip-rar-extractor).'
    ]}
  ],
  faqs:[
    ["Is creating a ZIP the same as reducing the size of each file?","No. The ZIP is a single container. Your original files remain separate entries inside it, and already-compressed media may show little or no size reduction."],
    ['Are my files uploaded to a server?','No. The ZIP is created by JavaScript in your browser tab. Your files are read from your device and the finished archive is saved straight to your downloads folder. Editgoo never receives them.'],
    ['Why is my ZIP not much smaller than the original files?','ZIP compression works well on text, documents and spreadsheets, but photos, videos, music and other archives are already compressed. Their size hardly changes, which is normal. The result panel shows how much was saved.'],
    ['Can I add a whole folder with subfolders?','Yes. Use Choose a folder, or drag the folder onto the box. The files keep their folder structure inside the ZIP. Empty folders are skipped because they contain no files.'],
    ['What happens if two files have the same name?','Two entries cannot share the same path in a ZIP, so the second one gets a number, for example “report (2).pdf”. Names with characters that Windows does not allow, such as : or ?, are adjusted too. The list highlights every changed name before you create the archive.'],
    ['Can I password-protect the ZIP?','No. This tool creates standard, unencrypted ZIP files. If the contents are confidential, use desktop software that supports AES encryption, or share the file through a service with access control.'],
    ['Which programs can open the ZIP?','Any standard ZIP program: File Explorer on Windows, Archive Utility on macOS, the Files app on iPhone and Android, 7-Zip, WinRAR and others.']
  ],
  related:['zip-rar-extractor','batch-file-renamer','file-compressor'],
  aside:['Files and whole folders, up to 2,000 files and 1 GB.','Rename, reorder and organise before zipping.','Photos and videos are stored without slow recompression.','Built in your browser; nothing is uploaded.']
};
export default content;
