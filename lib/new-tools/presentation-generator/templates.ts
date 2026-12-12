/**
 * Slide templates of the Presentation Generator. A template is the presentation's own look (palette, font pairing,
 * accent shapes and where each text box sits), not the site's. The preview, the PPTX and the PDF all draw from the same
 * specs, in points on a 960×540 slide (13.333×7.5 in, PowerPoint's 16:9 "widescreen").
 */
export type FontKey='arial'|'calibri'|'cambria'|'georgia';
export type SlideKind='title'|'bullets'|'two-column'|'section'|'closing';
export type BoxRole='title'|'subtitle'|'body'|'head0'|'body0'|'head1'|'body1';
export type Align='left'|'center';
export type VAlign='top'|'middle'|'bottom';
export type Shape=
  {t:'rect';x:number;y:number;w:number;h:number;fill?:string;stroke?:string;sw?:number;opacity?:number}|
  {t:'ellipse';x:number;y:number;w:number;h:number;fill:string;opacity?:number}|
  {t:'line';x1:number;y1:number;x2:number;y2:number;color:string;sw:number};
/** A text box: position and size in points, font sizes in points (max is tried first, min is the smallest allowed). */
export type BoxSpec={role:BoxRole;x:number;y:number;w:number;h:number;font:FontKey;bold:boolean;color:string;align:Align;valign:VAlign;max:number;min:number;lh:number;bullets:boolean};
export type Design={bg:string;shapes:Shape[];boxes:BoxSpec[]};
export type TemplateId='clean'|'slate'|'classic'|'ocean'|'sunrise'|'forest'|'mono'|'violet'|'citrus'|'midnight';
export type Template={id:TemplateId;name:string;free:boolean;look:string;bg:string;text:string;accent:string;heading:FontKey;body:FontKey;design:(kind:SlideKind)=>Design};

export const SLIDE_W=960;
export const SLIDE_H=540;

/**
 * Fonts that every copy of PowerPoint has, each paired with a free metric-compatible font (same character widths)
 * bundled with the site, so the preview and the PDF break lines where PowerPoint does. asc/desc are the bundled
 * font's hhea ascent and descent per em, used to place PDF baselines the way CSS line boxes do.
 */
export const FONTS:Record<FontKey,{name:string;family:string;stack:string;regular:string;bold:string;asc:number;desc:number}>={
  arial:{name:'Arial',family:'PGF Arial',stack:'"PGF Arial", Arial, "Liberation Sans", Helvetica, sans-serif',regular:'/fonts/LiberationSans-Regular.ttf',bold:'/fonts/LiberationSans-Bold.ttf',asc:.9053,desc:.2119},
  calibri:{name:'Calibri',family:'PGF Calibri',stack:'"PGF Calibri", Calibri, Carlito, "Segoe UI", sans-serif',regular:'/fonts/resume/Carlito-Regular.ttf',bold:'/fonts/resume/Carlito-Bold.ttf',asc:.9521,desc:.2686},
  cambria:{name:'Cambria',family:'PGF Cambria',stack:'"PGF Cambria", Cambria, Caladea, Georgia, serif',regular:'/fonts/resume/Caladea-Regular.ttf',bold:'/fonts/resume/Caladea-Bold.ttf',asc:.9,desc:.25},
  georgia:{name:'Georgia',family:'PGF Georgia',stack:'"PGF Georgia", Georgia, Gelasio, serif',regular:'/fonts/resume/Gelasio-Regular.ttf',bold:'/fonts/resume/Gelasio-Bold.ttf',asc:.9277,desc:.3418}
};

type Theme={bg:string;text:string;muted:string;head:FontKey;body:FontKey;hb:boolean};
type BoxOpts=Partial<Omit<BoxSpec,'role'>>;
const ROLE_STYLE:Record<BoxRole,{max:number;min:number;lh:number;valign:VAlign;bullets:boolean;heading:boolean;muted:boolean}>={
  title:{max:36,min:22,lh:1.1,valign:'bottom',bullets:false,heading:true,muted:false},
  subtitle:{max:22,min:14,lh:1.3,valign:'top',bullets:false,heading:false,muted:true},
  body:{max:24,min:13,lh:1.25,valign:'top',bullets:true,heading:false,muted:false},
  head0:{max:22,min:14,lh:1.15,valign:'top',bullets:false,heading:true,muted:false},
  head1:{max:22,min:14,lh:1.15,valign:'top',bullets:false,heading:true,muted:false},
  body0:{max:20,min:12,lh:1.25,valign:'top',bullets:true,heading:false,muted:false},
  body1:{max:20,min:12,lh:1.25,valign:'top',bullets:true,heading:false,muted:false}
};
/** Title-slide and closing titles are bigger than content titles. */
const BIG={max:52,min:28,lh:1.08};
const CENTER={align:'center' as Align};

