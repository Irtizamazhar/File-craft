/**
 * Unit definitions for the Unit Converter. Linear units store their size in the category's base unit, using the exact
 * defined values where they exist (1 in = 0.0254 m, 1 lb = 0.45359237 kg, 1 US gal = 3.785411784 L). Temperature
 * and fuel economy are not proportional, so those units carry their own to/from-base functions.
 */
export type Unit={id:string;name:string;symbol:string;factor?:number;toBase?:(v:number)=>number;fromBase?:(v:number)=>number};
export type Category={id:string;name:string;base:string;units:Unit[];allowNegative?:boolean;defaults:[string,string]};

const u=(id:string,name:string,symbol:string,factor:number):Unit=>({id,name,symbol,factor});
const INCH=0.0254,FOOT=0.3048,YARD=0.9144,MILE=1609.344,POUND=0.45359237,GRAVITY=9.80665;
const US_GALLON=3.785411784,UK_GALLON=4.54609;

export const categories:readonly Category[]=[
  {id:'length',name:'Length',base:'metre',defaults:['km','mi'],units:[
    u('nm','Nanometre','nm',1e-9),u('um','Micrometre','µm',1e-6),u('mm','Millimetre','mm',1e-3),u('cm','Centimetre','cm',0.01),
    u('m','Metre','m',1),u('km','Kilometre','km',1000),u('in','Inch','in',INCH),u('ft','Foot','ft',FOOT),u('yd','Yard','yd',YARD),
    u('mi','Mile','mi',MILE),u('nmi','Nautical mile','nmi',1852)]},
  {id:'mass',name:'Weight and mass',base:'kilogram',defaults:['kg','lb'],units:[
    u('ug','Microgram','µg',1e-9),u('mg','Milligram','mg',1e-6),u('g','Gram','g',1e-3),u('kg','Kilogram','kg',1),u('t','Tonne (metric ton)','t',1000),
    u('ct','Carat','ct',0.0002),u('oz','Ounce','oz',POUND/16),u('lb','Pound','lb',POUND),u('st','Stone','st',POUND*14),
    u('ton-us','US ton (short ton)','US ton',POUND*2000),u('ton-uk','Imperial ton (long ton)','UK ton',POUND*2240)]},
  {id:'temperature',name:'Temperature',base:'kelvin',allowNegative:true,defaults:['c','f'],units:[
    {id:'c',name:'Celsius',symbol:'°C',toBase:v=>v+273.15,fromBase:k=>k-273.15},
    {id:'f',name:'Fahrenheit',symbol:'°F',toBase:v=>(v+459.67)*5/9,fromBase:k=>k*9/5-459.67},
    {id:'k',name:'Kelvin',symbol:'K',toBase:v=>v,fromBase:k=>k},
    {id:'r',name:'Rankine',symbol:'°R',toBase:v=>v*5/9,fromBase:k=>k*9/5}]},
  {id:'area',name:'Area',base:'square metre',defaults:['m2','ft2'],units:[
    u('mm2','Square millimetre','mm²',1e-6),u('cm2','Square centimetre','cm²',1e-4),u('m2','Square metre','m²',1),u('ha','Hectare','ha',1e4),
    u('km2','Square kilometre','km²',1e6),u('in2','Square inch','in²',INCH*INCH),u('ft2','Square foot','ft²',FOOT*FOOT),
    u('yd2','Square yard','yd²',YARD*YARD),u('ac','Acre','ac',4046.8564224),u('mi2','Square mile','mi²',MILE*MILE)]},
  {id:'volume',name:'Volume',base:'litre',defaults:['l','gal-us'],units:[
    u('ml','Millilitre','mL',1e-3),u('cl','Centilitre','cL',1e-2),u('l','Litre','L',1),u('m3','Cubic metre','m³',1000),
    u('in3','Cubic inch','in³',0.016387064),u('ft3','Cubic foot','ft³',28.316846592),
    u('tsp-us','US teaspoon','tsp',US_GALLON/768),u('tbsp-us','US tablespoon','tbsp',US_GALLON/256),u('floz-us','US fluid ounce','US fl oz',US_GALLON/128),
    u('cup-us','US cup','cup',US_GALLON/16),u('pt-us','US pint','US pt',US_GALLON/8),u('qt-us','US quart','US qt',US_GALLON/4),u('gal-us','US gallon','US gal',US_GALLON),
    u('floz-uk','Imperial fluid ounce','UK fl oz',UK_GALLON/160),u('pt-uk','Imperial pint','UK pt',UK_GALLON/8),u('qt-uk','Imperial quart','UK qt',UK_GALLON/4),
    u('gal-uk','Imperial gallon','UK gal',UK_GALLON)]},
  {id:'speed',name:'Speed',base:'metre per second',defaults:['kmh','mph'],units:[
    u('ms','Metre per second','m/s',1),u('kmh','Kilometre per hour','km/h',1/3.6),u('mph','Mile per hour','mph',MILE/3600),
    u('kn','Knot','kn',1852/3600),u('fts','Foot per second','ft/s',FOOT)]},
  {id:'time',name:'Time',base:'second',defaults:['h','min'],units:[
    u('ns','Nanosecond','ns',1e-9),u('us','Microsecond','µs',1e-6),u('msec','Millisecond','ms',1e-3),u('s','Second','s',1),u('min','Minute','min',60),
    u('h','Hour','h',3600),u('d','Day','d',86400),u('wk','Week','wk',604800),
    u('mo','Month (average, 30.44 days)','mo',2629746),u('yr','Year (average, 365.2425 days)','yr',31556952),
    u('dec','Decade (average)','decade',315569520),u('cent','Century (average)','century',3155695200)]},
  {id:'data',name:'Digital storage',base:'byte',defaults:['gb','gib'],units:[
    u('bit','Bit','bit',1/8),u('b','Byte','B',1),u('kbit','Kilobit','kbit',125),u('mbit','Megabit','Mbit',125e3),u('gbit','Gigabit','Gbit',125e6),
    u('kb','Kilobyte (1000 B)','kB',1e3),u('mb','Megabyte (1000² B)','MB',1e6),u('gb','Gigabyte (1000³ B)','GB',1e9),u('tb','Terabyte (1000⁴ B)','TB',1e12),u('pb','Petabyte (1000⁵ B)','PB',1e15),
    u('kib','Kibibyte (1024 B)','KiB',1024),u('mib','Mebibyte (1024² B)','MiB',1024**2),u('gib','Gibibyte (1024³ B)','GiB',1024**3),u('tib','Tebibyte (1024⁴ B)','TiB',1024**4)]},
  {id:'pressure',name:'Pressure',base:'pascal',defaults:['bar','psi'],units:[
    u('pa','Pascal','Pa',1),u('hpa','Hectopascal','hPa',100),u('kpa','Kilopascal','kPa',1e3),u('mpa','Megapascal','MPa',1e6),
    u('mbar','Millibar','mbar',100),u('bar','Bar','bar',1e5),u('atm','Standard atmosphere','atm',101325),
    u('psi','Pound per square inch','psi',POUND*GRAVITY/(INCH*INCH)),u('mmhg','Millimetre of mercury','mmHg',133.322387415),
    u('torr','Torr','Torr',101325/760),u('inhg','Inch of mercury','inHg',3386.389)]},
  {id:'energy',name:'Energy',base:'joule',defaults:['kcal','kj'],units:[
    u('j','Joule','J',1),u('kj','Kilojoule','kJ',1e3),u('mj','Megajoule','MJ',1e6),u('cal','Calorie (thermochemical)','cal',4.184),
    u('kcal','Kilocalorie (food Calorie)','kcal',4184),u('wh','Watt-hour','Wh',3600),u('kwh','Kilowatt-hour','kWh',3.6e6),
    u('btu','British thermal unit (IT)','BTU',1055.05585262),u('ftlbf','Foot-pound force','ft·lbf',FOOT*POUND*GRAVITY),u('ev','Electronvolt','eV',1.602176634e-19)]},
  {id:'fuel',name:'Fuel economy',base:'kilometre per litre',defaults:['mpg-us','l100'],units:[
    u('kml','Kilometre per litre','km/L',1),
    {id:'l100',name:'Litre per 100 kilometres','symbol':'L/100 km',toBase:v=>100/v,fromBase:b=>100/b},
    u('mpg-us','Mile per US gallon','mpg (US)',MILE/1000/US_GALLON),u('mpg-uk','Mile per imperial gallon','mpg (UK)',MILE/1000/UK_GALLON)]}
];

