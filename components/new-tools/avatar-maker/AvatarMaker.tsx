'use client';
import {useEffect,useMemo,useState} from 'react';
import {Dices,Download,RotateCcw} from 'lucide-react';
import {
  ACCESSORIES,BACKGROUNDS,BACKGROUND_SHAPES,BROWS,DEFAULT_AVATAR,EYES,EYE_COLORS,FACES,FACIAL_HAIR,GLASSES,HAIRS,HAIR_COLORS,MOUTHS,OUTFITS,
  OUTFIT_COLORS,SKIN_TONES,buildAvatarSvg,randomAvatar,sanitizeAvatar,type AvatarOptions
} from '@/lib/new-tools/avatar-maker';
import {beginToolAnalytics} from '@/lib/analytics';
import {canvasToBlob,downloadBlob} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import ui from './avatar-maker.module.css';

const STORAGE='editgoo.avatar-maker.v1';
type ChoiceKey='face'|'hair'|'eyes'|'brows'|'mouth'|'facialHair'|'glasses'|'accessory'|'outfit'|'backgroundShape';
type ColorKey='skin'|'hairColor'|'eyeColor'|'outfitColor'|'background';

const LABELS:Record<string,string>={
  round:'Round',oval:'Oval',square:'Square',short:'Short',side:'Side part',spiky:'Spiky',curly:'Curly',long:'Long',bob:'Bob',bun:'Bun',bald:'Bald',
  happy:'Happy',sleepy:'Sleepy',wink:'Wink',surprised:'Surprised',normal:'Normal',raised:'Raised',angry:'Angry',none:'None',smile:'Smile',grin:'Grin',
  open:'Open',neutral:'Neutral',tongue:'Tongue out',smirk:'Smirk',mustache:'Moustache',beard:'Beard',stubble:'Stubble',sunglasses:'Sunglasses',
  earrings:'Earrings',beanie:'Beanie',headphones:'Headphones',tshirt:'T-shirt',vneck:'V-neck',collar:'Shirt collar',hoodie:'Hoodie',circle:'Circle'
};
const CHOICES:[ChoiceKey,string,readonly string[]][]=[
  ['face','Face shape',FACES],['hair','Hair',HAIRS],['eyes','Eyes',EYES],['brows','Eyebrows',BROWS],['mouth','Mouth',MOUTHS],
  ['facialHair','Facial hair',FACIAL_HAIR],['glasses','Glasses',GLASSES],['accessory','Extras',ACCESSORIES],['outfit','Outfit',OUTFITS],['backgroundShape','Background shape',BACKGROUND_SHAPES]
];
const COLORS:[ColorKey,string,string[]][]=[
  ['skin','Skin tone',SKIN_TONES],['hairColor','Hair colour',HAIR_COLORS],['eyeColor','Eye colour',EYE_COLORS],['outfitColor','Outfit colour',OUTFIT_COLORS],['background','Background colour',BACKGROUNDS]
];

export default function AvatarMaker(){
  const [avatar,setAvatar]=useState<AvatarOptions>(DEFAULT_AVATAR);
  const [ready,setReady]=useState(false);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const svg=useMemo(()=>buildAvatarSvg(avatar,400),[avatar]);
  const src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);

  useEffect(()=>{
    try{const saved=localStorage.getItem(STORAGE);if(saved)setAvatar(sanitizeAvatar(JSON.parse(saved)))}catch{/* keep the default */}
    setReady(true);
  },[]);
  useEffect(()=>{if(ready)try{localStorage.setItem(STORAGE,JSON.stringify(avatar))}catch{/* storage unavailable */}},[avatar,ready]);

  const set=<K extends keyof AvatarOptions>(key:K,value:AvatarOptions[K])=>setAvatar(current=>({...current,[key]:value}));

  function downloadSvg(){
    const measure=beginToolAnalytics('avatar-maker');
    downloadBlob(new Blob([buildAvatarSvg(avatar,1024)],{type:'image/svg+xml'}),'avatar.svg');
    measure('completed');
  }
  async function downloadPng(size:number){
    const measure=beginToolAnalytics('avatar-maker');
    setBusy(true);setError('');
    try{
      const image=new Image();
      image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(buildAvatarSvg(avatar,size));
      await image.decode();
      const canvas=document.createElement('canvas');
      canvas.width=size;canvas.height=size;
      const ctx=canvas.getContext('2d');
      if(!ctx)throw Error('no canvas');
      ctx.drawImage(image,0,0,size,size);
      downloadBlob(await canvasToBlob(canvas,'image/png'),`avatar-${size}.png`);
      measure('completed');
    }catch{
      setError('The PNG could not be created in this browser. Download the SVG instead, or try another browser.');
      measure('failed');
    }finally{setBusy(false)}
  }

  return <div className={styles.splitWide}>
    <div className={styles.panel+' '+ui.previewPanel}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="Preview of your avatar" width={400} height={400} className={ui.preview} data-testid="avatar-preview"/>
      <div className={styles.row}>
        <button type="button" className={'btn btn-primary '+styles.button} onClick={()=>void downloadPng(1024)} disabled={busy}><Download size={16} aria-hidden="true"/>PNG (1024 px)</button>
        <button type="button" className={'btn btn-outline '+styles.button} onClick={()=>void downloadPng(512)} disabled={busy}><Download size={16} aria-hidden="true"/>PNG (512 px)</button>
        <button type="button" className={'btn btn-outline '+styles.button} onClick={downloadSvg}><Download size={16} aria-hidden="true"/>SVG</button>
      </div>
      <div className={styles.row}>
        <button type="button" className={'btn btn-outline '+styles.buttonSmall} onClick={()=>setAvatar(randomAvatar())}><Dices size={15} aria-hidden="true"/>Random</button>
        <button type="button" className={'btn btn-outline '+styles.buttonSmall} onClick={()=>setAvatar(DEFAULT_AVATAR)}><RotateCcw size={15} aria-hidden="true"/>Start again</button>
      </div>
      {error&&<p className={styles.error} role="alert">{error}</p>}
    </div>

    <div className={styles.panel+' '+styles.stack}>
      {CHOICES.map(([key,label,options])=><fieldset key={key} className={ui.group}>
        <legend className={styles.label}>{label}</legend>
        <div className={styles.choices}>
          {options.map(option=><button key={option} type="button" className={styles.choice} aria-pressed={avatar[key]===option}
            onClick={()=>set(key,option as never)}>{LABELS[option]??option}</button>)}
        </div>
      </fieldset>)}
      <label className={styles.check}><input type="checkbox" checked={avatar.blush} onChange={event=>set('blush',event.target.checked)}/>Rosy cheeks</label>
      {COLORS.map(([key,label,swatches])=><fieldset key={key} className={ui.group}>
        <legend className={styles.label}>{label}</legend>
        <div className={ui.swatches}>
          {swatches.map(color=><button key={color} type="button" className={ui.swatch} style={{background:color}} aria-pressed={avatar[key]===color}
            onClick={()=>set(key,color)} aria-label={label+' '+color}/>)}
          <label className={ui.custom}>
            <input type="color" value={avatar[key]} onChange={event=>set(key,event.target.value.toLowerCase())} aria-label={'Custom '+label.toLowerCase()}/>
            <span>Custom</span>
          </label>
        </div>
      </fieldset>)}
    </div>
  </div>;
}