function box(th:Theme,role:BoxRole,x:number,y:number,w:number,h:number,o:BoxOpts={}):BoxSpec{
  const s=ROLE_STYLE[role];
  return {role,x,y,w,h,font:s.heading?th.head:th.body,bold:s.heading&&th.hb,color:s.muted?th.muted:th.text,align:'left',valign:s.valign,max:s.max,min:s.min,lh:s.lh,bullets:s.bullets,...o};
}
const rect=(x:number,y:number,w:number,h:number,fill:string,opacity?:number):Shape=>opacity===undefined?{t:'rect',x,y,w,h,fill}:{t:'rect',x,y,w,h,fill,opacity};
const frame=(x:number,y:number,w:number,h:number,stroke:string,sw:number):Shape=>({t:'rect',x,y,w,h,stroke,sw});
const circle=(x:number,y:number,d:number,fill:string,opacity?:number):Shape=>opacity===undefined?{t:'ellipse',x,y,w:d,h:d,fill}:{t:'ellipse',x,y,w:d,h:d,fill,opacity};
const hline=(x1:number,y:number,x2:number,color:string,sw:number):Shape=>({t:'line',x1,y1:y,x2,y2:y,color,sw});
const vline=(x:number,y1:number,y2:number,color:string,sw:number):Shape=>({t:'line',x1:x,y1,x2:x,y2,color,sw});

/** Title and bullets, or title and two columns (each column a heading over its bullets, optionally on a card). */
function content(th:Theme,kind:SlideKind,o:{x:number;w:number;ty:number;th:number;by:number;bh:number;title?:BoxOpts;head?:string;card?:string}):{boxes:BoxSpec[];cards:Shape[]}{
  const title=box(th,'title',o.x,o.ty,o.w,o.th,o.title);
  if(kind!=='two-column')return {boxes:[title,box(th,'body',o.x,o.by,o.w,o.bh)],cards:[]};
  const gap=o.card?20:44,col=(o.w-gap)/2,pad=o.card?24:0,head={color:o.head??th.text};
  const boxes=[title];
  [0,1].forEach(i=>{
    const x=o.x+i*(col+gap)+pad,w=col-pad*2;
    boxes.push(box(th,i?'head1':'head0',x,o.by+(o.card?18:4),w,40,head),box(th,i?'body1':'body0',x,o.by+(o.card?66:52),w,o.bh-(o.card?84:52)));
  });
  return {boxes,cards:o.card?[rect(o.x,o.by,col,o.bh,o.card),rect(o.x+col+gap,o.by,col,o.bh,o.card)]:[]};
}

function clean():Template['design']{
  const th:Theme={bg:'FFFFFF',text:'1F2937',muted:'6B7280',head:'arial',body:'arial',hb:true},accent='2563EB',line='E5E7EB';
  return kind=>{
    if(kind==='title')return {bg:th.bg,shapes:[rect(80,150,8,250,accent),hline(80,468,880,line,1)],boxes:[box(th,'title',112,140,768,172,BIG),box(th,'subtitle',112,326,768,96)]};
    if(kind==='section')return {bg:th.bg,shapes:[rect(0,0,300,540,accent),rect(300,0,8,540,'93C5FD')],boxes:[box(th,'title',352,160,548,150,{max:46,min:26}),box(th,'subtitle',352,324,548,90)]};
    if(kind==='closing')return {bg:th.bg,shapes:[rect(448,304,64,5,accent)],boxes:[box(th,'title',80,150,800,140,{...BIG,...CENTER}),box(th,'subtitle',80,326,800,90,CENTER)]};
    const c=content(th,kind,{x:60,w:840,ty:36,th:88,by:160,bh:328,head:accent});
    return {bg:th.bg,shapes:[rect(60,132,64,5,accent),...(kind==='two-column'?[vline(480,168,484,line,1)]:[])],boxes:c.boxes};
  };
}

