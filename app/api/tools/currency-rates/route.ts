import {NextResponse,type NextRequest} from 'next/server';
import {failJson} from '@/lib/http';
import {throttle} from '@/lib/rate';
import {clientIp} from '@/lib/new-tools/server/limits';
import {
  SERVER_TTL_MS,SOURCE_URLS,parseCurrencyApi,parseExchangeRateApi,parseOpenExchangeRates,type RateTable
} from '@/lib/new-tools/currency-converter';

// Currency Converter: one exchange-rate table for the page, fetched from fixed provider URLs and cached in this process
// for an hour (keeps Open Exchange Rates' free plan under 1,000 requests a month). The app ID stays on the server.
export const runtime='nodejs';
export const dynamic='force-dynamic';

let cached:RateTable|null=null;
let pending:Promise<RateTable|null>|null=null;
let lastAttempt=0;

async function getJson(url:string){
  const response=await fetch(url,{signal:AbortSignal.timeout(8000),cache:'no-store',headers:{Accept:'application/json'}});
  if(!response.ok)throw Error('HTTP '+response.status);
  return await response.json() as unknown;
}

async function load():Promise<RateTable|null>{
  const now=Date.now();
  const appId=process.env.OPENEXCHANGERATES_APP_ID?.trim();
  if(appId){
    try{const table=parseOpenExchangeRates(await getJson(SOURCE_URLS.openexchangerates(appId)),now);if(table)return table}
    catch(error){console.error('Currency rates: Open Exchange Rates failed:',error instanceof Error?error.message:'unknown error')}
  }
  try{const table=parseExchangeRateApi(await getJson(SOURCE_URLS.exchangerateApi),now);if(table)return table}catch{/* try the next source */}
  for(const url of SOURCE_URLS.currencyApi){
    try{const table=parseCurrencyApi(await getJson(url),now);if(table)return table}catch{/* try the next mirror */}
  }
  return null;
}

export async function GET(req:NextRequest){
  if(throttle('currency:'+clientIp(req),60,60_000))return failJson('Too many requests. Wait a minute and try again.',429);
  // When every source fails, wait 5 minutes before trying again (the old table, if any, keeps being served).
  if((!cached||Date.now()-cached.fetchedAt>SERVER_TTL_MS)&&(pending||Date.now()-lastAttempt>5*60_000)){
    if(!pending)lastAttempt=Date.now();
    pending??=load().finally(()=>{pending=null});
    const fresh=await pending;
    if(fresh)cached=fresh;
  }
  if(!cached)return failJson('Exchange rates are unavailable right now. Try again in a few minutes.',503);
  return NextResponse.json(cached,{headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
}
