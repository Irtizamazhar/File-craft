/**
 * Builds the text encoded in a QR code for each content type, using the formats phone camera apps understand:
 * URLs, tel:, mailto:, SMSTO:, WIFI: (ZXing format), vCard 3.0, wa.me links and geo: or map links.
 */
export type QrType='url'|'text'|'phone'|'email'|'wifi'|'vcard'|'sms'|'whatsapp'|'location';
export type QrFields=Record<string,string>;
export type QrPayload={ok:true;data:string}|{ok:false;error:string};

export const MAX_TEXT=2000;
const fail=(error:string):QrPayload=>({ok:false,error});
const ok=(data:string):QrPayload=>({ok:true,data});
const value=(fields:QrFields,key:string)=>(fields[key]??'').trim();
const byteLength=(text:string)=>new TextEncoder().encode(text).length;

/** Keeps a leading + and the digits. Returns null when the number has fewer than 3 or more than 15 digits. */
export function normalizePhone(raw:string){
  const text=raw.trim();
  if(!text||/[^\d\s+().\-]/.test(text)||text.lastIndexOf('+')>0)return null;
  const digits=text.replace(/\D/g,'');
  if(digits.length<3||digits.length>15)return null;
  return (text.startsWith('+')?'+':'')+digits;
}

export function normalizeUrl(raw:string){
  const text=raw.trim();
  if(!text||/\s/.test(text))return null;
  const candidate=/^[a-z][a-z\d+.-]*:/i.test(text)?text:'https://'+text;
  try{
    const url=new URL(candidate);
    if(!['http:','https:'].includes(url.protocol)||!url.hostname||!/\.|^localhost$/.test(url.hostname))return null;
    return candidate;
  }catch{return null}
}

