/**
 * Avatar & Character Maker: builds an original cartoon avatar as an SVG string from layered parts (all shapes are drawn
 * here, no outside artwork). Every option is an enumerated value or a validated #rrggbb colour, so the SVG never contains
 * user text. Pure functions, no I/O.
 */
export const FACES=['round','oval','square'] as const;
export const HAIRS=['short','side','spiky','curly','long','bob','bun','bald'] as const;
export const EYES=['round','happy','sleepy','wink','surprised'] as const;
export const BROWS=['normal','raised','angry','none'] as const;
export const MOUTHS=['smile','grin','open','neutral','tongue','smirk'] as const;
export const FACIAL_HAIR=['none','mustache','beard','stubble'] as const;
export const GLASSES=['none','round','square','sunglasses'] as const;
export const ACCESSORIES=['none','earrings','beanie','headphones'] as const;
export const OUTFITS=['tshirt','vneck','collar','hoodie'] as const;
export const BACKGROUND_SHAPES=['circle','square','none'] as const;

export const SKIN_TONES=['#ffdbb4','#f1c27d','#e0ac69','#c68642','#8d5524','#5c3a1e'];
export const HAIR_COLORS=['#2b1d14','#5a3825','#a0522d','#d6a35c','#e8d3a2','#b33a2c','#8e8e93','#3d5afe'];
export const EYE_COLORS=['#4b2e1e','#2f6f4f','#2a5ca8','#6b6b6b','#7a4f9c'];
export const OUTFIT_COLORS=['#e0374c','#2a5ca8','#16813b','#f2a33a','#151d30','#7a4f9c','#ffffff','#14b8a6'];
export const BACKGROUNDS=['#fde2e7','#dbeafe','#dcfce7','#fef3c7','#ede9fe','#e5e7eb','#151d30','#ffffff'];

export type AvatarOptions={
  face:typeof FACES[number];hair:typeof HAIRS[number];eyes:typeof EYES[number];brows:typeof BROWS[number];mouth:typeof MOUTHS[number];
  facialHair:typeof FACIAL_HAIR[number];glasses:typeof GLASSES[number];accessory:typeof ACCESSORIES[number];outfit:typeof OUTFITS[number];
  backgroundShape:typeof BACKGROUND_SHAPES[number];blush:boolean;
  skin:string;hairColor:string;eyeColor:string;outfitColor:string;background:string;
};

export const DEFAULT_AVATAR:AvatarOptions={
  face:'round',hair:'short',eyes:'round',brows:'normal',mouth:'smile',facialHair:'none',glasses:'none',accessory:'none',outfit:'tshirt',
  backgroundShape:'circle',blush:true,skin:SKIN_TONES[1],hairColor:HAIR_COLORS[1],eyeColor:EYE_COLORS[0],outfitColor:OUTFIT_COLORS[1],background:BACKGROUNDS[1]
};

const HEX=/^#[0-9a-f]{6}$/i;
export const safeColor=(value:unknown,fallback:string)=>typeof value==='string'&&HEX.test(value)?value.toLowerCase():fallback;

/** Lightens (amount > 0) or darkens (amount < 0) a #rrggbb colour. */
export function shade(hex:string,amount:number){
  const n=parseInt(hex.slice(1),16);
  const ch=(shift:number)=>{
    const v=(n>>shift)&255;
    const out=amount<0?v*(1+amount):v+(255-v)*amount;
    return Math.max(0,Math.min(255,Math.round(out)));
  };
  return '#'+[16,8,0].map(s=>ch(s).toString(16).padStart(2,'0')).join('');
}

/** Keeps only known option values and valid colours; anything else falls back to the default. */
export function sanitizeAvatar(input:Partial<Record<keyof AvatarOptions,unknown>>):AvatarOptions{
  const pick=<T extends readonly string[]>(list:T,value:unknown,fallback:T[number]):T[number]=>list.includes(value as string)?value as T[number]:fallback;
  const d=DEFAULT_AVATAR;
  return {
    face:pick(FACES,input.face,d.face),hair:pick(HAIRS,input.hair,d.hair),eyes:pick(EYES,input.eyes,d.eyes),brows:pick(BROWS,input.brows,d.brows),
    mouth:pick(MOUTHS,input.mouth,d.mouth),facialHair:pick(FACIAL_HAIR,input.facialHair,d.facialHair),glasses:pick(GLASSES,input.glasses,d.glasses),
    accessory:pick(ACCESSORIES,input.accessory,d.accessory),outfit:pick(OUTFITS,input.outfit,d.outfit),
    backgroundShape:pick(BACKGROUND_SHAPES,input.backgroundShape,d.backgroundShape),blush:typeof input.blush==='boolean'?input.blush:d.blush,
    skin:safeColor(input.skin,d.skin),hairColor:safeColor(input.hairColor,d.hairColor),eyeColor:safeColor(input.eyeColor,d.eyeColor),
    outfitColor:safeColor(input.outfitColor,d.outfitColor),background:safeColor(input.background,d.background)
  };
}

