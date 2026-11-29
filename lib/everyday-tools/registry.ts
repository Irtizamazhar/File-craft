/**
 * Ten standalone browser tools, each with its own route and page (app/<slug>/page.tsx).
 * - category 'Utilities': calculators and generators without file uploads, listed with the browser utilities.
 * - category 'Image': image tools that read files on the device, listed with the image tools.
 * Nothing here passes through the file-processing engine (lib/browser-engine.ts) or the catalog (catalog/tools.json).
 */
export type EverydayTool={slug:string;name:string;description:string;path:string;keywords:string;category:'Utilities'|'Image'|'Media'|'PDF';accept:string;multi:boolean};

export const everydayTools:readonly EverydayTool[]=[
  {slug:'password-generator',name:'Password Generator',category:'Utilities',accept:'',multi:false,path:'/password-generator',
    description:'Create strong random passwords with your choice of length, letters, numbers and symbols.',
    keywords:'secure random strong generate create password maker characters'},
  {slug:'word-counter',name:'Word Counter',category:'Utilities',accept:'',multi:false,path:'/word-counter',
    description:'Count words, characters, sentences and paragraphs, and see the reading time as you write.',
    keywords:'character counter letter count sentence paragraph reading time text length essay'},
  {slug:'qr-code-generator',name:'QR Code Generator',category:'Utilities',accept:'',multi:false,path:'/qr-code-generator',
    description:'Make QR codes for links, Wi-Fi, contacts, phone numbers and more, then download PNG, SVG or JPG.',
    keywords:'qr code barcode url link wifi vcard sms whatsapp email location logo'},
  {slug:'percentage-calculator',name:'Percentage Calculator',category:'Utilities',accept:'',multi:false,path:'/percentage-calculator',
    description:'Work out percentages, percentage change and the percentage difference between two numbers.',
    keywords:'percent increase decrease difference change calculator math'},
  {slug:'bmi-calculator',name:'BMI Calculator',category:'Utilities',accept:'',multi:false,path:'/bmi-calculator',
    description:'Calculate your body mass index in metric or imperial units and see the adult BMI category.',
    keywords:'body mass index weight height kg lb cm feet inches health calculator'},
  {slug:'age-calculator',name:'Age Calculator',category:'Utilities',accept:'',multi:false,path:'/age-calculator',
    description:'Find your exact age in years, months and days, plus a countdown to your next birthday.',
    keywords:'birthday date of birth how old days months years calculator'},
  {slug:'heic-to-jpg',name:'HEIC to JPG',category:'Image',accept:'.heic,.heif',multi:true,path:'/heic-to-jpg',
    description:'Convert iPhone HEIC and HEIF photos to JPG in your browser, one or many at a time.',
    keywords:'heic heif jpg jpeg iphone ios photo convert converter'},
  {slug:'image-to-text',name:'Image to Text (OCR)',category:'Image',accept:'.jpg,.jpeg,.png,.webp',multi:false,path:'/image-to-text',
    description:'Extract editable text from JPG, PNG and WebP images with OCR that runs on your device.',
    keywords:'ocr optical character recognition extract text photo screenshot scan copy'},
  {slug:'crop-image',name:'Crop Image',category:'Image',accept:'.jpg,.jpeg,.png,.webp',multi:false,path:'/crop-image',
    description:'Crop photos freely or to 1:1, 4:3, 16:9 or 3:4, rotate them and save as JPG or PNG.',
    keywords:'cropper trim cut aspect ratio square photo rotate picture'},
  {slug:'webp-to-png',name:'WebP to PNG',category:'Image',accept:'.webp',multi:true,path:'/webp-to-png',
    description:'Convert WebP images to PNG at their original size, keeping transparent areas intact.',
    keywords:'webp png convert converter transparent lossless image'},
  {slug:'video-compressor',name:'Video Compressor',category:'Media',accept:'.mp4,.mov,.m4v,.webm,.mkv',multi:false,path:'/video-compressor',
    description:'Make MP4, MOV and WebM videos smaller in your browser with quality and resolution settings.',
    keywords:'compress shrink reduce video size mp4 mov webm smaller resolution'},
  {slug:'mp4-to-mp3',name:'MP4 to MP3',category:'Media',accept:'.mp4,.m4v,.mov,.webm',multi:false,path:'/mp4-to-mp3',
    description:'Extract the sound from an MP4 video and save it as an MP3 file at the bitrate you choose.',
    keywords:'audio extract convert converter video sound music mp3 mp4'},
  {slug:'audio-cutter',name:'Audio Cutter',category:'Media',accept:'.mp3,.wav,.m4a,.aac,.ogg,.oga,.opus,.flac',multi:false,path:'/audio-cutter',
    description:'Trim MP3 and other audio files on a waveform, play the selection and download the cut.',
    keywords:'mp3 trimmer cut trim audio ringtone clip waveform music song'},
  {slug:'video-to-gif',name:'Video to GIF',category:'Image',accept:'.mp4,.mov,.m4v,.webm',multi:false,path:'/video-to-gif',
    description:'Turn a clip from an MP4, MOV or WebM video into an animated GIF with your own frame rate and size.',
    keywords:'gif animation animated clip convert converter video'},
  {slug:'gif-maker',name:'GIF Maker',category:'Image',accept:'.jpg,.jpeg,.png,.webp,.gif',multi:true,path:'/gif-maker',
    description:'Make an animated GIF from your pictures or a video clip, with frame timing, looping and size options.',
    keywords:'animated gif animation slideshow frames pictures loop create'},
  {slug:'ai-image-upscaler',name:'AI Image Upscaler',category:'Image',accept:'.jpg,.jpeg,.png,.webp',multi:false,path:'/ai-image-upscaler',
    description:'Enlarge photos 2× or 4× with Real-ESRGAN AI super-resolution that runs in your browser.',
    keywords:'upscale enlarge increase resolution super resolution ai esrgan hd bigger'},
  {slug:'ai-photo-enhancer',name:'AI Photo Enhancer',category:'Image',accept:'.jpg,.jpeg,.png,.webp',multi:false,path:'/ai-photo-enhancer',
    description:'Clean up noise, blur and compression artifacts in photos with Real-ESRGAN AI restoration.',
    keywords:'enhance improve restore denoise deblur clarity sharpen ai photo quality'},
  {slug:'audio-to-text',name:'Audio to Text',category:'Media',accept:'.mp3,.wav,.m4a,.aac,.ogg,.oga,.opus,.flac,.webm,.mp4',multi:false,path:'/audio-to-text',
    description:'Transcribe speech in audio files into editable text with the Whisper AI model, right in your browser.',
    keywords:'speech to text transcribe transcription voice recording whisper dictation interview'},
  {slug:'sign-pdf',name:'Sign PDF',category:'PDF',accept:'.pdf',multi:false,path:'/sign-pdf',
    description:'Draw, type or upload your signature, place it on any page of a PDF and download the signed file.',
    keywords:'signature esign sign document initials draw type electronic'},
  {slug:'invoice-generator',name:'Invoice Generator',category:'Utilities',accept:'',multi:false,path:'/invoice-generator',
    description:'Create a professional invoice with line items, tax and discounts, then download it as a PDF or print it.',
    keywords:'invoice bill billing receipt quote estimate template business'}
];

export function everydayTool(slug:string){
  const tool=everydayTools.find(t=>t.slug===slug);
  if(!tool)throw Error('Unknown tool '+slug);
  return tool;
}
