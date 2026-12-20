import type {Metadata} from 'next';
import Image from 'next/image';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {extensionBySlug,extensions} from '@/lib/extension-marketplace';
import {pageMetadata} from '@/lib/seo';
import css from '@/components/extension-marketplace.module.css';

type Props={params:Promise<{slug:string}>};
export const dynamicParams=false;
export const generateStaticParams=()=>extensions.map(({slug})=>({slug}));

export async function generateMetadata({params}:Props):Promise<Metadata>{
  const {slug}=await params;
  const extension=extensionBySlug(slug);
  if(!extension)return {};
  return {
    ...pageMetadata({title:extension.short+' for Chrome',description:extension.description,path:'/extensions/'+slug}),
    // Kept out of search results until it can be installed.
    ...(extension.storeUrl?{}:{robots:{index:false,follow:true}}),
  };
}

const access:Readonly<Record<string,string>>={
  activeTab:'Work on the tab you are looking at, only after you select the extension.',
  alarms:'Run a timed task, such as a reminder or checking your sign-in.',
  browsingData:'Clear the browsing data you choose.',
  contextMenus:'Add an item to the right-click menu.',
  cookies:'Read and delete the cookies you choose to manage.',
  declarativeNetRequest:'Block or change web requests with Chrome’s built-in rules.',
  declarativeNetRequestWithHostAccess:'Block or change web requests on the sites you allow.',
  downloads:'Save files and manage downloads.',
  'downloads.open':'Open a downloaded file when you select it.',
  history:'Show or delete your browsing history.',
  idle:'Notice when the computer is not in use.',
  notifications:'Show notifications.',
  offscreen:'Use a hidden page for tasks such as audio.',
  scripting:'Run on the pages where you use it.',
  storage:'Keep your settings on this device.',
  tabCapture:'Use the sound of the current tab.',
  tabGroups:'Read and change tab groups.',
  tabs:'See the titles and addresses of your open tabs.',
  tts:'Read text aloud.',
  unlimitedStorage:'Keep more data on this device.',
  'https://www.editgoo.com/*':'Check that you are signed in to your Editgoo account.',
  'https://www.youtube.com/*':'Work on YouTube pages.',
  'https://web.whatsapp.com/*':'Work on WhatsApp Web.',
  '<all_urls>':'Work on the websites you visit.',
};
const explain=(permission:string)=>(access[permission.replace(' (optional)','')]??'')+(permission.endsWith(' (optional)')?' Chrome asks you first.':'');

export default async function ExtensionPage({params}:Props){
  const {slug}=await params;
  const extension=extensionBySlug(slug);
  if(!extension)notFound();
  const related=extensions.filter(item=>item.category===extension.category&&item.slug!==slug).slice(0,4);
  return <>
    <section className="subpage-hero"><div className="container">
      <span className="eyebrow">EDITGOO / EXTENSIONS / {extension.category.toUpperCase()}</span>
      <Image className={css.icon} src={'/extension-icons/'+slug+'.png'} width={48} height={48} alt="" unoptimized/>
      <h1>{extension.short}</h1>
      <p>{extension.description}</p>
      {extension.storeUrl
        ?<p><a className="btn btn-primary" href={extension.storeUrl} target="_blank" rel="noopener noreferrer">Add to Chrome</a> <Link className="btn btn-outline" href={'/extensions?activate='+slug}>Activate for my account</Link></p>
        :<p><span className={css.soon}>Coming soon</span> It is not in the Chrome Web Store yet, so it cannot be installed today.</p>}
    </div></section>
    <section className="simple-section"><div className={'container '+css.detail}>
      <div><h2>Permissions</h2><dl className={css.permissions}>{extension.permissions.map(permission=><div key={permission}><dt>{permission}</dt><dd>{explain(permission)}</dd></div>)}</dl></div>
      <div><h2>Account and price</h2><p>Free. It works after you sign in to a free Editgoo account and turn it on. If you sign out, it stops until you sign in again.</p>
        <h2>Privacy</h2><p>Editgoo stores that the extension is on for your account and the days you used it. It does not receive the pages you visit or what you do in them. See the <Link className="inline-link" href="/privacy">Privacy Policy</Link>.</p>
        <p>Version {extension.version}</p></div>
    </div>
    {related.length>0&&<div className="container"><h2>More in {extension.category}</h2><ul className={css.related}>{related.map(item=><li key={item.slug}><Link className="inline-link" href={'/extensions/'+item.slug}>{item.short}</Link></li>)}</ul></div>}
    <p className="container"><Link className="inline-link" href="/extensions">All extensions</Link></p></section>
  </>;
}