export function category(id:string){
  const found=categories.find(c=>c.id===id);
  if(!found)throw Error('Unknown unit category '+id);
  return found;
}
export function unit(cat:Category,id:string){
  const found=cat.units.find(x=>x.id===id);
  if(!found)throw Error('Unknown unit '+id);
  return found;
}

const toBase=(x:Unit,v:number)=>x.toBase?x.toBase(v):v*x.factor!;
const fromBase=(x:Unit,v:number)=>x.fromBase?x.fromBase(v):v/x.factor!;

export function convert(value:number,from:Unit,to:Unit){
  if(from.id===to.id)return value;
  if(from.factor!==undefined&&to.factor!==undefined)return value*(from.factor/to.factor);
  return fromBase(to,toBase(from,value));
}

/** Accepts "1,234.5", " 12 ", "-4", "2.5e3". Returns null for anything else. */
export function parseValue(text:string):number|null{
  const clean=text.trim().replace(/,(?=\d{3}(?:\D|$))/g,'');
  if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(clean))return null;
  const value=Number(clean);
  return Number.isFinite(value)?value:null;
}

export type Check={ok:true;value:number}|{ok:false;error:string};
/** Validates a value for a unit: negative sizes are refused, and temperatures cannot go below absolute zero. */
export function checkValue(text:string,cat:Category,from:Unit):Check{
  if(!text.trim())return {ok:false,error:'Enter a value to convert.'};
  const value=parseValue(text);
  if(value===null)return {ok:false,error:'Enter a number, using a dot for decimals (for example 12.5 or 1,250).'};
  if(cat.id==='temperature'){
    if(toBase(from,value)<-1e-9)return {ok:false,error:'That is below absolute zero (0 K, −273.15 °C, −459.67 °F), the lowest possible temperature.'};
    return {ok:true,value};
  }
  if(value<0)return {ok:false,error:`Enter a value of zero or more. ${cat.name} cannot be negative.`};
  if(cat.id==='fuel'&&value===0)return {ok:false,error:'Fuel economy must be greater than zero.'};
  return {ok:true,value};
}

