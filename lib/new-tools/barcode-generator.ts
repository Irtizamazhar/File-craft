/**
 * Barcode Generator: formats, input validation and check digits (no imports, so tests can load it directly).
 * JsBarcode draws the bars; this module decides which value is passed to it and explains what is wrong with an input.
 */
export type BarcodeFormatId='CODE128'|'CODE128A'|'CODE128B'|'CODE128C'|'EAN13'|'EAN8'|'UPC'|'UPCE'|'CODE39'|'ITF14'|'ITF'|'MSI10'|'codabar'|'pharmacode';
export type BarcodeFormat={id:BarcodeFormatId;label:string;hint:string;example:string;numeric:boolean};
export type Validation=
  |{ok:true;value:string;text:string;note?:string;checkDigit?:{digit:number;added:boolean}}
  |{ok:false;error:string};

export const BARCODE_FORMATS:readonly BarcodeFormat[]=[
  {id:'CODE128',label:'Code 128 (auto)',hint:'Letters, numbers and symbols (ASCII). The most flexible format for labels and shipping.',example:'EDITGOO-2026',numeric:false},
  {id:'CODE128A',label:'Code 128 A',hint:'Upper-case letters, numbers, symbols and control characters.',example:'EDITGOO 128A',numeric:false},
  {id:'CODE128B',label:'Code 128 B',hint:'Upper- and lower-case letters, numbers and symbols.',example:'Editgoo 128b',numeric:false},
  {id:'CODE128C',label:'Code 128 C',hint:'Digits only, an even number of them. Packs two digits per symbol.',example:'12345678',numeric:true},
  {id:'EAN13',label:'EAN-13',hint:'12 digits, or 13 with the check digit. Retail products worldwide.',example:'590123412345',numeric:true},
  {id:'EAN8',label:'EAN-8',hint:'7 digits, or 8 with the check digit. Small retail packages.',example:'9638507',numeric:true},
  {id:'UPC',label:'UPC-A',hint:'11 digits, or 12 with the check digit. Retail products in North America.',example:'03600029145',numeric:true},
  {id:'UPCE',label:'UPC-E',hint:'6 digits, or 7–8 starting with number system 0 or 1. Zero-suppressed UPC for small items.',example:'0425261',numeric:true},
  {id:'CODE39',label:'Code 39',hint:'Upper-case letters, digits, space and - . $ / + %. Common in industry and IDs.',example:'EDITGOO-39',numeric:false},
  {id:'ITF14',label:'ITF-14',hint:'13 digits, or 14 with the check digit. Outer cartons and cases (GTIN-14).',example:'1540014128876',numeric:true},
  {id:'ITF',label:'ITF (Interleaved 2 of 5)',hint:'Digits only, an even number of them.',example:'123456',numeric:true},
  {id:'MSI10',label:'MSI (Mod 10)',hint:'Digits only. A Mod 10 check digit is added automatically.',example:'1234567',numeric:true},
  {id:'codabar',label:'Codabar',hint:'Digits and - $ : / . +, optionally wrapped in start/stop letters A–D. Libraries and blood banks.',example:'A40156B',numeric:false},
  {id:'pharmacode',label:'Pharmacode',hint:'A whole number from 3 to 131070. Pharmaceutical packaging.',example:'1234',numeric:true}
];

export function barcodeFormat(id:string){return BARCODE_FORMATS.find(f=>f.id===id)}

/** GS1 check digit (GTIN-8, -12, -13, -14): weights 3,1,3,1… from the rightmost data digit. */
export function gs1CheckDigit(data:string){
  if(!/^\d+$/.test(data))throw Error('Digits only');
  let sum=0;
  for(let i=data.length-1,weight=3;i>=0;i--,weight=weight===3?1:3)sum+=Number(data[i])*weight;
  return (10-sum%10)%10;
}

/** UPC-E (number system + 6 digits) expanded to the 11 data digits of the equivalent UPC-A code. */
export function expandUpcE(numberSystem:string,six:string){
  const d=six.split('');
  const last=Number(d[5]);
  if(last<=2)return numberSystem+d[0]+d[1]+d[5]+'0000'+d[2]+d[3]+d[4];
  if(last===3)return numberSystem+d[0]+d[1]+d[2]+'00000'+d[3]+d[4];
  if(last===4)return numberSystem+d[0]+d[1]+d[2]+d[3]+'00000'+d[4];
  return numberSystem+d[0]+d[1]+d[2]+d[3]+d[4]+'0000'+d[5];
}

/** MSI Mod 10 (Luhn) check digit. */
export function msiCheckDigit(data:string){
  let sum=0;
  for(let i=data.length-1,double=true;i>=0;i--,double=!double){
    let n=Number(data[i]);
    if(double){n*=2;if(n>9)n-=9}
    sum+=n;
  }
  return (10-sum%10)%10;
}

function gtin(value:string,dataLength:number,name:string):Validation{
  if(!/^\d+$/.test(value))return {ok:false,error:`${name} uses digits only. Remove letters, spaces and symbols.`};
  if(value.length===dataLength){
    const digit=gs1CheckDigit(value);
    return {ok:true,value:value+digit,text:value+digit,checkDigit:{digit,added:true}};
  }
  if(value.length===dataLength+1){
    const digit=gs1CheckDigit(value.slice(0,-1));
    if(Number(value.at(-1))!==digit)return {ok:false,error:`The check digit is wrong: for ${value.slice(0,-1)} it should be ${digit}, not ${value.at(-1)}. Enter ${dataLength} digits to have it calculated.`};
    return {ok:true,value,text:value,checkDigit:{digit,added:false}};
  }
  return {ok:false,error:`${name} needs ${dataLength} digits (the check digit is then added) or ${dataLength+1} digits including the check digit. You entered ${value.length}.`};
}

