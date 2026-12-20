import {directoryTools} from './directory';
import {guides} from './guides';
import {catalogSections,contentPages,homeDescription} from './site-pages';
import {matchesCategory,tools} from './tools';
import {publicLink} from './public-agent';
import {publicPricing} from './public-pricing';

const link=(label:string,path:string)=>`[${label}](${path.startsWith('/')?publicLink(path):path})`;
const toolLinks=(tools:typeof directoryTools)=>tools.map(tool=>'- '+link(tool.name,tool.path));
const paragraphs=(...values:(string|undefined)[])=>values.filter(Boolean).join('\n\n');
const pricing=()=>paragraphs('## '+publicPricing.name,publicPricing.description,'$'+publicPricing.price+' during beta. No subscription checkout.');

export function publicMarkdown(path:string):string|undefined{
  const id=path.slice(1);
  if(path==='/')return paragraphs(
    '# Editgoo',homeDescription,
    '## Popular tools',toolLinks(directoryTools.filter(tool=>['merge-pdf','compress-pdf','edit-pdf','remove-background'].includes(tool.slug))).join('\n'),
    pricing(), '## More from Editgoo',
    ['/tools','/pdf-tools','/image-tools','/document-tools','/convert-tools','/blog','/help','/pricing','/terms','/privacy','/refund-policy','/contact'].map(path=>'- '+link(path.slice(1).replaceAll('-',' '),path)).join('\n'),
  );
  if(id==='pricing')return paragraphs('# '+publicPricing.name,publicPricing.description,
    '$'+publicPricing.price+' during beta. No subscription checkout.',link('Refund Policy','/refund-policy'),link('Contact','/contact'));
  if(id==='tools')return paragraphs('# All tools',toolLinks(directoryTools).join('\n'));
  if(id==='blog')return paragraphs('# Editgoo guides',guides.map(guide=>'- '+link(guide.title,'/guides/'+guide.slug)).join('\n'));
  if(Object.hasOwn(contentPages,id)){
    const page=contentPages[id];
    return paragraphs('# '+page.title,page.subtitle,page.updated&&'Last updated: '+page.updated,
      ...page.blocks.flatMap(block=>['## '+block.heading,...block.paragraphs,block.list?.map(item=>'- '+item).join('\n'),block.link&&link(block.link.label,block.link.href)]));
  }
  if(Object.hasOwn(catalogSections,id)){
    const category=catalogSections[id];
    return paragraphs('# '+category.title,category.subtitle,
      tools.filter(tool=>matchesCategory(tool,category.category)).map(tool=>'- '+link(tool.name,'/tools/'+tool.slug)).join('\n'));
  }
  const guide=guides.find(guide=>path==='/guides/'+guide.slug);
  if(guide)return paragraphs('# '+guide.title,guide.description,...guide.sections.flatMap(section=>[
    '## '+section.heading,...section.paragraphs,section.steps?.map((step,index)=>`${index+1}. ${step}`).join('\n'),
  ]), '## Related tools',toolLinks(directoryTools.filter(tool=>guide.related.includes(tool.slug))).join('\n'));
  const tool=directoryTools.find(tool=>tool.path===path);
  if(tool)return paragraphs('# '+tool.name,tool.description,tool.accept&&'Accepted input: '+tool.accept,tool.notice??undefined,link('Open '+tool.name,path));
}

export function publicMarkdownResponse(path:string|null){
  const body=path&&path.length<=180?publicMarkdown(path):undefined;
  const headers={'Cache-Control':'no-store','Vary':'Accept, RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Router-Segment-Prefetch'};
  if(!body)return new Response(null,{status:404,headers});
  return new Response(body+'\n',{headers:{
    ...headers,'Content-Type':'text/markdown; charset=utf-8','X-Robots-Tag':'noindex',
  }});
}