/** A random avatar; `random` can be replaced for tests. */
export function randomAvatar(random:()=>number=Math.random):AvatarOptions{
  const any=<T,>(list:readonly T[])=>list[Math.floor(random()*list.length)%list.length];
  return {
    face:any(FACES),hair:any(HAIRS),eyes:any(EYES),brows:any(BROWS),mouth:any(MOUTHS),
    facialHair:random()<.7?'none':any(FACIAL_HAIR),glasses:random()<.6?'none':any(GLASSES),accessory:random()<.6?'none':any(ACCESSORIES),
    outfit:any(OUTFITS),backgroundShape:'circle',blush:random()<.5,
    skin:any(SKIN_TONES),hairColor:any(HAIR_COLORS),eyeColor:any(EYE_COLORS),outfitColor:any(OUTFIT_COLORS),background:any(BACKGROUNDS.slice(0,6))
  };
}

const INK='#1f2433';
const path=(d:string,fill:string,extra='')=>`<path d="${d}" fill="${fill}"${extra}/>`;
const stroke=(d:string,color:string,width:number,extra='')=>`<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;

function faceShape(face:AvatarOptions['face'],fill:string){
  if(face==='oval')return `<ellipse cx="200" cy="188" rx="76" ry="100" fill="${fill}"/>`;
  if(face==='square')return `<rect x="118" y="100" width="164" height="182" rx="50" fill="${fill}"/>`;
  return `<ellipse cx="200" cy="190" rx="82" ry="92" fill="${fill}"/>`;
}
const halfWidth=(face:AvatarOptions['face'])=>face==='oval'?76:82;

function hairBack(o:AvatarOptions){
  const c=o.hairColor;
  if(o.hair==='long')return path('M108 190C100 100 150 68 200 68C250 68 300 100 292 190L300 332C280 346 250 342 240 322L232 250L168 250L160 322C150 342 120 346 100 332Z',c);
  if(o.hair==='bob')return path('M106 200C98 104 150 72 200 72C250 72 302 104 294 200L296 262C272 274 252 270 244 258L156 258C148 270 128 274 104 262Z',c);
  if(o.hair==='bun')return `<circle cx="200" cy="66" r="34" fill="${c}"/>`;
  return '';
}

function hairFront(o:AvatarOptions){
  const c=o.hairColor;
  switch(o.hair){
    case 'short':return path('M114 196C104 120 140 76 200 76C262 76 298 120 286 196C280 168 270 146 252 132C232 146 190 150 150 134C134 148 120 170 114 196Z',c);
    case 'side':return path('M114 200C100 116 146 72 206 74C266 76 302 120 286 200C282 160 272 138 256 126C224 146 160 140 124 112C120 140 116 170 114 200Z',c)
      +path('M124 112C170 140 230 140 256 126C240 104 214 94 190 96C166 98 140 102 124 112Z',shade(c,.12));
    case 'spiky':return path('M114 190L112 130L128 140L130 96L152 116L162 74L182 104L200 64L218 104L238 74L248 116L270 96L272 140L288 130L286 190C276 160 262 142 246 132C220 144 180 144 154 132C138 142 124 160 114 190Z',c);
    case 'curly':{
      let out=path('M114 196C104 120 140 82 200 82C260 82 296 120 286 196C280 170 268 150 250 140C226 150 176 150 150 140C132 150 120 170 114 196Z',c);
      for(let i=0;i<=10;i++){
        const angle=Math.PI*(1.05+i*0.09);
        out+=`<circle cx="${(200+96*Math.cos(angle)).toFixed(1)}" cy="${(176+92*Math.sin(angle)).toFixed(1)}" r="26" fill="${c}"/>`;
      }
      return out;
    }
    case 'long':
    case 'bun':return path('M116 186C108 112 146 78 200 78C254 78 292 112 284 186C278 158 266 140 250 130C226 140 174 140 150 130C134 140 122 158 116 186Z',c);
    case 'bob':return path('M116 168C112 106 150 76 200 76C250 76 288 106 284 168C276 152 262 142 246 140L154 140C138 142 124 152 116 168Z',c);
    default:return stroke('M160 116Q182 104 206 106',shade(o.skin,.4),7,' opacity=".7"');
  }
}

function eyes(o:AvatarOptions){
  const open=(x:number,big=false)=>`<ellipse cx="${x}" cy="190" rx="${big?16:13}" ry="${big?17:14}" fill="#ffffff"/>`
    +`<circle cx="${x}" cy="191" r="${big?6:8}" fill="${o.eyeColor}"/><circle cx="${x}" cy="191" r="${big?3:4}" fill="#111111"/>`
    +`<circle cx="${x+3}" cy="188" r="2.4" fill="#ffffff"/>`;
  const happy=(x:number)=>stroke(`M${x-12} 194Q${x} 180 ${x+12} 194`,INK,5);
  const sleepy=(x:number)=>stroke(`M${x-12} 188Q${x} 200 ${x+12} 188`,INK,5);
  switch(o.eyes){
    case 'happy':return happy(168)+happy(232);
    case 'sleepy':return sleepy(168)+sleepy(232);
    case 'wink':return open(168)+happy(232);
    case 'surprised':return open(168,true)+open(232,true);
    default:return open(168)+open(232);
  }
}

function brows(o:AvatarOptions){
  const c=shade(o.hairColor,-.15);
  switch(o.brows){
    case 'raised':return stroke('M152 156Q168 142 184 154',c,6)+stroke('M216 154Q232 142 248 156',c,6);
    case 'angry':return stroke('M152 158L184 168',c,6)+stroke('M248 158L216 168',c,6);
    case 'none':return '';
    default:return stroke('M152 166Q168 156 184 164',c,6)+stroke('M216 164Q232 156 248 166',c,6);
  }
}

function mouth(o:AvatarOptions){
  const lip='#8a3b3b',dark='#6b1f2a',tongue='#e86a7a';
  switch(o.mouth){
    case 'grin':return path('M170 236L230 236Q228 270 200 272Q172 270 170 236Z',dark)+path('M174 238L226 238L223 249L177 249Z','#ffffff');
    case 'open':return `<ellipse cx="200" cy="248" rx="14" ry="13" fill="${dark}"/><ellipse cx="200" cy="255" rx="9" ry="5" fill="${tongue}"/>`;
    case 'neutral':return stroke('M182 246L218 246',lip,5);
    case 'tongue':return path('M196 248Q206 272 218 250Z',tongue)+stroke('M174 240Q200 262 226 240',lip,5);
    case 'smirk':return stroke('M180 248Q206 254 226 236',lip,5);
    default:return stroke('M174 240Q200 262 226 240',lip,5);
  }
}

function facialHair(o:AvatarOptions){
  const c=o.hairColor;
  const beard='M120 200C122 272 160 304 200 304C240 304 278 272 280 200C270 240 250 262 228 262C214 252 186 252 172 262C150 262 130 240 120 200Z';
  const mustache='M168 236Q184 220 200 230Q216 220 232 236Q216 234 200 240Q184 234 168 236Z';
  switch(o.facialHair){
    case 'mustache':return path(mustache,c);
    case 'beard':return path(beard,c)+path(mustache,c);
    case 'stubble':return path(beard,c,' opacity=".28"')+path(mustache,c,' opacity=".28"');
    default:return '';
  }
}

function glasses(o:AvatarOptions){
  const w=halfWidth(o.face);
  const arms=stroke(`M146 186L${200-w+4} 182`,INK,5)+stroke(`M254 186L${200+w-4} 182`,INK,5);
  switch(o.glasses){
    case 'round':return `<circle cx="168" cy="190" r="22" fill="#ffffff" fill-opacity=".18" stroke="${INK}" stroke-width="5"/><circle cx="232" cy="190" r="22" fill="#ffffff" fill-opacity=".18" stroke="${INK}" stroke-width="5"/>`
      +stroke('M190 188Q200 182 210 188',INK,5)+arms;
    case 'square':return `<rect x="144" y="172" width="48" height="36" rx="8" fill="#ffffff" fill-opacity=".18" stroke="${INK}" stroke-width="5"/><rect x="208" y="172" width="48" height="36" rx="8" fill="#ffffff" fill-opacity=".18" stroke="${INK}" stroke-width="5"/>`
      +stroke('M192 188L208 188',INK,5)+arms;
    case 'sunglasses':return path('M142 174H194V196Q192 214 168 214Q144 214 142 196Z',INK)+path('M206 174H258V196Q256 214 232 214Q208 214 206 196Z',INK)
      +stroke('M192 182L208 182',INK,5)+stroke('M150 182L162 182',`#ffffff`,3,' opacity=".5"')+stroke('M214 182L226 182','#ffffff',3,' opacity=".5"')+arms;
    default:return '';
  }
}

