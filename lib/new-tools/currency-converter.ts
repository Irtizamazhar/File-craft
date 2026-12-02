/**
 * Currency Converter helpers. The page asks Editgoo's own route (app/api/tools/currency-rates), which fetches one rate
 * table from the best available source and caches it on the server:
 *  1. Open Exchange Rates (hourly updates) when OPENEXCHANGERATES_APP_ID is set (free plan: 1,000 requests a month);
 *  2. otherwise ExchangeRate-API's open access endpoint (no key, updated once a day, attribution required);
 *  3. otherwise the fawazahmed0 currency-api (no key, CC0, updated once a day).
 * All three include PKR, AED, SAR and ~160 other currencies. Any pair is a cross rate from the one table.
 * Pure functions, no I/O.
 */
export type RateSource='openexchangerates'|'exchangerate-api'|'currency-api';
export type RateTable={base:string;rates:Record<string,number>;source:RateSource;updatedAt:number;fetchedAt:number};

export const SOURCE_INFO:Readonly<Record<RateSource,{name:string;url:string;frequency:string}>>={
  'openexchangerates':{name:'Open Exchange Rates',url:'https://openexchangerates.org/',frequency:'every hour'},
  'exchangerate-api':{name:'ExchangeRate-API',url:'https://www.exchangerate-api.com/',frequency:'once a day'},
  'currency-api':{name:'fawazahmed0 currency-api',url:'https://github.com/fawazahmed0/exchange-api',frequency:'once a day'}
};
export const SOURCE_URLS={
  openexchangerates:(appId:string)=>'https://openexchangerates.org/api/latest.json?app_id='+encodeURIComponent(appId),
  exchangerateApi:'https://open.er-api.com/v6/latest/USD',
  currencyApi:['https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json','https://latest.currency-api.pages.dev/v1/currencies/usd.min.json']
};

/** The server keeps a table this long (hourly sources change at most once an hour). */
export const SERVER_TTL_MS=60*60*1000;
/** The browser asks the server again after this long; an older copy is still shown (with a notice) if that fails. */
export const FRESH_MS=30*60*1000;

const MAX_AGE_MS=10*24*60*60*1000;

function cleanRates(raw:unknown,uppercase:boolean,isCurrency:(code:string)=>boolean){
  if(!raw||typeof raw!=='object')return null;
  const out:Record<string,number>={};
  for(const [key,value] of Object.entries(raw as Record<string,unknown>)){
    const code=uppercase?key.toUpperCase():key;
    if(/^[A-Z]{3}$/.test(code)&&isCurrency(code)&&typeof value==='number'&&Number.isFinite(value)&&value>0)out[code]=value;
  }
  return Object.keys(out).length>=20?out:null;
}

/** True for ISO 4217 codes the runtime knows (filters out crypto tokens such as BTC in the currency-api list). */
export function isoCurrencyCheck(){
  try{
    const list=(Intl as unknown as {supportedValuesOf?:(key:string)=>string[]}).supportedValuesOf?.('currency');
    if(list?.length){const set=new Set(list);return (code:string)=>set.has(code)}
  }catch{/* fall through */}
  return (_code:string)=>true;
}

/** Open Exchange Rates latest.json: {timestamp (s), base:'USD', rates}. */
export function parseOpenExchangeRates(data:unknown,fetchedAt:number,isCurrency=isoCurrencyCheck()):RateTable|null{
  const d=data as {timestamp?:unknown;base?:unknown;rates?:unknown}|null;
  if(!d||typeof d.timestamp!=='number'||typeof d.base!=='string')return null;
  const rates=cleanRates(d.rates,false,isCurrency);
  if(!rates||rates[d.base]!==1)return null;
  return {base:d.base,rates,source:'openexchangerates',updatedAt:d.timestamp*1000,fetchedAt};
}

