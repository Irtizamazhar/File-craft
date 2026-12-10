import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {getGuide,guides} from '@/lib/guides';
import {requireDirectoryTool} from '@/lib/tool-recommendations';
import WorkflowLinks from '@/components/WorkflowLinks';
import {siteUrl} from '@/lib/site';
import {breadcrumbs,editgooOrganizationId,pageMetadata} from '@/lib/seo';
import {guideDescriptions} from '@/lib/seo-descriptions';
import JsonLd from '@/components/JsonLd';
// Unknown slugs render on demand and resolve to the 404 page (dynamicParams=false threw NoFallbackError).
export const dynamicParams=true;
export function generateStaticParams(){return guides.map(g=>({slug:g.slug}))}
export async function generateMetadata({params:pendingParams}:{params:Promise<{slug:string}>}):Promise<Metadata> {const params=await pendingParams;
 const guide=getGuide(params.slug);if(!guide)notFound();return pageMetadata({title:guide.title,description:guideDescriptions[guide.slug]??guide.description,path:`/guides/${guide.slug}`,type:'article'});
}
export default async function GuidePage({params:pendingParams}:{params:Promise<{slug:string}>}){const params=await pendingParams;
 const guide=getGuide(params.slug);if(!guide)notFound();
 const primaryTool=guide.toolSlug?requireDirectoryTool(guide.toolSlug):undefined;
 const relatedTools=[...new Set(guide.related)].filter(slug=>slug!==guide.toolSlug).map(requireDirectoryTool);
 const data={'@context':'https://schema.org','@type':'Article',headline:guide.title,description:guide.description,dateModified:guide.updated,datePublished:guide.updated,author:{'@type':'Organization','@id':editgooOrganizationId,name:'Editgoo'},publisher:{'@type':'Organization','@id':editgooOrganizationId,name:'Editgoo'},mainEntityOfPage:`${siteUrl}/guides/${guide.slug}`};
 return <><JsonLd data={[data,breadcrumbs([{name:'Guides',path:'/blog'},{name:guide.title,path:'/guides/'+guide.slug}])]}/>
 <section className="subpage-hero"><div className="container"><span className="eyebrow">EDITGOO GUIDES / {guide.category.toUpperCase()}</span><h1>{guide.title}</h1><p>{guide.description}</p></div></section>
 <section className="simple-section">
  <div className="container guide-layout">
   <article className="guide-article">
    <p className="guide-updated">Updated {guide.updated} · Original Editgoo guide</p>
    {guide.sections.map(({heading,paragraphs,steps,links},index)=><section key={heading}>
     <h2>{heading}</h2>
     {paragraphs.map((paragraph,i)=><p key={i}>{paragraph}</p>)}
     {index===0&&primaryTool&&<p>Open <Link className="inline-link" href={primaryTool.path}>{primaryTool.name}</Link> to follow the steps below.</p>}
     {steps&&<ol>{steps.map(step=><li key={step}>{step}</li>)}</ol>}
     {links?.map(({href,label})=><p key={href}><Link className="inline-link guide-context-link" href={href} prefetch={false}>{label}</Link></p>)}
    </section>)}
    {guide.faqs?.length?<section>
     <h2>Frequently asked questions</h2>
     {guide.faqs.map(({question,answer})=><div key={question}><h3>{question}</h3><p>{answer}</p></div>)}
    </section>:null}
   </article>
   <aside className="guide-aside">
    <h2>{relatedTools.length?'Related tools':'More guides'}</h2>
    {relatedTools.map(tool=><Link href={tool.path} key={tool.path}>{tool.slug==='image-to-text'?'Extract text from a scan saved as an image':tool.name} →</Link>)}
    <Link href="/blog">All guides →</Link>
    {!guide.toolSlug&&<p>Always review converted documents before relying on important output.</p>}
   </aside>
  </div>
 </section>
 <WorkflowLinks path={'/guides/'+guide.slug}/>
 </>
}
