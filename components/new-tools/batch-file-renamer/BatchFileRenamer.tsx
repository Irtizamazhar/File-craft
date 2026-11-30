'use client';
import {useMemo,useRef,useState} from 'react';
import {ArrowDown,ArrowUp,Download,FileSpreadsheet,Plus,Trash2,X} from 'lucide-react';
import {beginToolAnalytics} from '@/lib/analytics';
import {formatBytes} from '@/lib/everyday-tools/image-files';
import {mappingCsv,previewRename,RULE_DEFAULTS,type RenameRule,type RuleBody,type SortKey} from '@/lib/new-tools/batch-file-renamer';
import {downloadBlob} from '@/components/everyday-tools/client-utils';
import FileDrop from '@/components/everyday-tools/FileDrop';
import base from '@/components/everyday-tools/tools.module.css';
import styles from './renamer.module.css';

const MAX_FILES=2000;
const MAX_TOTAL=1024**3;
const RULE_NAMES:Record<RuleBody['type'],string>={replace:'Find and replace',remove:'Remove text or characters',add:'Add prefix or suffix',number:'Add numbering',case:'Change case',clean:'Clean up spaces',extension:'Change extension'};
type Rule=RenameRule;

function NumberInput({label,value,onChange,min,max}:{label:string;value:number;onChange:(value:number)=>void;min?:number;max?:number}){
  return <label className={base.field}><span>{label}</span>
    <input className={base.input} type="number" inputMode="numeric" min={min} max={max} value={Number.isFinite(value)?value:''} onChange={event=>onChange(event.target.value===''?0:Number(event.target.value))}/>
  </label>;
}
function Text({label,value,onChange,placeholder}:{label:string;value:string;onChange:(value:string)=>void;placeholder?:string}){
  return <label className={base.field}><span>{label}</span><input className={base.input} value={value} maxLength={200} placeholder={placeholder} spellCheck={false} onChange={event=>onChange(event.target.value)}/></label>;
}
function Toggle({label,checked,onChange}:{label:string;checked:boolean;onChange:(value:boolean)=>void}){
  return <label className={base.check}><input type="checkbox" checked={checked} onChange={event=>onChange(event.target.checked)}/>{label}</label>;
}
function Select<T extends string>({label,value,options,onChange}:{label:string;value:T;options:[T,string][];onChange:(value:T)=>void}){
  return <label className={base.field}><span>{label}</span><select className={base.select} value={value} onChange={event=>onChange(event.target.value as T)}>{options.map(([id,text])=><option key={id} value={id}>{text}</option>)}</select></label>;
}

function RuleFields({rule,update}:{rule:Rule;update:(patch:Partial<Rule>)=>void}){
  const set=update as (patch:Record<string,unknown>)=>void;
  switch(rule.type){
    case 'replace':return <>
      <div className={base.fields}><Text label="Find" value={rule.find} onChange={find=>set({find})} placeholder={rule.regex?'e.g. IMG_(\\d+)':'e.g. IMG_'}/><Text label="Replace with" value={rule.replace} onChange={replace=>set({replace})} placeholder={rule.regex?'e.g. photo-$1':'Leave empty to delete'}/></div>
      <div className={base.row}><Toggle label="Regular expression" checked={rule.regex} onChange={regex=>set({regex})}/><Toggle label="Match case" checked={rule.caseSensitive} onChange={caseSensitive=>set({caseSensitive})}/></div>
    </>;
    case 'remove':return <>
      <div className={base.fields}><Text label="Remove this text" value={rule.text} onChange={text=>set({text})} placeholder="e.g. copy"/><NumberInput label="Characters from the start" min={0} value={rule.first} onChange={first=>set({first})}/><NumberInput label="Characters from the end" min={0} value={rule.last} onChange={last=>set({last})}/></div>
      <div className={base.row}><Toggle label="Remove digits" checked={rule.digits} onChange={digits=>set({digits})}/><Toggle label="Remove symbols" checked={rule.symbols} onChange={symbols=>set({symbols})}/></div>
    </>;
    case 'add':return <>
      <div className={base.fields}><Text label="Prefix" value={rule.prefix} onChange={prefix=>set({prefix})} placeholder="e.g. {date}_"/><Text label="Suffix" value={rule.suffix} onChange={suffix=>set({suffix})} placeholder="e.g. -final"/></div>
      <p className={base.small}>Tokens: {'{n}'} position, {'{name}'} original name, {'{ext}'} extension, {'{date}'} file date, {'{today}'} today (YYYY-MM-DD).</p>
    </>;
    case 'number':return <div className={base.fields}>
      <NumberInput label="Start at" value={rule.start} onChange={start=>set({start})}/>
      <NumberInput label="Step" value={rule.step} onChange={step=>set({step})}/>
      <NumberInput label="Digits (zero padding)" min={0} max={12} value={rule.pad} onChange={pad=>set({pad})}/>
      <Select label="Position" value={rule.position} options={[['prefix','Before the name'],['suffix','After the name'],['replace','Replace the name']]} onChange={position=>set({position})}/>
      <Text label="Separator" value={rule.separator} onChange={separator=>set({separator})} placeholder="e.g. - or _"/>
    </div>;
    case 'case':return <Select label="Case" value={rule.mode} options={[['lower','lowercase'],['upper','UPPERCASE'],['title','Title Case'],['sentence','Sentence case'],['kebab','kebab-case'],['snake','snake_case']]} onChange={mode=>set({mode})}/>;
    case 'clean':return <div className={base.row}>
      <Toggle label="Trim spaces at the ends" checked={rule.trim} onChange={trim=>set({trim})}/>
      <Toggle label="Collapse repeated spaces" checked={rule.collapse} onChange={collapse=>set({collapse})}/>
      <Select label="Spaces" value={rule.spaces} options={[['keep','Keep'],['-','Replace with -'],['_','Replace with _'],['remove','Remove']]} onChange={spaces=>set({spaces})}/>
    </div>;
    case 'extension':return <div className={base.fields}>
      <Select label="Extension" value={rule.mode} options={[['keep','Keep'],['lower','lowercase'],['upper','UPPERCASE'],['change','Change to…'],['remove','Remove']]} onChange={mode=>set({mode})}/>
      {rule.mode==='change'&&<Text label="New extension" value={rule.value} onChange={value=>set({value})} placeholder="e.g. jpg"/>}
    </div>;
  }
}

