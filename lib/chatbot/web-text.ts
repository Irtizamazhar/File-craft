/**
 * Readable text of a web page for the chatbot (server and tests). Not a full HTML parser: scripts, styles, forms,
 * navigation, headers, footers and asides are dropped first, block elements become line breaks, tags are removed and
 * entities decoded.
 */
const NAMED:Record<string,string>={amp:'&',lt:'<',gt:'>',quot:'"',apos:'\'',nbsp:' ',ndash:'–',mdash:'—',hellip:'…',rsquo:'’',lsquo:'‘',rdquo:'”',ldquo:'“',copy:'©',reg:'®',trade:'™'};
function decode(text:string){
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,(whole,code:string)=>{
    if(code[0]==='#'){
      const value=code[1]==='x'||code[1]==='X'?parseInt(code.slice(2),16):parseInt(code.slice(1),10);
      return Number.isFinite(value)&&value>0&&value<=0x10ffff?String.fromCodePoint(value):whole;
    }
    return NAMED[code.toLowerCase()]??whole;
  });
}

const DROP=['script','style','noscript','template','svg','canvas','iframe','object','form','select','button','nav','header','footer','aside','head'];
const BLOCK=/<\/?(?:p|div|section|article|main|li|ul|ol|dl|dt|dd|tr|table|thead|tbody|h[1-6]|br|hr|blockquote|pre|figure|figcaption|address|details|summary)\b[^>]*>/gi;

export function htmlToText(html:string):{title:string;text:string}{
  let source=html.replace(/<!--[\s\S]*?-->/g,' ');
  const title=decode((/<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(source)?.[1]??'').replace(/\s+/g,' ').trim()).slice(0,200);
  // Prefer the page's main content when it marks one.
  const main=/<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(source)?.[1];
  if(main&&main.replace(/<[^>]+>/g,'').trim().length>200)source=main;
  for(const tag of DROP)source=source.replace(new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}\\s*>`,'gi'),' ');
  source=source.replace(BLOCK,'\n').replace(/<[^>]+>/g,' ');
  const text=decode(source)
    .split('\n').map(line=>line.replace(/[ \t\f\v ]+/g,' ').trim()).filter(Boolean)
    .join('\n').replace(/\n{3,}/g,'\n\n');
  return {title,text};
}
