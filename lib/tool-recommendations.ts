import {directoryTools} from './directory';

const bySlug=new Map(directoryTools.map(tool=>[tool.slug,tool]));

export function requireDirectoryTool(slug:string){
  const tool=bySlug.get(slug);
  if(!tool)throw new Error('Unknown tool recommendation: '+slug);
  return tool;
}

export const catalogRecommendations:Readonly<Partial<Record<string,readonly string[]>>>={
  'merge-pdf':['rotate-pdf','add-page-numbers','compress-pdf'],
  'split-pdf':['extract-pdf-pages','delete-pdf-pages','add-blank-pages'],
  'compress-pdf':['flatten-pdf','remove-blank-pages','grayscale-pdf'],
  'rotate-pdf':['crop-pdf','delete-pdf-pages','extract-pdf-pages'],
  'extract-pdf-pages':['split-pdf','delete-pdf-pages','rotate-pdf'],
  'delete-pdf-pages':['remove-blank-pages','extract-pdf-pages','add-blank-pages'],
  'add-page-numbers':['add-blank-pages','watermark-pdf','pdf-metadata'],
  'watermark-pdf':['add-page-numbers','flatten-pdf','sign-pdf'],
  'crop-pdf':['rotate-pdf','grayscale-pdf','pdf-to-png'],
  'grayscale-pdf':['crop-pdf','compress-pdf','pdf-to-png'],
  'pdf-to-text':['image-to-text','compare-pdf','pdf-to-word'],
  'text-to-pdf':['txt-to-docx','add-page-numbers','pdf-to-text'],
  'pdf-to-jpg':['pdf-to-png','jpg-to-pdf','crop-pdf'],
  'pdf-to-png':['png-to-pdf','pdf-to-jpg','crop-pdf'],
  'jpg-to-pdf':['image-to-pdf','png-to-pdf','add-page-numbers'],
  'png-to-pdf':['image-to-pdf','jpg-to-pdf','crop-pdf'],
  'pdf-to-word':['pdf-to-text','docx-to-pdf','merge-docx'],
  'pdf-to-excel':['image-to-excel','xlsx-to-csv','excel-formula-builder'],
  'pdf-to-powerpoint':['presentation-maker','images-to-pptx','pptx-to-txt'],
  'repair-pdf':['extract-pdf-pages','pdf-metadata','compare-pdf'],
  'flatten-pdf':['fill-pdf-form','watermark-pdf','sign-pdf'],
  'pdf-metadata':['strip-image-metadata','repair-pdf','watermark-pdf'],
  'remove-blank-pages':['delete-pdf-pages','extract-pdf-pages','compress-pdf'],
  'add-blank-pages':['add-page-numbers','remove-blank-pages','merge-pdf'],
  'compare-pdf':['pdf-to-text','text-difference-checker','repair-pdf'],
  'fill-pdf-form':['flatten-pdf','sign-pdf','edit-pdf'],
  'docx-to-pdf':['merge-docx','add-page-numbers','pdf-to-word'],
  'docx-to-txt':['word-counter','txt-to-docx','spell-checker'],
  'txt-to-docx':['html-to-docx','text-to-pdf','spell-checker'],
  'docx-to-html':['html-to-docx','docx-to-txt','word-counter'],
  'html-to-docx':['docx-to-html','merge-docx','docx-to-pdf'],
  'merge-docx':['docx-to-pdf','docx-to-txt','word-counter'],
  'xlsx-to-pdf':['xlsx-to-html','xlsx-to-csv','crop-pdf'],
  'csv-to-xlsx':['xlsx-to-csv','excel-formula-builder','chart-maker'],
  'xlsx-to-csv':['csv-to-xlsx','excel-formula-builder','xlsx-to-html'],
  'xlsx-to-html':['xlsx-to-pdf','xlsx-to-csv','chart-maker'],
  'pptx-to-txt':['presentation-maker','word-counter','pdf-to-powerpoint'],
  'images-to-pptx':['presentation-maker','resize-image','pdf-to-powerpoint'],
  'jpg-to-png':['png-to-jpg','remove-background','strip-image-metadata'],
  'png-to-jpg':['jpg-to-png','compress-image','png-to-webp'],
  'webp-to-jpg':['webp-to-png','jpg-to-webp','compress-image'],
  'jpg-to-webp':['webp-to-jpg','png-to-webp','resize-image'],
  'png-to-webp':['webp-to-png','jpg-to-webp','compress-image'],
  'resize-image':['crop-image','compress-image','image-to-pdf'],
  'rotate-image':['crop-image','resize-image','strip-image-metadata'],
  'compress-image':['resize-image','png-to-webp','strip-image-metadata'],
  'strip-image-metadata':['compress-image','rotate-image','pdf-metadata'],
  'image-to-pdf':['jpg-to-pdf','png-to-pdf','add-page-numbers'],
};

export function catalogRelatedTools(slug:string){
  const current=requireDirectoryTool(slug);
  const preferred=(catalogRecommendations[slug]??[]).map(requireDirectoryTool);
  const fallback=directoryTools.filter(tool=>tool.category===current.category);
  return [...new Map([...preferred,...fallback].filter(tool=>tool.path!==current.path).map(tool=>[tool.path,tool])).values()].slice(0,3);
}
