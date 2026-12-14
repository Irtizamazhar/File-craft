// Font selection, glyph coverage and measuring for the Word → PDF renderer.
//
// Every character is drawn with the first font that really has a glyph for it:
//   1. the document's own font (embedded in the .docx, or a bundled metric-compatible equivalent),
//   2. for symbol fonts (Symbol, Wingdings, Webdings): the character decoded through that font's encoding,
//   3. bundled fallbacks: Liberation Sans, Noto Naskh Arabic (shaped), Noto Sans Symbols 2, Noto Sans Symbols, Inter, and the
//      PDF standard Symbol and ZapfDingbats fonts.
// Characters no font can draw are reported, never dropped silently.
import type {PDFDocument,PDFFont} from 'pdf-lib';
import type {Font as FontkitFont} from '@pdf-lib/fontkit';
import type {DocModel,RunProps} from './docx';
import {decodeSymbol,isPrivateUse,symbolCode,symbolEncodingTable,symbolFontKind,type SymbolFontKind} from './symbols';
import {deobfuscateFont,embeddingAllowed,padGlyphRecords} from './ttf';

export type Face={
  key:string;kind:'ttf'|'std'|'arabic';pdf:PDFFont;fk?:FontkitFont;
  ascent:number;descent:number;// fractions of the font size (descent positive)
  synthBold:boolean;synthItalic:boolean;
  has(cp:number):boolean;
};
/** A piece of text drawn with one font. `actual` is the original text when the drawn characters differ. */
export type Piece={text:string;face:Face|null;actual?:string};

export type AssetLoader=(path:string)=>Promise<Uint8Array>;

type FaceSpec={file?:string;std?:string;metrics?:[number,number]};
const R='/fonts/resume/';
const family=(base:string,dir=R):Record<string,FaceSpec>=>({regular:{file:dir+base+'-Regular.ttf'},bold:{file:dir+base+'-Bold.ttf'},italic:{file:dir+base+'-Italic.ttf'}});
const BUNDLED:Record<string,Record<string,FaceSpec>>={
  liberation:{regular:{file:'/fonts/LiberationSans-Regular.ttf'},bold:{file:'/fonts/LiberationSans-Bold.ttf'},
    italic:{file:'/fonts/LiberationSans-Italic.ttf'},boldItalic:{file:'/fonts/LiberationSans-BoldItalic.ttf'}},
  carlito:family('Carlito'),caladea:family('Caladea'),gelasio:family('Gelasio'),ebgaramond:family('EBGaramond'),ptserif:family('PTSerif'),
  ptsans:family('PTSans'),sourceserif:family('SourceSerif4'),sourcesans:family('SourceSans3'),lato:family('Lato'),roboto:family('Roboto'),
  opensans:family('OpenSans'),montserrat:family('Montserrat'),poppins:family('Poppins'),raleway:family('Raleway'),inter:family('Inter'),
  merriweather:family('Merriweather'),lora:family('Lora'),playfair:family('PlayfairDisplay'),nunito:family('Nunito'),worksans:family('WorkSans'),
  firasans:family('FiraSans'),crimson:family('CrimsonText'),baskerville:family('LibreBaskerville'),
  times:{regular:{std:'Times-Roman',metrics:[.891,.216]},bold:{std:'Times-Bold',metrics:[.891,.216]},italic:{std:'Times-Italic',metrics:[.891,.216]},boldItalic:{std:'Times-BoldItalic',metrics:[.891,.216]}},
  courier:{regular:{std:'Courier',metrics:[.833,.3]},bold:{std:'Courier-Bold',metrics:[.833,.3]},italic:{std:'Courier-Oblique',metrics:[.833,.3]},boldItalic:{std:'Courier-BoldOblique',metrics:[.833,.3]}},
};
// Word font → bundled face. `exact` marks metric-compatible equivalents (same character widths, so the same line
// breaks); others are visual substitutes and are reported.
const FAMILIES:Record<string,[string,boolean]>={
  'calibri':['carlito',true],'carlito':['carlito',true],'calibri light':['carlito',false],
  'cambria':['caladea',true],'caladea':['caladea',true],'cambria math':['caladea',false],
  'arial':['liberation',true],'helvetica':['liberation',true],'liberation sans':['liberation',true],'arimo':['liberation',true],
  'times new roman':['times',true],'times':['times',true],'liberation serif':['times',true],'tinos':['times',true],
  'courier new':['courier',true],'courier':['courier',true],'liberation mono':['courier',true],'cousine':['courier',true],
  'georgia':['gelasio',true],'gelasio':['gelasio',true],
  'garamond':['ebgaramond',false],'eb garamond':['ebgaramond',true],
  'book antiqua':['ptserif',false],'palatino linotype':['ptserif',false],'palatino':['ptserif',false],'pt serif':['ptserif',true],
  'pt sans':['ptsans',true],'source serif pro':['sourceserif',true],'source serif 4':['sourceserif',true],
  'source sans pro':['sourcesans',true],'source sans 3':['sourcesans',true],'lato':['lato',true],'roboto':['roboto',true],
  'open sans':['opensans',true],'montserrat':['montserrat',true],'poppins':['poppins',true],'raleway':['raleway',true],'inter':['inter',true],
  'merriweather':['merriweather',true],'lora':['lora',true],'playfair display':['playfair',true],'nunito':['nunito',true],
  'work sans':['worksans',true],'fira sans':['firasans',true],'crimson text':['crimson',true],'libre baskerville':['baskerville',true],
  'consolas':['courier',false],'lucida console':['courier',false],'segoe ui':['liberation',false],'tahoma':['liberation',false],
  'verdana':['liberation',false],'trebuchet ms':['liberation',false],'aptos':['liberation',false],'century gothic':['liberation',false],
  'gill sans mt':['liberation',false],'franklin gothic book':['liberation',false],'arial narrow':['liberation',false],
  'arial black':['liberation',false],'century':['times',false],'bookman old style':['ptserif',false],'constantia':['caladea',false],
  'corbel':['carlito',false],'candara':['carlito',false],
};
const ARABIC_FONT='/fonts/NotoNaskhArabic-Regular.ttf';
const SYMBOLS2='/fonts/NotoSansSymbols2-Regular.ttf';
const SYMBOLS1='/fonts/NotoSansSymbols-Regular.ttf';

