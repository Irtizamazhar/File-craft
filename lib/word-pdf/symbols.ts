// Font-aware decoding of Word's legacy symbol fonts.
//
// Word stores characters of "symbol" fonts (Symbol, Wingdings, Webdings, …) as the private-use character
// U+F000 + code (for example U+F0B7 in the Symbol font is code 0xB7, a bullet) or as the plain code. What such a
// character looks like depends entirely on the font, so it can only be interpreted together with the run's font.
import {WEBDINGS,WINGDINGS,WINGDINGS_2,WINGDINGS_3} from './symbol-tables';

export type SymbolFontKind='symbol'|'wingdings'|'wingdings2'|'wingdings3'|'webdings';

/** The legacy symbol font a family name refers to, if any. */
export function symbolFontKind(family:string|undefined):SymbolFontKind|undefined{
  const f=(family??'').trim().toLowerCase().replace(/\s+/g,' ');
  if(f==='symbol'||f==='symbol mt'||f==='standard symbols ps'||f==='standard symbols l')return 'symbol';
  if(f==='wingdings'||f==='wingdings 1')return 'wingdings';
  if(f==='wingdings 2')return 'wingdings2';
  if(f==='wingdings 3')return 'wingdings3';
  if(f==='webdings')return 'webdings';
  return undefined;
}

/** The 8-bit symbol-font code of a character, or undefined if it is not one (U+F020–U+F0FF or U+0020–U+00FF). */
export function symbolCode(cp:number):number|undefined{
  if(cp>=0xf020&&cp<=0xf0ff)return cp-0xf000;
  if(cp>=0x20&&cp<=0xff)return cp;
  return undefined;
}

const TABLES:Record<Exclude<SymbolFontKind,'symbol'>,readonly number[]>={wingdings:WINGDINGS,wingdings2:WINGDINGS_2,wingdings3:WINGDINGS_3,webdings:WEBDINGS};

/**
 * A decoded symbol-font character.
 * - `symbolCode` is set for the Symbol font: the PDF standard Symbol font uses the same character codes, so the
 *   original glyph is drawn with that font (`unicode` is its Unicode meaning, for text extraction).
 * - Otherwise `unicode` is the Unicode equivalent defined for that font's glyph.
 */
export type DecodedSymbol={unicode:string;symbolCode?:number};

let symbolUnicode:Map<number,number>|null=null;
/** Adobe Symbol encoding (identical to the Windows Symbol font for 0x20–0xFE): code → Unicode. */
export function symbolEncodingTable(encodeUnicode:(cp:number)=>number|undefined,supported:readonly number[]){
  if(!symbolUnicode){
    symbolUnicode=new Map();
    for(const cp of supported){const code=encodeUnicode(cp);if(code!==undefined&&!symbolUnicode.has(code))symbolUnicode.set(code,cp)}
  }
  return symbolUnicode;
}

/** Decodes one character of a symbol-font run. Returns undefined when that font has no glyph at that code. */
export function decodeSymbol(kind:SymbolFontKind,cp:number,symbolTable:Map<number,number>):DecodedSymbol|undefined{
  const code=symbolCode(cp);
  if(code===undefined)return undefined;
  if(code===0x20)return {unicode:' '};
  if(kind==='symbol'){
    const u=symbolTable.get(code);
    return u===undefined?undefined:{unicode:String.fromCodePoint(u),symbolCode:code};
  }
  const u=TABLES[kind][code-0x20];
  return u?{unicode:String.fromCodePoint(u)}:undefined;
}

export const isPrivateUse=(cp:number)=>cp>=0xe000&&cp<=0xf8ff;
