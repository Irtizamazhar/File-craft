import {isBlockedAddress,isIpLiteral} from './ip';

/** Hostnames that always point at the local machine or a private network. */
const LOCAL_SUFFIXES=['.localhost','.local','.internal','.lan','.home.arpa','.intranet','.corp','.private'];
const TRACKING=/^(?:utm_[a-z0-9_]+|gclid|gbraid|wbraid|dclid|fbclid|msclkid|yclid|igshid|mc_cid|mc_eid|_ga|_gl|ref_src)$/i;

export type UrlPolicy={
  /** Accepts the port of a URL (empty string = the scheme's default port). Production allows only default ports. */
  allowPort:(port:string)=>boolean;
};
export const defaultUrlPolicy:UrlPolicy={allowPort:port=>port===''};

/** A URL refused before any network access. `blocked` marks refusals for private or local destinations. */
export class UrlRejected extends Error{constructor(message:string,public blocked=false){super(message)}}
const PRIVATE='Private, local and reserved network addresses cannot be checked.';

/**
 * Checks a URL before any network access: http/https only, no user name or password, default port only,
 * a public-looking host name (no localhost, *.local, *.internal, single-label names) and no private IP literal.
 * DNS results are checked separately at connection time (see safe-fetch.ts).
 */
export function checkUrl(input:string|URL,policy:UrlPolicy=defaultUrlPolicy):URL{
  let url:URL;
  try{url=new URL(String(input))}catch{throw new UrlRejected('Enter a complete web address, such as https://example.com.')}
  if(url.protocol!=='http:'&&url.protocol!=='https:')throw new UrlRejected('Only http:// and https:// addresses can be checked.');
  if(url.username||url.password)throw new UrlRejected('Addresses with a user name or password are not supported.');
  if(!policy.allowPort(url.port))throw new UrlRejected('Only websites on the standard ports (80 for http, 443 for https) can be checked.');
  const host=url.hostname.toLowerCase().replace(/\.$/,'');
  if(!host)throw new UrlRejected('The address has no host name.');
  if(isIpLiteral(host)){
    if(isBlockedAddress(host))throw new UrlRejected(PRIVATE,true);
    return url;
  }
  if(host==='localhost'||LOCAL_SUFFIXES.some(suffix=>host.endsWith(suffix)))throw new UrlRejected(PRIVATE,true);
  if(!host.includes('.'))throw new UrlRejected('Enter a public website address with a full domain name, such as example.com.');
  if(!/^[a-z0-9.-]+$/.test(host)||host.split('.').some(label=>!label||label.length>63||label.startsWith('-')||label.endsWith('-')))
    throw new UrlRejected('The host name is not valid.');
  return url;
}

/** Turns what a person typed into a URL: adds https:// when no scheme was given. */
export function parseUserUrl(input:string,policy:UrlPolicy=defaultUrlPolicy){
  const text=input.trim();
  if(!text)throw new UrlRejected('Enter the address of the website.');
  if(text.length>2000)throw new UrlRejected('The address is too long.');
  const withScheme=/^[a-z][a-z0-9+.-]*:/i.test(text)&&!/^[^:/]+:\d+(?:[/?#]|$)/.test(text)?text:'https://'+text;
  return checkUrl(withScheme,policy);
}

/** Canonical form used for de-duplication: no fragment, optional removal of tracking parameters, "/" for an empty path. */
export function normalizeUrl(input:URL|string,options:{stripTracking?:boolean}={}){
  const url=new URL(String(input));
  url.hash='';
  if(options.stripTracking){
    for(const key of [...url.searchParams.keys()])if(TRACKING.test(key))url.searchParams.delete(key);
  }
  if(![...url.searchParams.keys()].length)url.search='';
  if(!url.pathname)url.pathname='/';
  return url.href;
}

/** The host and its www/apex counterpart count as the same site; every other host (including other subdomains) does not. */
export function siteHosts(start:URL){
  const host=start.hostname.toLowerCase();
  if(isIpLiteral(host))return new Set([host]);
  return new Set([host,host.startsWith('www.')?host.slice(4):'www.'+host]);
}
