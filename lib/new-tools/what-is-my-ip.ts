/**
 * What Is My IP: normalises the address the proxy reports (X-Forwarded-For / X-Real-IP, as lib/new-tools/server/limits.ts
 * reads it) and describes it. Pure functions, no I/O; shared by the API route and the page.
 */
import {isBlockedAddress,parseIPv4,parseIPv6} from './server/ip';

export type IpInfo={ip:string;version:4|6;isPublic:boolean};

/** "::ffff:203.0.113.5" → "203.0.113.5"; strips brackets, an IPv4 port ("1.2.3.4:5678") and an IPv6 zone. */
export function normalizeIp(raw:string|null|undefined):IpInfo|null{
  let text=(raw??'').trim();
  if(!text||text.length>100||text==='unknown')return null;
  const bracketed=/^\[([^\]]+)\](?::\d+)?$/.exec(text);
  if(bracketed)text=bracketed[1];
  else if(/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(text))text=text.replace(/:\d+$/,'');
  text=text.replace(/%.*$/,'');
  const mapped=/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(text);
  if(mapped)text=mapped[1];
  if(parseIPv4(text))return {ip:text,version:4,isPublic:!isBlockedAddress(text)};
  if(parseIPv6(text))return {ip:text.toLowerCase(),version:6,isPublic:!isBlockedAddress(text)};
  return null;
}
