/**
 * Makes text drawable with the chosen PDF font. Characters the font has no glyph for are first mapped to close
 * equivalents (typographic spaces, hyphens, ligatures), then replaced with a visible "?" and counted, so the user is
 * told exactly which characters could not be shown instead of getting silently missing text.
 */
const EQUIVALENTS:Record<string,string>={
  ' ':' ',' ':' ',' ':' ',' ':' ',' ':' ',' ':' ',' ':' ',' ':' ',' ':' ',' ':' ',' ':' ',' ':' ','　':' ','\t':' ',
  '​':'','‌':'','‍':'','⁠':'','﻿':'','­':'','‎':'','‏':'',
  '‐':'-','‑':'-','‒':'-','⁃':'-','−':'-','–':'-','—':'--','―':'--',
  '‘':"'",'’':"'",'‚':"'",'‛':"'",'′':"'",'ʼ':"'",'‹':'<','›':'>',
  '“':'"','”':'"','„':'"','‟':'"','″':'"','«':'"','»':'"',
  '…':'...','•':'*','·':'.','⁄':'/','∕':'/','×':'x','≤':'<=','≥':'>=','≠':'!=',
  'ﬀ':'ff','ﬁ':'fi','ﬂ':'fl','ﬃ':'ffi','ﬄ':'ffl','ﬅ':'st','ﬆ':'st',
  '™':'(TM)','©':'(c)','®':'(R)','€':'EUR'
};

export type Sanitizer={clean(text:string):string;missing:Map<string,number>};

export function createSanitizer(supported:ReadonlySet<number>):Sanitizer{
  const missing=new Map<string,number>();
  const can=(text:string)=>Array.from(text).every(char=>supported.has(char.codePointAt(0)!));
  const cache=new Map<string,string>();
  const one=(char:string)=>{
    const cached=cache.get(char);
    if(cached!==undefined)return cached;
    let out:string;
    if(char==='\n'||supported.has(char.codePointAt(0)!))out=char;
    else if(EQUIVALENTS[char]!==undefined&&can(EQUIVALENTS[char]))out=EQUIVALENTS[char];
    else if(/\p{M}/u.test(char)){
      // A combining mark left over after NFC that the font has no glyph for: the base letter is kept, the mark dropped.
      out='';
    }else if(/[\u0000-\u001f\u007f-\u009f]/.test(char))out='';
    else{
      const plain=char.normalize('NFKD').replace(/\p{M}/gu,'');
      out=plain&&plain!==char&&can(plain)?plain:'?';
    }
    cache.set(char,out);
    return out;
  };
  return {
    missing,
    clean(text){
      let out='';
      for(const char of text.normalize('NFC')){
        const mapped=one(char);
        if((mapped==='?'&&char!=='?')||(mapped===''&&/\p{M}/u.test(char)))missing.set(char,(missing.get(char)??0)+1);
        out+=mapped;
      }
      return out;
    }
  };
}

/** "U+4E2D 中" style labels for the warning shown after conversion. */
export function describeMissing(missing:Map<string,number>,limit=24){
  const list=[...missing.entries()].sort((a,b)=>b[1]-a[1]);
  const shown=list.slice(0,limit).map(([char])=>`${char} (U+${char.codePointAt(0)!.toString(16).toUpperCase().padStart(4,'0')})`);
  return {count:list.reduce((sum,[,n])=>sum+n,0),distinct:list.length,shown,more:Math.max(0,list.length-limit)};
}