function accessory(o:AvatarOptions,stage:'ears'|'top'){
  const w=halfWidth(o.face);
  if(stage==='ears'&&o.accessory==='earrings')return `<circle cx="${200-w+2}" cy="228" r="6" fill="#f2c14e"/><circle cx="${200+w-2}" cy="228" r="6" fill="#f2c14e"/>`;
  if(stage!=='top')return '';
  if(o.accessory==='beanie'){
    const c=o.outfitColor==='#ffffff'?'#e0374c':o.outfitColor;
    return path('M108 158C104 84 150 54 200 54C250 54 296 84 292 158Z',c)+`<rect x="102" y="136" width="196" height="32" rx="15" fill="${shade(c,-.18)}"/><circle cx="200" cy="48" r="16" fill="${shade(c,.35)}"/>`;
  }
  if(o.accessory==='headphones')return stroke(`M${200-w-4} 196C${200-w-10} 70 ${200+w+10} 70 ${200+w+4} 196`,'#2b2f3a',12)
    +`<rect x="${200-w-20}" y="172" width="30" height="54" rx="13" fill="#2b2f3a"/><rect x="${200+w-10}" y="172" width="30" height="54" rx="13" fill="#2b2f3a"/>`;
  return '';
}

function outfit(o:AvatarOptions,stage:'back'|'front'){
  const c=o.outfitColor,edge=shade(c,c==='#ffffff'?-.12:-.22);
  if(stage==='back'){
    const body=path('M70 400C70 330 130 296 200 296C270 296 330 330 330 400Z',c,o.outfitColor==='#ffffff'?` stroke="${edge}" stroke-width="3"`:'');
    return o.outfit==='hoodie'?body+path('M138 302Q200 266 262 302Q252 334 200 338Q148 334 138 302Z',shade(c,-.12)):body;
  }
  switch(o.outfit){
    case 'vneck':return path('M172 298L200 342L228 298Z',shade(o.skin,-.1))+stroke('M172 298L200 342L228 298',edge,6);
    case 'collar':return path('M168 296L200 330L184 352L154 312Z','#ffffff',' stroke="#c9ced8" stroke-width="2"')+path('M232 296L200 330L216 352L246 312Z','#ffffff',' stroke="#c9ced8" stroke-width="2"')
      +`<circle cx="200" cy="356" r="4" fill="${edge}"/><circle cx="200" cy="380" r="4" fill="${edge}"/>`;
    case 'hoodie':return stroke('M186 322L184 364','#ffffff',4)+stroke('M214 322L216 364','#ffffff',4);
    default:return stroke('M168 298Q200 326 232 298',edge,6);
  }
}

