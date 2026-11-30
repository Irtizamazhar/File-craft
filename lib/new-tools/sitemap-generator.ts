/** Shared types and output builders for the Online Sitemap Generator (used by the API route and the page). */
export type RobotsStatus='found'|'missing'|'unreachable'|'server-error';
export type RobotsInfo={status:RobotsStatus;crawlDelay:number|null};
export type StopReason='time'|'page-limit'|'aborted'|null;
export type SkipReason='robots'|'noindex'|'canonical'|'status'|'not-html'|'off-site'|'duplicate'|'error'|'blocked';
export type CrawlSkip={url:string;reason:SkipReason;detail:string};
export type SitemapPage={url:string;lastModified:string|null};
export type SitemapResult={
  start:string;hosts:string[];pages:SitemapPage[];skipped:CrawlSkip[];skippedTotal:number;
  fetched:number;unvisited:number;robots:RobotsInfo;stoppedEarly:StopReason;durationMs:number;
};

export const SITEMAP_MAX_PAGES=300;
export const SITEMAP_PAGE_OPTIONS=[25,50,100,200,300] as const;

export const SKIP_LABELS:Record<SkipReason,string>={
  robots:'Blocked by robots.txt',noindex:'Marked noindex',canonical:'Points to another canonical URL',status:'Not a 200 response',
  'not-html':'Not an HTML page','off-site':'Redirects to another site',duplicate:'Duplicate after redirect',error:'Could not be fetched',
  blocked:'Private or local address'
};

export function escapeXml(text:string){
  return text.replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&apos;'}[ch]!));
}

/** W3C date (YYYY-MM-DD) from an HTTP Last-Modified header, or null when it is missing, invalid or in the future. */
export function lastmodDate(header:string|null,now=Date.now()){
  if(!header)return null;
  const time=Date.parse(header);
  if(!Number.isFinite(time)||time>now+86_400_000||time<Date.UTC(1995,0,1))return null;
  return new Date(time).toISOString().slice(0,10);
}

/** A sitemap.xml document (sitemaps.org protocol 0.9). At most 50,000 URLs, as the protocol requires. */
export function buildSitemapXml(pages:readonly SitemapPage[],options:{lastmod?:boolean;now?:number}={}){
  const lines=['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];
  for(const page of pages.slice(0,50_000)){
    const date=options.lastmod?lastmodDate(page.lastModified,options.now):null;
    lines.push('  <url>','    <loc>'+escapeXml(page.url)+'</loc>',...(date?['    <lastmod>'+date+'</lastmod>']:[]),'  </url>');
  }
  lines.push('</urlset>','');
  return lines.join('\n');
}

export function buildUrlList(pages:readonly SitemapPage[]){
  return pages.map(page=>page.url).join('\n')+'\n';
}
