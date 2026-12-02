/**
 * DNS Checker helpers: domain validation, the DNS-over-HTTPS JSON API (Google Public DNS and Cloudflare 1.1.1.1 both
 * answer it, with CORS) and parsing of their answers. Pure functions, no I/O: the page sends the queries from the browser.
 */
export const RECORD_TYPES=['A','AAAA','CNAME','MX','TXT','NS'] as const;
export type RecordType=typeof RECORD_TYPES[number];
export const TYPE_CODES:Readonly<Record<string,number>>={A:1,NS:2,CNAME:5,SOA:6,PTR:12,MX:15,TXT:16,AAAA:28,SRV:33,CAA:257,HTTPS:65};
const CODE_NAMES=Object.fromEntries(Object.entries(TYPE_CODES).map(([name,code])=>[code,name])) as Record<number,string>;

export type Resolver={id:'google'|'cloudflare';name:string;url:(domain:string,type:RecordType)=>string;headers:Record<string,string>};
export const RESOLVERS:readonly Resolver[]=[
  {id:'google',name:'Google Public DNS',url:(d,t)=>`https://dns.google/resolve?name=${encodeURIComponent(d)}&type=${t}`,headers:{}},
  {id:'cloudflare',name:'Cloudflare 1.1.1.1',url:(d,t)=>`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(d)}&type=${t}`,headers:{accept:'application/dns-json'}}
];

/**
 * Turns what a person typed (a domain, URL or e-mail address) into an ASCII domain name, or explains why it cannot be
 * looked up. International names are converted to punycode by the URL parser.
 */
export function parseDomain(input:string):{domain:string}|{error:string}{
  let text=input.trim();
  if(!text)return {error:'Enter a domain name, for example example.com.'};
  if(text.length>300)return {error:'That domain name is too long.'};
  if(/^[^@\s]+@[^@\s]+$/.test(text))text=text.split('@')[1];
  if(!/^[a-z][a-z0-9+.-]*:\/\//i.test(text))text='http://'+text;
  let host:string;
  try{host=new URL(text).hostname}catch{return {error:'That does not look like a domain name.'}}
  host=host.replace(/\.$/,'').toLowerCase();
  if(/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)||host.startsWith('['))return {error:'Enter a domain name rather than an IP address.'};
  if(!host.includes('.'))return {error:'Enter a full domain name with an ending such as .com or .org.'};
  if(host.length>253)return {error:'That domain name is too long.'};
  const labels=host.split('.');
  if(labels.some(l=>!l||l.length>63||!/^[a-z0-9_](?:[a-z0-9_-]*[a-z0-9_])?$/.test(l)))return {error:'That domain name contains characters DNS does not allow.'};
  return {domain:host};
}

export type DnsRecord={name:string;type:string;ttl:number;data:string};
export type DnsAnswer={status:number;statusText:string;records:DnsRecord[];comment?:string};

const RCODES:Readonly<Record<number,string>>={0:'NOERROR',1:'FORMERR',2:'SERVFAIL',3:'NXDOMAIN',4:'NOTIMP',5:'REFUSED'};
export function statusMessage(status:number){
  if(status===0)return 'OK';
  if(status===3)return 'Domain does not exist (NXDOMAIN)';
  if(status===2)return 'The DNS server failed to answer (SERVFAIL), often a DNSSEC or name server problem';
  if(status===5)return 'Refused by the DNS server';
  return 'DNS error '+(RCODES[status]??status);
}

/** Validates and normalises a DoH JSON answer (Status, Answer[{name,type,TTL,data}]). Unknown shapes return null. */
export function parseDohJson(data:unknown):DnsAnswer|null{
  if(!data||typeof data!=='object')return null;
  const {Status,Answer,Comment}=data as {Status?:unknown;Answer?:unknown;Comment?:unknown};
  if(typeof Status!=='number')return null;
  const records:DnsRecord[]=[];
  if(Array.isArray(Answer)){
    for(const item of Answer.slice(0,200)){
      if(!item||typeof item!=='object')continue;
      const {name,type,TTL,data:value}=item as {name?:unknown;type?:unknown;TTL?:unknown;data?:unknown};
      if(typeof name!=='string'||typeof type!=='number'||typeof value!=='string')continue;
      records.push({name:name.replace(/\.$/,''),type:CODE_NAMES[type]??'TYPE'+type,ttl:typeof TTL==='number'?TTL:0,data:value.slice(0,4000)});
    }
  }
  const comment=typeof Comment==='string'?Comment:Array.isArray(Comment)?Comment.filter(c=>typeof c==='string').join(' '):undefined;
  return {status:Status,statusText:statusMessage(Status),records,comment};
}

/** Records of the requested type (an A lookup also returns the CNAME chain it followed; those are listed separately). */
export function splitRecords(answer:DnsAnswer,type:RecordType){
  return {
    matching:answer.records.filter(r=>r.type===type),
    chain:answer.records.filter(r=>r.type!==type)
  };
}

/** Sorted record values without TTLs, to compare what two resolvers returned. */
export function recordKey(records:readonly DnsRecord[]){
  return records.map(r=>r.data.toLowerCase().replace(/\.$/,'')).sort().join('\n');
}

/** "1 h 5 min" style TTL. */
export function formatTtl(seconds:number){
  if(seconds<60)return seconds+' s';
  if(seconds<3600)return Math.round(seconds/60)+' min';
  if(seconds<86400){const h=Math.floor(seconds/3600),m=Math.round(seconds%3600/60);return h+' h'+(m?' '+m+' min':'')}
  return Math.round(seconds/86400*10)/10+' days';
}

/** MX "10 mail.example.com." → priority and host; anything else is returned as is. */
export function parseMx(data:string){
  const match=/^(\d+)\s+(\S+)$/.exec(data.trim());
  return match?{priority:Number(match[1]),host:match[2].replace(/\.$/,'')}:null;
}
