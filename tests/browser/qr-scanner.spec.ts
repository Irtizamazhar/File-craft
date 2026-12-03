import { expect, test, type Page } from '@playwright/test';
import QRCode from 'qrcode';

const route='/qr-code-scanner';
const long=Array.from({length:900},(_,i)=>String.fromCharCode(33+(i*37+i*i)%89)).join('');
const payment='00020153035865406010.005802PK5912TEST SHOP QA6004TEST6208050400076304';
function crc(text:string){
  let value=65535;
  for(const char of text){value^=char.charCodeAt(0)<<8;for(let i=0;i<8;i++)value=((value<<1)^((value&32768)?4129:0))&65535}
  return value.toString(16).toUpperCase().padStart(4,'0');
}
type Variant={name:string;text:string;dense?:boolean;logo?:boolean;rotate?:boolean;invert?:boolean;low?:boolean;skew?:boolean};
const variants:Variant[]=[
  {name:'URL',text:'https://example.invalid/a?reference=0001'},
  {name:'plain text',text:'  Editgoo fixture\n000123  '},
  {name:'Unicode',text:'سلام — café — 東京'},
  {name:'dense',text:long,dense:true},
  {name:'logo',text:long,logo:true,dense:true},
  {name:'payment',text:payment+crc(payment),logo:true},
  {name:'rotated',text:'Rotate fixture 0001',rotate:true},
  {name:'inverted',text:'Inverted fixture 0001',invert:true},
  {name:'low contrast',text:'Low contrast fixture',low:true},
  {name:'blurred and skewed',text:'Skewed fixture 0001',skew:true},
];
const fixture=(v:Variant)=>{
  const code=QRCode.create(v.text,{errorCorrectionLevel:'H'});
  return {...v,matrix:Array.from(code.modules.data),size:code.modules.size};
};

async function install(page:Page,variant:Variant,options:{denied?:boolean;blank?:boolean}={}){
  await page.addInitScript(({fixture,denied,blank})=>{
    Object.defineProperty(window,'BarcodeDetector',{value:undefined,configurable:true});
    const state={requests:0,tracks:[] as MediaStreamTrack[],devices:[] as string[],blank:false};
    (window as typeof window&{scanFixture?:typeof state}).scanFixture=state;
    const canvas=document.createElement('canvas');canvas.width=1920;canvas.height=1080;
    const ctx=canvas.getContext('2d')!;
    const modules=document.createElement('canvas'),cell=fixture.dense?3:7,side=(fixture.size+8)*cell;
    modules.width=side;modules.height=side;const q=modules.getContext('2d')!;
    q.fillStyle=fixture.invert?'#111':fixture.low?'#a8a8a8':'#fff';q.fillRect(0,0,side,side);
    q.fillStyle=fixture.invert?'#fff':fixture.low?'#777':'#111';
    fixture.matrix.forEach((bit,i)=>{if(bit)q.fillRect((i%fixture.size+4)*cell,(Math.floor(i/fixture.size)+4)*cell,cell,cell)});
    if(fixture.logo){q.fillStyle='#fff';q.fillRect(side*.445,side*.445,side*.11,side*.11);q.fillStyle='#c42e52';q.fillRect(side*.47,side*.47,side*.06,side*.06)}
    const tapered=document.createElement('canvas');
    tapered.width=side;tapered.height=side;
    if(fixture.skew){
      const target=tapered.getContext('2d')!;
      for(let row=0;row<side;row++){
        const width=side*(.89+.11*row/side);
        target.drawImage(modules,0,row,side,1,(side-width)/2,row,width,1.3);
      }
    }
    const draw=()=>{
      ctx.fillStyle='#ececec';ctx.fillRect(0,0,1920,1080);
      if(state.blank||blank)return;
      ctx.save();ctx.translate(960,540);
      if(fixture.rotate)ctx.rotate(.48);
      if(fixture.skew)ctx.filter='blur(0.65px)';
      const offset=fixture.rotate||fixture.skew?-side/2:Math.floor(-side/2);
      ctx.drawImage(fixture.skew?tapered:modules,offset,offset);
      ctx.restore();
    };
    draw();
    const interval=setInterval(draw,80);
    window.addEventListener('pagehide',()=>clearInterval(interval));
    if(!navigator.mediaDevices)Object.defineProperty(navigator,'mediaDevices',{value:{},configurable:true});
    Object.defineProperty(navigator.mediaDevices,'enumerateDevices',{value:async()=>['rear','front'].map(deviceId=>({deviceId,kind:'videoinput'}))});
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async(constraints:MediaStreamConstraints)=>{
      state.requests++;
      if(denied)throw new DOMException('Denied','NotAllowedError');
      const video=constraints.video as MediaTrackConstraints;
      const requested=video?.deviceId as {exact?:string}|undefined;
      const deviceId=requested?.exact??'rear';
      state.devices.push(deviceId);
      const stream=canvas.captureStream(12);
      const track=stream.getVideoTracks()[0];
      Object.defineProperty(track,'getSettings',{value:()=>({deviceId})});
      Object.defineProperty(track,'getCapabilities',{value:()=>({})});
      state.tracks.push(track);
      return stream;
    }});
    (window as typeof window&{qrImage?:()=>string}).qrImage=()=>{draw();return canvas.toDataURL('image/png')};
  },{fixture:fixture(variant),denied:!!options.denied,blank:!!options.blank});
  await page.goto(route);
}
async function requireCanvasStream(page:Page){
  const available=await page.evaluate(()=>typeof HTMLCanvasElement.prototype.captureStream==='function');
  test.skip(!available,'This browser build cannot simulate a video stream from a canvas.');
}
async function assertResult(page:Page,text:string){
  await expect(page.getByText('QR Code Detected Successfully',{exact:true})).toHaveCount(1,{timeout:16000});
  expect(await page.getByTestId('qr-text').textContent()).toBe(text);
}
for(const variant of variants){
  test('camera decodes real '+variant.name+' fixture exactly',async({page})=>{
    await install(page,variant);
    await requireCanvasStream(page);
    await page.getByRole('button',{name:'Start Camera',exact:true}).click();
    await assertResult(page,variant.text);
    await expect(page.getByText('Camera off',{exact:true})).toBeVisible();
    expect(await page.evaluate(()=>((window as any).scanFixture.tracks as MediaStreamTrack[]).every(t=>t.readyState==='ended'))).toBe(true);
    if(variant.name==='payment'){
      await expect(page.getByText('0007',{exact:true})).toBeVisible();
      await expect(page.getByText(/does not verify the merchant/)).toBeVisible();
      await expect(page.getByRole('button',{name:'Open Link'})).toHaveCount(0);
    }
  });
}

