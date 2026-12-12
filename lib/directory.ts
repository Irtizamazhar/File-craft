import {tools,type Tool,matchesCategory} from './tools';
import {utilityTools,UTILITY_CATEGORY} from './utility-tools';
import {everydayTools} from './everyday-tools/registry';
import {newTools} from './new-tools/registry';
/** kind 'utility' = a browser utility with no file upload (lib/utility-tools.ts); file tools leave it unset. */
export type DirectoryTool=Tool & {path:string;keywords:string;featured?:boolean;kind?:'file'|'utility'};
const extra:DirectoryTool[]=[{slug:'remove-background',name:'Remove Background',category:'Image',description:'Remove image backgrounds with ease and refine the cutout on your device.',accept:'.jpg,.jpeg,.png,.webp',multi:false,controls:[],notice:'General-object segmentation; review fine edges and ambiguous scenes.',engine:'browser',path:'/remove-background',keywords:'AI portrait segmentation transparent cutout erase restore photo',featured:true},{slug:'edit-pdf',name:'Edit PDF',category:'PDF',description:'Edit supported PDF text, add images and rearrange pages.',accept:'.pdf',multi:false,controls:[],notice:'Original font matching, nested objects and OCR are limited.',engine:'browser',path:'/edit-pdf',keywords:'editor redact remove replace text annotate highlight shapes pages',featured:true},{slug:'file-compressor',name:'File Compressor',category:'Document',description:'Optimize supported PDFs, images and Office archives with real size savings.',accept:'.pdf,.jpg,.jpeg,.png,.webp,.docx,.xlsx,.pptx,.zip',multi:true,controls:[],notice:'Some files cannot become smaller. Media compression is unavailable.',engine:'browser',path:'/file-compressor',keywords:'reduce size optimize zip archive compress file batch',featured:true}];
const utilities:DirectoryTool[]=utilityTools.map(u=>({...u,category:UTILITY_CATEGORY,accept:'',multi:false,controls:[],notice:null,engine:'browser',kind:'utility'}));
// Standalone tools with their own pages (lib/everyday-tools/registry.ts): calculators and generators join the utilities, image tools the image tools.
const everyday:DirectoryTool[]=everydayTools.map(t=>({...t,controls:[],notice:null,engine:'browser',kind:t.category===UTILITY_CATEGORY?'utility':'file'}));
// The 40 tools added 2026-11-30 (lib/new-tools/registry.ts), listed after all existing tools.
const added:DirectoryTool[]=newTools.map(({batch:_batch,...t})=>({...t,controls:[],notice:null,engine:'browser',kind:t.category===UTILITY_CATEGORY?'utility':'file'}));
export const directoryTools:DirectoryTool[]=[...extra,...tools.map(t=>({...t,path:'/tools/'+t.slug,keywords:t.slug.replaceAll('-',' ')})),...utilities,...everyday,...added];
/** Paid tools (included with Editgoo Pro): listed only under All Tools and the Paid filter. The Presentation Generator
 *  (owner request, 2026-12-11) is free to start and has Pro templates and limits, so its card says so. */
export const paidSlugs=['ai-chatbot-builder','chat-with-pdf','pdf-summarizer','presentation-generator'];
export const isPaidTool=(t:{slug:string})=>paidSlugs.includes(t.slug);
export const directoryCategories=['All Tools','PDF','Convert','Images','Office','Security','Utilities','Paid'] as const;
export type DirectoryCategory=typeof directoryCategories[number];
export function inDirectoryCategory(t:DirectoryTool,c:string){if(c==='All Tools')return true;if(c==='Paid'||isPaidTool(t))return c==='Paid'&&isPaidTool(t);if(t.kind==='utility')return c===UTILITY_CATEGORY;if(c===UTILITY_CATEGORY)return false;if(c==='PDF')return t.accept.includes('.pdf')||t.slug.endsWith('-to-pdf');if(c==='Convert')return /-to-|^csv-to|^txt-to|^html-to/.test(t.slug);if(c==='Images')return t.category==='Image'||['remove-background','file-compressor'].includes(t.slug);if(c==='Office')return ['Word','Excel','PowerPoint'].includes(t.category)||/docx|xlsx|pptx|word|excel|powerpoint/.test(t.slug)||/\.(docx|xlsx|pptx)/.test(t.accept);if(c==='Security')return ['pdf-metadata','strip-image-metadata'].includes(t.slug);return matchesCategory(t,c)}
export const popularSlugs=['merge-pdf','split-pdf','compress-pdf','pdf-to-word','docx-to-pdf','jpg-to-pdf','pdf-to-jpg','file-compressor'];
const popularOrder=new Map(popularSlugs.map((slug,index)=>[slug,index]));
export const orderedDirectoryTools=[...directoryTools].sort((a,b)=>(popularOrder.get(a.slug)??Infinity)-(popularOrder.get(b.slug)??Infinity));
export const directoryGroups=['All tools','Popular tools','Organize PDF','Optimize PDF','Convert to PDF','Convert from PDF','Images','Office','Security'] as const;
export type DirectoryGroup=typeof directoryGroups[number];
