import type {ToolContent} from './types';

const content:ToolContent={
  title:'ZIP & RAR File Extractor - Open Archives Online',
  metaDescription:'Open ZIP, RAR, 7Z and TAR archives in your browser. See every file, preview images and text, and download single files or everything as a ZIP. No upload needed.',
  h1:'ZIP & RAR File Extractor',
  applicationCategory:'UtilitiesApplication',
  features:['Opens ZIP, RAR (v4 and v5), 7Z, TAR, TAR.GZ, TAR.BZ2, TAR.XZ and single GZIP files','Folder tree with file sizes and a search filter','Preview images and text files safely','Download single files or everything as one ZIP','Password-protected ZIP files supported','File names cleaned to block path tricks','Zip-bomb and size limits','Runs in your browser with no upload'],
  intro:[
    'The extractor opens archive files on your own device. ZIP files are read with JSZip; RAR, 7-Zip and TAR archives are read with libarchive, the open-source archive library, compiled to WebAssembly so it runs inside your browser. The archive is never uploaded.',
    'Browse the folders, preview pictures and text files, and save the files you need one by one or all together as a fresh ZIP that any computer or phone can open.'
  ],
  howToHeading:'How to extract a ZIP or RAR file online',
  steps:[
    'Select Choose archive, or drag a .zip, .rar, .7z, .tar or .gz file onto the box.',
    'Wait a moment while the archive is opened. The contents appear as folders and files with their sizes.',
    'Select the eye icon to preview an image or text file, or the download icon to save one file.',
    'To save everything at once, select Download all as ZIP.',
    'If a ZIP is password-protected, enter the password when asked. It stays in your browser tab.'
  ],
  sections:[
    {heading:'Supported formats',list:[
      'ZIP up to 1 GB, including ZIP files protected with a password (traditional or AES encryption, where the browser engine supports it).',
      'RAR 4 and RAR 5, 7-Zip (.7z) and TAR archives, including .tar.gz/.tgz, .tar.bz2 and .tar.xz, up to 500 MB. These formats are read into memory as a whole, which is why the limit is lower.',
      'A single gzip-compressed file (.gz) is decompressed by the browser itself.',
      'Not supported: password-protected RAR and 7-Zip archives (the engine cannot decrypt them), split or multi-volume archives, single .bz2 or .xz files that are not TAR archives, and Zstandard (.zst).'
    ]},
    {heading:'How the extractor keeps you safe',paragraphs:[
      'Archive entries can carry names designed to cause trouble, such as “../../file” or names Windows cannot store. Every path is rebuilt from cleaned folder and file names, so nothing can point outside the archive. Links inside RAR or TAR files are listed but not extracted.',
      'Archives that would expand to more than 2 GB, list more than 10,000 entries or expand more than 100 times their own size (a typical “zip bomb”) are refused. Previews show text as plain text and images only as pictures, so HTML, SVG or script files from an archive never run on the page. Downloaded files are saved, not opened.'
    ]}
  ],
  faqs:[
    ['Is my archive uploaded?','No. The archive is opened in your browser. ZIP files are read with JSZip and other formats with libarchive running as WebAssembly in a background worker. Nothing is sent to Editgoo.'],
    ['Why can I not extract files from a password-protected RAR?','The browser engine, libarchive, can list the contents of an encrypted RAR or 7-Zip archive but cannot decrypt them. Use desktop software such as 7-Zip or WinRAR for those. Password-protected ZIP files can be unlocked here.'],
    ['Why was my archive refused as too large?','ZIP files up to 1 GB and other archives up to 500 MB can be opened, and the extracted data may not exceed 2 GB. Above that, browsers often run out of memory. For bigger archives, use desktop software.'],
    ['What is a zip bomb?','A small archive built to expand into an enormous amount of data and crash the computer that opens it. The extractor checks the sizes an archive declares before extracting anything and refuses archives that would expand more than 100 times beyond 1 GB.'],
    ['Some file names look different from the archive. Why?','Names are cleaned for safety: folder tricks such as “..” are removed, characters Windows does not allow are replaced with an underscore, and duplicate names get a number. The row shows “renamed for safety” when this happened.'],
    ['Can I open the files directly instead of downloading them?','Images and text files can be previewed on the page. Other files are downloaded so you open them with the right program on your device. Files from unknown sources can contain malware, so scan them before opening.']
  ],
  related:['zip-file-creator','file-compressor','batch-file-renamer'],
  aside:['ZIP, RAR 4/5, 7Z and TAR, read on your device.','Preview images and text before downloading.','Zip-bomb protection and safe file names.','Password-protected ZIP files supported.']
};
export default content;