const CODE39=/^[0-9A-Z\-. $/+%]+$/;
const MAX_LENGTH=80;

/** Checks a value for a format and returns the exact string to encode (with a calculated check digit where needed). */
export function validateBarcode(format:BarcodeFormatId,raw:string):Validation{
  const value=raw.replace(/\r?\n/g,'');
  if(!value.trim())return {ok:false,error:'Enter the value to encode.'};
  if(value.length>MAX_LENGTH)return {ok:false,error:`Keep the value to ${MAX_LENGTH} characters or fewer so the barcode stays scannable.`};
  const trimmed=value.trim();
  switch(format){
    case 'CODE128':{
      if(/[^\x00-\x7f]/.test(value))return {ok:false,error:'Code 128 encodes ASCII characters only. Replace accented letters, emoji and other special characters.'};
      return {ok:true,value,text:value};
    }
    case 'CODE128A':{
      if(/[^\x00-\x5f]/.test(value))return {ok:false,error:'Code 128 A has no lower-case letters or the characters ` { | } ~. Use Code 128 B or auto instead.'};
      return {ok:true,value,text:value};
    }
    case 'CODE128B':{
      if(/[^\x20-\x7f]/.test(value))return {ok:false,error:'Code 128 B encodes printable ASCII characters only (no tabs, line breaks or accented letters).'};
      return {ok:true,value,text:value};
    }
    case 'CODE128C':{
      if(!/^\d+$/.test(trimmed))return {ok:false,error:'Code 128 C encodes digits only.'};
      if(trimmed.length%2)return {ok:false,error:`Code 128 C needs an even number of digits; you entered ${trimmed.length}. Add a leading zero or use Code 128 auto.`};
      return {ok:true,value:trimmed,text:trimmed};
    }
    case 'EAN13':return gtin(trimmed,12,'EAN-13');
    case 'EAN8':return gtin(trimmed,7,'EAN-8');
    case 'UPC':return gtin(trimmed,11,'UPC-A');
    case 'ITF14':return gtin(trimmed,13,'ITF-14');
    case 'UPCE':{
      if(!/^\d+$/.test(trimmed))return {ok:false,error:'UPC-E uses digits only.'};
      let system='0',six='',given:string|null=null;
      if(trimmed.length===6)six=trimmed;
      else if(trimmed.length===7){system=trimmed[0];six=trimmed.slice(1)}
      else if(trimmed.length===8){system=trimmed[0];six=trimmed.slice(1,7);given=trimmed[7]}
      else return {ok:false,error:`UPC-E needs 6 digits, 7 digits starting with 0 or 1, or 8 digits including the check digit. You entered ${trimmed.length}.`};
      if(system!=='0'&&system!=='1')return {ok:false,error:'A UPC-E code starts with number system 0 or 1.'};
      const digit=gs1CheckDigit(expandUpcE(system,six));
      if(given!==null&&Number(given)!==digit)return {ok:false,error:`The check digit is wrong: it should be ${digit}, not ${given}.`};
      const full=system+six+digit;
      return {ok:true,value:full,text:full,checkDigit:{digit,added:given===null},note:`Equivalent UPC-A: ${expandUpcE(system,six)}${digit}`};
    }
    case 'CODE39':{
      const upper=value.toUpperCase();
      if(!CODE39.test(upper))return {ok:false,error:'Code 39 supports A–Z, 0–9, space and - . $ / + % only.'};
      return {ok:true,value:upper,text:upper,note:upper!==value?'Lower-case letters were changed to capitals, because Code 39 has no lower case.':undefined};
    }
    case 'ITF':{
      if(!/^\d+$/.test(trimmed))return {ok:false,error:'ITF encodes digits only.'};
      if(trimmed.length%2)return {ok:false,error:`ITF needs an even number of digits; you entered ${trimmed.length}. Add a leading zero.`};
      return {ok:true,value:trimmed,text:trimmed};
    }
    case 'MSI10':{
      if(!/^\d+$/.test(trimmed))return {ok:false,error:'MSI encodes digits only.'};
      const digit=msiCheckDigit(trimmed);
      return {ok:true,value:trimmed,text:trimmed+digit,checkDigit:{digit,added:true}};
    }
    case 'codabar':{
      const upper=trimmed.toUpperCase();
      if(!/^(?:[A-D][0-9\-$:./+]+[A-D]|[0-9\-$:./+]+)$/.test(upper))return {ok:false,error:'Codabar supports digits and - $ : / . + only, optionally between start and stop letters A, B, C or D (for example A40156B).'};
      return {ok:true,value:upper,text:upper};
    }
    case 'pharmacode':{
      if(!/^\d+$/.test(trimmed))return {ok:false,error:'Pharmacode is a whole number.'};
      const n=Number(trimmed);
      if(n<3||n>131070)return {ok:false,error:'Pharmacode values run from 3 to 131070.'};
      return {ok:true,value:String(n),text:String(n)};
    }
  }
}

/** Batch input: one value per line, blank lines skipped, at most `max` values. */
export function batchValues(text:string,max=500){
  const lines=text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  return {values:lines.slice(0,max),skipped:Math.max(0,lines.length-max)};
}

/** A safe file name for a barcode value. */
export function barcodeFileName(value:string,index?:number){
  const base=value.replace(/[\\/:*?"<>|\u0000-\u001f\s]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60)||'barcode';
  return index===undefined?`barcode-${base}`:`${String(index+1).padStart(3,'0')}-${base}`;
}
