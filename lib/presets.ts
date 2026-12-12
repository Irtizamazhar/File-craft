import type {Control} from './tools';

/** Longest value kept for one setting (watermark text, page ranges and similar). */
export const PRESET_VALUE_MAX=200;

/**
 * Pro "saved settings" for a catalog tool: keeps only the tool's own settings, never passwords, with values the
 * tool accepts (a listed choice for menus, a short string otherwise). Returns null when nothing valid is left.
 */
export function cleanPreset(controls:Control[],input:unknown):Record<string,string>|null{
  if(!input||typeof input!=='object'||Array.isArray(input))return null;
  const source=input as Record<string,unknown>,out:Record<string,string>={};
  for(const control of controls){
    if(control.kind==='password')continue;
    const value=source[control.key];
    if(typeof value!=='string'||value.length>PRESET_VALUE_MAX)continue;
    if(control.kind==='select'&&!control.values?.includes(value))continue;
    if(control.kind==='number'&&value.trim()!==''&&!Number.isFinite(Number(value)))continue;
    out[control.key]=value;
  }
  return Object.keys(out).length?out:null;
}

/** Whether a tool has settings that can be saved. */
export const canSavePreset=(controls:Control[])=>controls.some(c=>c.kind!=='password');