function slate():Template['design']{
  const th:Theme={bg:'0F172A',text:'F1F5F9',muted:'94A3B8',head:'cambria',body:'arial',hb:true},accent='2DD4BF',card='1E293B',top=rect(0,0,960,6,accent);
  return kind=>{
    if(kind==='title')return {bg:th.bg,shapes:[top,rect(80,322,120,4,accent),rect(856,456,24,24,accent),rect(888,456,24,24,card)],boxes:[box(th,'title',80,140,800,170,BIG),box(th,'subtitle',80,342,800,90)]};
    if(kind==='section')return {bg:th.bg,shapes:[top,rect(0,186,960,178,card),rect(0,186,10,178,accent)],boxes:[box(th,'title',80,198,800,100,{max:44,min:24}),box(th,'subtitle',80,304,800,48)]};
    if(kind==='closing')return {bg:th.bg,shapes:[top,rect(420,304,120,4,accent)],boxes:[box(th,'title',80,150,800,140,{...BIG,...CENTER}),box(th,'subtitle',80,326,800,90,CENTER)]};
    const c=content(th,kind,{x:60,w:840,ty:36,th:88,by:156,bh:334,head:accent,card:kind==='two-column'?card:undefined});
    return {bg:th.bg,shapes:[top,rect(60,132,40,4,accent),...c.cards],boxes:c.boxes};
  };
}

function classic():Template['design']{
  const th:Theme={bg:'FBF8F1',text:'3B2F2F',muted:'7A6A5F',head:'georgia',body:'georgia',hb:false},accent='8B1E3F',gold='C9A96E';
  const frames=[frame(24,24,912,492,accent,1.5),frame(32,32,896,476,gold,.75),hline(430,318,530,accent,1.5)];
  return kind=>{
    if(kind==='title')return {bg:th.bg,shapes:frames,boxes:[box(th,'title',100,130,760,172,{...BIG,...CENTER}),box(th,'subtitle',100,336,760,96,CENTER)]};
    if(kind==='section')return {bg:th.bg,shapes:frames,boxes:[box(th,'title',100,150,760,152,{max:46,min:26,...CENTER}),box(th,'subtitle',100,336,760,80,CENTER)]};
    if(kind==='closing')return {bg:th.bg,shapes:frames,boxes:[box(th,'title',100,130,760,172,{...BIG,max:56,...CENTER}),box(th,'subtitle',100,336,760,96,CENTER)]};
    const c=content(th,kind,{x:70,w:820,ty:40,th:88,by:160,bh:322,head:accent});
    return {bg:th.bg,shapes:[hline(70,134,890,accent,1),hline(70,500,890,gold,.75),...(kind==='two-column'?[vline(480,166,480,gold,.75)]:[])],boxes:c.boxes};
  };
}

function ocean():Template['design']{
  const th:Theme={bg:'FFFFFF',text:'0F2A43',muted:'5B7083',head:'calibri',body:'calibri',hb:true},accent='1FA2D6',dark='0B4F8A',light='EAF4FA',white='FFFFFF',soft='CFE6F5';
  return kind=>{
    if(kind==='title')return {bg:dark,shapes:[circle(690,60,220,accent,.3),circle(760,250,120,accent,.55),rect(0,430,960,10,accent)],boxes:[box(th,'title',80,140,600,170,{...BIG,color:white}),box(th,'subtitle',80,326,600,90,{color:soft})]};
    if(kind==='section')return {bg:th.bg,shapes:[rect(0,0,480,540,dark),circle(600,150,240,light),circle(680,230,120,accent,.6)],boxes:[box(th,'title',50,160,390,160,{max:44,min:24,color:white}),box(th,'subtitle',50,334,390,90,{color:soft})]};
    if(kind==='closing')return {bg:dark,shapes:[rect(0,430,960,10,accent),rect(448,304,64,4,accent)],boxes:[box(th,'title',80,150,800,140,{...BIG,...CENTER,color:white}),box(th,'subtitle',80,326,800,80,{...CENTER,color:soft})]};
    const c=content(th,kind,{x:60,w:840,ty:14,th:86,by:144,bh:352,title:{color:white,valign:'middle'},head:dark,card:kind==='two-column'?light:undefined});
    return {bg:th.bg,shapes:[rect(0,0,960,112,dark),rect(0,528,960,12,accent),...c.cards],boxes:c.boxes};
  };
}

