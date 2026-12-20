import Link from 'next/link';
import {ArrowUpRight,BookOpen,Building2,Package,ShieldCheck,Wrench,type LucideIcon} from 'lucide-react';
import Brand from './Brand';
import AnalyticsConsent from './AnalyticsConsent';
import styles from './footer.module.css';
import {chatbotsEnabled} from '@/lib/chatbot/server/ai';
import {extensions} from '@/lib/extension-marketplace';
import {guides} from '@/lib/guides';
import {sectionIds} from '@/lib/site-pages';

type FooterLink={label:string;href:string;soon?:boolean};
type Group={title:string;icon:LucideIcon;links:FooterLink[]};

/** "Coming soon" follows the real state: a published store listing, and a connected and enabled AI service. */
const groups=():Group[]=>[
  {title:'Tools',icon:Wrench,links:[{label:'PDF tools',href:'/pdf-tools'},{label:'Document tools',href:'/document-tools'},{label:'Image tools',href:'/image-tools'},{label:'Typing Speed Test',href:'/typing-test'}]},
  {title:'Product',icon:Package,links:[{label:'Features',href:'/features'},{label:'Pricing',href:'/pricing'},{label:'Edit PDF',href:'/edit-pdf'},{label:'Remove Background',href:'/remove-background'},
    {label:'Chrome extensions',href:'/extensions',soon:!extensions.some(entry=>entry.storeUrl)},{label:'AI Chatbot Builder',href:'/ai-chatbot-builder',soon:!chatbotsEnabled()}]},
  {title:'Resources',icon:BookOpen,links:[{label:'Help and how it works',href:'/help'},{label:'Helpful guides',href:'/blog'},{label:'Frequently asked questions',href:'/faq'}]},
  {title:'Company',icon:Building2,links:[{label:'About Editgoo',href:'/about'},{label:'Contact us',href:'/contact'},{label:'Security',href:'/security'}]},
  {title:'Legal',icon:ShieldCheck,links:[{label:'Privacy Policy',href:'/privacy'},{label:'Terms and Conditions',href:'/terms'},{label:'Refund Policy',href:'/refund-policy'},{label:'Cookie Policy',href:'/cookies'}]},
];

// The global "footer" class stays: the typing test's focus mode hides the footer with it.
export default function Footer(){
  return <footer className={'footer '+styles.footer}>
    <div className={styles.band}><div className={'container '+styles.bandInner}>
      <div className={styles.logo}><Brand/></div>
      <p>Online tools for PDFs, images and documents. Most tools run right in your browser.</p>
      <Link href="/tools" className={styles.cta}>All tools<ArrowUpRight size={18} aria-hidden="true"/></Link>
    </div></div>
    <nav className={'container '+styles.groups} aria-label="Footer">
      {groups().map(({title,icon:Icon,links})=><div key={title}>
        <h2><Icon size={20} aria-hidden="true"/>{title}</h2>
        <ul>{links.map(({label,href,soon})=><li key={href}><Link href={href}><span>{label}</span>{soon&&<> <small>Coming soon</small></>}</Link></li>)}</ul>
      </div>)}
    </nav>
    <div className={'container '+styles.bottom}>
      <span>© {new Date().getFullYear()} Editgoo. All rights reserved.</span>
      <AnalyticsConsent paths={[...sectionIds.map(id=>'/'+id),...guides.map(({slug})=>'/guides/'+slug)]}/>
    </div>
  </footer>;
}