export const isArabicCp=(cp:number)=>(cp>=0x600&&cp<=0x6ff)||(cp>=0x750&&cp<=0x77f)||(cp>=0x8a0&&cp<=0x8ff)||(cp>=0xfb50&&cp<=0xfdff)||(cp>=0xfe70&&cp<=0xfefe);
const isJoiner=(cp:number)=>cp===0x200c||cp===0x200d;

type Style='regular'|'bold'|'italic'|'boldItalic';
const styleOf=(bold:boolean,italic:boolean):Style=>bold&&italic?'boldItalic':bold?'bold':italic?'italic':'regular';

class NeedLoad extends Error{constructor(readonly key:string){super('font not loaded: '+key)}}

export class FontBook{
  private faces=new Map<string,Face|null>();
  private loading=new Map<string,Promise<Face|null>>();
  private symbolTable:Map<number,number>|null=null;
  readonly substituted=new Map<string,string>();
  readonly missing=new Map<string,string>();// character → description
  readonly undecodable=new Set<string>();
  readonly symbolGuesses=new Set<string>();
  readonly restricted=new Set<string>();
  nastaliq=false;
  constructor(private doc:PDFDocument,private lib:typeof import('pdf-lib'),private fontkit:{create(b:Uint8Array):FontkitFont},
    private model:DocModel,private load:AssetLoader){}

  /** Bundled family for a Word font name (plus whether it is metric-compatible). */
  private bundledFamily(name:string):[string,boolean]{
    const key=name.trim().toLowerCase();
    const hit=FAMILIES[key];
    if(hit)return hit;
    const info=this.model.fonts.get(name);
    const alt=info?.altName?FAMILIES[info.altName.toLowerCase()]:undefined;
    if(alt)return [alt[0],false];
    const fam=info?.family;
    if(info?.pitch==='fixed'||fam==='modern')return ['courier',false];
    if(fam==='roman')return ['times',false];
    return ['liberation',false];
  }

