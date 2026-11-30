/**
 * Chart & Graph Maker: data table model, CSV/TSV parsing and export (no imports, so tests can load it directly).
 * Chart.js draws the chart in the browser; this module only prepares and checks the numbers.
 */
export type ChartKind='bar'|'horizontalBar'|'stackedBar'|'line'|'area'|'pie'|'doughnut'|'radar'|'polarArea'|'scatter';
export type Series={name:string;color:string;values:string[]};
export type ChartTable={labels:string[];series:Series[]};
export type CellProblem={row:number;series:number;value:string};

export const MAX_SERIES=8;
export const MAX_ROWS=100;

export const CHART_KINDS:readonly {id:ChartKind;label:string}[]=[
  {id:'bar',label:'Bar'},{id:'horizontalBar',label:'Horizontal bar'},{id:'stackedBar',label:'Stacked bar'},
  {id:'line',label:'Line'},{id:'area',label:'Area'},{id:'pie',label:'Pie'},{id:'doughnut',label:'Doughnut'},
  {id:'radar',label:'Radar'},{id:'polarArea',label:'Polar area'},{id:'scatter',label:'Scatter'}
];

/** Colour-blind-friendly default palette (Okabe–Ito based, with extra distinct hues). */
export const PALETTE=['#d52e43','#0072b2','#e69f00','#009e73','#cc79a7','#56b4e9','#7a5195','#4d5566','#f0c419','#2f9e44','#a05a2c','#8c8c8c'];

/** True for chart types that colour each slice/point of a single series rather than each series. */
export const perSliceColours=(kind:ChartKind)=>kind==='pie'||kind==='doughnut'||kind==='polarArea';

/**
 * Parses a number typed by a person: "1,234.5", "-3", "12%", "€40" or "1 000". Returns null for anything else.
 * Commas are thousands separators only when they group digits in threes; "3,5" is read as 3.5.
 */
export function parseNumber(raw:string):number|null{
  let text=raw.trim().replace(/[   ]/g,'');
  if(!text)return null;
  text=text.replace(/^[£$€¥₹]|[£$€¥₹%]$/g,'');
  if(/^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(text))text=text.replace(/,/g,'');
  else if(/^[-+]?\d+,\d+$/.test(text))text=text.replace(',','.');
  if(!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(text))return null;
  const value=Number(text);
  return Number.isFinite(value)?value:null;
}

/** RFC 4180 CSV (or TSV when the first line has tabs, or semicolons when it has more of them than commas). */
export function parseDelimited(text:string):string[][]{
  const source=text.replace(/^﻿/,'');
  const firstLine=source.split(/\r?\n/,1)[0]??'';
  const delimiter=firstLine.includes('\t')?'\t':(firstLine.split(';').length>firstLine.split(',').length?';':',');
  const rows:string[][]=[];let row:string[]=[];let cell='';let quoted=false;
  for(let i=0;i<source.length;i++){
    const c=source[i];
    if(quoted){
      if(c==='"'){if(source[i+1]==='"'){cell+='"';i++}else quoted=false}
      else cell+=c;
      continue;
    }
    if(c==='"'&&cell==='')quoted=true;
    else if(c===delimiter){row.push(cell);cell=''}
    else if(c==='\n'||c==='\r'){
      if(c==='\r'&&source[i+1]==='\n')i++;
      row.push(cell);rows.push(row);row=[];cell='';
    }else cell+=c;
  }
  if(cell!==''||row.length){row.push(cell);rows.push(row)}
  return rows.filter(r=>r.some(v=>v.trim()!==''));
}

/**
 * Builds a table from parsed rows: the first row holds the series names (its first cell is ignored), the first column the
 * labels. Extra columns and rows beyond the limits are dropped and reported.
 */
export function tableFromRows(rows:string[][],palette=PALETTE):{table:ChartTable;notes:string[]}{
  const notes:string[]=[];
  if(rows.length<2)throw Error('Paste a header row and at least one row of data, for example "Month, Sales" then "Jan, 120".');
  const header=rows[0];
  const width=Math.max(...rows.map(r=>r.length));
  if(width<2)throw Error('Each row needs a label and at least one value, separated by commas or tabs.');
  let seriesCount=width-1;
  if(seriesCount>MAX_SERIES){notes.push(`Only the first ${MAX_SERIES} value columns were imported.`);seriesCount=MAX_SERIES}
  let body=rows.slice(1);
  if(body.length>MAX_ROWS){notes.push(`Only the first ${MAX_ROWS} rows were imported.`);body=body.slice(0,MAX_ROWS)}
  const series:Series[]=Array.from({length:seriesCount},(_,s)=>({
    name:(header[s+1]??'').trim()||`Series ${s+1}`,
    color:palette[s%palette.length],
    values:body.map(r=>(r[s+1]??'').trim())
  }));
  return {table:{labels:body.map((r,i)=>(r[0]??'').trim()||`Row ${i+1}`),series},notes};
}

/** Cells that are not empty and not numbers. Empty cells are allowed (they become gaps). */
export function cellProblems(table:ChartTable):CellProblem[]{
  const problems:CellProblem[]=[];
  table.series.forEach((s,si)=>s.values.forEach((value,row)=>{if(value.trim()!==''&&parseNumber(value)===null)problems.push({row,series:si,value})}));
  return problems;
}

/** Numbers for each series (null for empty or invalid cells). */
export function seriesNumbers(table:ChartTable){
  return table.series.map(s=>s.values.map(v=>parseNumber(v)));
}

/** Labels that are not numbers, which a scatter chart cannot place on its x axis. */
export function scatterLabelProblems(table:ChartTable){
  return table.labels.map((label,row)=>({row,label})).filter(({label})=>parseNumber(label)===null);
}

function csvCell(value:string){
  // Protect against formula injection when the CSV is opened in a spreadsheet.
  const safe=/^[=+\-@\t\r]/.test(value)&&parseNumber(value)===null?"'"+value:value;
  return /[",\n\r]/.test(safe)?'"'+safe.replace(/"/g,'""')+'"':safe;
}

export function tableToCsv(table:ChartTable,labelHeader='Label'){
  const lines=[[labelHeader,...table.series.map(s=>s.name)]];
  table.labels.forEach((label,row)=>lines.push([label,...table.series.map(s=>s.values[row]??'')]));
  return lines.map(line=>line.map(csvCell).join(',')).join('\r\n')+'\r\n';
}

export function sampleTable():ChartTable{
  return {
    labels:['Jan','Feb','Mar','Apr','May','Jun'],
    series:[
      {name:'Online',color:PALETTE[0],values:['120','135','160','150','182','210']},
      {name:'In store',color:PALETTE[1],values:['90','88','102','110','104','118']}
    ]
  };
}

/** A file name from the chart title. */
export function chartFileName(title:string){
  return (title.trim().replace(/[\\/:*?"<>|\u0000-\u001f]+/g,'').replace(/\s+/g,'-').slice(0,60)||'chart').toLowerCase();
}
