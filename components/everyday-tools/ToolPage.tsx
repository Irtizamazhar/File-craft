import type {Metadata} from 'next';
import type {ReactNode} from 'react';
import Link from 'next/link';
import {ArrowRight} from 'lucide-react';
import WorkspaceHeader from '@/components/tool-workspace/WorkspaceHeader';
import Faq from '@/components/Faq';
import WorkflowLinks from '@/components/WorkflowLinks';
import {ToolCard} from '@/components/ToolCard';
import {directoryTools} from '@/lib/directory';
import {everydayTool} from '@/lib/everyday-tools/registry';
import {pageMetadata} from '@/lib/seo';
import {siteUrl} from '@/lib/site';
import styles from './tools.module.css';

/** Canonical URL, title template, description and Open Graph block through the shared pageMetadata helper. */
export function toolMetadata(slug:string,title:string,description:string):Metadata{
  return pageMetadata({title,description,path:everydayTool(slug).path});
}

type Props={
  slug:string;heading?:string;description:string;applicationCategory:string;features:string[];
  faqs:[string,string][];related:string[];article:ReactNode;aside:ReactNode;children:ReactNode;
};

/** Page layout shared by the standalone tools: compact header with the H1, the tool, a guide, FAQs and related tools. */
export default function ToolPage({slug,heading,description,applicationCategory,features,faqs,related,article,aside,children}:Props){
  const tool=everydayTool(slug);
  const url=siteUrl+tool.path;
  const relatedTools=related.map(r=>directoryTools.find(t=>t.slug===r)).filter((t):t is NonNullable<typeof t>=>!!t);
  const schema=[
    {'@context':'https://schema.org','@type':'WebApplication',name:'Editgoo '+tool.name,url,description,applicationCategory,
      operatingSystem:'Any operating system with a modern web browser',browserRequirements:'Requires JavaScript',inLanguage:'en',isAccessibleForFree:true,
      offers:{'@type':'Offer',price:'0',priceCurrency:'USD'},featureList:features},
    {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[
      {'@type':'ListItem',position:1,name:'Home',item:siteUrl},{'@type':'ListItem',position:2,name:'All tools',item:siteUrl+'/tools'},{'@type':'ListItem',position:3,name:tool.name,item:url}]},
    {'@context':'https://schema.org','@type':'FAQPage',mainEntity:faqs.map(([question,answer])=>({'@type':'Question',name:question,acceptedAnswer:{'@type':'Answer',text:answer}}))}
  ];
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,'\\u003c')}}/>
    <WorkspaceHeader title={heading??tool.name}/>
    <section className={styles.section}>
      <div className="container">
        {children}
      </div>
    </section>
    <section className="simple-section">
      <div className="container guide-layout">
        <article className={'guide-article '+styles.article}>{article}</article>
        <aside className={'guide-aside '+styles.aside}>{aside}<Link href="/tools">Browse all tools →</Link></aside>
      </div>
    </section>
    <Faq items={faqs}/>
    <WorkflowLinks path={tool.path}/>
    <section className="related-section">
      <div className="container">
        <div className="section-heading"><div><span className="eyebrow">KEEP GOING</span><h2>More free tools.</h2></div><Link href="/tools" className="inline-link">View all tools <ArrowRight size={17}/></Link></div>
        <div className="tool-grid">{relatedTools.map(t=><ToolCard key={t.slug} tool={t} href={t.path}/>)}</div>
      </div>
    </section>
  </>;
}