const superscripts:Record<string,string>={'-':'⁻','0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹'};
/** Up to 10 significant digits; very large or small numbers in scientific notation (1.5 × 10⁻⁹). */
export function formatValue(value:number):string{
  if(!Number.isFinite(value))return '—';
  if(value===0||Object.is(value,-0))return '0';
  const abs=Math.abs(value);
  if(abs>=1e15||abs<1e-6){
    const [mantissa,exponent]=value.toExponential(9).split('e');
    const m=mantissa.replace(/\.?0+$/,'');
    const e=String(Number(exponent)).split('').map(c=>superscripts[c]).join('');
    return m+' × 10'+e;
  }
  return new Intl.NumberFormat('en-US',{maximumSignificantDigits:10}).format(Number(value.toPrecision(10)));
}

const TEMPERATURE_FORMULAS:Record<string,string>={
  'c>f':'°F = °C × 9/5 + 32','f>c':'°C = (°F − 32) × 5/9','c>k':'K = °C + 273.15','k>c':'°C = K − 273.15',
  'f>k':'K = (°F + 459.67) × 5/9','k>f':'°F = K × 9/5 − 459.67','c>r':'°R = (°C + 273.15) × 9/5','r>c':'°C = °R × 5/9 − 273.15',
  'f>r':'°R = °F + 459.67','r>f':'°F = °R − 459.67','k>r':'°R = K × 9/5','r>k':'K = °R × 5/9'
};

/** One line explaining the conversion, e.g. "1 mi = 1.609344 km, so multiply by 1.609344". */
export function explain(cat:Category,from:Unit,to:Unit):string{
  if(from.id===to.id)return 'Both units are the same, so the value does not change.';
  if(cat.id==='temperature')return 'Formula: '+TEMPERATURE_FORMULAS[from.id+'>'+to.id];
  if(from.factor!==undefined&&to.factor!==undefined){
    const ratio=from.factor/to.factor;
    return ratio>=1
      ?`1 ${from.symbol} = ${formatValue(ratio)} ${to.symbol}, so multiply by ${formatValue(ratio)}.`
      :`1 ${to.symbol} = ${formatValue(1/ratio)} ${from.symbol}, so divide by ${formatValue(1/ratio)}.`;
  }
  // Fuel economy: L/100 km is the reciprocal of distance per volume.
  const linear=from.factor!==undefined?from:to;
  const constant=formatValue(100/linear.factor!);
  return from.factor!==undefined
    ?`L/100 km = ${constant} ÷ ${from.symbol}, because consumption is the reciprocal of distance per volume.`
    :`${to.symbol} = ${constant} ÷ L/100 km, because distance per volume is the reciprocal of consumption.`;
}
