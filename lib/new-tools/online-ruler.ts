/**
 * Actual Size Online Ruler helpers: screen calibration (CSS pixels per millimetre) and tick marks for cm and inch scales.
 * A bank card (ISO/IEC 7810 ID-1) is 85.60 × 53.98 mm. Pure functions, no I/O.
 */
export const CARD_WIDTH_MM=85.6;
export const CARD_HEIGHT_MM=53.98;
export const MM_PER_INCH=25.4;
/** The CSS reference pixel: 96 px per inch. Real screens rarely match it, which is why calibration exists. */
export const DEFAULT_PX_PER_MM=96/MM_PER_INCH;
export const MIN_PX_PER_MM=1.5,MAX_PX_PER_MM=12;

export const clampPxPerMm=(value:number)=>Math.min(MAX_PX_PER_MM,Math.max(MIN_PX_PER_MM,value));
export const pxPerMmFromCard=(cardWidthPx:number)=>clampPxPerMm(cardWidthPx/CARD_WIDTH_MM);

/** From the screen diagonal in inches and the screen size in CSS pixels (window.screen.width/height). */
export function pxPerMmFromDiagonal(diagonalInches:number,screenWidthCss:number,screenHeightCss:number){
  if(!(diagonalInches>0)||!(screenWidthCss>0)||!(screenHeightCss>0))return null;
  return clampPxPerMm(Math.hypot(screenWidthCss,screenHeightCss)/(diagonalInches*MM_PER_INCH));
}

export type Calibration={pxPerMm:number;dpr:number;method:'card'|'diagonal'};
/** Reads a saved calibration; a different devicePixelRatio (browser zoom) scales it so the ruler stays real size. */
export function restoreCalibration(raw:string|null,currentDpr:number):{pxPerMm:number;rescaled:boolean;method:Calibration['method']}|null{
  try{
    const saved=JSON.parse(raw??'null') as Partial<Calibration>|null;
    if(!saved||typeof saved.pxPerMm!=='number'||!Number.isFinite(saved.pxPerMm))return null;
    const dpr=typeof saved.dpr==='number'&&saved.dpr>0?saved.dpr:currentDpr;
    const method=saved.method==='diagonal'?'diagonal':'card';
    const rescaled=currentDpr>0&&Math.abs(dpr-currentDpr)>0.01;
    return {pxPerMm:clampPxPerMm(rescaled?saved.pxPerMm*dpr/currentDpr:saved.pxPerMm),rescaled,method};
  }catch{return null}
}

export type Tick={x:number;size:'major'|'mid'|'minor'|'tiny';label?:string};

/** Tick marks along `lengthPx`: millimetres with labelled centimetres, or sixteenths of an inch with labelled inches. */
export function ticks(lengthPx:number,pxPerMm:number,unit:'cm'|'in'):Tick[]{
  const out:Tick[]=[];
  if(unit==='cm'){
    const count=Math.floor(lengthPx/pxPerMm);
    for(let mm=0;mm<=count;mm++){
      const size=mm%10===0?'major':mm%5===0?'mid':'minor';
      out.push({x:mm*pxPerMm,size,label:mm%10===0?String(mm/10):undefined});
    }
  }else{
    const step=pxPerMm*MM_PER_INCH/16;
    const count=Math.floor(lengthPx/step);
    for(let i=0;i<=count;i++){
      const size=i%16===0?'major':i%8===0?'mid':i%4===0?'minor':'tiny';
      out.push({x:i*step,size,label:i%16===0?String(i/16):undefined});
    }
  }
  return out;
}

/** A length in pixels as "12.3 cm · 4.84 in · 123 mm". */
export function describeLength(px:number,pxPerMm:number){
  const mm=px/pxPerMm;
  return {mm,cm:mm/10,inches:mm/MM_PER_INCH,text:`${(mm/10).toFixed(1)} cm · ${(mm/MM_PER_INCH).toFixed(2)} in · ${Math.round(mm)} mm`};
}
