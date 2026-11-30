/**
 * EPUB structure: container.xml → package document (OPF) → metadata, manifest, spine, cover and table of contents.
 * Works on any W3C-style DOM (the browser's DOMParser, or @xmldom/xmldom in tests) and never touches the live page.
 */
export type XNode={nodeType:number;nodeName:string;localName?:string|null;childNodes:ArrayLike<XNode>|null;textContent:string|null;getAttribute?(name:string):string|null;parentNode?:XNode|null};
export type ManifestItem={id:string;href:string;type:string;properties:string};
export type SpineItem={id:string;href:string;type:string;linear:boolean};
export type TocEntry={title:string;href:string;depth:number};
export type Book={title:string;author:string;language:string;manifest:Map<string,ManifestItem>;spine:SpineItem[];cover:string|null;ncx:string|null;nav:string|null};

export class EpubError extends Error{}

export const localName=(node:XNode)=>(node.localName||node.nodeName.split(':').pop()||'').toLowerCase();
/** Child nodes as an array (some DOM implementations use null for nodes without children). */
export const kids=(node:XNode):XNode[]=>node.childNodes?Array.from(node.childNodes):[];
export const attr=(node:XNode,name:string)=>node.getAttribute?.(name)??null;

/** All descendant elements with the given local name (namespace prefixes ignored), in document order. */
export function elements(root:XNode,name:string){
  const out:XNode[]=[];
  const stack:XNode[]=[root];
  while(stack.length){
    const node=stack.pop()!;
    if(node.nodeType===1&&localName(node)===name&&node!==root)out.push(node);
    const children=kids(node);
    for(let i=children.length-1;i>=0;i--)stack.push(children[i]);
  }
  return out;
}
const text=(node:XNode|undefined)=>(node?.textContent??'').replace(/\s+/g,' ').trim();

export function dirOf(path:string){const slash=path.lastIndexOf('/');return slash>=0?path.slice(0,slash+1):''}

/** Resolves an href inside the EPUB relative to the file it appears in. Fragments and queries are dropped. */
export function resolveHref(fromFile:string,href:string){
  let clean=href.split('#')[0].split('?')[0].trim();
  if(!clean||/^[a-z][a-z0-9+.-]*:/i.test(clean))return '';
  try{clean=decodeURIComponent(clean)}catch{/* keep the raw href */}
  const parts=(clean.startsWith('/')?clean.slice(1):dirOf(fromFile)+clean).split('/');
  const out:string[]=[];
  for(const part of parts){
    if(part===''||part==='.')continue;
    if(part==='..'){out.pop();continue}
    out.push(part);
  }
  return out.join('/');
}

/** The package document path from META-INF/container.xml. */
export function rootfilePath(container:XNode){
  const roots=elements(container,'rootfile');
  const preferred=roots.find(node=>(attr(node,'media-type')??'')==='application/oebps-package+xml')??roots[0];
  const path=preferred&&attr(preferred,'full-path');
  if(!path)throw new EpubError('This EPUB has no package document listed in META-INF/container.xml, so it cannot be read.');
  return resolveHref('',path);
}

/**
 * True when META-INF/encryption.xml encrypts anything other than fonts. Font obfuscation (IDPF and Adobe algorithms)
 * is common in ordinary ebooks and does not stop conversion; real DRM does.
 */
export function hasDrm(encryption:XNode){
  const fontAlgorithms=['http://www.idpf.org/2008/embedding','http://ns.adobe.com/pdf/enc#RC'];
  for(const data of elements(encryption,'encrypteddata')){
    const method=elements(data,'encryptionmethod')[0];
    const algorithm=method?attr(method,'Algorithm')??'':'';
    if(!fontAlgorithms.includes(algorithm))return true;
  }
  return false;
}

