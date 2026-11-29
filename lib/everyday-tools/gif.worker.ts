/// <reference lib="webworker" />
/** Animated GIF encoding with gifenc (MIT). Each frame gets its own palette of up to `colors` colours. */
import {GIFEncoder,applyPalette,quantize} from 'gifenc';

export type GifRequest=
  |{type:'start';width:number;height:number;repeat:number;colors:number}
  |{type:'frame';pixels:Uint8ClampedArray;delay:number}
  |{type:'finish'};
export type GifMessage={type:'frame';count:number}|{type:'done';bytes:Uint8Array}|{type:'error';message:string};

const scope=self as unknown as DedicatedWorkerGlobalScope;
let encoder:ReturnType<typeof GIFEncoder>|null=null;
let settings={width:0,height:0,repeat:0,colors:256},count=0;

scope.onmessage=(event:MessageEvent<GifRequest>)=>{
  try{
    const message=event.data;
    if(message.type==='start'){encoder=GIFEncoder();settings=message;count=0;return}
    if(!encoder)throw Error('The encoder was not started.');
    if(message.type==='frame'){
      const {width,height,repeat,colors}=settings;
      if(message.pixels.length!==width*height*4)throw Error('A frame has the wrong size.');
      const palette=quantize(message.pixels,colors,{format:'rgb444'});
      const index=applyPalette(message.pixels,palette,'rgb444');
      encoder.writeFrame(index,width,height,{palette,delay:Math.max(20,Math.round(message.delay)),repeat,first:count===0});
      count++;
      scope.postMessage({type:'frame',count} satisfies GifMessage);
      return;
    }
    encoder.finish();
    const bytes=encoder.bytes();
    encoder=null;
    scope.postMessage({type:'done',bytes} satisfies GifMessage,[bytes.buffer]);
  }catch(error){
    scope.postMessage({type:'error',message:error instanceof Error?error.message:String(error)} satisfies GifMessage);
  }
};
