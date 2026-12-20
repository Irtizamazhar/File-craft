import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import './design-system.css';
import './advanced.css';
import './premium.css';
import './account-entry.css';
import './account-ui.css';
import Header from '@/components/Header';
import ContentAds from '@/components/ContentAds';
import Footer from '@/components/Footer';
import MobileToolsNav from '@/components/MobileToolsNav';
import JsonLd from '@/components/JsonLd';
import {editgooOrganizationId,editgooUrl,editgooWebSiteId} from '@/lib/seo';
import {
  adsEnabled,adsensePublisher,googleVerification,officialBusinessAddress,officialBusinessTelephone,
  officialContactEmail,officialProfileUrls,sitePublic,siteUrl,
} from '@/lib/site';

// Self-hosted Inter (variable, SIL OFL 1.1, see public/licenses/Inter-Variable-OFL.txt). Generated family names keep it apart from the
// "Inter" that document tools load or name themselves. The extended Latin file is fetched only when a page needs it.
const inter=localFont({src:'./fonts/inter-latin.woff2',weight:'100 900',display:'swap',variable:'--font-inter',adjustFontFallback:'Arial'});
const interExt=localFont({src:'./fonts/inter-latin-ext.woff2',weight:'100 900',display:'swap',variable:'--font-inter-ext',preload:false,adjustFontFallback:false,
  declarations:[{prop:'unicode-range',value:'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF'}]});

const organization={
  '@context':'https://schema.org','@type':'Organization','@id':editgooOrganizationId,
  name:'Editgoo',url:editgooUrl,logo:editgooUrl+'/brand/editgoo-logo-square.png',
  description:'Online tools to edit, organize, compress and convert PDFs, images and documents.',
  ...(officialContactEmail ? {email:officialContactEmail} : {}),
  ...(officialBusinessTelephone ? {telephone:officialBusinessTelephone} : {}),
  ...(officialBusinessAddress ? {address:{'@type':'PostalAddress',...officialBusinessAddress}} : {}),
  ...(officialProfileUrls.length ? {sameAs:officialProfileUrls} : {}),
  contactPoint:{
    '@type':'ContactPoint',contactType:'customer support',url:editgooUrl+'/contact',
    ...(officialContactEmail ? {email:officialContactEmail} : {}),
    ...(officialBusinessTelephone ? {telephone:officialBusinessTelephone} : {}),
  },
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: 'Editgoo',
  title: { default: 'Editgoo — Free Online PDF, Image & Document Tools', template: '%s | Editgoo' },
  description: 'Free online tools to edit, merge, split, compress and convert PDFs, images and Office documents. Most tools run in your browser, with clear limits and real downloadable results.',
  robots: sitePublic ? {index:true,follow:true} : {index:false,follow:false},
  openGraph: {title:'Editgoo — Online tools for PDFs, images and documents',description:'Edit, convert and compress PDFs, images and Office files. Most tools run right in your browser.',url:siteUrl,type:'website',siteName:'Editgoo',locale:'en_US',images:[{url:'/og-image.png',width:1200,height:630,alt:'Editgoo — online tools for PDFs, images and documents'}]},
  // No twitter title/description here: they would override every page; X/Twitter falls back to each page's og: tags.
  twitter: {card:'summary_large_image',images:['/og-image.png']},
  icons: {icon:[{url:'/favicon-32.png',sizes:'32x32',type:'image/png'},{url:'/icon-192.png',sizes:'192x192',type:'image/png'}],apple:'/apple-touch-icon.png'},
  other: {
    'google-adsense-account':'ca-pub-6568259874433864',
    monetag:'09084c5029a6c6eb0d10efbbbe1fe8c1',
    ...(sitePublic && process.env.EDITGOO_BUILD_SHA ? {'editgoo-release':process.env.EDITGOO_BUILD_SHA} : {}),
  },
  ...(googleVerification ? { verification: {google:googleVerification} } : {})
};
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="en" className={inter.variable+' '+interExt.variable} suppressHydrationWarning><head>
    {/* Before first paint: shape the header's loading placeholder like the last session (see lib/session-client.ts), so the nav does not move. */}
    <script dangerouslySetInnerHTML={{__html:"try{var s=localStorage.getItem('editgoo:session');if(s)document.documentElement.dataset.session=s}catch(e){}"}}/>
    <JsonLd data={organization}/>

    <JsonLd data={{
      '@context':'https://schema.org','@type':'WebSite','@id':editgooWebSiteId,name:'Editgoo',url:siteUrl,
      description:'Online tools for PDFs, images and documents',publisher:{'@id':editgooOrganizationId},
    }}/>
  </head><body><ContentAds enabled={adsEnabled} publisher={adsensePublisher}/><Header/><a className="skip-link" href="#main-content">Skip to content</a><main id="main-content">{children}</main><Footer/><MobileToolsNav/></body></html>
}