const EMAIL=/^[^\s@?&#,;:<>()[\]\\"]+@[^\s@?&#,;:<>()[\]\\"]+\.[^\s@?&#,;:<>()[\]\\"]{2,}$/;
export const isEmail=(text:string)=>EMAIL.test(text)&&text.length<=254;

/** Escapes \ ; , : and " for the WIFI: format. */
export const escapeWifi=(text:string)=>text.replace(/([\\;,:"])/g,'\\$1');
/** Escapes text values for vCard 3.0 (RFC 2426). */
export const escapeVcard=(text:string)=>text.replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/([,;])/g,'\\$1');

export function buildPayload(type:QrType,fields:QrFields):QrPayload{
  switch(type){
    case 'url':{
      const url=normalizeUrl(value(fields,'url'));
      if(!url)return fail('Enter a valid web address, for example https://example.com.');
      if(url.length>MAX_TEXT)return fail(`Web addresses can be up to ${MAX_TEXT} characters.`);
      return ok(url);
    }
    case 'text':{
      const text=fields.text??'';
      if(!text.trim())return fail('Enter the text to encode.');
      if(text.length>MAX_TEXT)return fail(`Text can be up to ${MAX_TEXT} characters.`);
      return ok(text);
    }
    case 'phone':{
      const phone=normalizePhone(value(fields,'phone'));
      return phone?ok('tel:'+phone):fail('Enter a phone number with 3 to 15 digits. Include the country code, for example +44 20 7946 0958.');
    }
    case 'email':{
      const to=value(fields,'email');
      if(!isEmail(to))return fail('Enter a valid email address, for example name@example.com.');
      const subject=value(fields,'subject'),body=fields.body??'';
      if(subject.length+body.length>MAX_TEXT)return fail(`The subject and message can be up to ${MAX_TEXT} characters together.`);
      const query=[subject&&'subject='+encodeURIComponent(subject),body.trim()&&'body='+encodeURIComponent(body)].filter(Boolean).join('&');
      return ok('mailto:'+to+(query?'?'+query:''));
    }
    case 'wifi':{
      const ssid=fields.ssid??'',password=fields.password??'',security=fields.security||'WPA';
      if(!ssid.trim())return fail('Enter the network name (SSID).');
      if(byteLength(ssid)>32)return fail('A Wi-Fi network name can be up to 32 bytes long.');
      if(!['WPA','WEP','nopass'].includes(security))return fail('Choose a security type.');
      if(security==='WPA'&&!(/^[\x20-\x7e]{8,63}$/.test(password)||/^[0-9a-f]{64}$/i.test(password)))return fail('A WPA/WPA2/WPA3 password has 8 to 63 characters.');
      if(security==='WEP'&&!(/^[\x20-\x7e]{5}$|^[\x20-\x7e]{13}$/.test(password)||/^[0-9a-f]{10}$|^[0-9a-f]{26}$/i.test(password)))return fail('A WEP key has 5 or 13 characters, or 10 or 26 hexadecimal digits.');
      const hidden=fields.hidden==='true'?'H:true;':'';
      return ok(`WIFI:T:${security};S:${escapeWifi(ssid)};${security==='nopass'?'':`P:${escapeWifi(password)};`}${hidden};`);
    }
    case 'vcard':{
      const first=value(fields,'firstName'),last=value(fields,'lastName'),org=value(fields,'organization');
      if(!first&&!last&&!org)return fail('Enter a name or an organization for the contact card.');
      const phone=value(fields,'phone'),email=value(fields,'email'),website=value(fields,'website');
      if(phone&&!normalizePhone(phone))return fail('Enter a valid phone number for the contact, or leave it empty.');
      if(email&&!isEmail(email))return fail('Enter a valid email address for the contact, or leave it empty.');
      const site=website?normalizeUrl(website):'';
      if(site===null)return fail('Enter a valid website for the contact, or leave it empty.');
      const address=['street','city','region','postcode','country'].map(k=>escapeVcard(value(fields,k)));
      const lines=['BEGIN:VCARD','VERSION:3.0',`N:${escapeVcard(last)};${escapeVcard(first)};;;`,`FN:${escapeVcard([first,last].filter(Boolean).join(' ')||org)}`];
      if(org)lines.push('ORG:'+escapeVcard(org));
      if(value(fields,'title'))lines.push('TITLE:'+escapeVcard(value(fields,'title')));
      if(phone)lines.push('TEL;TYPE=CELL:'+normalizePhone(phone));
      if(email)lines.push('EMAIL:'+email);
      if(site)lines.push('URL:'+escapeVcard(site));
      if(address.some(Boolean))lines.push(`ADR;TYPE=WORK:;;${address.join(';')}`);
      if(value(fields,'note'))lines.push('NOTE:'+escapeVcard(value(fields,'note')));
      lines.push('END:VCARD');
      const card=lines.join('\r\n');
      return card.length>MAX_TEXT?fail('This contact card has too much text for a QR code. Shorten the note or address.'):ok(card);
    }
    case 'sms':{
      const phone=normalizePhone(value(fields,'phone'));
      if(!phone)return fail('Enter the phone number to text, with 3 to 15 digits.');
      const message=fields.message??'';
      if(message.length>MAX_TEXT)return fail(`The message can be up to ${MAX_TEXT} characters.`);
      return ok(`SMSTO:${phone}:${message}`);
    }
    case 'whatsapp':{
      const raw=value(fields,'phone');
      const phone=normalizePhone(raw);
      const digits=phone?.replace(/^\+/,'')??'';
      if(!phone||digits.length<7||digits.startsWith('0'))return fail('Enter the full international WhatsApp number with the country code and no leading zero, for example +1 202 555 0123.');
      const message=fields.message??'';
      if(message.length>MAX_TEXT)return fail(`The message can be up to ${MAX_TEXT} characters.`);
      return ok(`https://wa.me/${digits}${message.trim()?'?text='+encodeURIComponent(message):''}`);
    }
    case 'location':{
      const lat=Number(value(fields,'latitude')),lng=Number(value(fields,'longitude'));
      if(!value(fields,'latitude')||!Number.isFinite(lat)||lat<-90||lat>90)return fail('Enter a latitude between -90 and 90, for example 51.5007.');
      if(!value(fields,'longitude')||!Number.isFinite(lng)||lng<-180||lng>180)return fail('Enter a longitude between -180 and 180, for example -0.1246.');
      const point=`${Number(lat.toFixed(6))},${Number(lng.toFixed(6))}`;
      return ok(fields.format==='maps'?`https://www.google.com/maps/search/?api=1&query=${point}`:`geo:${point}`);
    }
  }
}

/** WCAG relative-luminance contrast ratio between two #rrggbb colours (1 to 21). */
export function contrastRatio(a:string,b:string){
  const luminance=(hex:string)=>{
    const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=0.03928?c/12.92:((c+0.055)/1.055)**2.4);
    return 0.2126*rgb[0]+0.7152*rgb[1]+0.0722*rgb[2];
  };
  const [x,y]=[luminance(a),luminance(b)].sort((p,q)=>q-p);
  return (x+0.05)/(y+0.05);
}
export const isHexColor=(text:string)=>/^#[0-9a-f]{6}$/i.test(text);
/** True when the foreground is darker than the background (the orientation every scanner supports). */
export function darkOnLight(fg:string,bg:string){
  const lum=(hex:string)=>[1,3,5].reduce((sum,i,k)=>sum+[0.2126,0.7152,0.0722][k]*parseInt(hex.slice(i,i+2),16),0);
  return lum(fg)<lum(bg);
}
