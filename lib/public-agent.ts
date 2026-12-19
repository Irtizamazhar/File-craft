import {directoryTools,directoryCategories,inDirectoryCategory} from './directory';
import {editgooUrl} from './seo';
import {publicPricing} from './public-pricing';
import {officialContactEmail,officialBusinessTelephone,officialBusinessAddress,officialProfileUrls} from './site';

export const publicLink=(path:string)=>editgooUrl+path;
const links=(paths:string[])=>paths.map(path=>({path,url:publicLink(path)}));
export const publicBusiness={
  name:'Editgoo',url:editgooUrl,logo:publicLink('/brand/editgoo-logo-square.png'),
  description:'Online tools to edit, organize, compress and convert PDFs, images and documents.',
  supportUrl:publicLink('/contact'),
  ...(officialContactEmail&&{email:officialContactEmail}),
  ...(officialBusinessTelephone&&{telephone:officialBusinessTelephone}),
  ...(officialBusinessAddress&&{address:officialBusinessAddress}),
  ...(officialProfileUrls.length&&{sameAs:officialProfileUrls}),
};

const textField={type:'string',minLength:1,maxLength:100} as const;
const slugField={type:'string',minLength:1,maxLength:100,pattern:'^[a-z0-9-]+$'} as const;
const categoryField={type:'string',enum:directoryCategories} as const;
type Field=typeof textField|typeof slugField|typeof categoryField;
function tool(description:string,properties:Record<string,Field>={},required:string[]=[]){
  return {description,inputSchema:{type:'object' as const,properties,required,additionalProperties:false}};
}
export const publicTools={
  search_tools:tool('Search public Editgoo tools by name, description or keyword.',{query:textField},['query']),
  list_tools:tool('List public tools and canonical URLs, optionally filtered by category.',{category:categoryField}),
  get_tool_details:tool('Look up the public description and limitations of a tool by slug.',{slug:slugField},['slug']),
  get_supported_file_formats:tool('Show the input format hints defined by the tool registry.',{slug:slugField},['slug']),
  get_pricing:tool('Read the public USD pricing preview and billing intervals.'),
  get_help:tool('Find public help and support links.'),
  get_business_information:tool('Read the public organization details and support links.'),
  get_policy_information:tool('Find public privacy, terms, cookies and refund pages.'),
};
export type PublicToolName=keyof typeof publicTools;
const summarize=(entry:(typeof directoryTools)[number])=>({
  slug:entry.slug,name:entry.name,category:entry.category,url:publicLink(entry.path),
});
export function executePublicTool(name:PublicToolName,input:unknown){
  const {properties,required}=publicTools[name].inputSchema;
  if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Input must be an object.');
  const args=input as Record<string,unknown>;
  for(const key of required)if(!Object.hasOwn(args,key))throw new Error('Missing required input: '+key);
  for(const [key,value] of Object.entries(args)){
    if(!Object.hasOwn(properties,key)||typeof value!=='string'||!value.trim()||value.length>100)throw new Error('Invalid input: '+key);
    const field=properties[key];
    if(('enum' in field&&!field.enum.some(option=>option===value))||('pattern' in field&&!new RegExp(field.pattern).test(value)))throw new Error('Invalid input: '+key);
  }
  if(name==='get_pricing')return publicPricing;
  if(name==='get_business_information')return publicBusiness;
  if(name==='get_help')return {links:links(['/help','/faq','/blog','/contact'])};
  if(name==='get_policy_information')return {links:links(['/terms','/privacy','/cookies','/refund-policy'])};
  if(name==='list_tools'||name==='search_tools'){
    const query=typeof args.query==='string'?args.query.trim().toLowerCase():'';
    const results=directoryTools.filter(entry=>
      (!args.category||inDirectoryCategory(entry,String(args.category)))&&
      (!query||query.split(/\s+/).every(word=>[entry.name,entry.description,entry.keywords].join(' ').toLowerCase().includes(word))));
    return {total:results.length,categories:directoryCategories,tools:results.map(summarize)};
  }
  const entry=directoryTools.find(tool=>tool.slug===args.slug);
  if(!entry)throw new Error('Unknown tool slug.');
  const formats=entry.accept?entry.accept.split(',').map(format=>format.trim()):[];
  const details={...summarize(entry),inputFormats:formats,formatsPublished:formats.length>0};
  return name==='get_supported_file_formats'?details:{
    ...details,description:entry.description,limitations:entry.notice,multipleFiles:entry.multi,
  };
}