  /** The face key of a run's primary font. */
  primaryKey(font:string|undefined,bold:boolean,italic:boolean):string{
    const name=font??'Times New Roman';
    const style=styleOf(bold,italic);
    const info=this.model.fonts.get(name);
    if(info?.embedded.length)return 'embedded:'+name+':'+style;
    const [fam,exact]=this.bundledFamily(name);
    if(!exact&&!symbolFontKind(name)&&!/nastal|noori|naskh|arabic|urdu|nafees|alvi/i.test(name))this.substituted.set(name,displayName(fam));
    if(/nastal|noori/i.test(name))this.nastaliq=true;
    return 'bundled:'+fam+':'+style;
  }

  private async open(key:string):Promise<Face|null>{
    const {StandardFonts}=this.lib;
    const [kind,a,b]=key.split(':');
    const metricsOf=(fk:FontkitFont):[number,number]=>{
      const os2=(fk as unknown as {'OS/2'?:{winAscent?:number;winDescent?:number}})['OS/2'];
      const upm=fk.unitsPerEm||1000;
      if(os2?.winAscent&&os2.winDescent!==undefined)return [os2.winAscent/upm,Math.abs(os2.winDescent)/upm];
      return [fk.ascent/upm,Math.abs(fk.descent)/upm];
    };
    const ttf=async(bytes:Uint8Array,key:string,synth:{bold:boolean;italic:boolean},kind:'ttf'|'arabic'='ttf'):Promise<Face>=>{
      const fk=this.fontkit.create(bytes);
      const pdf=await this.doc.embedFont(kind==='arabic'?bytes:padGlyphRecords(bytes),{subset:kind!=='arabic'});
      const [ascent,descent]=metricsOf(fk);
      return {key,kind,pdf,fk,ascent,descent,synthBold:synth.bold,synthItalic:synth.italic,has:cp=>fk.hasGlyphForCodePoint(cp)};
    };
    const std=async(name:string,metrics:[number,number],key:string,synth={bold:false,italic:false}):Promise<Face>=>{
      const pdf=await this.doc.embedFont(name as never);
      const enc=name==='Symbol'?'Symbol':name==='ZapfDingbats'?'ZapfDingbats':'WinAnsi';
      const {Encodings}=await import('@pdf-lib/standard-fonts') as unknown as {Encodings:Record<string,{canEncodeUnicodeCodePoint(cp:number):boolean}>};
      return {key,kind:'std',pdf,ascent:metrics[0],descent:metrics[1],synthBold:synth.bold,synthItalic:synth.italic,has:cp=>Encodings[enc].canEncodeUnicodeCodePoint(cp)};
    };
    try{
      if(kind==='embedded'){
        const info=this.model.fonts.get(a);
        const style=b as Style;
        const want=info?.embedded.find(e=>e.style===style)??info?.embedded.find(e=>e.style==='regular')??info?.embedded[0];
        const raw=want&&this.model.parts.get(want.part);
        if(!want||!raw)return this.open('bundled:'+this.bundledFamily(a)[0]+':'+style);
        const bytes=want.part.endsWith('.odttf')?deobfuscateFont(raw,want.key):raw;
        if(!embeddingAllowed(bytes)){this.restricted.add(a);return this.open('bundled:'+this.bundledFamily(a)[0]+':'+style)}
        return await ttf(bytes,key,{bold:(style==='bold'||style==='boldItalic')&&want.style!=='bold'&&want.style!=='boldItalic',
          italic:(style==='italic'||style==='boldItalic')&&want.style!=='italic'&&want.style!=='boldItalic'});
      }
      if(kind==='bundled'){
        const fam=BUNDLED[a]??BUNDLED.liberation;
        const style=b as Style;
        const spec=fam[style]??(style==='boldItalic'?fam.bold:undefined)??fam.regular;
        const synth={bold:(style==='bold'||style==='boldItalic')&&spec!==fam.bold&&spec!==fam.boldItalic,
          italic:(style==='italic'||style==='boldItalic')&&spec!==fam.italic&&spec!==fam.boldItalic};
        if(spec.std)return await std(spec.std,spec.metrics!,key,synth);
        return await ttf(await this.load(spec.file!),key,synth);
      }
      if(kind==='arabic')return await ttf(await this.load(ARABIC_FONT),key,{bold:false,italic:false},'arabic');
      if(kind==='noto2')return await ttf(await this.load(SYMBOLS2),key,{bold:false,italic:false});
      if(kind==='noto1')return await ttf(await this.load(SYMBOLS1),key,{bold:false,italic:false});
      if(kind==='std'&&a==='Symbol')return await std(StandardFonts.Symbol,[1.005,.22],key);
      if(kind==='std'&&a==='ZapfDingbats')return await std(StandardFonts.ZapfDingbats,[.82,.18],key);
    }catch(e){
      if(kind==='arabic'||kind==='bundled')throw e;
      return null;
    }
    return null;
  }

