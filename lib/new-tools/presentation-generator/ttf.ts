/**
 * A fix for embedding some TrueType fonts as subsets with pdf-lib. Its font subsetter (@pdf-lib/fontkit 1.x) writes
 * the short glyph offset table whenever the subset is small. That table stores offsets divided by two, so every glyph
 * record must have an even length. Fonts that use the long table can have odd-length records (Carlito does), and
 * their subsets then lose most glyphs. padGlyphRecords rewrites such a font with every glyph record padded to a
 * multiple of 4 bytes, which TrueType allows and recommends. Other fonts are returned unchanged.
 */

type Table={tag:string;entry:number;offset:number;length:number};

/** The TrueType checksum of a table: the sum of its big-endian 32-bit words, zero-padded. */
function checksum(bytes:Uint8Array,start:number,length:number){
  let sum=0;
  for(let i=0;i<length;i+=4){
    const word=((bytes[start+i]??0)<<24|(i+1<length?bytes[start+i+1]:0)<<16|(i+2<length?bytes[start+i+2]:0)<<8|(i+3<length?bytes[start+i+3]:0))>>>0;
    sum=(sum+word)>>>0;
  }
  return sum;
}

export function padGlyphRecords(input:ArrayBuffer|Uint8Array):Uint8Array{
  const bytes=input instanceof Uint8Array?input:new Uint8Array(input);
  if(bytes.length<12)return bytes;
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const numTables=view.getUint16(4);
  const dirEnd=12+numTables*16;
  if(dirEnd>bytes.length)return bytes;
  const tables:Table[]=[];
  for(let i=0;i<numTables;i++){
    const entry=12+i*16;
    tables.push({tag:String.fromCharCode(bytes[entry],bytes[entry+1],bytes[entry+2],bytes[entry+3]),entry,offset:view.getUint32(entry+8),length:view.getUint32(entry+12)});
  }
  const find=(tag:string)=>tables.find(t=>t.tag===tag);
  const head=find('head'),maxp=find('maxp'),loca=find('loca'),glyf=find('glyf');
  if(!head||!maxp||!loca||!glyf)return bytes;
  if(tables.some(t=>t.offset+t.length>bytes.length))return bytes;
  if(view.getInt16(head.offset+50)!==1)return bytes;// short offsets: the records are even already
  const count=view.getUint16(maxp.offset+4);
  if(loca.length<(count+1)*4)return bytes;
  const offsets=Array.from({length:count+1},(_,i)=>view.getUint32(loca.offset+i*4));
  if(offsets.every(o=>o%2===0))return bytes;
  for(let g=0;g<count;g++)if(offsets[g+1]<offsets[g]||offsets[g+1]>glyf.length)return bytes;

  // New glyf and loca: each record padded to a multiple of 4 bytes; the long offset table is kept.
  const padded=[0];
  for(let g=0;g<count;g++){const length=offsets[g+1]-offsets[g];padded.push(padded[g]+(length+3&~3));}
  const newGlyf=new Uint8Array(padded[count]);
  for(let g=0;g<count;g++)newGlyf.set(bytes.subarray(glyf.offset+offsets[g],glyf.offset+offsets[g+1]),padded[g]);
  const newLoca=new Uint8Array((count+1)*4);
  const locaView=new DataView(newLoca.buffer);
  padded.forEach((o,i)=>locaView.setUint32(i*4,o));

  // Rebuild the file in the original table order, each table 4-byte aligned, with fresh offsets and checksums.
  const data=(t:Table)=>t===glyf?newGlyf:t===loca?newLoca:bytes.subarray(t.offset,t.offset+t.length);
  const order=[...tables].sort((a,b)=>a.offset-b.offset);
  const size=order.reduce((n,t)=>n+(data(t).length+3&~3),dirEnd);
  const out=new Uint8Array(size);
  const outView=new DataView(out.buffer);
  out.set(bytes.subarray(0,dirEnd));
  let at=dirEnd,headAt=-1;
  for(const t of order){
    const d=data(t);
    out.set(d,at);
    if(t===head){headAt=at;outView.setUint32(at+8,0);}// checkSumAdjustment is 0 while checksums are computed
    outView.setUint32(t.entry+4,checksum(out,at,d.length));
    outView.setUint32(t.entry+8,at);
    outView.setUint32(t.entry+12,d.length);
    at+=d.length+3&~3;
  }
  if(headAt>=0)outView.setUint32(headAt+8,(0xB1B0AFBA-checksum(out,0,out.length))>>>0);
  return out;
}
