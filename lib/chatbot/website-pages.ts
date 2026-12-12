/**
 * AI Chatbot Builder, "Add a website": limits, names and notes shared by the background reading job, the builder UI
 * and the unit tests. No server-only imports.
 */
/** Pro: the most pages read from one website. Editgoo finds the pages by itself; the owner does not choose a number. */
export const MAX_WEBSITE_PAGES=200;
/** Reading runs in the background and stops after this long, keeping the pages read so far. */
export const WEBSITE_MINUTES=15;
/** Pages with less text than this (menus only, redirects, empty templates) are left out. */
export const MIN_PAGE_CHARS=80;

export type PageText={title:string;text:string};
export type SitePage={url:string}&PageText;

/** The site's name in the documents list, and for "same website" checks: lower case, without "www.". */
export function siteName(hostname:string){return hostname.toLowerCase().replace(/\.$/,'').replace(/^www\./,'')}
export const readingLabel=(site:string)=>`${site} (reading…)`;
export const pagesLabel=(site:string,pages:number)=>`${site} (${pages} ${pages===1?'page':'pages'})`;

/** True when a website document's name belongs to this site (with or without "www.", while reading or done). */
export function isSameSite(fileName:string,site:string){
  const name=fileName.toLowerCase();
  return name.startsWith(site+' (')||name.startsWith('www.'+site+' (');
}

/** The pages to keep, in the order the crawler found them: only pages with enough text, up to maxChars in total. */
export function collectPages(order:string[],texts:Map<string,PageText|null>,maxChars:number){
  const pages:SitePage[]=[];
  let chars=0,cut=false;
  for(const url of order){
    const page=texts.get(url);
    if(!page||page.text.length<MIN_PAGE_CHARS)continue;
    if(chars>=maxChars){cut=true;break}
    const text=page.text.slice(0,maxChars-chars);
    if(text.length<page.text.length)cut=true;
    pages.push({url,title:page.title,text});
    chars+=text.length;
  }
  return {pages,cut};
}

/**
 * A note for the documents list when not the whole site was read, or null. Notes start with "Only" because the
 * document queue keeps such notes after the AI index is built.
 */
export function websiteNote(stop:string|null|undefined,pages:number,cut:boolean){
  if(cut)return 'Only part of this website was added: it has more text than one document can hold.';
  if(stop==='page-limit')return `Only the first ${MAX_WEBSITE_PAGES} pages were read: the most for one website.`;
  if(stop==='time')return `Only ${pages} ${pages===1?'page was':'pages were'} read: reading stops after ${WEBSITE_MINUTES} minutes.`;
  return null;
}

export const progressMessage=(pages:number)=>pages
  ?`Reading the website: ${pages} ${pages===1?'page':'pages'} checked so far…`
  :'Finding the pages of the website…';
