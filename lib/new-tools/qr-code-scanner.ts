/**
 * QR Code Scanner: what a decoded QR payload contains (no imports, so tests can load it directly).
 * Nothing here opens links or dials numbers; the page only shows the fields and lets the user act on them.
 */
export type QrKind='url'|'wifi'|'contact'|'email'|'phone'|'sms'|'location'|'text'|'payment';
export type ParsedQr={kind:QrKind;label:string;fields:[string,string][];url?:string;secret?:string;paymentStatus?:string};

/** Splits on `sep` except where the separator is escaped with a backslash, then unescapes. */
function splitEscaped(text:string,sep:string){
  const parts:string[]=[];let current='';
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(c==='\\'&&i+1<text.length){current+=text[++i];continue}
    if(c===sep){parts.push(current);current='';continue}
    current+=c;
  }
  parts.push(current);
  return parts;
}

/** MECARD-style "KEY:value;KEY:value;;" records (Wi-Fi, MECARD, MATMSG). Keys are upper-cased; repeated keys are kept. */
export function parseRecord(body:string){
  const out:[string,string][]=[];
  for(const part of splitEscaped(body,';')){
    if(!part)continue;
    const colon=part.indexOf(':');
    if(colon<1)continue;
    out.push([part.slice(0,colon).toUpperCase(),part.slice(colon+1)]);
  }
  return out;
}

const first=(record:[string,string][],key:string)=>record.find(([k])=>k===key)?.[1]??'';

function parseWifi(text:string):ParsedQr{
  const record=parseRecord(text.slice(5));
  const security=first(record,'T')||'nopass';
  const fields:[string,string][]=[
    ['Network name (SSID)',first(record,'S')],
    ['Security',security==='nopass'||security===''?'None (open network)':security.toUpperCase()]
  ];
  if(first(record,'H').toLowerCase()==='true')fields.push(['Hidden network','Yes']);
  const password=first(record,'P');
  return {kind:'wifi',label:'Wi-Fi network',fields,secret:password||undefined};
}

/** vCard 2.1/3.0/4.0: unfolds continuation lines and reads the common properties. */
function parseVcard(text:string):ParsedQr{
  const lines=text.replace(/\r\n/g,'\n').replace(/\n[ \t]/g,'').split('\n');
  const fields:[string,string][]=[];
  const unescape=(v:string)=>v.replace(/\\n/gi,'\n').replace(/\\([,;\\])/g,'$1');
  const labels:Record<string,string>={FN:'Name',ORG:'Organisation',TITLE:'Job title',TEL:'Phone',EMAIL:'Email',URL:'Website',ADR:'Address',NOTE:'Note',BDAY:'Birthday'};
  let name='';
  for(const line of lines){
    const colon=line.indexOf(':');
    if(colon<1)continue;
    const property=line.slice(0,colon).split(';')[0].split('.').pop()!.toUpperCase();
    const value=line.slice(colon+1).trim();
    if(!value)continue;
    if(property==='N'&&!name){
      const [family='',given='',middle='',prefix='',suffix='']=splitEscaped(value,';');
      name=[prefix,given,middle,family,suffix].filter(Boolean).join(' ');
      continue;
    }
    const label=labels[property];
    if(!label)continue;
    if(property==='FN')name=unescape(value);
    else if(property==='ADR')fields.push([label,splitEscaped(value,';').map(s=>s.trim()).filter(Boolean).join(', ')]);
    else if(property==='ORG')fields.push([label,splitEscaped(value,';').filter(Boolean).join(', ')]);
    else fields.push([label,unescape(value)]);
  }
  if(name)fields.unshift(['Name',name]);
  return {kind:'contact',label:'Contact card (vCard)',fields};
}

