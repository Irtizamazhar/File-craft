import {directoryCategories,directoryTools} from '@/lib/directory';
import {guides} from '@/lib/guides';
import {editgooUrl} from '@/lib/seo';
import {catalogSections} from '@/lib/site-pages';

export const dynamic='force-dynamic';

export function GET(){
  const link=(label:string,path:string,description?:string)=>
    `- [${label}](${editgooUrl}${path})${description ? ': '+description : ''}`;
  const lines=[
    '# Editgoo',
    '',
    '> Online tools for working with PDFs, images, documents, audio and video, plus browser utilities and practical file guides.',
    '',
    '## Tool categories',
    '',
    link('All tools','/tools'),
    ...Object.entries(catalogSections).map(([path,section])=>link(section.metaTitle,'/'+path,section.subtitle)),
    ...directoryCategories.slice(1).map(category=>link(`${category} directory filter`,`/tools?category=${encodeURIComponent(category)}`)),
    '',
    '## Tools',
    '',
    ...directoryTools.map(tool=>link(tool.name,tool.path,tool.description)),
    '',
    '## Guides',
    '',
    link('All guides','/blog'),
    ...guides.map(guide=>link(guide.title,'/guides/'+guide.slug,guide.description)),
    '',
    '## Optional',
    '',
    link('About Editgoo','/about'),
    link('Help centre','/help'),
    link('Contact Editgoo','/contact','Official contact form for questions and tool support.'),
    link('Privacy Policy','/privacy'),
    '',
  ];
  return new Response(lines.join('\n'),{headers:{'Content-Type':'text/plain; charset=utf-8'}});
}