function sunrise():Template['design']{
  const th:Theme={bg:'FFF7ED',text:'431407',muted:'8A4B2A',head:'arial',body:'calibri',hb:true},accent='F97316',rose='FB7185',light='FFEDD5',dark='C2410C';
  const dots=[circle(852,30,72,accent),circle(900,92,36,rose)];
  return kind=>{
    if(kind==='title')return {bg:th.bg,shapes:[circle(600,96,320,accent),circle(548,322,130,rose,.9),circle(860,64,56,light)],boxes:[box(th,'title',60,140,520,170,BIG),box(th,'subtitle',60,326,480,96)]};
    if(kind==='section')return {bg:th.bg,shapes:[circle(80,150,240,accent),circle(250,316,96,rose)],boxes:[box(th,'title',380,160,520,150,{max:44,min:24}),box(th,'subtitle',380,324,520,90)]};
    if(kind==='closing')return {bg:th.bg,shapes:[circle(820,40,110,accent),circle(40,390,110,rose,.85),rect(448,304,64,5,accent)],boxes:[box(th,'title',120,150,720,140,{...BIG,...CENTER}),box(th,'subtitle',120,326,720,80,CENTER)]};
    const c=content(th,kind,{x:60,w:840,ty:36,th:88,by:156,bh:334,title:{w:770},head:dark,card:kind==='two-column'?light:undefined});
    return {bg:th.bg,shapes:[...dots,rect(60,132,56,5,accent),...c.cards],boxes:c.boxes};
  };
}

function forest():Template['design']{
  const th:Theme={bg:'F3F7F2',text:'1B3A2A',muted:'4F6B5A',head:'cambria',body:'calibri',hb:true},accent='2F6B4F',gold='C9A227',dark='1F4D38',white='FFFFFF',soft='D5E5DA';
  const strip=[rect(0,0,14,540,dark),rect(0,44,14,80,gold)];
  return kind=>{
    if(kind==='title')return {bg:th.bg,shapes:[rect(0,0,360,540,dark),rect(360,0,8,540,gold),circle(80,170,200,accent,.6),circle(200,300,64,gold)],boxes:[box(th,'title',410,140,500,170,BIG),box(th,'subtitle',410,326,500,96)]};
    if(kind==='section')return {bg:dark,shapes:[rect(80,318,90,5,gold)],boxes:[box(th,'title',80,160,800,150,{max:46,min:26,color:white}),box(th,'subtitle',80,338,800,80,{color:soft})]};
    if(kind==='closing')return {bg:th.bg,shapes:[rect(600,0,360,540,dark),rect(592,0,8,540,gold),circle(700,160,180,accent,.6),circle(820,320,60,gold)],boxes:[box(th,'title',60,150,500,150,{...BIG}),box(th,'subtitle',60,316,500,90)]};
    const c=content(th,kind,{x:60,w:840,ty:36,th:88,by:156,bh:334,head:accent,card:kind==='two-column'?white:undefined});
    return {bg:th.bg,shapes:[...strip,...c.cards],boxes:c.boxes};
  };
}

function mono():Template['design']{
  const th:Theme={bg:'FFFFFF',text:'111111',muted:'555555',head:'arial',body:'georgia',hb:true},yellow='FACC15',ink='111111';
  return kind=>{
    if(kind==='title')return {bg:th.bg,shapes:[hline(60,60,900,ink,1.5),rect(60,334,180,14,yellow)],boxes:[box(th,'title',60,120,840,200,{...BIG,max:60}),box(th,'subtitle',60,366,760,96)]};
    if(kind==='section')return {bg:ink,shapes:[rect(80,322,120,10,yellow)],boxes:[box(th,'title',80,150,800,160,{max:48,min:26,color:'FFFFFF'}),box(th,'subtitle',80,346,800,80,{color:'BBBBBB'})]};
    if(kind==='closing')return {bg:th.bg,shapes:[rect(420,306,120,10,yellow)],boxes:[box(th,'title',80,150,800,140,{...BIG,max:56,...CENTER}),box(th,'subtitle',80,332,800,80,CENTER)]};
    const c=content(th,kind,{x:60,w:840,ty:36,th:92,by:164,bh:326,title:{x:88,w:812}});
    return {bg:th.bg,shapes:[rect(60,52,12,70,yellow),hline(60,140,900,ink,1.5),...(kind==='two-column'?[vline(480,170,484,'CCCCCC',1)]:[])],boxes:c.boxes};
  };
}

