import http from 'node:http';
import https from 'node:https';
import {lookup as dnsLookup} from 'node:dns/promises';
import {isIP} from 'node:net';
import type {LookupFunction} from 'node:net';
import {isBlockedAddress} from './ip';
import {checkUrl,defaultUrlPolicy,UrlRejected,type UrlPolicy} from './url-policy';

/**
 * Outbound HTTP for the crawler tools with SSRF protection:
 * - the URL is checked first (http/https, default port, no credentials, no local host names or private IP literals);
 * - the host name is resolved and the request is refused if ANY resolved address is private, local or reserved;
 * - the connection is pinned to the checked address through a custom `lookup`, so a second DNS answer (DNS rebinding)
 *   cannot change where the socket connects; TLS still verifies the certificate for the host name (SNI);
 * - redirects are followed manually and every hop goes through the same checks;
 * - each request has a timeout and the body is read only for wanted content types, up to a byte limit.
 * Resolver, address check and port policy can be replaced for tests (dependency injection); production code uses the
 * defaults exported here.
 */
export const USER_AGENT='EditgooBot/1.0 (+https://www.editgoo.com/sitemap-generator)';

export type FailureKind='blocked'|'invalid'|'dns'|'timeout'|'tls'|'redirects'|'network'|'aborted';
export class FetchFailure extends Error{constructor(public kind:FailureKind,message:string){super(message)}}

export type Address={address:string;family:4|6};
export type Resolver=(host:string)=>Promise<Address[]>;
export type FetchDeps={resolve:Resolver;isBlocked:(address:string)=>boolean;urlPolicy:UrlPolicy};
export type FetchRequest={
  method?:'GET'|'HEAD';
  /** Largest body to keep; reading stops (and `truncated` is set) beyond it. */
  maxBytes?:number;
  timeoutMs?:number;
  maxRedirects?:number;
  signal?:AbortSignal;
  /** Whether to read the body for this Content-Type. Without it the response is closed after the headers. */
  readBody?:(contentType:string)=>boolean;
};
export type FetchResult={url:string;status:number;contentType:string;lastModified:string|null;body:Buffer|null;truncated:boolean;redirects:string[]};
export type SafeFetch=((input:string|URL,request?:FetchRequest)=>Promise<FetchResult>)&{
  /** Runs the URL and DNS checks without connecting; resolves with the checked URL or throws a FetchFailure. */
  preflight?:(input:string|URL)=>Promise<URL>;
};

const defaultResolver:Resolver=async host=>(await dnsLookup(host,{all:true,verbatim:true})).map(a=>({address:a.address,family:a.family===6?6:4}));
const REDIRECT=new Set([301,302,303,307,308]);

function classify(error:unknown):FetchFailure{
  if(error instanceof FetchFailure)return error;
  const code=String((error as {code?:unknown})?.code??'');
  if(code==='ENOTFOUND'||code==='EAI_AGAIN'||code==='ENODATA')return new FetchFailure('dns','The domain name could not be found.');
  if(code==='ETIMEDOUT'||code==='ESOCKETTIMEDOUT')return new FetchFailure('timeout','The server took too long to respond.');
  if(/CERT|SSL|TLS|SELF_SIGNED|UNABLE_TO_VERIFY|HOSTNAME|ALTNAME/.test(code))return new FetchFailure('tls','The secure connection failed (certificate or TLS error).');
  if(code==='ECONNREFUSED')return new FetchFailure('network','The server refused the connection.');
  if(code==='ECONNRESET'||code==='EPIPE')return new FetchFailure('network','The connection was closed unexpectedly.');
  if(code.startsWith('HPE_'))return new FetchFailure('network','The server sent an invalid HTTP response.');
  if(code==='EHOSTUNREACH'||code==='ENETUNREACH')return new FetchFailure('network','The server could not be reached.');
  return new FetchFailure('network','The request failed.');
}

