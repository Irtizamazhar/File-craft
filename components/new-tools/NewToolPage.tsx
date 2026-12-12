import type {Metadata} from 'next';
import type {ReactNode} from 'react';
import Link from 'next/link';
import {ArrowRight} from 'lucide-react';
import WorkspaceHeader from '@/components/tool-workspace/WorkspaceHeader';
import Faq from '@/components/Faq';
import {ToolCard} from '@/components/ToolCard';
import {directoryTools} from '@/lib/directory';
import {newTool} from '@/lib/new-tools/registry';
import {contentFor} from '@/lib/new-tools/content';
import {pageMetadata} from '@/lib/seo';
import {siteUrl} from '@/lib/site';
import styles from '@/components/everyday-tools/tools.module.css';

/** Title, description, canonical URL and Open Graph block for a new tool page, from lib/new-tools/content. */
export function newToolMetadata(slug:string):Metadata{
  const content=contentFor(slug);
  return pageMetadata({title:content.title,description:content.metaDescription,path:newTool(slug).path});
}

const LINK=/\[([^\]]+)\]\((\/[^)\s]*)\)/g;
/** Turns [label](/path) in content strings into internal links; everything else stays plain text. */
function rich(text:string):ReactNode{
  const parts:ReactNode[]=[];let last=0;
  for(const match of text.matchAll(LINK)){
    if(match.index>last)parts.push(text.slice(last,match.index));
    parts.push(<Link key={match.index} href={match[2]}>{match[1]}</Link>);
    last=match.index+match[0].length;
  }
  if(last<text.length)parts.push(text.slice(last));
  return parts.length===1?parts[0]:parts;
}
const plain=(text:string)=>text.replace(LINK,'$1');

/**
 * Page layout for the new tools, matching components/everyday-tools/ToolPage.tsx: compact header with the H1, the
 * tool itself, a guide with how-to steps, FAQs and related tools, plus WebApplication, BreadcrumbList and FAQPage data.
 */
/** `offer` describes a paid tool for the WebApplication data; tools without it stay free (price 0). */
export default function NewToolPage({slug,children,offer}:{slug:string;children:ReactNode;offer?:{price:string;description:string}}){
  const tool=newTool(slug);
  const content=contentFor(slug);
  const url=siteUrl+tool.path;
  const relatedTools=content.related.map(r=>directoryTools.find(t=>t.slug===r)).filter((t):t is NonNullable<typeof t>=>!!t);
  const faqs=content.faqs.map(([q,a])=>[q,plain(a)] as [string,string]);
  const schema=[
    {'@context':'https://schema.org','@type':'WebApplication',name:'Editgoo '+tool.name,url,description:content.metaDescription,applicationCategory:content.applicationCategory,
      operatingSystem:'Any operating system with a modern web browser',browserRequirements:'Requires JavaScript',inLanguage:'en',isAccessibleForFree:!offer,
      offers:{'@type':'Offer',price:offer?.price??'0',priceCurrency:'USD',...(offer?{description:offer.description}:{})},featureList:content.features},
    {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[
      {'@type':'ListItem',position:1,name:'Home',item:siteUrl},{'@type':'ListItem',position:2,name:'All tools',item:siteUrl+'/tools'},{'@type':'ListItem',position:3,name:tool.name,item:url}]},
    {'@context':'https://schema.org','@type':'FAQPage',mainEntity:faqs.map(([question,answer])=>({'@type':'Question',name:question,acceptedAnswer:{'@type':'Answer',text:answer}}))}
  ];
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,'\\u003c')}}/>
    <WorkspaceHeader title={content.h1}/>
    <section className={styles.section}>
      <div className="container">
        {children}
      </div>
    </section>
    <section className="simple-section">
      <div className="container guide-layout">
        <article className={'guide-article '+styles.article}>
          <h2>About the {tool.name}</h2>
          {content.intro.map((p,i)=><p key={i}>{rich(p)}</p>)}
          <h2>{content.howToHeading}</h2>
          <ol>{content.steps.map((s,i)=><li key={i}>{rich(s)}</li>)}</ol>
          {content.sections.map(section=><div key={section.heading}>
            <h2>{section.heading}</h2>
            {section.paragraphs?.map((p,i)=><p key={i}>{rich(p)}</p>)}
            {section.listHeading&&<h3>{section.listHeading}</h3>}
            {section.list&&<ul>{section.list.map((item,i)=><li key={i}>{rich(item)}</li>)}</ul>}
          </div>)}
        </article>
        <aside className={'guide-aside '+styles.aside}>
          <h2>At a glance</h2>
          {content.aside.map((note,i)=><p key={i}>{rich(note)}</p>)}
          <Link href="/tools">Browse all tools →</Link>
        </aside>
      </div>
    </section>
    <Faq items={faqs}/>
    <section className="related-section">
      <div className="container">
        <div className="section-heading"><div><span className="eyebrow">KEEP GOING</span><h2>More free tools.</h2></div><Link href="/tools" className="inline-link">View all tools <ArrowRight size={17}/></Link></div>
        <div className="tool-grid">{relatedTools.map(t=><ToolCard key={t.slug} tool={t} href={t.path}/>)}</div>
      </div>
    </section>
  </>;
}