/** The complete avatar as an SVG document (400 × 400 view box, scaled to `size` pixels). */
export function buildAvatarSvg(input:AvatarOptions,size=400){
  const o=sanitizeAvatar(input);
  const skinShade=shade(o.skin,-.12);
  const w=halfWidth(o.face);
  const bg=o.backgroundShape==='circle'?`<circle cx="200" cy="200" r="200" fill="${o.background}"/>`:o.backgroundShape==='square'?`<rect width="400" height="400" fill="${o.background}"/>`:'';
  const body=[
    outfit(o,'back'),hairBack(o),
    path('M172 238L172 300Q200 318 228 300L228 238Z',skinShade),
    outfit(o,'front'),
    `<ellipse cx="${200-w}" cy="200" rx="16" ry="22" fill="${o.skin}"/><ellipse cx="${200+w}" cy="200" rx="16" ry="22" fill="${o.skin}"/>`,
    `<ellipse cx="${200-w}" cy="200" rx="7" ry="11" fill="${skinShade}"/><ellipse cx="${200+w}" cy="200" rx="7" ry="11" fill="${skinShade}"/>`,
    accessory(o,'ears'),
    faceShape(o.face,o.skin),
    o.blush?`<circle cx="146" cy="226" r="14" fill="#ff7a8a" opacity=".35"/><circle cx="254" cy="226" r="14" fill="#ff7a8a" opacity=".35"/>`:'',
    stroke('M200 202Q192 222 200 226Q206 227 208 224',shade(o.skin,-.28),3),
    facialHair(o),mouth(o),eyes(o),brows(o),hairFront(o),glasses(o),accessory(o,'top')
  ].join('');
  const clipped=o.backgroundShape==='circle'?`<defs><clipPath id="avatar-clip"><circle cx="200" cy="200" r="200"/></clipPath></defs><g clip-path="url(#avatar-clip)">${bg}${body}</g>`:bg+body;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 400 400" role="img"><title>Avatar</title>${clipped}</svg>`;
}
