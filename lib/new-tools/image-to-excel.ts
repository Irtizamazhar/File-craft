/**
 * Image to Excel: rebuilds a table from recognised word boxes, parses numbers and prepares pixels for recognition.
 * Recognition itself runs with Tesseract.js in components/new-tools/image-to-excel/ImageToExcel.tsx.
 *
 * Table reconstruction:
 *  1. words are grouped into rows by their vertical centre (tolerance: half the median word height);
 *  2. inside a row, words closer than the column gap are joined into one cell fragment ("segment");
 *  3. the most common segment count among multi-segment rows defines the columns: the k-th segments of those rows
 *     give column k's typical left/right edges, and the boundaries lie halfway between neighbouring columns;
 *  4. every segment goes to the column that contains its centre; fragments in the same column are joined.
 */
export type WordBox={text:string;conf:number;x0:number;y0:number;x1:number;y1:number};
export type Cell={text:string;conf:number|null};
export type Segment={text:string;conf:number;x0:number;x1:number;y0:number;y1:number};
export type TableResult={rows:Cell[][];columns:number};
export type ColumnSpacing='narrow'|'normal'|'wide';
export const GAP_FACTOR:Record<ColumnSpacing,number>={narrow:.6,normal:.95,wide:1.6};
export const LOW_CONFIDENCE=60;

export function median(values:number[]){
  if(!values.length)return 0;
  const sorted=[...values].sort((a,b)=>a-b),mid=sorted.length>>1;
  return sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
}

/** Removes table rule characters that recognition often reports as text (|, ¦, box-drawing lines) and stray underscores. */
export function cleanWord(text:string){
  return text.replace(/[|¦│┃║]+/g,' ').replace(/^_+|_+$/g,'').replace(/\s+/g,' ').trim();
}

/** Groups words into rows, top to bottom; each row is sorted left to right. */
export function groupRows(words:readonly WordBox[]){
  const usable=words.map(w=>({...w,text:cleanWord(w.text)})).filter(w=>w.text&&w.x1>w.x0&&w.y1>w.y0);
  if(!usable.length)return {rows:[] as WordBox[][],lineHeight:0};
  const lineHeight=median(usable.map(w=>w.y1-w.y0));
  const tolerance=Math.max(1,lineHeight*.5);
  const sorted=[...usable].sort((a,b)=>(a.y0+a.y1)-(b.y0+b.y1));
  const rows:{center:number;words:WordBox[]}[]=[];
  for(const word of sorted){
    const center=(word.y0+word.y1)/2,row=rows[rows.length-1];
    if(row&&Math.abs(center-row.center)<=tolerance){
      row.words.push(word);
      row.center=row.words.reduce((sum,w)=>sum+(w.y0+w.y1)/2,0)/row.words.length;
    }else rows.push({center,words:[word]});
  }
  return {rows:rows.map(r=>r.words.sort((a,b)=>a.x0-b.x0)),lineHeight};
}

/** Joins neighbouring words of one row whose horizontal gap is at most `gap` pixels. */
export function segmentsOf(row:readonly WordBox[],gap:number):Segment[]{
  const out:Segment[]=[];
  for(const w of row){
    const last=out[out.length-1];
    if(last&&w.x0-last.x1<=gap){
      last.text+=' '+w.text;last.conf=Math.min(last.conf,w.conf);last.x1=Math.max(last.x1,w.x1);
      last.y0=Math.min(last.y0,w.y0);last.y1=Math.max(last.y1,w.y1);
    }else out.push({text:w.text,conf:w.conf,x0:w.x0,x1:w.x1,y0:w.y0,y1:w.y1});
  }
  return out;
}

/** Column boundaries (n-1 x positions for n columns) learned from the rows that have the most common segment count. */
export function columnBoundaries(segmentRows:readonly Segment[][]){
  const counts=new Map<number,number>();
  for(const row of segmentRows)if(row.length>=2)counts.set(row.length,(counts.get(row.length)??0)+1);
  if(!counts.size)return [] as number[];
  // Most frequent count; ties go to the larger count (headers and totals tend to have fewer cells).
  const typical=[...counts.entries()].sort((a,b)=>b[1]-a[1]||b[0]-a[0])[0][0];
  const reference=segmentRows.filter(r=>r.length===typical);
  const columns=Array.from({length:typical},(_,k)=>({x0:median(reference.map(r=>r[k].x0)),x1:median(reference.map(r=>r[k].x1))}));
  const bounds:number[]=[];
  for(let k=0;k<typical-1;k++){
    const left=columns[k],right=columns[k+1];
    bounds.push(left.x1<=right.x0?(left.x1+right.x0)/2:((left.x0+left.x1)/2+(right.x0+right.x1)/2)/2);
  }
  return bounds;
}

