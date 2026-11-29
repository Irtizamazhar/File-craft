/** Percentage calculator maths. Results are cleaned to 15 significant digits to remove binary floating-point noise. */
export type Calculation={ok:true;value:number;explanation:string;note?:string}|{ok:false;error:string};

/** Accepts "1250", "-3.5", ".5", "1,250.75" and " 42 ". Returns null for anything else. */
export function parseNumber(raw:string):number|null{
  const text=raw.trim().replace(/\s+/g,'');
  if(!/^[+-]?(?:\d{1,3}(?:,\d{3})+|\d*)(?:\.\d*)?$/.test(text)||!/\d/.test(text))return null;
  const value=Number(text.replace(/,/g,''));
  return Number.isFinite(value)?value:null;
}

export function clean(value:number){
  if(!Number.isFinite(value))return value;
  const tidy=Number(value.toPrecision(15));
  return Object.is(tidy,-0)?0:tidy;
}

export function formatNumber(value:number){
  if(!Number.isFinite(value))return '—';
  const abs=Math.abs(value);
  if(abs!==0&&(abs<0.000001||abs>=1e21))return value.toExponential(6).replace(/\.?0+e/,'e');
  return new Intl.NumberFormat('en-US',{maximumFractionDigits:6}).format(value);
}
const f=formatNumber;

export function percentOf(percent:number,total:number):Calculation{
  const value=clean(percent/100*total);
  return {ok:true,value,explanation:`${f(percent)}% of ${f(total)} = ${f(total)} × ${f(percent)} ÷ 100 = ${f(value)}`};
}

export function percentOfWhole(part:number,whole:number):Calculation{
  if(whole===0)return {ok:false,error:'The second number can’t be 0, because a percentage of zero is undefined.'};
  const value=clean(part/whole*100);
  return {ok:true,value,explanation:`${f(part)} ÷ ${f(whole)} × 100 = ${f(value)}%, so ${f(part)} is ${f(value)}% of ${f(whole)}.`};
}

function change(from:number,to:number){return clean((to-from)/Math.abs(from)*100)}

export function percentIncrease(from:number,to:number):Calculation{
  if(from===0)return {ok:false,error:'The starting value can’t be 0. A change from zero has no percentage.'};
  const value=change(from,to);
  const base={ok:true as const,value,explanation:`(${f(to)} − ${f(from)}) ÷ |${f(from)}| × 100 = ${f(value)}%`};
  if(value<0)return {...base,note:`The value went down, so this is a decrease of ${f(-value)}%.`};
  if(value===0)return {...base,note:'The values are the same, so there is no change.'};
  return {...base,note:`${f(from)} increased by ${f(value)}% to ${f(to)}.`};
}

export function percentDecrease(from:number,to:number):Calculation{
  if(from===0)return {ok:false,error:'The starting value can’t be 0. A change from zero has no percentage.'};
  const value=clean(-change(from,to));
  const base={ok:true as const,value,explanation:`(${f(from)} − ${f(to)}) ÷ |${f(from)}| × 100 = ${f(value)}%`};
  if(value<0)return {...base,note:`The value went up, so this is an increase of ${f(-value)}%.`};
  if(value===0)return {...base,note:'The values are the same, so there is no change.'};
  return {...base,note:`${f(from)} decreased by ${f(value)}% to ${f(to)}.`};
}

/** Percentage difference: |a − b| divided by the average of the two (absolute) values. */
export function percentDifference(a:number,b:number):Calculation{
  const average=(Math.abs(a)+Math.abs(b))/2;
  if(average===0)return {ok:false,error:'Both values are 0, so there is no difference to compare.'};
  const value=clean(Math.abs(a-b)/average*100);
  return {ok:true,value,explanation:`|${f(a)} − ${f(b)}| ÷ ((|${f(a)}| + |${f(b)}|) ÷ 2) × 100 = ${f(value)}%`};
}
