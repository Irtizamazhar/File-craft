/**
 * Font Generator: maps plain text to Unicode "fancy font" characters (Mathematical Alphanumeric Symbols, enclosed
 * letters, small capitals, combining marks). Pure functions, no I/O. Characters a style has no form for are kept as typed.
 */
export type FontStyle={id:string;name:string;convert:(text:string)=>string};

const A=65,a=97,ZERO=48;
const chars=(text:string)=>Array.from(text);

/** Builds a converter for a Mathematical Alphanumeric style. `holes` maps letters whose glyph lives in Letterlike Symbols. */
function math(upper:number,lower:number|null,digit:number|null=null,holes:Record<string,number>={}){
  return (text:string)=>chars(text).map(ch=>{
    if(holes[ch])return String.fromCodePoint(holes[ch]);
    const code=ch.codePointAt(0)!;
    if(code>=A&&code<A+26)return String.fromCodePoint(upper+code-A);
    if(code>=a&&code<a+26)return lower===null?String.fromCodePoint(upper+code-a):String.fromCodePoint(lower+code-a);
    if(digit!==null&&code>=ZERO&&code<ZERO+10)return String.fromCodePoint(digit+code-ZERO);
    return ch;
  }).join('');
}

function table(map:Record<string,string>,{reverse=false}:{reverse?:boolean}={}){
  return (text:string)=>{
    const out=chars(text).map(ch=>map[ch]??map[ch.toLowerCase()]??ch);
    return (reverse?out.reverse():out).join('');
  };
}
const combine=(mark:string)=>(text:string)=>chars(text).map(ch=>/\s/.test(ch)?ch:ch+mark).join('');
const pairs=(from:string,to:string)=>{const f=chars(from),t=chars(to);return Object.fromEntries(f.map((c,i)=>[c,t[i]]))};

const SMALL_CAPS=pairs('abcdefghijklmnopqrstuvwxyz','ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ');
const SUPERSCRIPT=pairs('abcdefghijklmnoprstuvwxyz0123456789+-=()','ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻ⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾');
const UPSIDE_DOWN={
  ...pairs('abcdefghijklmnopqrstuvwxyz','ɐqɔpǝɟƃɥᴉɾʞlɯuodbɹsʇnʌʍxʎz'),
  ...pairs('ACEFGJLMPTUVWY','∀ƆƎℲ⅁ſ˥WԀ⊥∩ΛMʎ'),
  ...pairs('0123456789','0ƖᄅƐㄣϛ9ㄥ86'),
  ...pairs('.,?!\'"()[]{}<>_&;','˙\'¿¡,„)(][}{><‾⅋؛')
};
const CIRCLED_DIGITS=['⓪','①','②','③','④','⑤','⑥','⑦','⑧','⑨'];
const NEGATIVE_CIRCLED_DIGITS=['⓿','❶','❷','❸','❹','❺','❻','❼','❽','❾'];

function fullwidth(text:string){
  return chars(text).map(ch=>{
    const code=ch.codePointAt(0)!;
    if(ch===' ')return '　';
    return code>=0x21&&code<=0x7e?String.fromCodePoint(code-0x21+0xff01):ch;
  }).join('');
}
function enclosed(upper:number,lower:number|null,digits:string[]|null){
  return (text:string)=>chars(text).map(ch=>{
    const code=ch.codePointAt(0)!;
    if(code>=A&&code<A+26)return String.fromCodePoint(upper+code-A);
    if(code>=a&&code<a+26)return String.fromCodePoint((lower??upper)+code-a);
    if(digits&&code>=ZERO&&code<ZERO+10)return digits[code-ZERO];
    return ch;
  }).join('');
}

export const FONT_STYLES:readonly FontStyle[]=[
  {id:'bold',name:'Bold',convert:math(0x1d400,0x1d41a,0x1d7ce)},
  {id:'italic',name:'Italic',convert:math(0x1d434,0x1d44e,null,{h:0x210e})},
  {id:'bold-italic',name:'Bold italic',convert:math(0x1d468,0x1d482)},
  {id:'script',name:'Script (cursive)',convert:math(0x1d49c,0x1d4b6,null,{B:0x212c,E:0x2130,F:0x2131,H:0x210b,I:0x2110,L:0x2112,M:0x2133,R:0x211b,e:0x212f,g:0x210a,o:0x2134})},
  {id:'bold-script',name:'Bold script',convert:math(0x1d4d0,0x1d4ea)},
  {id:'fraktur',name:'Gothic (Fraktur)',convert:math(0x1d504,0x1d51e,null,{C:0x212d,H:0x210c,I:0x2111,R:0x211c,Z:0x2128})},
  {id:'bold-fraktur',name:'Bold gothic',convert:math(0x1d56c,0x1d586)},
  {id:'double-struck',name:'Double-struck (outline)',convert:math(0x1d538,0x1d552,0x1d7d8,{C:0x2102,H:0x210d,N:0x2115,P:0x2119,Q:0x211a,R:0x211d,Z:0x2124})},
  {id:'sans',name:'Sans-serif',convert:math(0x1d5a0,0x1d5ba,0x1d7e2)},
  {id:'sans-bold',name:'Sans-serif bold',convert:math(0x1d5d4,0x1d5ee,0x1d7ec)},
  {id:'sans-italic',name:'Sans-serif italic',convert:math(0x1d608,0x1d622)},
  {id:'sans-bold-italic',name:'Sans-serif bold italic',convert:math(0x1d63c,0x1d656)},
  {id:'monospace',name:'Monospace (typewriter)',convert:math(0x1d670,0x1d68a,0x1d7f6)},
  {id:'small-caps',name:'Small capitals',convert:table(SMALL_CAPS)},
  {id:'circled',name:'Bubble (circled)',convert:enclosed(0x24b6,0x24d0,CIRCLED_DIGITS)},
  {id:'negative-circled',name:'Black bubble',convert:enclosed(0x1f150,null,NEGATIVE_CIRCLED_DIGITS)},
  {id:'squared',name:'Squared',convert:enclosed(0x1f130,null,null)},
  {id:'negative-squared',name:'Black squared',convert:enclosed(0x1f170,null,null)},
  {id:'parenthesized',name:'Parenthesized',convert:enclosed(0x249c,0x249c,null)},
  {id:'fullwidth',name:'Wide (vaporwave)',convert:fullwidth},
  {id:'superscript',name:'Tiny (superscript)',convert:table(SUPERSCRIPT)},
  {id:'upside-down',name:'Upside down',convert:table(UPSIDE_DOWN,{reverse:true})},
  {id:'strikethrough',name:'Strikethrough',convert:combine('̶')},
  {id:'underline',name:'Underline',convert:combine('̲')},
  {id:'slash',name:'Slashed',convert:combine('̸')}
];

/** Every style applied to the same text, in display order. */
export function convertAll(text:string){
  return FONT_STYLES.map(style=>({id:style.id,name:style.name,text:style.convert(text)}));
}
