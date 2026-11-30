// jsbarcode 3.12.3 (MIT) ships jsbarcode.d.ts at the package root without a "types" field, so TypeScript does not find it.
// Minimal declaration of the call the Barcode Generator uses.
declare module 'jsbarcode'{
  type Options={
    format?:string;width?:number;height?:number;displayValue?:boolean;text?:string;font?:string;fontOptions?:string;
    fontSize?:number;textAlign?:string;textPosition?:string;textMargin?:number;background?:string;lineColor?:string;
    margin?:number;marginTop?:number;marginBottom?:number;marginLeft?:number;marginRight?:number;flat?:boolean;
    valid?:(valid:boolean)=>void;
  };
  function JsBarcode(element:SVGSVGElement|HTMLCanvasElement|HTMLImageElement,data:string,options?:Options):void;
  export default JsBarcode;
}
