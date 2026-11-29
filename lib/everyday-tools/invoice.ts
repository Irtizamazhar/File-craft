/**
 * Invoice arithmetic in integer minor units (cents), so totals never show binary rounding errors.
 * Discount applies to the subtotal; tax applies to the subtotal after discount; shipping is added untaxed.
 */
export type Currency={code:string;symbol:string;decimals:number;pdfSymbol:string};
export const CURRENCIES:readonly Currency[]=[
  {code:'USD',symbol:'$',decimals:2,pdfSymbol:'$'},
  {code:'EUR',symbol:'€',decimals:2,pdfSymbol:'€'},
  {code:'GBP',symbol:'£',decimals:2,pdfSymbol:'£'},
  {code:'INR',symbol:'₹',decimals:2,pdfSymbol:'INR '},
  {code:'PKR',symbol:'Rs',decimals:2,pdfSymbol:'Rs '},
  {code:'AED',symbol:'AED',decimals:2,pdfSymbol:'AED '},
  {code:'SAR',symbol:'SAR',decimals:2,pdfSymbol:'SAR '},
  {code:'CAD',symbol:'CA$',decimals:2,pdfSymbol:'CA$'},
  {code:'AUD',symbol:'A$',decimals:2,pdfSymbol:'A$'},
  {code:'JPY',symbol:'¥',decimals:0,pdfSymbol:'¥'},
  {code:'CNY',symbol:'CN¥',decimals:2,pdfSymbol:'CNY '},
  {code:'BDT',symbol:'Tk',decimals:2,pdfSymbol:'Tk '},
  {code:'NGN',symbol:'₦',decimals:2,pdfSymbol:'NGN '},
  {code:'ZAR',symbol:'R',decimals:2,pdfSymbol:'R '},
  {code:'TRY',symbol:'₺',decimals:2,pdfSymbol:'TRY '},
  {code:'CHF',symbol:'CHF',decimals:2,pdfSymbol:'CHF '}
];
export type LineItem={description:string;quantity:string;price:string};
export type InvoiceNumbers={discountType:'percent'|'amount';discount:string;taxRate:string;shipping:string};
export type Totals={lines:number[];subtotal:number;discount:number;taxable:number;tax:number;shipping:number;total:number;errors:string[]};

/** Parses a non-negative amount such as "1,250.50" into a number, or null. */
export function parseAmount(raw:string):number|null{
  const text=raw.trim().replace(/,/g,'');
  if(text==='')return 0;
  if(!/^\d*\.?\d*$/.test(text)||text==='.')return null;
  const value=Number(text);
  return Number.isFinite(value)?value:null;
}

const toMinor=(value:number,decimals:number)=>Math.round(value*10**decimals);

export function computeTotals(items:LineItem[],numbers:InvoiceNumbers,decimals:number):Totals{
  const errors:string[]=[];
  const lines=items.map((item,index)=>{
    const quantity=parseAmount(item.quantity),price=parseAmount(item.price);
    if(quantity===null)errors.push(`Line ${index+1}: enter a valid quantity.`);
    if(price===null)errors.push(`Line ${index+1}: enter a valid unit price.`);
    // Quantity may have up to 3 decimals (hours, kilograms); the line total is rounded once, to the currency's unit.
    return quantity===null||price===null?0:Math.round(Math.round(quantity*1000)*toMinor(price,decimals)/1000);
  });
  const subtotal=lines.reduce((sum,v)=>sum+v,0);
  const discountValue=parseAmount(numbers.discount),taxRate=parseAmount(numbers.taxRate),shippingValue=parseAmount(numbers.shipping);
  if(discountValue===null)errors.push('Enter a valid discount.');
  if(taxRate===null||(taxRate??0)>100)errors.push('Enter a tax rate between 0 and 100%.');
  if(shippingValue===null)errors.push('Enter a valid shipping amount.');
  let discount=0;
  if(discountValue!==null){
    if(numbers.discountType==='percent'){
      if(discountValue>100)errors.push('A percentage discount can be at most 100%.');
      discount=Math.round(subtotal*Math.min(100,discountValue)/100);
    }else{
      discount=toMinor(discountValue,decimals);
      if(discount>subtotal)errors.push('The discount is larger than the subtotal.');
      discount=Math.min(discount,subtotal);
    }
  }
  const taxable=subtotal-discount;
  const tax=taxRate===null?0:Math.round(taxable*Math.min(100,taxRate)/100);
  const shipping=shippingValue===null?0:toMinor(shippingValue,decimals);
  return {lines,subtotal,discount,taxable,tax,shipping,total:taxable+tax+shipping,errors};
}

/** 123456 minor units → "1,234.56" (or "123,456" for zero-decimal currencies). */
export function formatMinor(minor:number,decimals:number){
  const negative=minor<0,abs=Math.abs(minor);
  const whole=Math.floor(abs/10**decimals),fraction=abs%10**decimals;
  const text=whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g,',')+(decimals?'.'+String(fraction).padStart(decimals,'0'):'');
  return (negative?'-':'')+text;
}

/** Characters the standard PDF font (Helvetica, WinAnsi encoding) cannot draw. */
export function unsupportedPdfCharacters(text:string){
  const allowed=/[\n\r\t\x20-\x7e\xa0-\xff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/u;
  return [...new Set([...text].filter(ch=>!allowed.test(ch)))];
}

export function addDays(iso:string,days:number){
  const [y,m,d]=iso.split('-').map(Number);
  const date=new Date(Date.UTC(y,m-1,d+days));
  return date.toISOString().slice(0,10);
}