export default function BatchFileRenamer(){
  const [files,setFiles]=useState<File[]>([]);
  const [rules,setRules]=useState<Rule[]>([{...RULE_DEFAULTS.replace,id:1,enabled:true}]);
  const [adding,setAdding]=useState<RuleBody['type']>('number');
  const [includeExtension,setIncludeExtension]=useState(false);
  const [sort,setSort]=useState<SortKey>('original');
  const [descending,setDescending]=useState(false);
  const [autoFix,setAutoFix]=useState(true);
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [done,setDone]=useState('');
  const [error,setError]=useState('');
  const nextId=useRef(2);

  const preview=useMemo(()=>previewRename(files,rules,{includeExtension,sort,descending,autoFix}),[files,rules,includeExtension,sort,descending,autoFix]);
  const changed=preview.results.filter(result=>result.changed).length;
  const blocked=preview.errors.length>0||preview.problems>0;

  function add(list:File[]){
    setNotice('');setDone('');
    const room=MAX_FILES-files.length;
    let total=files.reduce((sum,file)=>sum+file.size,0);
    const accepted:File[]=[];const problems:string[]=[];
    for(const file of list.slice(0,Math.max(0,room))){
      if(total+file.size>MAX_TOTAL){problems.push('Some files were not added: the total is limited to 1 GB so the ZIP fits in browser memory.');break}
      total+=file.size;accepted.push(file);
    }
    if(list.length>room)problems.push(`Up to ${MAX_FILES.toLocaleString('en-US')} files can be renamed at once; ${list.length-Math.max(0,room)} were not added.`);
    if(problems.length)setNotice(problems.join(' '));
    if(accepted.length)setFiles([...files,...accepted]);
  }
  const update=(id:number,patch:Partial<Rule>)=>{setRules(list=>list.map(rule=>rule.id===id?{...rule,...patch} as Rule:rule));setDone('')};
  const moveRule=(index:number,delta:number)=>setRules(list=>{const next=[...list];const target=index+delta;if(target<0||target>=next.length)return list;[next[index],next[target]]=[next[target],next[index]];return next});

  async function downloadZip(){
    if(!files.length||blocked||busy)return;
    setBusy(true);setError('');setDone('');
    const measure=beginToolAnalytics('batch-file-renamer');
    try{
      const {default:JSZip}=await import('jszip');
      const zip=new JSZip();
      for(const result of preview.results){const file=files[result.index];zip.file(result.renamed,file,{date:new Date(file.lastModified||Date.now())})}
      const blob=await zip.generateAsync({type:'blob',mimeType:'application/zip',compression:'STORE',streamFiles:true});
      downloadBlob(blob,'renamed-files.zip');
      setDone(`renamed-files.zip is ready (${formatBytes(blob.size)}, ${files.length} ${files.length===1?'file':'files'}). Extract it to get the files with their new names.`);
      measure('completed');
    }catch(reason){measure('failed');setError('The ZIP could not be created: '+((reason as Error).message||'your browser ran out of memory. Try fewer files.'))}
    finally{setBusy(false)}
  }

  return <div className={base.stack}>
    <FileDrop accept="" multiple disabled={busy||files.length>=MAX_FILES} title="Choose files to rename" hint={`Up to ${MAX_FILES.toLocaleString('en-US')} files of any type. They stay on your device: you get a ZIP with the renamed copies.`} button="Choose files" inputLabel="Choose files to rename" onFiles={add}/>
    {notice&&<p className={base.notice} role="status">{notice}</p>}
    <p className={base.disclaimer}>Web pages are not allowed to rename files on your disk, so the renamer gives you a ZIP of renamed copies plus a CSV list of old and new names. Your originals are not changed.</p>
    {files.length>0&&<div className={base.split}>
      <section className={base.panel+' '+base.stack} aria-labelledby="rename-rules">
        <h2 className={base.heading} id="rename-rules">Rules (applied top to bottom)</h2>
        <ol className={styles.rules}>
          {rules.map((rule,index)=>{
            const problem=preview.errors.find(e=>e.id===rule.id);
            return <li key={rule.id} className={styles.rule} data-off={!rule.enabled}>
              <div className={styles.ruleHead}>
                <label className={styles.ruleTitle}><input type="checkbox" checked={rule.enabled} onChange={event=>update(rule.id,{enabled:event.target.checked})}/>{index+1}. {RULE_NAMES[rule.type]}</label>
                <div>
                  <button type="button" className={styles.iconButton} disabled={index===0} aria-label={`Move rule ${index+1} up`} onClick={()=>moveRule(index,-1)}><ArrowUp size={16}/></button>
                  <button type="button" className={styles.iconButton} disabled={index===rules.length-1} aria-label={`Move rule ${index+1} down`} onClick={()=>moveRule(index,1)}><ArrowDown size={16}/></button>
                  <button type="button" className={styles.iconButton} aria-label={`Delete rule ${index+1}`} onClick={()=>setRules(list=>list.filter(r=>r.id!==rule.id))}><X size={17}/></button>
                </div>
              </div>
              <RuleFields rule={rule} update={patch=>update(rule.id,patch)}/>
              {problem&&<p className={base.error} role="alert">{problem.message}</p>}
            </li>;
          })}
        </ol>
        <div className={base.inline}>
          <select className={base.select} aria-label="Rule to add" value={adding} onChange={event=>setAdding(event.target.value as RuleBody['type'])}>
            {(Object.keys(RULE_NAMES) as RuleBody['type'][]).map(type=><option key={type} value={type}>{RULE_NAMES[type]}</option>)}
          </select>
          <button type="button" className={'btn btn-outline '+base.button} onClick={()=>{setRules(list=>[...list,{...RULE_DEFAULTS[adding],id:nextId.current++,enabled:true} as Rule]);setDone('')}}><Plus size={17} aria-hidden="true"/>Add rule</button>
        </div>
        <h3 className={base.heading}>Options</h3>
        <div className={base.fields}>
          <Select label="Order (used for numbering)" value={sort} options={[['original','Order added'],['name','Name'],['size','Size'],['date','Date modified']]} onChange={setSort}/>
        </div>
        <Toggle label="Reverse the order" checked={descending} onChange={setDescending}/>
        <Toggle label="Apply the rules to the extension too" checked={includeExtension} onChange={setIncludeExtension}/>
        <Toggle label='Fix problems automatically (invalid characters, empty names, duplicates get " (2)")' checked={autoFix} onChange={setAutoFix}/>
      </section>
      <section className={base.panel+' '+base.stack} aria-labelledby="rename-preview">
        <div className={base.row} style={{justifyContent:'space-between'}}>
          <h2 className={base.heading} id="rename-preview">Preview</h2>
          <button type="button" className={base.linkButton} disabled={busy} onClick={()=>{setFiles([]);setDone('');setNotice('')}}><Trash2 size={15} aria-hidden="true"/> Clear files</button>
        </div>
        <p className={base.small} role="status">{files.length} {files.length===1?'file':'files'} · {changed} renamed{preview.problems?` · ${preview.problems} with problems`:''}</p>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead><tr><th scope="col">#</th><th scope="col">Original name</th><th scope="col">New name</th></tr></thead>
            <tbody>{preview.results.map((result,row)=><tr key={result.index+':'+row}>
              <td>{row+1}</td>
              <td>{result.original}</td>
              <td><span className={result.changed?styles.changed:undefined}>{result.renamed||'(empty)'}</span>{result.problems.map(problem=><span key={problem} className={styles.problem}>{problem}</span>)}</td>
            </tr>)}</tbody>
          </table>
        </div>
        {preview.problems>0&&<p className={base.error}>Fix the highlighted names (or turn on automatic fixes) before downloading.</p>}
        <div className={base.row}>
          <button type="button" className={'btn btn-primary '+base.button} disabled={busy||blocked} onClick={()=>void downloadZip()}><Download size={17} aria-hidden="true"/>{busy?'Creating ZIP…':'Download renamed files (ZIP)'}</button>
          <button type="button" className={'btn btn-outline '+base.button} disabled={blocked} onClick={()=>downloadBlob(new Blob(['﻿'+mappingCsv(preview.results)],{type:'text/csv'}),'rename-list.csv')}><FileSpreadsheet size={17} aria-hidden="true"/>Download CSV list</button>
        </div>
        {busy&&<progress className={base.progress} aria-label="Creating ZIP"/>}
        {error&&<p className={base.error} role="alert">{error}</p>}
        {done&&<p className={base.success} role="status">{done}</p>}
      </section>
    </div>}
  </div>;
}