/** Index of the column that contains x for the given boundaries. */
export function columnAt(x:number,bounds:readonly number[]){
  let k=0;
  while(k<bounds.length&&x>=bounds[k])k++;
  return k;
}

/** Rebuilds a grid of cells from word boxes. Empty rows and columns are removed. */
export function buildTable(words:readonly WordBox[],spacing:ColumnSpacing='normal'):TableResult{
  const {rows,lineHeight}=groupRows(words);
  if(!rows.length)return {rows:[],columns:0};
  const gap=Math.max(2,lineHeight*GAP_FACTOR[spacing]);
  const segmentRows=rows.map(r=>segmentsOf(r,gap));
  const bounds=columnBoundaries(segmentRows);
  const width=bounds.length+1;
  let grid:Cell[][]=segmentRows.map(segments=>{
    const cells:Cell[]=Array.from({length:width},()=>({text:'',conf:null}));
    for(const s of segments){
      // A fragment crossing a boundary (a wide heading, or a long number) goes to the column it starts in, except numbers,
      // which tables usually right-align, so they go to the column they end in.
      const first=columnAt(s.x0,bounds),last=columnAt(s.x1,bounds);
      const index=first===last?first:/^[\s\d.,%()$€£+-]+$/.test(s.text)?last:first;
      const cell=cells[index];
      cell.text=cell.text?cell.text+' '+s.text:s.text;
      cell.conf=cell.conf===null?s.conf:Math.min(cell.conf,s.conf);
    }
    return cells;
  });
  grid=grid.filter(r=>r.some(c=>c.text));
  const used=Array.from({length:width},(_,k)=>grid.some(r=>r[k].text));
  grid=grid.map(r=>r.filter((_,k)=>used[k]));
  return {rows:grid,columns:grid[0]?.length??0};
}

export type NumberStyle='dot'|'comma';
export type ParsedNumber={value:number;kind:'number'|'percent'|'currency';symbol:string;decimals:number};
const CURRENCY=/^([$€£¥₹₩₺₽]|Rs\.?|USD|EUR|GBP|PKR|INR)\s*|\s*([$€£¥₹₩₺₽]|USD|EUR|GBP|PKR|INR)$/i;

/**
 * Parses a cell as a number. style 'dot' reads 1,234.56; style 'comma' reads 1.234,56. Spaces between digit groups,
 * a leading or trailing currency, a trailing % and accounting brackets (12.50) are understood.
 * Returns null for anything that should stay text: codes with leading zeros, dates, phone numbers, over 15 digits.
 */
export function parseNumber(raw:string,style:NumberStyle='dot'):ParsedNumber|null{
  let text=raw.trim().replace(/[−‒–]/g,'-').replace(/[  ]/g,' ');
  if(!text||text.length>40)return null;
  let negative=false,kind:ParsedNumber['kind']='number',symbol='';
  if(/^\(.*\)$/.test(text)){negative=true;text=text.slice(1,-1).trim()}
  if(text.endsWith('%')){kind='percent';text=text.slice(0,-1).trim()}
  const takeSign=()=>{if(/^[-+]/.test(text)){negative=negative!==(text[0]==='-');text=text.slice(1).trim()}};
  takeSign();
  const currency=CURRENCY.exec(text);
  if(currency&&kind==='number'){kind='currency';symbol=(currency[1]||currency[2]).trim();text=text.replace(CURRENCY,'').trim()}
  takeSign();
  const thousands=style==='dot'?',':'.',decimal=style==='dot'?'.':',';
  const t=thousands==='.'?'\\.':',',d=decimal==='.'?'\\.':',';
  const pattern=new RegExp(`^(\\d{1,3}(?:(?:${t}| )\\d{3})+|\\d+)(?:${d}(\\d+))?$`);
  const match=pattern.exec(text);
  if(!match)return null;
  const integer=match[1].replace(/[^\d]/g,''),fraction=match[2]??'';
  if(integer.length>1&&integer.startsWith('0')&&!fraction)return null;
  if(integer.length+fraction.length>15)return null;
  let value=Number(integer+(fraction?'.'+fraction:''));
  if(!Number.isFinite(value))return null;
  if(negative)value=-value;
  if(kind==='percent')value=value/100;
  return {value,kind,symbol,decimals:fraction.length};
}

