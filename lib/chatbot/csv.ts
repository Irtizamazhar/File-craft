/** CSV for spreadsheet apps: every cell quoted, and cells that start like a formula are prefixed with ' so a
 *  spreadsheet shows them as text instead of running them. A BOM keeps UTF-8 text readable in Excel. */
export function csvCell(value:unknown){
  let text=value===null||value===undefined?'':String(value);
  if(/^[=+\-@\t\r]/.test(text))text="'"+text;
  return '"'+text.replace(/"/g,'""')+'"';
}
export function toCsv(header:string[],rows:unknown[][]){
  return '﻿'+[header,...rows].map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
