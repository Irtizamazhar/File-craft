/**
 * Small HTML scanner for the crawler tools: links (<a href>, <area href>), <base href>, <link rel=canonical> and
 * meta robots. It is not a full HTML parser; comments, <script>, <style>, <template> and <noscript> content are
 * ignored first so that links inside them are not followed.
 */
export type PageLink={url:string;text:string;nofollow:boolean};
export type PageScan={links:PageLink[];canonical:string|null;noindex:boolean;nofollow:boolean};

const ENTITIES:Record<string,string>={amp:'&',lt:'<',gt:'>',quot:'"',apos:'\'',nbsp:' '};
export function decodeEntities(text:string){
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,(whole,code:string)=>{
    if(code[0]==='#'){
      const value=code[1]==='x'||code[1]==='X'?parseInt(code.slice(2),16):parseInt(code.slice(1),10);
      return Number.isFinite(value)&&value>0&&value<=0x10ffff?String.fromCodePoint(value):whole;
    }
    return ENTITIES[code.toLowerCase()]??whole;
  });
}

export function parseAttributes(source:string){
  const attributes:Record<string,string>={};
  for(const match of source.matchAll(/([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)){
    const name=match[1].toLowerCase();
    if(name in attributes)continue;
    attributes[name]=decodeEntities(match[2]??match[3]??match[4]??'');
  }
  return attributes;
}

const SKIP_SCHEMES=/^(?:javascript|mailto|tel|sms|data|blob|file|ftp|about|chrome|intent|whatsapp|skype|callto):/i;

function resolve(href:string,base:URL){
  const value=href.trim();
  if(!value||value.startsWith('#')||SKIP_SCHEMES.test(value))return null;
  try{
    const url=new URL(value,base);
    if(url.protocol!=='http:'&&url.protocol!=='https:')return null;
    url.hash='';
    return url.href;
  }catch{return null}
}

const textOf=(html:string)=>decodeEntities(html.replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').trim();

export function scanHtml(html:string,pageUrl:string):PageScan{
  const clean=html
    .replace(/<!--[\s\S]*?-->/g,'')
    .replace(/<(script|style|template|noscript|svg)\b[\s\S]*?<\/\1\s*>/gi,'');
  let base=new URL(pageUrl);
  const baseTag=/<base\b([^>]*)>/i.exec(clean);
  if(baseTag){
    const href=parseAttributes(baseTag[1]).href;
    if(href){try{const candidate=new URL(href,pageUrl);if(candidate.protocol==='http:'||candidate.protocol==='https:')base=candidate}catch{/* ignore an invalid base */}}
  }
  let noindex=false,nofollow=false,canonical:string|null=null;
  for(const match of clean.matchAll(/<meta\b([^>]*)>/gi)){
    const attributes=parseAttributes(match[1]);
    const name=(attributes.name??'').toLowerCase();
    if(name!=='robots'&&name!=='editgoobot')continue;
    const content=(attributes.content??'').toLowerCase();
    if(/\b(?:noindex|none)\b/.test(content))noindex=true;
    if(/\b(?:nofollow|none)\b/.test(content))nofollow=true;
  }
  for(const match of clean.matchAll(/<link\b([^>]*)>/gi)){
    const attributes=parseAttributes(match[1]);
    if((attributes.rel??'').toLowerCase().split(/\s+/).includes('canonical')&&attributes.href){canonical=resolve(attributes.href,base);break}
  }
  const links:PageLink[]=[];
  // The anchor body is bounded so that malformed pages with unclosed <a> tags cannot cause quadratic scanning;
  // an <a> without a nearby </a> is still found by the last alternative (without link text).
  for(const match of clean.matchAll(/<a\b([^>]*)>([\s\S]{0,4000}?)<\/a\s*>|<area\b([^>]*)>|<a\b([^>]*)>/gi)){
    const attributes=parseAttributes(match[1]??match[3]??match[4]??'');
    if(!attributes.href)continue;
    const url=resolve(attributes.href,base);
    if(!url)continue;
    let text=match[2]!==undefined?textOf(match[2]):'';
    if(!text){
      const alt=/<img\b([^>]*)>/i.exec(match[2]??'');
      text=(alt?parseAttributes(alt[1]).alt:'')||attributes['aria-label']||attributes.title||attributes.alt||'';
    }
    links.push({url,text:text.slice(0,120),nofollow:(attributes.rel??'').toLowerCase().split(/\s+/).includes('nofollow')});
  }
  return {links,canonical,noindex,nofollow};
}
