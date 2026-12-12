/**
 * "Allowed websites" for a published chatbot (client-safe). Each entry is a host such as example.com or
 * shop.example.com:8080, stored without "www."; a site and its www. form both match. An empty list allows any site.
 */
export const MAX_ALLOWED_SITES=10;

/** example.com, https://www.Example.com/page or example.com:8080 -> the stored host; null when it is not a website. */
export function normalizeSite(input:string):string|null{
  const text=input.trim();
  if(!text||text.length>253)return null;
  let url:URL;
  try{url=new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text)?text:'https://'+text)}catch{return null}
  if(url.protocol!=='https:'&&url.protocol!=='http:')return null;
  if(url.username||url.password)return null;
  const host=url.hostname.toLowerCase().replace(/^www\./,'');
  if(!host||(!host.includes('.')&&host!=='localhost')||/[^a-z0-9.:\-[\]]/.test(host))return null;
  return url.port?host+':'+url.port:host;
}

/** Cleans a list from the settings form: valid hosts only, no duplicates, at most MAX_ALLOWED_SITES. */
export function cleanSites(inputs:unknown):{sites:string[];invalid:string[]}{
  const list=Array.isArray(inputs)?inputs:[];
  const sites:string[]=[],invalid:string[]=[];
  for(const item of list){
    const raw=String(item??'').trim();if(!raw)continue;
    const host=normalizeSite(raw);
    if(!host)invalid.push(raw.slice(0,80));
    else if(!sites.includes(host))sites.push(host);
  }
  return {sites:sites.slice(0,MAX_ALLOWED_SITES),invalid};
}

export const parseSites=(stored:string|null|undefined)=>(stored||'').split('\n').map(s=>s.trim()).filter(Boolean);

/** Whether a request's Origin header is one of the allowed sites. No list = any site. */
export function siteAllowed(stored:string|null|undefined,origin:string|null){
  const sites=parseSites(stored);
  if(!sites.length)return true;
  if(!origin)return false;
  let url:URL;try{url=new URL(origin)}catch{return false}
  const host=url.hostname.toLowerCase().replace(/^www\./,'')+(url.port?':'+url.port:'');
  return sites.includes(host);
}
