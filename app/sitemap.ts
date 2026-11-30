import type {MetadataRoute} from 'next';
import {tools} from '@/lib/tools';
import {guides} from '@/lib/guides';
import {siteUrl,sitePublic} from '@/lib/site';
import {everydayTools} from '@/lib/everyday-tools/registry';
import {newTools} from '@/lib/new-tools/registry';
import {contentRevisions} from '@/lib/content-revisions';
const updated=new Date('2026-11-12');
const advancedUpdated=new Date('2026-11-21');
const contentUpdated=new Date('2026-11-25');
const typingUpdated=new Date('2026-11-27');
const speedTestUpdated=new Date('2026-11-27');
const everydayUpdated=new Date('2026-11-28');
const newToolsUpdated=new Date('2026-11-30');
export default function sitemap():MetadataRoute.Sitemap {
  // Stays empty until the operator explicitly enables indexing (see sitePublic in lib/site.ts).
  if(!sitePublic)return [];
  const staticPages=['','/tools','/pdf-tools','/document-tools','/image-tools','/blog','/about','/help','/pricing','/security','/contact','/faq','/privacy','/terms','/cookies','/features','/convert-tools','/edit-pdf','/remove-background','/file-compressor','/typing-test','/internet-speed-test'];
  const recentlyRevised=['','/about','/help','/faq','/privacy','/terms','/cookies','/security','/features'];
  return [
    ...staticPages.map(p=>({url:siteUrl+p,lastModified:['/internet-speed-test','/privacy','/tools'].includes(p)?speedTestUpdated:p==='/typing-test'?typingUpdated:recentlyRevised.includes(p)?contentUpdated:['/tools','/edit-pdf','/remove-background','/file-compressor'].includes(p)?advancedUpdated:updated,changeFrequency:'monthly' as const})),
    ...tools.map(t=>({url:siteUrl+'/tools/'+t.slug,lastModified:contentUpdated,changeFrequency:'monthly' as const})),
    ...guides.map(g=>({url:siteUrl+'/guides/'+g.slug,lastModified:new Date(g.updated),changeFrequency:'monthly' as const})),
    ...everydayTools.map(t=>({url:siteUrl+t.path,lastModified:everydayUpdated,changeFrequency:'monthly' as const})),
    ...newTools.map(t=>({url:siteUrl+t.path,lastModified:newToolsUpdated,changeFrequency:'monthly' as const}))
  ].map(page=>{
    const revision=contentRevisions[page.url.slice(siteUrl.length)||'/'];
    return revision ? {...page,lastModified:new Date(revision)} : page;
  });
}