test('uploaded image retains exact payload and blank input is rejected',async({page})=>{
  await install(page,variants[4]);
  await page.getByRole('button',{name:'Upload Image'}).click();
  const upload=async()=>{
    const data=await page.evaluate(()=>(window as any).qrImage().split(',')[1]);
    await page.locator('input[type=file]').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});
  };
  await upload();await assertResult(page,variants[4].text);
  await page.evaluate(()=>{(window as any).scanFixture.blank=true});
  await upload();
  await expect(page.getByRole('region',{name:'QR scanner'}).getByRole('alert')).toContainText('No readable QR code');
  await expect(page.getByTestId('qr-text')).toHaveCount(0);
});

test('camera can switch, stop, restart and release on mode change',async({page})=>{
  await install(page,variants[0],{blank:true});
  await requireCanvasStream(page);
  const start=page.getByRole('button',{name:'Start Camera',exact:true});
  await start.click();
  await page.getByRole('button',{name:'Switch Camera'}).click();
  await expect.poll(()=>page.evaluate(()=>(window as any).scanFixture.devices)).toEqual(['rear','front']);
  await expect(page.getByRole('button',{name:'Flashlight'})).toHaveCount(0);
  await expect(page.getByRole('slider',{name:'Camera zoom'})).toHaveCount(0);
  await page.getByRole('button',{name:'Stop Camera',exact:true}).click();
  await start.click();
  await expect(page.getByText('Scanning',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Upload Image'}).click();
  expect(await page.evaluate(()=>((window as any).scanFixture.tracks as MediaStreamTrack[]).map(t=>t.readyState))).toEqual(['ended','ended','ended']);
});

test('permission denial and responsive scanner widths',async({page})=>{
  await install(page,variants[0],{denied:true});
  await page.getByRole('button',{name:'Start Camera',exact:true}).click();
  await expect(page.getByRole('region',{name:'QR scanner'}).getByRole('alert')).toContainText('Camera access was blocked');
  for(const width of [320,360,390,768,1440]){
    await page.setViewportSize({width,height:900});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
});

test('old 720px scan loses the dense QR that the native-pixel crop reads',async({page})=>{
  await install(page,variants[4]);
  await requireCanvasStream(page);
  const frame=await page.evaluate(async()=>{
    const img=new Image();img.src=(window as any).qrImage();await img.decode();
    const c=document.createElement('canvas');c.width=720;c.height=405;
    const ctx=c.getContext('2d')!;
    ctx.drawImage(img,0,0,720,405);
    return Array.from(ctx.getImageData(0,0,720,405).data);
  });
  const jsQR=(await import('jsqr')).default;
  expect(jsQR(new Uint8ClampedArray(frame),720,405,{inversionAttempts:'dontInvert'})?.data).not.toBe(variants[4].text);
  await page.getByRole('button',{name:'Start Camera',exact:true}).click();
  await assertResult(page,variants[4].text);
});


test('uploaded screenshot returns two separate codes and downloads the selected original text',async({page})=>{
  await install(page,variants[0]);
  await page.getByRole('button',{name:'Upload Image'}).click();
  const left=fixture({name:'left',text:'javascript:alert(1)'});
  const right=fixture({name:'right',text:'BEGIN:VCARD\nFN:Sample Person\nEND:VCARD'});
  const data=await page.evaluate(({left,right})=>{
    const c=document.createElement('canvas');c.width=1500;c.height=500;
    const ctx=c.getContext('2d')!;ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);
    for(const [x,qr] of [[90,left],[1040,right]] as const){
      ctx.fillStyle='#111';
      qr.matrix.forEach((bit,i)=>{if(bit)ctx.fillRect(x+9*(i%qr.size),90+9*Math.floor(i/qr.size),9,9)});
    }
    return c.toDataURL('image/png').split(',')[1];
  },{left,right});
  await page.locator('input[type=file]').setInputFiles({name:'two-codes.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});
  const picker=page.getByLabel('Detected codes');
  await expect(picker.locator('option')).toHaveCount(2);
  const decoded=[];
  for(const index of ['0','1']){
    await picker.selectOption(index);
    decoded.push(await page.getByTestId('qr-text').textContent());
  }
  expect(decoded.sort()).toEqual([left.text,right.text].sort());
  await expect(page.getByRole('button',{name:'Open Link'})).toHaveCount(0);
  const original=await page.getByTestId('qr-text').textContent();
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'Download as TXT'}).click();
  const file=await download;
  const contents=await (await import('node:fs/promises')).readFile((await file.path())!,'utf8');
  expect(contents).toBe(original);
});


test('uploads a rotated, mildly blurred JPEG photo fixture',async({page})=>{
  await install(page,{...variants[6],skew:true});
  await page.getByRole('button',{name:'Upload Image'}).click();
  const data=await page.evaluate(async()=>{
    const image=new Image();image.src=(window as any).qrImage();await image.decode();
    const c=document.createElement('canvas');c.width=image.width;c.height=image.height;
    c.getContext('2d')!.drawImage(image,0,0);
    return c.toDataURL('image/jpeg',.86).split(',')[1];
  });
  await page.locator('input[type=file]').setInputFiles({name:'photo.jpg',mimeType:'image/jpeg',buffer:Buffer.from(data,'base64')});
  await assertResult(page,variants[6].text);
});

test('Wi-Fi reveals the complete original payload only on request',async({page})=>{
  const text='WIFI:T:WPA;S:QA Lab;P:00001234;;';
  await install(page,{name:'Wi-Fi',text});
  await requireCanvasStream(page);
  await page.getByRole('button',{name:'Start Camera',exact:true}).click();
  await expect(page.getByText('QR Code Detected Successfully',{exact:true})).toBeVisible();
  await expect(page.getByTestId('qr-text')).toHaveCount(0);
  await page.getByRole('button',{name:'Show Wi-Fi password and full payload'}).click();
  await assertResult(page,text);
});


test('reports unavailable camera APIs and keeps image upload available',async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(navigator,'mediaDevices',{value:undefined,configurable:true}));
  await page.goto(route);
  await page.getByRole('button',{name:'Start Camera',exact:true}).click();
  await expect(page.getByRole('region',{name:'QR scanner'}).getByRole('alert')).toContainText('Camera access is unavailable');
  await page.getByRole('button',{name:'Upload Image'}).click();
  await expect(page.getByRole('button',{name:'Choose image'})).toBeVisible();
});
