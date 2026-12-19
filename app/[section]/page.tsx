import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import ToolCatalog from '@/components/ToolCatalog';
import PublicPricing from '@/components/PublicPricing';
import Faq, {siteQuestions} from '@/components/Faq';
import ContactForm from '@/components/ContactForm';
import JsonLd from '@/components/JsonLd';
import WorkflowLinks from '@/components/WorkflowLinks';
import {guides} from '@/lib/guides';
import {officialContactEmail} from '@/lib/site';
import {matchesCategory,tools} from '@/lib/tools';
import {catalogSections,contentPages,sectionIds,isSection} from '@/lib/site-pages';
import {itemList,pageMetadata} from '@/lib/seo';
import {sectionDescriptions} from '@/lib/seo-descriptions';
import {getCategoryContent} from '@/lib/category-content';

// Unknown sections render on demand and resolve to the 404 page through notFound().
// (dynamicParams=false made unknown paths throw NoFallbackError during ISR revalidation.)
export const dynamicParams=true;

type Props={params:Promise<{section:string}>};

const componentMeta:Record<string,{title:string;description:string}>={
  pricing:{title:'Pricing',description:'Use Editgoo’s free tools or compare the upcoming Starter and Pro All-in-One monthly and three-month prices.'},
  contact:{title:'Contact us',description:'Send the Editgoo team a question, suggestion or problem report.'},
  faq:{title:'Frequently asked questions',description:'Answers about Editgoo tools, file privacy, limits, accounts and output quality.'},
  blog:{title:'Guides',description:'Original Editgoo guides for working with PDFs and images, checking internet speed, practising typing and making QR codes.'},
};

export function generateStaticParams(){
  // Always a non-empty, static list; nothing here depends on a network or database call.
  return sectionIds.map(section=>({section}));
}

export async function generateMetadata({params}:Props):Promise<Metadata>{
  const {section}=await params;
  if(!isSection(section))notFound();
  const canonical='/'+section;
  const catalog=catalogSections[section],page=contentPages[section],component=componentMeta[section];
  const title=catalog?.metaTitle||page?.metaTitle||component.title;
  const description=getCategoryContent(section)?.description??sectionDescriptions[section]??(catalog?.subtitle||page?.description||component.description);
  return pageMetadata({title,description,path:canonical});
}

export default async function Section({params}:Props){
  const {section:id}=await params;
  if(!isSection(id))notFound();

  const catalog=catalogSections[id];
  if(catalog){
    const entries=tools.filter(tool=>matchesCategory(tool,catalog.category)).map(tool=>({name:tool.name,path:'/tools/'+tool.slug}));
    const editorial=getCategoryContent(id);
    return <>
      <JsonLd data={itemList(catalog.metaTitle,entries)}/>
      <section className="subpage-hero"><div className="container"><span className="eyebrow">{catalog.eyebrow}</span><h1>{editorial?.heading??catalog.title}</h1><p>{catalog.subtitle}</p></div></section>
      <ToolCatalog heading={false} initial={catalog.category}/>
      {editorial&&<section className="simple-section"><article className="container narrow guide-article">{editorial.article}</article></section>}
      <WorkflowLinks path={'/'+id}/>
    </>;
  }
  if(id==='pricing')return <PublicPricing/>;
  if(id==='faq')return <><section className="subpage-hero"><div className="container"><span className="eyebrow">FAQ</span><h1>Good questions. Clear answers.</h1><p>The essentials about Editgoo tools, your files and your account. For step-by-step help, see the <Link href="/help">help centre</Link>.</p></div></section><Faq items={siteQuestions}/></>;
  if(id==='blog')return <><JsonLd data={itemList('Editgoo guides',guides.map(guide=>({name:guide.title,path:'/guides/'+guide.slug})))}/><section className="subpage-hero"><div className="container"><span className="eyebrow">EDITGOO GUIDES</span><h1>Practical guides.</h1><p>Walkthroughs for working with files, testing your connection, practising typing and making QR codes.</p></div></section><section className="simple-section"><div className="container guide-index">{guides.map(g=><Link key={g.slug} href={'/guides/'+g.slug}><span className="eyebrow">{g.category}</span><h2>{g.title}</h2><p>{g.description}</p><span className="inline-link">Read guide →</span></Link>)}</div></section></>;
  if(id==='contact')return <><section className="subpage-hero"><div className="container"><span className="eyebrow">CONTACT US</span><h1>Let’s talk files.</h1><p>Questions, suggestions or a problem with a tool? Send us a message. Please do not include passwords or confidential documents.</p></div></section><div className="container simple-section narrow"><ContactForm/>{officialContactEmail&&<p><a className="inline-link" href={'mailto:'+encodeURIComponent(officialContactEmail).replace(/%40/g,'@')}>{officialContactEmail}</a></p>}</div></>;

  const page=contentPages[id];
  if(!page)notFound();
  return <><section className="subpage-hero"><div className="container"><span className="eyebrow">{page.eyebrow}</span><h1>{page.title}</h1><p>{page.subtitle}</p>{page.updated&&<p className="page-updated">Last updated: {page.updated}</p>}</div></section>
  <section className={id==='privacy'?'simple-section privacy-policy':'simple-section'}><div className="container article-list">{page.blocks.map((block,i)=><article key={block.heading} id={block.id}><span className="article-number">{String(i+1).padStart(2,'0')}</span><div><h2>{block.heading}</h2>{block.paragraphs.map(text=><p key={text}>{text}</p>)}{block.link&&<p><a className="inline-link" href={block.link.href}>{block.link.label}</a></p>}{block.list&&<ul>{block.list.map(item=><li key={item}>{item}</li>)}</ul>}</div></article>)}</div></section></>;
}