function parseMecard(text:string):ParsedQr{
  const record=parseRecord(text.slice(7));
  const fields:[string,string][]=[];
  const name=first(record,'N');
  if(name){const [family,given]=name.split(',');fields.push(['Name',[given,family].filter(Boolean).map(s=>s.trim()).join(' ')])}
  const labels:Record<string,string>={ORG:'Organisation',TEL:'Phone',EMAIL:'Email',URL:'Website',ADR:'Address',NOTE:'Note',BDAY:'Birthday',NICKNAME:'Nickname'};
  for(const [key,value] of record)if(labels[key]&&value)fields.push([labels[key],value]);
  return {kind:'contact',label:'Contact card (MECARD)',fields};
}

function safeDecode(text:string){try{return decodeURIComponent(text)}catch{return text}}

function parseMailto(text:string):ParsedQr{
  const [address,query='']=text.slice(7).split('?');
  const fields:[string,string][]=[['To',safeDecode(address)]];
  for(const pair of query.split('&')){
    const [key,value='']=pair.split('=');
    const k=key.toLowerCase();
    if((k==='subject'||k==='body'||k==='cc'||k==='bcc')&&value)fields.push([k==='body'?'Message':k[0].toUpperCase()+k.slice(1),safeDecode(value.replace(/\+/g,' '))]);
  }
  return {kind:'email',label:'Email',fields};
}

/** Classifies a decoded QR text. Only http(s) URLs get a `url` (other schemes such as javascript: stay plain text). */
export function parseQrPayload(raw:string):ParsedQr{
  if(raw.startsWith('000201'))return parsePayment(raw);
  const text=raw.trim();
  const upper=text.toUpperCase();
  if(upper.startsWith('WIFI:'))return parseWifi(text);
  if(upper.startsWith('BEGIN:VCARD'))return parseVcard(text);
  if(upper.startsWith('MECARD:'))return parseMecard(text);
  if(upper.startsWith('MAILTO:'))return parseMailto(text);
  if(upper.startsWith('MATMSG:')){
    const record=parseRecord(text.slice(7));
    return {kind:'email',label:'Email',fields:[['To',first(record,'TO')],['Subject',first(record,'SUB')],['Message',first(record,'BODY')]].filter(([,v])=>v) as [string,string][]};
  }
  if(upper.startsWith('TEL:'))return {kind:'phone',label:'Phone number',fields:[['Number',safeDecode(text.slice(4))]]};
  if(upper.startsWith('SMSTO:')||upper.startsWith('SMS:')){
    const body=text.slice(text.indexOf(':')+1);
    const [number,...message]=body.split(upper.startsWith('SMSTO:')?':':'?body=');
    const fields:[string,string][]=[['Number',safeDecode(number.split('?')[0])]];
    const msg=message.join(upper.startsWith('SMSTO:')?':':'');
    if(msg)fields.push(['Message',safeDecode(msg)]);
    return {kind:'sms',label:'Text message (SMS)',fields};
  }
  if(upper.startsWith('GEO:')){
    const [coords,query='']=text.slice(4).split('?');
    const [lat,lon]=coords.split(',').map(Number);
    if(Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180){
      const fields:[string,string][]=[['Latitude',String(lat)],['Longitude',String(lon)]];
      const q=/(?:^|&)q=([^&]*)/.exec(query);
      if(q)fields.push(['Label',safeDecode(q[1].replace(/\+/g,' '))]);
      return {kind:'location',label:'Map location',fields,url:`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`};
    }
  }
  if(/^https?:\/\//i.test(text)&&!/\s/.test(text)){
    try{
      const url=new URL(text);
      if(url.protocol==='http:'||url.protocol==='https:'){
        const fields:[string,string][]=[['Website',url.hostname]];
        if(url.username||url.password)fields.push(['Warning','This link contains a user name or password before the address, a trick sometimes used to disguise the real site.']);
        if(/^xn--|\.xn--/i.test(url.hostname))fields.push(['Warning','The address uses an internationalised (punycode) domain. Check that it is the site you expect.']);
        if(url.protocol==='http:')fields.push(['Note','The link uses http://, so the connection is not encrypted.']);
        return {kind:'url',label:'Web link',fields,url:url.username||url.password?undefined:url.href};
      }
    }catch{/* not a URL */}
  }
  return {kind:'text',label:'Text',fields:[]};
}


