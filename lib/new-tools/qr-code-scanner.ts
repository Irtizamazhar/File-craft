/**
 * QR Code Scanner: what a decoded QR payload contains (no imports, so tests can load it directly).
 * Nothing here opens links or dials numbers; the page only shows the fields and lets the user act on them.
 */
export type QrKind='url'|'wifi'|'contact'|'email'|'phone'|'sms'|'location'|'text';
export type ParsedQr={kind:QrKind;label:string;fields:[string,string][];url?:string;secret?:string};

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
        return {kind:'url',label:'Web link',fields,url:url.href};
      }
    }catch{/* not a URL */}
  }
  return {kind:'text',label:'Text',fields:[]};
}

/**
 * Scales to try on an image of w × h when looking for a QR code: the original (or downscaled to ≤ 1600 px),
 * then smaller and larger versions for codes that are tiny or very large in the frame.
 */
export function scanScales(width:number,height:number,maxSide=1600){
  const longest=Math.max(width,height);
  const base=Math.min(1,maxSide/longest);
  const scales=[base];
  if(longest*base>800)scales.push(800/longest);
  if(longest*base>400)scales.push(400/longest);
  if(longest<600)scales.push(Math.min(3,1200/longest),Math.min(2,900/longest));
  const unique:number[]=[];
  for(const s of scales){const r=Math.round(s*1000)/1000;if(r>0&&!unique.includes(r)&&Math.round(longest*r)>=21)unique.push(r)}
  return unique;
}
