// TrueType helpers for embedding fonts with pdf-lib.

type Table={tag:string;entry:number;offset:number;length:number};

function checksum(bytes:Uint8Array,start:number,length:number){
  let sum=0;
  for(let i=0;i<length;i+=4){
    const word=((bytes[start+i]??0)<<24|(i+1<length?bytes[start+i+1]:0)<<16|(i+2<length?bytes[start+i+2]:0)<<8|(i+3<length?bytes[start+i+3]:0))>>>0;
    sum=(sum+word)>>>0;
  }
  return sum;
}

/**
 * pdf-lib's font subsetter (@pdf-lib/fontkit 1.x) always writes the short glyph offset table for small subsets, which
 * stores offsets divided by two. Fonts with the long table can have odd-length glyph records (Carlito does), and their
 * subsets then lose glyphs. This rewrites such a font with every glyph record padded to 4 bytes (allowed and
 * recommended by the TrueType spec). Other fonts are returned unchanged.
 */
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
  if(view.getInt16(head.offset+50)!==1)return bytes;
  const count=view.getUint16(maxp.offset+4);
  if(loca.length<(count+1)*4)return bytes;
  const offsets=Array.from({length:count+1},(_,i)=>view.getUint32(loca.offset+i*4));
  if(offsets.every(o=>o%2===0))return bytes;
  for(let g=0;g<count;g++)if(offsets[g+1]<offsets[g]||offsets[g+1]>glyf.length)return bytes;
  const padded=[0];
  for(let g=0;g<count;g++){const length=offsets[g+1]-offsets[g];padded.push(padded[g]+(length+3&~3))}
  const newGlyf=new Uint8Array(padded[count]);
  for(let g=0;g<count;g++)newGlyf.set(bytes.subarray(glyf.offset+offsets[g],glyf.offset+offsets[g+1]),padded[g]);
  const newLoca=new Uint8Array((count+1)*4);
  const locaView=new DataView(newLoca.buffer);
  padded.forEach((o,i)=>locaView.setUint32(i*4,o));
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
    if(t===head){headAt=at;outView.setUint32(at+8,0)}
    outView.setUint32(t.entry+4,checksum(out,at,d.length));
    outView.setUint32(t.entry+8,at);
    outView.setUint32(t.entry+12,d.length);
    at+=d.length+3&~3;
  }
  if(headAt>=0)outView.setUint32(headAt+8,(0xB1B0AFBA-checksum(out,0,out.length))>>>0);
  return out;
}

/**
 * Word embeds fonts as "obfuscated" TrueType (.odttf): the first 32 bytes are XOR-ed with the 16-byte key written in
 * w:fontKey (a GUID, bytes taken in reverse order of its hex digits). See ECMA-376 Part 1, §17.8.1.
 */
export function deobfuscateFont(data:Uint8Array,fontKey:string|undefined):Uint8Array{
  const hexKey=(fontKey??'').replace(/[{}-]/g,'');
  if(!/^[0-9a-f]{32}$/i.test(hexKey))return data;
  const key=new Uint8Array(16);
  for(let i=0;i<16;i++)key[i]=parseInt(hexKey.substr(30-i*2,2),16);
  const out=new Uint8Array(data);
  for(let i=0;i<32&&i<out.length;i++)out[i]^=key[i%16];
  return out;
}

/** True if the font's OS/2 fsType allows embedding it in a document (not "restricted license"). */
export function embeddingAllowed(bytes:Uint8Array):boolean{
  if(bytes.length<12)return false;
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const numTables=view.getUint16(4);
  for(let i=0;i<numTables;i++){
    const entry=12+i*16;
    if(entry+16>bytes.length)return false;
    const tag=String.fromCharCode(bytes[entry],bytes[entry+1],bytes[entry+2],bytes[entry+3]);
    if(tag!=='OS/2')continue;
    const offset=view.getUint32(entry+8);
    if(offset+10>bytes.length)return false;
    const fsType=view.getUint16(offset+8);
    return (fsType&0x000f)!==0x0002;
  }
  return true;
}
