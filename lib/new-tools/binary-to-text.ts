/** Binary ⇄ text conversion with UTF-8. Pure functions, unit tested in tests/new-tools-batch1b.test.mjs. */
export const MAX_INPUT=100_000;

export type Separator='space'|'none'|'newline';
export type ByteFormat='binary'|'hex'|'decimal';
export type BinaryResult={ok:true;text:string;bytes:number[]}|{ok:false;error:string};

const SEPARATORS:Record<Separator,string>={space:' ',none:'',newline:'\n'};

/** Text → bytes (UTF-8) → groups of 8 bits (or hex/decimal per byte). */
export function textToBinary(text:string,separator:Separator='space',format:ByteFormat='binary'):{text:string;bytes:number[]}{
  const bytes=Array.from(new TextEncoder().encode(text));
  const parts=bytes.map(b=>format==='hex'?b.toString(16).toUpperCase().padStart(2,'0'):format==='decimal'?String(b):b.toString(2).padStart(8,'0'));
  return {text:parts.join(SEPARATORS[separator]),bytes};
}

/**
 * Parses binary written as groups of bits separated by spaces, new lines, commas, tabs or semicolons, or as one
 * continuous string. Each group must be 1–8 bits when separated; a continuous string must be a multiple of 8 bits.
 */
export function parseBinary(input:string):{ok:true;bytes:number[]}|{ok:false;error:string}{
  const trimmed=input.trim();
  if(!trimmed)return {ok:true,bytes:[]};
  for(let i=0;i<input.length;i++){
    const c=input[i];
    if(c!=='0'&&c!=='1'&&!/[\s,;]/.test(c)){
      const line=input.slice(0,i).split('\n').length;
      return {ok:false,error:`“${c}” at position ${i+1}${line>1?` (line ${line})`:''} is not a binary digit. Binary uses only 0 and 1, with spaces, commas or new lines between bytes.`};
    }
  }
  const groups=trimmed.split(/[\s,;]+/).filter(Boolean);
  if(groups.length===1){
    const bits=groups[0];
    if(bits.length%8!==0)return {ok:false,error:`The binary has ${bits.length} digits, which is not a multiple of 8. Each character byte needs exactly 8 bits, for example 01001000.`};
    const bytes:number[]=[];
    for(let i=0;i<bits.length;i+=8)bytes.push(parseInt(bits.slice(i,i+8),2));
    return {ok:true,bytes};
  }
  const bytes:number[]=[];
  for(let i=0;i<groups.length;i++){
    const g=groups[i];
    if(g.length>8){
      if(g.length%8===0){for(let j=0;j<g.length;j+=8)bytes.push(parseInt(g.slice(j,j+8),2));continue}
      return {ok:false,error:`Group ${i+1} (“${g.length>20?g.slice(0,20)+'…':g}”) has ${g.length} bits. Use groups of 8 bits, one per byte.`};
    }
    bytes.push(parseInt(g,2));
  }
  return {ok:true,bytes};
}

/** Binary → bytes → UTF-8 text. Invalid UTF-8 sequences are reported, not replaced with “�”. */
export function binaryToText(input:string):BinaryResult{
  const parsed=parseBinary(input);
  if(!parsed.ok)return parsed;
  try{
    const text=new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(parsed.bytes));
    return {ok:true,text,bytes:parsed.bytes};
  }catch{
    return {ok:false,error:'These bytes are not valid UTF-8 text. A multi-byte character may be incomplete or a byte may be wrong. Check the last few groups.'};
  }
}

/** Describes each byte as binary, hex and decimal for the byte table. */
export function describeBytes(bytes:readonly number[]){
  return bytes.map(b=>({binary:b.toString(2).padStart(8,'0'),hex:b.toString(16).toUpperCase().padStart(2,'0'),decimal:b}));
}