function violet():Template['design']{
  const th:Theme={bg:'FFFFFF',text:'1E1B4B',muted:'6B6B8F',head:'georgia',body:'arial',hb:true},accent='6D28D9',lilac='A78BFA',light='F3EEFF',dark='4C1D95';
  return kind=>{
    if(kind==='title')return {bg:th.bg,shapes:[rect(620,0,340,540,dark),circle(680,110,220,lilac,.45),circle(770,300,140,accent,.85)],boxes:[box(th,'title',60,140,520,170,BIG),box(th,'subtitle',60,326,520,96)]};
    if(kind==='section')return {bg:dark,shapes:[circle(700,80,200,accent,.7),circle(800,250,90,lilac,.5)],boxes:[box(th,'title',80,160,580,150,{max:46,min:26,color:'FFFFFF'}),box(th,'subtitle',80,324,580,90,{color:'DDD6FE'})]};
    if(kind==='closing')return {bg:th.bg,shapes:[rect(0,0,340,540,dark),circle(60,110,220,lilac,.45),circle(150,300,140,accent,.85)],boxes:[box(th,'title',400,150,500,150,{...BIG}),box(th,'subtitle',400,316,500,90)]};
    const c=content(th,kind,{x:70,w:830,ty:36,th:88,by:156,bh:334,head:accent,card:kind==='two-column'?light:undefined});
    return {bg:th.bg,shapes:[rect(0,0,28,540,dark),rect(70,132,50,4,lilac),...c.cards],boxes:c.boxes};
  };
}

function citrus():Template['design']{
  const th:Theme={bg:'FFFFFF',text:'1A2E05',muted:'4D5B3A',head:'calibri',body:'cambria',hb:true},accent='65A30D',amber='F59E0B',light='F7FBEF',dark='3F6212';
  const bar=[rect(0,528,600,12,accent),rect(600,528,360,12,amber)];
  return kind=>{
    if(kind==='title')return {bg:th.bg,shapes:[rect(0,372,960,8,amber),rect(0,380,960,160,dark)],boxes:[box(th,'title',60,110,840,240,{...BIG,max:56}),box(th,'subtitle',60,404,840,110,{color:'ECFCCB'})]};
    if(kind==='section')return {bg:dark,shapes:[rect(80,318,90,6,amber)],boxes:[box(th,'title',80,160,800,150,{max:46,min:26,color:'FFFFFF'}),box(th,'subtitle',80,338,800,80,{color:'ECFCCB'})]};
    if(kind==='closing')return {bg:th.bg,shapes:[circle(447,302,18,accent),circle(471,302,18,amber),circle(495,302,18,accent,.45),...bar],boxes:[box(th,'title',80,150,800,140,{...BIG,...CENTER}),box(th,'subtitle',80,334,800,80,CENTER)]};
    const c=content(th,kind,{x:60,w:840,ty:36,th:88,by:156,bh:334,title:{w:760},head:dark,card:kind==='two-column'?light:undefined});
    return {bg:th.bg,shapes:[circle(832,56,18,accent),circle(858,56,18,amber),circle(884,56,18,accent,.45),...bar,...c.cards],boxes:c.boxes};
  };
}