export function parsePackage(opf:XNode,opfPath:string):Book{
  const metadata=elements(opf,'metadata')[0]??opf;
  const title=text(elements(metadata,'title')[0])||'Untitled book';
  const author=elements(metadata,'creator').map(text).filter(Boolean).join(', ');
  const language=text(elements(metadata,'language')[0]);
  const manifest=new Map<string,ManifestItem>();
  for(const item of elements(opf,'item')){
    const id=attr(item,'id'),href=attr(item,'href');
    if(!id||!href)continue;
    manifest.set(id,{id,href:resolveHref(opfPath,href),type:(attr(item,'media-type')??'').toLowerCase(),properties:attr(item,'properties')??''});
  }
  const spineNode=elements(opf,'spine')[0];
  if(!spineNode)throw new EpubError('This EPUB has no reading order (spine), so there is no content to convert.');
  const spine:SpineItem[]=[];
  for(const ref of elements(spineNode,'itemref')){
    const item=manifest.get(attr(ref,'idref')??'');
    if(item)spine.push({id:item.id,href:item.href,type:item.type,linear:(attr(ref,'linear')??'yes')!=='no'});
  }
  const items=[...manifest.values()];
  const isImage=(item:ManifestItem)=>item.type.startsWith('image/');
  let cover=items.find(item=>/\bcover-image\b/.test(item.properties)&&isImage(item))?.href??null;
  if(!cover){
    const meta=elements(metadata,'meta').find(node=>attr(node,'name')==='cover');
    const id=meta&&attr(meta,'content');
    const item=id?manifest.get(id):undefined;
    if(item&&isImage(item))cover=item.href;
  }
  if(!cover)cover=items.find(item=>isImage(item)&&/cover/i.test(item.id+' '+item.href))?.href??null;
  const tocId=attr(spineNode,'toc');
  const ncx=(tocId&&manifest.get(tocId)?.href)||items.find(item=>item.type==='application/x-dtbncx+xml')?.href||null;
  const nav=items.find(item=>/\bnav\b/.test(item.properties))?.href??null;
  return {title,author,language,manifest,spine,cover,ncx,nav};
}

/** Table of contents from an EPUB 2 NCX file. */
export function parseNcx(ncx:XNode,ncxPath:string):TocEntry[]{
  const out:TocEntry[]=[];
  const visit=(node:XNode,depth:number)=>{
    for(const child of kids(node)){
      if(child.nodeType!==1||localName(child)!=='navpoint')continue;
      const label=text(elements(child,'text')[0]);
      const content=elements(child,'content')[0];
      const src=content?attr(content,'src'):null;
      if(label&&src)out.push({title:label,href:resolveHref(ncxPath,src),depth});
      visit(child,depth+1);
    }
  };
  const map=elements(ncx,'navmap')[0];
  if(map)visit(map,0);
  return out;
}

/** Table of contents from an EPUB 3 navigation document (nav with epub:type="toc", or the first nav). */
export function parseNav(nav:XNode,navPath:string):TocEntry[]{
  const navs=elements(nav,'nav');
  const toc=navs.find(node=>/\btoc\b/.test(attr(node,'epub:type')??attr(node,'type')??''))??navs[0];
  if(!toc)return [];
  const out:TocEntry[]=[];
  const visit=(node:XNode,depth:number)=>{
    for(const child of kids(node)){
      if(child.nodeType!==1)continue;
      const name=localName(child);
      if(name==='li'){
        const link=kids(child).find(c=>c.nodeType===1&&['a','span'].includes(localName(c)));
        const href=link?attr(link,'href'):null;
        if(link&&href&&text(link))out.push({title:text(link),href:resolveHref(navPath,href),depth});
        visit(child,depth+1);
      }else if(name==='ol'||name==='ul')visit(child,depth);
    }
  };
  for(const list of kids(toc))if(list.nodeType===1&&localName(list)==='ol')visit(list,0);
  return out;
}

const MEDIA_XHTML=['application/xhtml+xml','text/html','application/x-dtbook+xml'];
/** True for spine items that contain readable text (XHTML/HTML). SVG-only and image spine items are skipped. */
export const isDocument=(item:SpineItem)=>MEDIA_XHTML.includes(item.type)||(!item.type&&/\.x?html?$/i.test(item.href));
