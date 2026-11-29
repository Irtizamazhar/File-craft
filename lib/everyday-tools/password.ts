/**
 * Password generator logic. Randomness is injected (crypto.getRandomValues in the browser) so the
 * rules can be unit tested; this module never falls back to Math.random.
 */
export const UPPER='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const LOWER='abcdefghijklmnopqrstuvwxyz';
export const DIGITS='0123456789';
/** Symbols accepted by most sign-up forms. Quotes, backslash, backtick, pipe and space are left out. */
export const SYMBOLS='!@#$%^&*()-_=+[]{}<>?/.,:;~';
/** Characters that are easy to confuse with each other in many fonts. */
export const AMBIGUOUS='Il1O0o';
export const MIN_LENGTH=4;
export const MAX_LENGTH=128;
export const MAX_EXCLUDE=100;

export type PasswordOptions={length:number;upper:boolean;lower:boolean;digits:boolean;symbols:boolean;avoidAmbiguous:boolean;exclude:string;requireEach:boolean};
export type RandomSource=(count:number)=>Uint32Array;
export type PasswordPlan={ok:true;sets:string[];pool:string}|{ok:false;error:string};

const unique=(text:string)=>Array.from(new Set(Array.from(text))).join('');

/** Checks the settings and returns the character sets that remain after the exclusions. */
export function planPassword(options:PasswordOptions):PasswordPlan{
  const {length}=options;
  if(!Number.isInteger(length)||length<MIN_LENGTH||length>MAX_LENGTH)return {ok:false,error:`Choose a length between ${MIN_LENGTH} and ${MAX_LENGTH} characters.`};
  if(Array.from(options.exclude).length>MAX_EXCLUDE)return {ok:false,error:`The excluded characters list can have up to ${MAX_EXCLUDE} characters.`};
  const chosen=([['uppercase letters',UPPER,options.upper],['lowercase letters',LOWER,options.lower],['numbers',DIGITS,options.digits],['symbols',SYMBOLS,options.symbols]] as const).filter(([, ,on])=>on);
  if(!chosen.length)return {ok:false,error:'Select at least one character type.'};
  const removed=new Set(Array.from(options.exclude+(options.avoidAmbiguous?AMBIGUOUS:'')));
  const sets:string[]=[];
  for(const [label,chars] of chosen){
    const left=Array.from(chars).filter(ch=>!removed.has(ch)).join('');
    if(!left)return {ok:false,error:`Every one of the ${label} is excluded. Allow some of them or turn that type off.`};
    sets.push(left);
  }
  if(options.requireEach&&length<sets.length)return {ok:false,error:`A password that uses every selected type needs at least ${sets.length} characters.`};
  return {ok:true,sets,pool:unique(sets.join(''))};
}

/** Unbiased integer in [0, max) using rejection sampling over 32-bit values. */
export function randomIndex(max:number,random:RandomSource):number{
  if(!Number.isInteger(max)||max<1||max>2**32)throw RangeError('Invalid range.');
  const limit=Math.floor(2**32/max)*max;
  for(;;){
    const values=random(8);
    for(const value of values)if(value<limit)return value%max;
  }
}

export function generatePassword(options:PasswordOptions,random:RandomSource):string{
  const plan=planPassword(options);
  if(!plan.ok)throw Error(plan.error);
  const pool=Array.from(plan.pool);
  const chars:string[]=[];
  if(options.requireEach)for(const set of plan.sets){const list=Array.from(set);chars.push(list[randomIndex(list.length,random)])}
  while(chars.length<options.length)chars.push(pool[randomIndex(pool.length,random)]);
  // Fisher-Yates shuffle, so the guaranteed characters are not always at the start.
  for(let i=chars.length-1;i>0;i--){const j=randomIndex(i+1,random);[chars[i],chars[j]]=[chars[j],chars[i]]}
  return chars.join('');
}

export type Strength={bits:number;label:'Very weak'|'Weak'|'Fair'|'Strong'|'Very strong';score:0|1|2|3|4};

/** Entropy of a randomly generated password: length × log2(pool size). */
export function passwordStrength(length:number,poolSize:number):Strength{
  const bits=length>0&&poolSize>1?length*Math.log2(poolSize):0;
  const score=bits<28?0:bits<36?1:bits<60?2:bits<80?3:4;
  return {bits,score,label:(['Very weak','Weak','Fair','Strong','Very strong'] as const)[score]};
}