/** ExchangeRate-API open access: {result:'success', time_last_update_unix, base_code, rates}. */
export function parseExchangeRateApi(data:unknown,fetchedAt:number,isCurrency=isoCurrencyCheck()):RateTable|null{
  const d=data as {result?:unknown;time_last_update_unix?:unknown;base_code?:unknown;rates?:unknown}|null;
  if(!d||d.result!=='success'||typeof d.time_last_update_unix!=='number'||typeof d.base_code!=='string')return null;
  const rates=cleanRates(d.rates,false,isCurrency);
  if(!rates||rates[d.base_code]!==1)return null;
  return {base:d.base_code,rates,source:'exchangerate-api',updatedAt:d.time_last_update_unix*1000,fetchedAt};
}

/** fawazahmed0 currency-api: {date:'YYYY-MM-DD', usd:{eur:0.92,pkr:276.4,...}} with lowercase codes. */
export function parseCurrencyApi(data:unknown,fetchedAt:number,isCurrency=isoCurrencyCheck()):RateTable|null{
  const d=data as {date?:unknown;usd?:unknown}|null;
  if(!d||typeof d.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d.date))return null;
  const rates=cleanRates(d.usd,true,isCurrency);
  if(!rates)return null;
  rates.USD=1;
  return {base:'USD',rates,source:'currency-api',updatedAt:Date.parse(d.date+'T00:00:00Z'),fetchedAt};
}

/** Validates a table received from Editgoo's route (or read back from the browser cache). */
export function parseRateTable(data:unknown):RateTable|null{
  const d=data as Partial<RateTable>|null;
  if(!d||typeof d.base!=='string'||!/^[A-Z]{3}$/.test(d.base)||typeof d.updatedAt!=='number'||typeof d.fetchedAt!=='number')return null;
  if(typeof d.source!=='string'||!(d.source in SOURCE_INFO))return null;
  const rates=cleanRates(d.rates,false,()=>true);
  if(!rates||rates[d.base]!==1)return null;
  return {base:d.base,rates,source:d.source as RateSource,updatedAt:d.updatedAt,fetchedAt:d.fetchedAt};
}

/** How many units of `to` one unit of `from` buys. */
export function crossRate(table:RateTable,from:string,to:string){
  const a=table.rates[from],b=table.rates[to];
  if(!a||!b)return null;
  return b/a;
}

export function convert(table:RateTable,amount:number,from:string,to:string){
  const rate=crossRate(table,from,to);
  return rate===null||!Number.isFinite(amount)?null:amount*rate;
}

export const isFresh=(table:RateTable,now:number)=>now-table.fetchedAt<FRESH_MS;
/** Rates older than this are not shown at all. */
export const isUsable=(table:RateTable,now:number)=>now-table.updatedAt<MAX_AGE_MS;

/** Parses an amount typed with optional thousands separators ("1,250.50"). */
export function parseAmount(text:string){
  const clean=text.replace(/[\s,_]/g,'');
  if(!/^\d*\.?\d+$|^\d+\.$/.test(clean))return null;
  const value=Number(clean);
  return Number.isFinite(value)&&value<=1e15?value:null;
}

/** English currency name from the browser (Intl.DisplayNames), or the code itself. */
export function currencyName(code:string){
  try{
    const name=new Intl.DisplayNames(['en'],{type:'currency'}).of(code);
    return name&&name!==code?name:'';
  }catch{return ''}
}

/** Enough significant digits for small rates (0.00532) without long tails on large ones. */
export function formatAmount(value:number,currency:string){
  const digits=Math.abs(value)>=1?2:Math.abs(value)>=0.01?4:6;
  try{return new Intl.NumberFormat('en-US',{style:'currency',currency,minimumFractionDigits:Math.min(2,digits),maximumFractionDigits:digits}).format(value)}
  catch{return value.toFixed(digits)+' '+currency}
}
export function formatRate(value:number){
  const digits=value>=100?2:value>=1?4:6;
  return value.toLocaleString('en-US',{maximumFractionDigits:digits,minimumFractionDigits:Math.min(2,digits)});
}