  private async ensure(key:string){
    if(this.faces.has(key))return this.faces.get(key)!;
    let p=this.loading.get(key);
    if(!p){p=this.open(key);this.loading.set(key,p)}
    const face=await p;
    this.faces.set(key,face);
    return face;
  }
  private get(key:string){return this.faces.get(key)??null}

  private async symbolTableReady(){
    if(this.symbolTable)return this.symbolTable;
    const {Encodings}=await import('@pdf-lib/standard-fonts') as unknown as {Encodings:{Symbol:{supportedCodePoints:number[];encodeUnicodeCodePoint(cp:number):{code:number}}}};
    this.symbolTable=symbolEncodingTable(cp=>{try{return Encodings.Symbol.encodeUnicodeCodePoint(cp).code}catch{return undefined}},Encodings.Symbol.supportedCodePoints);
    return this.symbolTable;
  }

  /** Fallback chain after the primary face. */
  private chain(primary:string,bold:boolean,italic:boolean):string[]{
    const style=styleOf(bold,italic);
    const list=[primary];
    if(primary.startsWith('bundled:times:'))list.push('bundled:sourceserif:'+style);
    if(!primary.startsWith('bundled:liberation:'))list.push('bundled:liberation:'+style);
    // Symbol fonts first for symbols; Inter then covers newer currency signs (₽ ₺ ₿) the text fonts lack.
    list.push('noto2:','noto1:','bundled:inter:'+style,'std:Symbol','std:ZapfDingbats');
    return list;
  }

  /**
   * Splits text into pieces drawable with one font each. prepare() loads every font the text needs (async); after that,
   * pieces() gives the same split synchronously for layout.
   */
  async prepare(text:string,props:RunProps,symbolFont?:string){
    for(let guard=0;guard<40;guard++){
      try{this.resolve(text,props,symbolFont,true);return}
      catch(e){
        if(!(e instanceof NeedLoad))throw e;
        if(e.key==='symbols')await this.symbolTableReady();else await this.ensure(e.key);
      }
    }
  }
  pieces(text:string,props:RunProps,symbolFont?:string):Piece[]{return this.resolve(text,props,symbolFont,false)}