export function createSafeFetch(overrides:Partial<FetchDeps>={}):SafeFetch{
  const deps:FetchDeps={resolve:defaultResolver,isBlocked:isBlockedAddress,urlPolicy:defaultUrlPolicy,...overrides};

  function check(input:string|URL){
    try{return checkUrl(input,deps.urlPolicy)}
    catch(error){
      if(error instanceof UrlRejected)throw new FetchFailure(error.blocked?'blocked':'invalid',error.message);
      throw new FetchFailure('invalid','The address is not valid.');
    }
  }

  async function destination(url:URL):Promise<Address>{
    const host=url.hostname.replace(/^\[|\]$/g,'');
    const family=isIP(host);
    let addresses:Address[];
    if(family)addresses=[{address:host,family:family===6?6:4}];
    else{
      try{addresses=await deps.resolve(host)}catch{throw new FetchFailure('dns','The domain name could not be found.')}
    }
    if(!addresses.length)throw new FetchFailure('dns','The domain name could not be found.');
    if(addresses.some(a=>deps.isBlocked(a.address)))throw new FetchFailure('blocked','Not checked: the address points to a private, local or reserved network.');
    return addresses.find(a=>a.family===4)??addresses[0];
  }

  function once(url:URL,address:Address,method:'GET'|'HEAD',options:Required<Pick<FetchRequest,'maxBytes'|'timeoutMs'>>&FetchRequest){
    return new Promise<{status:number;headers:http.IncomingHttpHeaders;body:Buffer|null;truncated:boolean}>((resolve,reject)=>{
      let settled=false;
      const finish=(fn:()=>void)=>{if(settled)return;settled=true;clearTimeout(timer);options.signal?.removeEventListener('abort',onAbort);fn()};
      const host=url.hostname.replace(/^\[|\]$/g,'');
      // Connect only to the address that was checked, whatever the system resolver would answer now.
      const lookup=((_hostname:string,lookupOptions:{all?:boolean},callback:(...args:unknown[])=>void)=>{
        if(lookupOptions?.all)callback(null,[{address:address.address,family:address.family}]);
        else callback(null,address.address,address.family);
      }) as unknown as LookupFunction;
      const secure=url.protocol==='https:';
      const request=(secure?https:http).request({
        protocol:url.protocol,host,port:url.port||(secure?443:80),method,path:url.pathname+url.search,agent:false,lookup,
        ...(secure&&!isIP(host)?{servername:host}:{}),
        headers:{'User-Agent':USER_AGENT,Accept:'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5','Accept-Encoding':'identity','Accept-Language':'en'}
      },response=>{
        const status=response.statusCode??0;
        const type=String(response.headers['content-type']??'').toLowerCase();
        const wantBody=method==='GET'&&!REDIRECT.has(status)&&!!options.readBody?.(type);
        if(!wantBody){response.destroy();finish(()=>resolve({status,headers:response.headers,body:null,truncated:false}));return}
        const chunks:Buffer[]=[];let size=0;
        response.on('data',(chunk:Buffer)=>{
          if(size+chunk.length>options.maxBytes){
            chunks.push(chunk.subarray(0,options.maxBytes-size));size=options.maxBytes;
            response.destroy();
            finish(()=>resolve({status,headers:response.headers,body:Buffer.concat(chunks),truncated:true}));
            return;
          }
          chunks.push(chunk);size+=chunk.length;
        });
        response.on('end',()=>finish(()=>resolve({status,headers:response.headers,body:Buffer.concat(chunks),truncated:false})));
        response.on('error',error=>finish(()=>reject(classify(error))));
        // Closed before the end (connection dropped): keep what arrived and mark it incomplete.
        response.on('close',()=>finish(()=>resolve({status,headers:response.headers,body:Buffer.concat(chunks),truncated:true})));
      });
      const timer=setTimeout(()=>{const failure=new FetchFailure('timeout','The server took too long to respond.');request.destroy(failure);finish(()=>reject(failure))},Math.max(1,options.timeoutMs));
      const onAbort=()=>{const failure=new FetchFailure('aborted','The check was stopped.');request.destroy(failure);finish(()=>reject(failure))};
      if(options.signal?.aborted){onAbort();return}
      options.signal?.addEventListener('abort',onAbort,{once:true});
      request.on('error',error=>finish(()=>reject(classify(error))));
      request.end();
    });
  }

  const safeFetch:SafeFetch=async function safeFetch(input,request={}){
    const options={maxBytes:3*1024*1024,timeoutMs:10_000,maxRedirects:5,...request};
    let method=request.method??'GET';
    let url=check(input);
    const redirects:string[]=[];
    for(let hop=0;;hop++){
      const address=await destination(url);
      const response=await once(url,address,method,options);
      const location=response.headers.location;
      if(REDIRECT.has(response.status)&&location){
        if(hop>=options.maxRedirects)throw new FetchFailure('redirects','Too many redirects.');
        let next:URL;
        try{next=new URL(location,url)}catch{throw new FetchFailure('network','The server sent an invalid redirect.')}
        url=check(next);
        if(response.status===303&&method!=='HEAD')method='GET';
        redirects.push(url.href);
        continue;
      }
      const lastModified=response.headers['last-modified'];
      return {
        url:url.href,status:response.status,contentType:String(response.headers['content-type']??'').toLowerCase(),
        lastModified:typeof lastModified==='string'?lastModified:null,body:response.body,truncated:response.truncated,redirects
      };
    }
  };
  safeFetch.preflight=async input=>{const url=check(input);await destination(url);return url};
  return safeFetch;
}

export const isHtml=(contentType:string)=>/^(?:text\/html|application\/xhtml\+xml)\b/.test(contentType);