/** Excel number format for a parsed cell. */
export function numberFormat(p:ParsedNumber){
  const decimals=p.decimals?'.'+'0'.repeat(Math.min(p.decimals,6)):'';
  if(p.kind==='percent')return '0'+(p.decimals?'.'+'0'.repeat(Math.min(p.decimals,6)):'')+'%';
  if(p.kind==='currency')return '"'+p.symbol.replace(/"/g,'')+'"#,##0'+decimals;
  return '#,##0'+decimals;
}

/** CSV with RFC 4180 quoting. Text that a spreadsheet would run as a formula (=, +, -, @) gets a leading apostrophe. */
export function toCsv(rows:readonly string[][],style:NumberStyle='dot'){
  const separator=style==='comma'?';':',';
  return rows.map(r=>r.map(raw=>{
    let cell=raw??'';
    if(/^[=+\-@\t\r]/.test(cell)&&!parseNumber(cell,style))cell="'"+cell;
    return /["\n\r]|^\s|\s$/.test(cell)||cell.includes(separator)?'"'+cell.replace(/"/g,'""')+'"':cell;
  }).join(separator)).join('\r\n')+'\r\n';
}

/** Column widths in characters for the worksheet (6 to 60). */
export function columnWidths(rows:readonly string[][]){
  const width=Math.max(0,...rows.map(r=>r.length));
  return Array.from({length:width},(_,k)=>Math.max(6,Math.min(60,Math.max(0,...rows.map(r=>(r[k]??'').length))+2)));
}

/** Converts RGBA pixels to grey in place (Rec. 709 luminance). */
export function toGray(data:Uint8ClampedArray){
  for(let i=0;i<data.length;i+=4){const y=Math.round(.2126*data[i]+.7152*data[i+1]+.0722*data[i+2]);data[i]=data[i+1]=data[i+2]=y;data[i+3]=255}
  return data;
}
function histogram(data:Uint8ClampedArray){const h=new Array<number>(256).fill(0);for(let i=0;i<data.length;i+=4)h[data[i]]++;return h}

/** Stretches grey levels so the darkest 1% become black and the brightest 1% white. Expects grey pixels. */
export function stretchContrast(data:Uint8ClampedArray){
  const h=histogram(data),total=data.length/4;
  let low=0,high=255,sum=0;
  for(;low<255;low++){sum+=h[low];if(sum>total*.01)break}
  sum=0;
  for(;high>0;high--){sum+=h[high];if(sum>total*.01)break}
  if(high-low<16)return data;
  for(let i=0;i<data.length;i+=4){const v=Math.round((data[i]-low)*255/(high-low));data[i]=data[i+1]=data[i+2]=v<0?0:v>255?255:v}
  return data;
}

/** Otsu's threshold for a 256-bin histogram: the level that best separates dark text from a light background. */
export function otsuThreshold(h:readonly number[]){
  const total=h.reduce((a,b)=>a+b,0);
  if(!total)return 128;
  let sumAll=0;for(let i=0;i<256;i++)sumAll+=i*h[i];
  let sumB=0,weightB=0,best=0,threshold=128;
  for(let t=0;t<256;t++){
    weightB+=h[t];if(!weightB)continue;
    const weightF=total-weightB;if(!weightF)break;
    sumB+=t*h[t];
    const meanB=sumB/weightB,meanF=(sumAll-sumB)/weightF,between=weightB*weightF*(meanB-meanF)**2;
    if(between>best){best=between;threshold=t}
  }
  return threshold;
}

/** Black and white with Otsu's threshold. Expects grey pixels. */
export function binarize(data:Uint8ClampedArray){
  const t=otsuThreshold(histogram(data));
  for(let i=0;i<data.length;i+=4){const v=data[i]>t?255:0;data[i]=data[i+1]=data[i+2]=v}
  return data;
}

/** Spreadsheet-style column name: 0 → A, 25 → Z, 26 → AA. */
export function columnName(index:number){
  let n=index+1,name='';
  while(n>0){const r=(n-1)%26;name=String.fromCharCode(65+r)+name;n=Math.floor((n-1)/26)}
  return name;
}