  private resolve(text:string,props:RunProps,symbolFont:string|undefined,prepare:boolean):Piece[]{
    const bold=!!props.bold,italic=!!props.italic;
    const fontName=symbolFont??props.font;
    const symbolKind=symbolFontKind(fontName);
    const primary=this.primaryKey(symbolKind?undefined:fontName,bold,italic);
    const keys=this.chain(primary,bold,italic);
    const face=(key:string)=>{
      if(this.faces.has(key))return this.faces.get(key)!;
      if(prepare)throw new NeedLoad(key);
      return null;
    };
    const pieces:Piece[]=[];
    const push=(t:string,f:Face|null,actual?:string)=>{
      const last=pieces[pieces.length-1];
      if(last&&last.face===f&&(last.actual===undefined)===(actual===undefined)){last.text+=t;if(actual!==undefined)last.actual+=actual}
      else pieces.push({text:t,face:f,actual});
    };
    let table:Map<number,number>|null=null;
    if(symbolKind||/[\uf020-\uf0ff]/.test(text)){
      if(!this.symbolTable&&prepare)throw new NeedLoad('symbols');
      table=this.symbolTable;
    }
    for(const ch of text){
      const cp=ch.codePointAt(0)!;
      if(ch==='\n'||ch==='\t')continue;
      // Symbol fonts: decode through the font's own encoding first.
      let kind:SymbolFontKind|undefined=symbolKind;
      if(!kind&&cp>=0xf020&&cp<=0xf0ff){
        // A symbol-font code in an ordinary font: shown by that font if it really has the glyph (an embedded custom
        // font may); otherwise interpreted as a Symbol-font code, which is where these characters come from.
        const own=face(primary);
        if(own?.has(cp)){push(ch,own);continue}
        kind='symbol';
        this.symbolGuesses.add(`U+${cp.toString(16).toUpperCase()} in ${fontName??'the default font'}`);
      }
      if(kind){
        const decoded=table&&symbolCode(cp)!==undefined?decodeSymbol(kind,cp,table):undefined;
        if(!decoded){
          this.undecodable.add(`${fontName??'a symbol font'}, character code ${(symbolCode(cp)??cp).toString(16).toUpperCase()}`);
          push(ch,null);continue;
        }
        if(decoded.unicode===' '){push(' ',face(this.primaryKey(props.font&&!symbolFontKind(props.font)?props.font:undefined,bold,italic)));continue}
        if(decoded.symbolCode!==undefined){const s=face('std:Symbol');if(s){push(decoded.unicode,s,ch);continue}}
        let drawn=false;
        for(const key of ['noto2:','noto1:','std:ZapfDingbats','std:Symbol','bundled:liberation:'+styleOf(bold,italic)]){
          const f=face(key);
          if(f&&[...decoded.unicode].every(c=>f.has(c.codePointAt(0)!))){push(decoded.unicode,f,ch);drawn=true;break}
        }
        if(!drawn){this.missing.set(decoded.unicode,`${decoded.unicode} (U+${decoded.unicode.codePointAt(0)!.toString(16).toUpperCase()}, ${fontName})`);push(ch,null)}
        continue;
      }
      if(isArabicCp(cp)||isJoiner(cp)&&pieces[pieces.length-1]?.face?.kind==='arabic'){
        const f=face('arabic:');
        if(f&&(isJoiner(cp)||f.has(cp))){push(ch,f);continue}
      }
      let drawn=false;
      for(const key of keys){
        const f=face(key);
        if(f&&f.has(cp)){push(ch,f);drawn=true;break}
      }
      if(!drawn){
        // Invisible formatting characters need no glyph.
        if(/[\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff\u00ad]/.test(ch))continue;
        this.missing.set(ch,`${ch} (U+${cp.toString(16).toUpperCase().padStart(4,'0')}${isPrivateUse(cp)?', a private-use character':''})`);
        push(ch,null);
      }
    }
    return pieces;
  }

  /** The face used for line metrics of a run (its primary font). */
  async primaryFace(props:RunProps){return this.ensure(this.primaryKey(props.font,!!props.bold,!!props.italic))}
  metricsFace(props:RunProps):Face|null{return this.get(this.primaryKey(symbolFontKind(props.font)?undefined:props.font,!!props.bold,!!props.italic))}
  arabic():Face|null{return this.get('arabic:')}
  async needArabic(){return this.ensure('arabic:')}
}

function displayName(fam:string){
  return ({liberation:'Liberation Sans',carlito:'Carlito',caladea:'Caladea',times:'Times',courier:'Courier',gelasio:'Gelasio',
    ebgaramond:'EB Garamond',ptserif:'PT Serif',sourceserif:'Source Serif 4'} as Record<string,string>)[fam]??fam;
}

/** Width of a piece at a size (missing glyphs: an empty box 0.6 em wide per character). */
export function pieceWidth(piece:Piece,size:number,spacing=0):number{
  const count=[...piece.text].length;
  if(!piece.face)return count*size*.6+spacing*count;
  try{return piece.face.pdf.widthOfTextAtSize(piece.text,size)+spacing*count}
  catch{return count*size*.6+spacing*count}
}