function midnight():Template['design']{
  const th:Theme={bg:'0B1020',text:'F5F1E6',muted:'A9A39A',head:'cambria',body:'cambria',hb:true},gold='D4AF37',card='141B33';
  const frames=[frame(30,30,900,480,gold,1),hline(420,322,540,gold,1.5)];
  const corners=[hline(30,30,90,gold,1.5),vline(30,30,90,gold,1.5),hline(870,510,930,gold,1.5),vline(930,450,510,gold,1.5)];
  return kind=>{
    if(kind==='title')return {bg:th.bg,shapes:frames,boxes:[box(th,'title',100,130,760,172,{...BIG,...CENTER}),box(th,'subtitle',100,340,760,90,CENTER)]};
    if(kind==='section')return {bg:th.bg,shapes:[hline(380,160,580,gold,1),hline(380,380,580,gold,1)],boxes:[box(th,'title',100,170,760,140,{max:46,min:26,...CENTER}),box(th,'subtitle',100,316,760,56,CENTER)]};
    if(kind==='closing')return {bg:th.bg,shapes:frames,boxes:[box(th,'title',100,130,760,172,{...BIG,max:56,...CENTER}),box(th,'subtitle',100,340,760,90,CENTER)]};
    const c=content(th,kind,{x:60,w:840,ty:40,th:86,by:160,bh:320,head:gold,card:kind==='two-column'?card:undefined});
    return {bg:th.bg,shapes:[...corners,hline(60,134,180,gold,1.5),...c.cards],boxes:c.boxes};
  };
}

/** Three templates are free; Pro unlocks all ten. Order is the order of the theme picker. */
export const TEMPLATES:readonly Template[]=[
  {id:'clean',name:'Clean',free:true,look:'White with blue accents, Arial',bg:'FFFFFF',text:'1F2937',accent:'2563EB',heading:'arial',body:'arial',design:clean()},
  {id:'slate',name:'Slate',free:true,look:'Dark slate with teal accents, Cambria and Arial',bg:'0F172A',text:'F1F5F9',accent:'2DD4BF',heading:'cambria',body:'arial',design:slate()},
  {id:'classic',name:'Classic',free:true,look:'Cream with burgundy frames, Georgia',bg:'FBF8F1',text:'3B2F2F',accent:'8B1E3F',heading:'georgia',body:'georgia',design:classic()},
  {id:'ocean',name:'Ocean',free:false,look:'Deep blue header band, Calibri',bg:'FFFFFF',text:'0F2A43',accent:'0B4F8A',heading:'calibri',body:'calibri',design:ocean()},
  {id:'sunrise',name:'Sunrise',free:false,look:'Warm cream with orange circles, Arial and Calibri',bg:'FFF7ED',text:'431407',accent:'F97316',heading:'arial',body:'calibri',design:sunrise()},
  {id:'forest',name:'Forest',free:false,look:'Sage and deep green with gold, Cambria and Calibri',bg:'F3F7F2',text:'1B3A2A',accent:'1F4D38',heading:'cambria',body:'calibri',design:forest()},
  {id:'mono',name:'Mono',free:false,look:'Black and white with a yellow accent, Arial and Georgia',bg:'FFFFFF',text:'111111',accent:'FACC15',heading:'arial',body:'georgia',design:mono()},
  {id:'violet',name:'Violet',free:false,look:'White with a violet side panel, Georgia and Arial',bg:'FFFFFF',text:'1E1B4B',accent:'6D28D9',heading:'georgia',body:'arial',design:violet()},
  {id:'citrus',name:'Citrus',free:false,look:'Fresh green and amber, Calibri and Cambria',bg:'FFFFFF',text:'1A2E05',accent:'65A30D',heading:'calibri',body:'cambria',design:citrus()},
  {id:'midnight',name:'Midnight',free:false,look:'Midnight blue with gold lines, Cambria',bg:'0B1020',text:'F5F1E6',accent:'D4AF37',heading:'cambria',body:'cambria',design:midnight()}
];
export const FREE_TEMPLATES=TEMPLATES.filter(t=>t.free).map(t=>t.id);
export const DEFAULT_TEMPLATE:TemplateId='clean';
export function templateById(id:string):Template{return TEMPLATES.find(t=>t.id===id)??TEMPLATES[0]}
export const isTemplateId=(id:unknown):id is TemplateId=>TEMPLATES.some(t=>t.id===id);
/** The fonts (and weights) a template uses, to load before measuring or embedding. */
export function templateFonts(t:Template):{font:FontKey;bold:boolean}[]{
  const used=new Map<string,{font:FontKey;bold:boolean}>();
  for(const kind of ['title','bullets','two-column','section','closing'] as SlideKind[])
    for(const b of t.design(kind).boxes)used.set(b.font+(b.bold?'-b':''),{font:b.font,bold:b.bold});
  return [...used.values()];
}