export type Region={x:number;y:number;width:number;height:number};

export function frameRegion(width:number,height:number,video:Region,overlay:Region):Region{
  if(!video.width||!video.height||!overlay.width||!overlay.height)return {x:0,y:0,width,height};
  const scale=Math.max(video.width/width,video.height/height);
  const left=video.x+(video.width-width*scale)/2,top=video.y+(video.height-height*scale)/2;
  const margin=overlay.width*.12;
  const x=Math.max(0,Math.floor((overlay.x-left-margin)/scale)),y=Math.max(0,Math.floor((overlay.y-top-margin)/scale));
  const right=Math.min(width,Math.ceil((overlay.x+overlay.width-left+margin)/scale));
  const bottom=Math.min(height,Math.ceil((overlay.y+overlay.height-top+margin)/scale));
  return right>x&&bottom>y?{x,y,width:right-x,height:bottom-y}:{x:0,y:0,width,height};
}

function readTlv(text:string){
  const fields=new Map<string,string>();
  for(let offset=0;offset<text.length;){
    const header=text.slice(offset,offset+4);
    if(!/^\d{4}$/.test(header))return null;
    const key=header.slice(0,2),length=Number(header.slice(2));
    offset+=4;
    if(!length||offset+length>text.length||fields.has(key))return null;
    fields.set(key,text.slice(offset,offset+length));
    offset+=length;
  }
  return fields;
}

export function paymentChecksum(text:string){
  let crc=0xffff;
  for(const byte of new TextEncoder().encode(text)){
    crc^=byte<<8;
    for(let bit=0;bit<8;bit++)crc=((crc<<1)^((crc&0x8000)?0x1021:0))&0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4,'0');
}

function isPakistaniIban(value:string){
  if(!/^PK\d{2}[A-Z]{4}[A-Z0-9]{16}$/.test(value))return false;
  let remainder=0;
  for(const c of value.slice(4)+value.slice(0,4)){
    remainder=(remainder*(c>='A'?100:10)+(c>='A'?c.charCodeAt(0)-55:Number(c)))%97;
  }
  return remainder===1;
}

function parsePayment(raw:string):ParsedQr{
  const record=readTlv(raw);
  if(!record||!/^[\x20-\x7e]+$/.test(raw)||!/6304[0-9a-f]{4}$/i.test(raw)||record.get('63')?.toUpperCase()!==paymentChecksum(raw.slice(0,-4))){
    return {kind:'payment',label:'Payment-like QR',fields:[],paymentStatus:'The payment layout or checksum could not be verified. Only the original payload is shown.'};
  }
  const fields:[string,string][]=[];
  for(const [tag,label,pattern] of [
    ['59','Merchant name',/^.{1,25}$/],['60','Merchant city',/^.{1,15}$/],['58','Country code',/^[A-Z]{2}$/],
    ['53','Currency code',/^\d{3}$/],['54','Amount',/^\d{1,13}(?:\.\d{1,2})?$/],
  ] as const){
    const value=record.get(tag);
    if(value&&pattern.test(value))fields.push([label,value]);
  }
  const additional=readTlv(record.get('62')??'');
  for(const [tag,label] of [['01','Bill number'],['05','Reference']] as const){
    const value=additional?.get(tag);
    if(value)fields.push([label,value]);
  }
  // Account fields are scheme-specific. Recognize explicitly present, checksum-valid
  // Pakistani IBANs in account templates without interpreting arbitrary numeric IDs.
  const ibans=new Set<string>();
  for(const [tag,template] of record){
    if(Number(tag)<26||Number(tag)>51)continue;
    const account=readTlv(template);
    if(!account?.has('00'))continue;
    for(const [subtag,value] of account)if(subtag!=='00'&&isPakistaniIban(value))ibans.add(value);
  }
  for(const value of ibans)fields.push(['IBAN',value]);
  return {kind:'payment',label:'Merchant payment QR',fields,paymentStatus:'Checksum matches. This does not verify the merchant, account ownership or payment validity.'};
}
