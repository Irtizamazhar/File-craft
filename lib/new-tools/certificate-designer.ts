/**
 * Certificate Designer layout (pure, unit tested). Everything is expressed in fractions of the page so the same design
 * renders identically in the preview, at 150 or 300 dpi and in the PDF.
 */
export type CertificateTemplate='classic'|'modern'|'elegant'|'academic';
export type BorderStyle='ornate'|'double'|'single'|'dotted'|'none';
export type NameFont='script'|'script2'|'serif'|'sans';
export type HeadingFont='serif'|'sans';

export type TemplateDefaults={label:string;border:BorderStyle;primary:string;accent:string;paper:string;headingFont:HeadingFont;nameFont:NameFont};
export const TEMPLATES:Record<CertificateTemplate,TemplateDefaults>={
  classic:{label:'Classic',border:'ornate',primary:'#7a1f2b',accent:'#b8860b',paper:'#fffaf0',headingFont:'serif',nameFont:'script'},
  modern:{label:'Modern',border:'none',primary:'#1d4ed8',accent:'#0ea5e9',paper:'#ffffff',headingFont:'sans',nameFont:'sans'},
  elegant:{label:'Elegant',border:'double',primary:'#1f2937',accent:'#b08d57',paper:'#fdfbf6',headingFont:'serif',nameFont:'script2'},
  academic:{label:'Academic',border:'dotted',primary:'#14213d',accent:'#c9a227',paper:'#ffffff',headingFont:'serif',nameFont:'serif'}
};

export const HEADING_FONTS:Record<HeadingFont,string>={serif:'Georgia, "Times New Roman", serif',sans:'Arial, Helvetica, sans-serif'};
export const NAME_FONTS:Record<NameFont,{label:string;css:string;weight:string;italic:boolean;scale:number}>={
  script:{label:'Great Vibes (script)',css:'"Great Vibes", cursive',weight:'400',italic:false,scale:1.15},
  script2:{label:'Dancing Script',css:'"Dancing Script", cursive',weight:'400',italic:false,scale:1},
  serif:{label:'Georgia italic',css:'Georgia, "Times New Roman", serif',weight:'700',italic:true,scale:.85},
  sans:{label:'Arial bold',css:'Arial, Helvetica, sans-serif',weight:'700',italic:false,scale:.8}
};

/** Area the text is centred in. The modern template keeps a coloured band on the left. */
export function contentBox(width:number,height:number,template:CertificateTemplate){
  const unit=Math.min(width,height)/100;
  const left=template==='modern'?width*.1:unit*9;
  const right=unit*9;
  return {x:left,width:width-left-right,cx:left+(width-left-right)/2,unit};
}

/** Vertical positions (fractions of the page height) of each line of the certificate. */
export function verticalLayout(orientation:'landscape'|'portrait',hasLogo:boolean){
  const p=orientation==='portrait';
  return {
    logo:p?.075:.075,logoHeight:p?.08:.11,
    organisation:hasLogo?(p?.18:.215):(p?.1:.13),
    heading:hasLogo?(p?.25:.3):(p?.2:.25),
    subheading:hasLogo?(p?.295:.355):(p?.25:.31),
    presented:p?.38:.43,
    name:p?.45:.53,
    underline:p?.485:.585,
    description:p?.54:.65,
    bottom:p?.8:.83
  };
}

/** Rectangle that holds the recipient's name (used to overlay names onto a shared background in many-names PDFs). */
export function nameRect(width:number,height:number,template:CertificateTemplate,orientation:'landscape'|'portrait',hasLogo:boolean){
  const box=contentBox(width,height,template);
  const y=verticalLayout(orientation,hasLogo).name*height;
  const h=box.unit*16;
  const w=box.width*.9;
  return {x:Math.round(box.cx-w/2),y:Math.round(y-h/2),width:Math.round(w),height:Math.round(h)};
}

export type BottomItem={kind:'date'|'signature'|'seal';index:number;x:number};
/**
 * The bottom row: the date block (when shown), up to two signature blocks and the seal, spread evenly across the content
 * width. The seal goes in the middle of the row. `x` is a fraction of the content width (0-1).
 */
export function bottomRow(showDate:boolean,signatures:number,seal:boolean):BottomItem[]{
  const items:Omit<BottomItem,'x'>[]=[];
  if(showDate)items.push({kind:'date',index:0});
  for(let i=0;i<Math.max(0,Math.min(2,signatures));i++)items.push({kind:'signature',index:i});
  if(seal)items.splice(Math.ceil(items.length/2),0,{kind:'seal',index:0});
  return items.map((item,i)=>({...item,x:(i+.5)/items.length}));
}

/** Unique, safe PNG names for many-names exports: "certificate-jane-doe.png", then "(2)" for repeats. */
export function certificateFileNames(names:string[],extension='png'){
  const used=new Map<string,number>();
  return names.map(name=>{
    const base='certificate-'+(name.normalize('NFKD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60)||'recipient');
    const count=(used.get(base)??0)+1;
    used.set(base,count);
    return `${base}${count>1?` (${count})`:''}.${extension}`;
  });
}
