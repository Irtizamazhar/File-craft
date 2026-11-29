import type {Metadata} from 'next';
import Link from 'next/link';
import {Gauge} from 'lucide-react';
import Faq from '@/components/Faq';
import {pageMetadata} from '@/lib/seo';
import {siteUrl} from '@/lib/site';
import InternetSpeedTest from './InternetSpeedTest';
import './speed-test.css';

const path='/internet-speed-test';
const url=siteUrl+path;
const title='Internet Speed Test - Check Download, Upload & Ping Online';
const description="Test your internet connection with Editgoo's free online speed test. Measure real download speed, upload speed and available latency metrics using trusted testing infrastructure.";
const base=pageMetadata({title,description,path});
export const metadata:Metadata={...base,title:{absolute:title+' | Editgoo'}};

const faqs=[
  ['What does this test measure?','Sustained download and upload speed in Mbps between your browser and Cloudflare\'s network. Each direction uses six parallel connections for about ten seconds. The run is split into 20 time slices, and the slowest 30% and fastest 10% are dropped to remove connection ramp-up and short bursts. The rest are averaged. If Cloudflare cannot finish a direction, a nearby M-Lab NDT7 server measures it over one connection instead. Results reflect the network path and conditions at the time of testing.'],
  ['Where do ping and jitter come from?','Before the speed test, the tool measures round trips to Cloudflare\'s nearest edge and to nearby M-Lab servers. It reports ping and jitter for whichever server is closest, in milliseconds. For Cloudflare, ping is the median TCP round-trip time its server reports. For M-Lab, ping is the median HTTPS round trip. Jitter is the average change between consecutive round trips. If M-Lab runs the download test, ping is the minimum TCP round-trip time that M-Lab reports.'],
  ['How long does the test take?','About 25 seconds: a few seconds for ping, then about ten seconds each for download and upload. The test may use a substantial amount of data on fast connections.']
];

export default function InternetSpeedTestPage(){
  const schema=[
    {'@context':'https://schema.org','@type':['SoftwareApplication','WebApplication'],name:'Editgoo Internet Speed Test',url,description,
      applicationCategory:'UtilitiesApplication',operatingSystem:'Any operating system with a modern web browser',
      offers:{'@type':'Offer',price:'0',priceCurrency:'USD'}},
    {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[
      {'@type':'ListItem',position:1,name:'Home',item:siteUrl},
      {'@type':'ListItem',position:2,name:'Utilities',item:siteUrl+'/tools?category=Utilities'},
      {'@type':'ListItem',position:3,name:'Internet Speed Test',item:url}
    ]}
  ];
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,'\\u003c')}}/>
    <section className="container internet-page">
      <nav aria-label="Breadcrumb" className="breadcrumb"><Link href="/">Home</Link><span aria-hidden="true">›</span><Link href="/tools?category=Utilities">Utilities</Link><span aria-hidden="true">›</span><span aria-current="page">Internet Speed Test</span></nav>
      <h1><span className="internet-heading-icon" aria-hidden="true"><Gauge/></span>Internet Speed Test</h1>
      <InternetSpeedTest url={url}/>
      <div className="internet-instructions"><h2>How to test your connection</h2><p>Review the data notice and select Start Test. Keep this tab open while Editgoo measures download and then upload. Pause other large transfers if you want to measure an idle connection.</p></div>
    </section>
    <Faq items={faqs}/>
  </>;
}
