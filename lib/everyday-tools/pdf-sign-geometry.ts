/**
 * Converts a signature box placed on the page as the viewer shows it (fractions of the rotated page, origin at the top
 * left) into pdf-lib drawImage arguments in unrotated PDF user space, so the signature appears upright and in the same
 * place in every PDF viewer, whatever the page's /Rotate value and crop box.
 */
export type Box={x:number;y:number;width:number;height:number};
export type Placement={x:number;y:number;width:number;height:number;rotate:number};

export function placeOnPage(box:Box,crop:Box,rotation:number):Placement{
  const r=((Math.round(rotation/90)*90)%360+360)%360;
  const {x:x0,y:y0,width:W,height:H}=crop;
  const map=(u:number,v:number)=>
    r===0?{x:x0+u*W,y:y0+(1-v)*H}:
    r===90?{x:x0+v*W,y:y0+u*H}:
    r===180?{x:x0+(1-u)*W,y:y0+v*H}:
    {x:x0+(1-v)*W,y:y0+(1-u)*H};
  // The image's bottom-left corner as seen in the viewer, and its size in points along the viewer's axes.
  const anchor=map(box.x,box.y+box.height);
  const viewWidth=r%180===0?W:H,viewHeight=r%180===0?H:W;
  return {x:anchor.x,y:anchor.y,width:box.width*viewWidth,height:box.height*viewHeight,rotate:r};
}

/** Keeps a box inside the page (all values are fractions of the page). */
export function clampBox(box:Box):Box{
  const width=Math.min(1,Math.max(0.02,box.width)),height=Math.min(1,Math.max(0.01,box.height));
  return {width,height,x:Math.min(1-width,Math.max(0,box.x)),y:Math.min(1-height,Math.max(0,box.y))};
}
