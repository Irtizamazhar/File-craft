import type {Region} from '@/lib/new-tools/qr-code-scanner';

type NativeScanner={detect(source:CanvasImageSource):Promise<{rawValue:string}[]>};
type DetectorConstructor={
  new(options:{formats:string[]}):NativeScanner;
  getSupportedFormats():Promise<string[]>;
};
let fallback:Promise<typeof import('jsqr').default>|undefined;
const loadFallback=()=>fallback??=import('jsqr').then(module=>module.default).catch(error=>{fallback=undefined;throw error});
const yieldFrame=()=>new Promise<void>(resolve=>setTimeout(resolve,0));


let robust:Promise<typeof import('@zxing/library')>|undefined;
async function scanWithZxing(data:Uint8ClampedArray,width:number,height:number){
  robust??=import('@zxing/library').catch(error=>{robust=undefined;throw error});
  const {QRCodeReader,RGBLuminanceSource,BinaryBitmap,HybridBinarizer,GlobalHistogramBinarizer,DecodeHintType}=await robust;
  const pixels=new Uint8ClampedArray(width*height);
  for(let i=0,j=0;i<data.length;i+=4,j++)pixels[j]=(data[i]*77+data[i+1]*150+data[i+2]*29)>>8;
  const luminance=new RGBLuminanceSource(pixels,width,height);
  const reader=new QRCodeReader();
  const hints=new Map([[DecodeHintType.TRY_HARDER,true]]);
  for(const source of [luminance,luminance.invert()]){
    for(const Binarizer of [HybridBinarizer,GlobalHistogramBinarizer]){
      try{
        const text=reader.decode(new BinaryBitmap(new Binarizer(source)),hints).getText();
        if(text)return text;
      }catch{/* No QR result at this polarity and threshold. */}
    }
  }
  return null;
}

export function createQrDecoder(){
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)throw new Error('This browser cannot read image pixels.');
  const BarcodeDetector=(globalThis as typeof globalThis&{BarcodeDetector?:DetectorConstructor}).BarcodeDetector;
  let native=Promise.resolve<NativeScanner|null>(null);
  if(BarcodeDetector){
    native=BarcodeDetector.getSupportedFormats().then(formats=>
      formats.includes('qr_code')?new BarcodeDetector({formats:['qr_code']}):null).catch(()=>null);
  }

  async function nativeScan(source:CanvasImageSource){
    let timer:ReturnType<typeof setTimeout>|undefined;
    try{
      return await Promise.race([
        native.then(async detector=>detector?(await detector.detect(source)).map(item=>item.rawValue).filter(Boolean):[]),
        new Promise<string[]>(resolve=>{timer=setTimeout(()=>{native=Promise.resolve(null);resolve([])},900)}),
      ]);
    }catch{
      native=Promise.resolve(null);
      return [];
    }finally{clearTimeout(timer)}
  }

  async function read(source:CanvasImageSource,region:Region,maxSide:number,contrast=false){
    const scan=await loadFallback();
    const scale=Math.min(maxSide/Math.max(region.width,region.height),contrast?1.6:1,Math.sqrt(2_600_000/(region.width*region.height)));
    const w=Math.max(1,Math.round(region.width*scale)),h=Math.max(1,Math.round(region.height*scale));
    canvas.width=w;canvas.height=h;
    ctx!.imageSmoothingEnabled=scale<1;
    ctx!.fillStyle='#fff';ctx!.fillRect(0,0,w,h);
    ctx!.drawImage(source,region.x,region.y,region.width,region.height,0,0,w,h);
    const {data}=ctx!.getImageData(0,0,w,h);
    if(contrast){
      let low=255,high=0;
      for(let i=0;i<data.length;i+=4){
        const gray=Math.round((data[i]*77+data[i+1]*150+data[i+2]*29)/256);
        data[i]=gray;low=Math.min(low,gray);high=Math.max(high,gray);
      }
      if(high-low>4)for(let i=0;i<data.length;i+=4)data[i]=data[i+1]=data[i+2]=(data[i]-low)*255/(high-low);
      else for(let i=0;i<data.length;i+=4)data[i+1]=data[i+2]=data[i];
    }
    const value=scan(data,w,h,{inversionAttempts:'attemptBoth'})?.data;
    return value || (contrast ? await scanWithZxing(data,w,h).catch(()=>null) : null);
  }

  return {
    async frame(source:HTMLVideoElement,full:Region,roi:Region,tick:number,current:()=>boolean){
      // Use the original video for native detection. Interleave fallback work rather than stacking scans.
      if(tick%4===0){
        const detected=await nativeScan(source);
        if(!current()||detected.length)return detected[0]??null;
      }
      const pass=tick%4;
      return read(source,pass===1||pass===3?full:roi,pass===1?1920:1600,pass>=2);
    },
    async image(source:CanvasImageSource,width:number,height:number,current:()=>boolean){
      const full={x:0,y:0,width,height};
      const found=new Set(await nativeScan(source));
      const regions:Region[]=[full];
      // Overlap the tiles so a code near a tile boundary can retain its border.
      const tw=Math.ceil(width*.65),th=Math.ceil(height*.65);
      for(const x of [0,width-tw])regions.push({x,y:0,width:tw,height});
      for(const y of [0,height-th])regions.push({x:0,y,width,height:th});
      for(const x of [0,width-tw])for(const y of [0,height-th])regions.push({x,y,width:tw,height:th});
      for(const [index,region] of regions.entries()){
        if(!current())break;
        const value=await read(source,region,1920,index>0);
        if(value)found.add(value);
        await yieldFrame();
      }
      if(!found.size&&current()){
        const retry=await read(source,full,1400,true);
        if(retry)found.add(retry);
      }
      return [...found];
    },
  };
}
