/**
 * IP address classification for the crawler tools (SSRF protection). Only globally routable unicast addresses are
 * allowed; everything private, local, reserved, multicast, documentation, benchmarking or translated is blocked.
 * Pure functions, no I/O, so they can be unit tested.
 */

/** Parses dotted-quad IPv4 (exactly four decimal parts, 0-255). Returns null for anything else. */
export function parseIPv4(text:string):number[]|null{
  const parts=text.split('.');
  if(parts.length!==4)return null;
  const out:number[]=[];
  for(const part of parts){
    if(!/^\d{1,3}$/.test(part))return null;
    const value=Number(part);
    if(value>255)return null;
    out.push(value);
  }
  return out;
}

/** Parses IPv6 (with :: compression and an optional dotted IPv4 tail) into eight 16-bit groups. Zone ids are refused. */
export function parseIPv6(text:string):number[]|null{
  let value=text.trim().toLowerCase();
  if(value.startsWith('[')&&value.endsWith(']'))value=value.slice(1,-1);
  if(!value||value.includes('%'))return null;
  let tail:number[]=[];
  const lastColon=value.lastIndexOf(':');
  if(lastColon<0)return null;
  if(value.slice(lastColon+1).includes('.')){
    const v4=parseIPv4(value.slice(lastColon+1));
    if(!v4)return null;
    tail=[(v4[0]<<8)|v4[1],(v4[2]<<8)|v4[3]];
    // Keep "::" when the IPv4 part follows it directly; otherwise drop the separator before the IPv4 part.
    value=value.slice(0,lastColon+1);
    if(!value.endsWith('::'))value=value.slice(0,-1);
  }
  const halves=value.split('::');
  if(halves.length>2)return null;
  const parse=(chunk:string)=>chunk===''?[]:chunk.split(':').map(group=>/^[0-9a-f]{1,4}$/.test(group)?parseInt(group,16):NaN);
  const head=parse(halves[0]);
  const rest=halves.length===2?parse(halves[1]):[];
  if([...head,...rest].some(Number.isNaN))return null;
  const total=head.length+rest.length+tail.length;
  if(halves.length===2){
    if(total>7)return null;
    return [...head,...new Array(8-total).fill(0),...rest,...tail];
  }
  if(total!==8)return null;
  return [...head,...tail];
}

type V4Range=[number,number,number,number,number];
const BLOCKED_V4:V4Range[]=[
  [0,0,0,0,8],[10,0,0,0,8],[100,64,0,0,10],[127,0,0,0,8],[169,254,0,0,16],[172,16,0,0,12],[192,0,0,0,24],[192,0,2,0,24],
  [192,88,99,0,24],[192,168,0,0,16],[198,18,0,0,15],[198,51,100,0,24],[203,0,113,0,24],[224,0,0,0,4],[240,0,0,0,4]
];
const v4Number=(p:number[])=>((p[0]<<24)>>>0)+(p[1]<<16)+(p[2]<<8)+p[3];

export function isBlockedIPv4(parts:number[]){
  const value=v4Number(parts);
  return BLOCKED_V4.some(([a,b,c,d,bits])=>{
    const mask=bits===0?0:(0xffffffff<<(32-bits))>>>0;
    return ((value&mask)>>>0)===((v4Number([a,b,c,d])&mask)>>>0);
  });
}

function inV6(groups:number[],prefix:number[],bits:number){
  for(let i=0;i<8&&bits>0;i++){
    const take=Math.min(16,bits);
    const mask=(0xffff<<(16-take))&0xffff;
    if((groups[i]&mask)!==((prefix[i]??0)&mask))return false;
    bits-=take;
  }
  return true;
}
const embeddedV4=(hi:number,lo:number)=>[hi>>8,hi&255,lo>>8,lo&255];

export function isBlockedIPv6(groups:number[]){
  // IPv4-mapped (::ffff:a.b.c.d) and IPv4-compatible (::a.b.c.d): judge the embedded IPv4 address.
  if(inV6(groups,[0,0,0,0,0,0xffff],96))return isBlockedIPv4(embeddedV4(groups[6],groups[7]));
  if(inV6(groups,[0,0,0,0,0,0],96))return true; // ::, ::1 and deprecated IPv4-compatible addresses
  // NAT64 well-known prefix: the embedded IPv4 decides. Local-use NAT64 (64:ff9b:1::/48) is always blocked.
  if(inV6(groups,[0x64,0xff9b,1],48))return true;
  if(inV6(groups,[0x64,0xff9b],96))return isBlockedIPv4(embeddedV4(groups[6],groups[7]));
  // 6to4: 2002:AABB:CCDD::/48 carries the IPv4 address AA.BB.CC.DD.
  if(inV6(groups,[0x2002],16))return isBlockedIPv4(embeddedV4(groups[1],groups[2]));
  // Only global unicast (2000::/3) is allowed at all; this excludes fc00::/7, fe80::/10, fec0::/10, ff00::/8, 100::/64.
  if(!inV6(groups,[0x2000],3))return true;
  const blocked:[number[],number][]=[
    [[0x2001,0],32],      // Teredo (embeds an obfuscated address)
    [[0x2001,2,0],48],    // benchmarking
    [[0x2001,0x10],28],   // ORCHID
    [[0x2001,0x20],28],   // ORCHIDv2
    [[0x2001,0xdb8],32],  // documentation
    [[0x3fff],20]         // documentation (RFC 9637)
  ];
  return blocked.some(([prefix,bits])=>inV6(groups,prefix,bits));
}

/** True for any address the crawler must not connect to. Unparseable input counts as blocked. */
export function isBlockedAddress(address:string){
  const v4=parseIPv4(address);
  if(v4)return isBlockedIPv4(v4);
  const v6=parseIPv6(address);
  if(v6)return isBlockedIPv6(v6);
  return true;
}

/** True when the text is an IP literal (IPv4 dotted quad or IPv6, with or without brackets). */
export function isIpLiteral(host:string){
  return !!parseIPv4(host)||!!parseIPv6(host);
}
