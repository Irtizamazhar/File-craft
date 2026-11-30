'use client';
import {useId,useMemo,useState} from 'react';
import {Copy,Plus,Search,Trash2,WandSparkles} from 'lucide-react';
import {
  CATEGORIES,CRITERIA_OPERATORS,FORMULAS,buildFormula,cycleAbsolute,exampleValues,formulaById,initialValues,searchFormulas,separatorLabel,
  type ArgDef,type Category,type FormulaDef,type Separator,type Values
} from '@/lib/new-tools/excel-formula-builder';
import {beginToolAnalytics} from '@/lib/analytics';
import {useCopy} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import local from './excel-formula-builder.module.css';

const FIRST=formulaById('vlookup')!;

function FieldInput({def,value,op,onValue,onOp,error,id}:{def:ArgDef;value:string;op:string;onValue:(v:string)=>void;onOp:(v:string)=>void;error?:string;id:string}){
  const hintId=id+'-hint',errorId=id+'-error';
  const described=[hintId,error?errorId:''].filter(Boolean).join(' ');
  let control;
  if(def.kind==='select'||def.kind==='bool'){
    const options=def.kind==='bool'?[{value:'TRUE',label:'TRUE'},{value:'FALSE',label:'FALSE'}]:def.options??[];
    control=<select id={id} className={styles.select} value={value} aria-describedby={described} aria-invalid={!!error} onChange={e=>onValue(e.target.value)}>
      {(def.optional||!value)&&<option value="">{def.optional?'Default (leave out)':'Choose…'}</option>}
      {options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
    </select>;
  }else if(def.kind==='criteria'){
    control=<div className={local.criteria}>
      <select className={styles.select} aria-label={def.label+' comparison'} value={op||'='} onChange={e=>onOp(e.target.value)}>
        {CRITERIA_OPERATORS.map(o=><option key={o.value} value={o.value}>{o.label} ({o.value})</option>)}
      </select>
      <input id={id} className={styles.input} value={value} placeholder={def.placeholder} aria-describedby={described} aria-invalid={!!error} autoComplete="off" spellCheck={false} onChange={e=>onValue(e.target.value)}/>
    </div>;
  }else{
    const listId=def.kind==='format'?id+'-formats':undefined;
    control=<div className={styles.inline}>
      <input id={id} className={styles.input+' '+local.mono} value={value} placeholder={def.placeholder} list={listId} aria-describedby={described} aria-invalid={!!error} autoComplete="off" spellCheck={false} onChange={e=>onValue(e.target.value)}/>
      {def.kind==='range'&&<button type="button" className={'btn btn-outline '+styles.buttonSmall} aria-label={'Toggle absolute reference ($) for '+def.label} title="Cycle A1 → $A$1 → A$1 → $A1" disabled={!value.trim()} onClick={()=>onValue(cycleAbsolute(value.trim()))}>$</button>}
      {listId&&<datalist id={listId}>{def.options?.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</datalist>}
    </div>;
  }
  return <div className={styles.field}>
    <label htmlFor={id} className={styles.label}>{def.label}{def.optional&&<span className={local.optional}> (optional)</span>}</label>
    {control}
    <span id={hintId} className={styles.small}>{def.hint}</span>
    {error&&<span id={errorId} className={local.fieldError}>{error}</span>}
  </div>;
}

export default function ExcelFormulaBuilder(){
  const baseId=useId();
  const [query,setQuery]=useState('');
  const [category,setCategory]=useState<Category|'All'>('All');
  const [def,setDef]=useState<FormulaDef>(FIRST);
  const [values,setValues]=useState<Values>(()=>initialValues(FIRST));
  const [sep,setSep]=useState<Separator>(',');
  const [touched,setTouched]=useState<Set<string>>(new Set());
  const [showAll,setShowAll]=useState(false);
  const {label:copyLabel,copy}=useCopy('Copy formula');
  const results=useMemo(()=>searchFormulas(query,category),[query,category]);
  const result=useMemo(()=>buildFormula(def,values,sep),[def,values,sep]);
  const visibleErrors=result.errors.filter(e=>showAll||touched.has(e.field));
  const errorFor=(field:string)=>visibleErrors.find(e=>e.field===field)?.message;

  function choose(next:FormulaDef,fill?:Values|null){
    setDef(next);setValues(fill??initialValues(next));setTouched(new Set());setShowAll(!!fill);
  }
  const touch=(field:string)=>setTouched(set=>set.has(field)?set:new Set(set).add(field));
  const setArg=(key:string,value:string,field=key)=>{setValues(v=>({...v,args:{...v.args,[key]:value}}));touch(field)};
  const setRow=(index:number,key:string,value:string,field:string)=>{setValues(v=>({...v,rows:v.rows.map((r,i)=>i===index?{...r,[key]:value}:r)}));touch(field)};
  function addRow(){
    if(!def.group||values.rows.length>=def.group.max)return;
    const row:Record<string,string>={};for(const f of def.group.fields)if(f.kind==='criteria')row[f.key+'Op']='=';
    setValues(v=>({...v,rows:[...v.rows,row]}));
  }
  function removeRow(index:number){setValues(v=>({...v,rows:v.rows.filter((_,i)=>i!==index)}))}
  async function copyFormula(){
    if(!result.formula)return;
    const measure=beginToolAnalytics('excel-formula-builder');
    measure((await copy(result.formula))?'completed':'failed');
  }
  const example=def.example;

  return <div className={local.layout}>
    <nav className={styles.panel+' '+styles.stack+' '+local.sidebar} aria-label="Functions">
      <label className={styles.field}>
        <span>Search functions</span>
        <span className={local.search}><Search size={16} aria-hidden="true"/><input className={styles.input} type="search" value={query} placeholder="e.g. lookup, count, date" onChange={e=>setQuery(e.target.value)}/></span>
      </label>
      <div className={styles.choices} role="group" aria-label="Category">
        {(['All',...CATEGORIES] as const).map(c=><button key={c} type="button" className={styles.choice} aria-pressed={category===c} onClick={()=>setCategory(c)}>{c}</button>)}
      </div>
      <ul className={local.list}>
        {results.map(f=><li key={f.id}><button type="button" className={local.item} aria-current={f.id===def.id?'true':undefined} onClick={()=>choose(f)}>
          <strong>{f.name}</strong><span>{f.summary}</span>
        </button></li>)}
        {!results.length&&<li className={styles.muted}>No function matches “{query}”.</li>}
      </ul>
      <p className={styles.small}>{FORMULAS.length} functions in 7 categories.</p>
    </nav>

    <div className={styles.stack}>
      <section className={styles.panel+' '+styles.stack} aria-labelledby={baseId+'-name'}>
        <div>
          <span className={styles.resultLabel}>{def.category}</span>
          <h2 className={styles.heading} id={baseId+'-name'}>{def.name}</h2>
          <p className={styles.muted}>{def.summary}</p>
        </div>
        {def.compat&&<p className={styles.notice}>{def.compat}</p>}
        <div className={styles.fields}>
          <label className={styles.field}>
            <span>Argument separator</span>
            <select className={styles.select} value={sep} onChange={e=>setSep(e.target.value as Separator)}>
              <option value=",">{separatorLabel(',')}</option>
              <option value=";">{separatorLabel(';')}</option>
            </select>
          </label>
        </div>
        {sep===';'&&<p className={styles.small}>With semicolons, many regional settings also use a comma as the decimal mark (2,5 instead of 2.5). Type numbers the way your spreadsheet expects them.</p>}
        {def.args.length>0&&<div className={styles.fields}>
          {def.args.map(arg=><FieldInput key={def.id+arg.key} id={baseId+'-'+arg.key} def={arg} value={values.args[arg.key]??''} op={values.args[arg.key+'Op']??'='}
            error={errorFor(arg.key)} onValue={v=>setArg(arg.key,v)} onOp={v=>setArg(arg.key+'Op',v,arg.key)}/>)}
        </div>}
        {def.group&&<fieldset className={local.group}>
          <legend>{def.group.label}s</legend>
          {values.rows.map((row,index)=><div key={index} className={local.groupRow}>
            <span className={local.rowNumber} aria-hidden="true">{index+1}</span>
            <div className={styles.fields}>
              {def.group!.fields.map(field=>{const name=`rows.${index}.${field.key}`;return <FieldInput key={field.key} id={`${baseId}-${index}-${field.key}`}
                def={{...field,label:`${field.label} ${index+1}`}} value={row[field.key]??''} op={row[field.key+'Op']??'='} error={errorFor(name)}
                onValue={v=>setRow(index,field.key,v,name)} onOp={v=>setRow(index,field.key+'Op',v,name)}/>})}
            </div>
            <button type="button" className={styles.linkButton} disabled={values.rows.length<=def.group!.min} aria-label={`Remove ${def.group!.label.toLowerCase()} ${index+1}`} onClick={()=>removeRow(index)}><Trash2 size={16} aria-hidden="true"/></button>
          </div>)}
          <div><button type="button" className={'btn btn-outline '+styles.buttonSmall} disabled={values.rows.length>=def.group.max} onClick={addRow}><Plus size={15} aria-hidden="true"/>Add {def.group.label.toLowerCase()}</button></div>
        </fieldset>}
      </section>

      <section className={styles.panel+' '+styles.stack} aria-labelledby={baseId+'-out'} aria-live="polite">
        <h2 className={styles.heading} id={baseId+'-out'}>Your formula</h2>
        {result.formula?<>
          <output className={local.formula} data-testid="formula-output">{result.formula}</output>
          <div className={styles.row}>
            <button type="button" className={'btn btn-primary '+styles.button} onClick={()=>void copyFormula()}><Copy size={16} aria-hidden="true"/>{copyLabel}</button>
          </div>
          <p className={styles.explain}><strong>What it does: </strong>{result.explanation}</p>
          {result.notes.map(n=><p key={n} className={styles.info}>{n}</p>)}
        </>:<>
          <p className={styles.muted}>Fill in the required fields to see the formula.</p>
          {visibleErrors.length>0&&<ul className={styles.error+' '+local.errors} role="alert">{visibleErrors.map(e=><li key={e.field}>{e.message}</li>)}</ul>}
          {!showAll&&result.errors.length>0&&<div><button type="button" className={styles.linkButton} onClick={()=>setShowAll(true)}>Show what is missing</button></div>}
        </>}
      </section>

      {example&&<section className={styles.panel+' '+styles.stack} aria-labelledby={baseId+'-ex'}>
        <div className={styles.row} style={{justifyContent:'space-between'}}>
          <h2 className={styles.heading} id={baseId+'-ex'}>Worked example</h2>
          <button type="button" className={'btn btn-outline '+styles.buttonSmall} onClick={()=>choose(def,exampleValues(def))}><WandSparkles size={15} aria-hidden="true"/>Use this example</button>
        </div>
        <div className={local.sheetWrap}>
          <table className={local.sheet}>
            <thead><tr><th scope="col"><span className={styles.srOnly}>Row</span></th>{example.columns.map((_,i)=><th key={i} scope="col">{String.fromCharCode(65+i)}</th>)}</tr></thead>
            <tbody>
              <tr><th scope="row">1</th>{example.columns.map(c=><td key={c} className={local.headerCell}>{c}</td>)}</tr>
              {example.rows.map((row,r)=><tr key={r}><th scope="row">{r+2}</th>{row.map((cell,c)=><td key={c} className={typeof cell==='number'?local.number:undefined}>{typeof cell==='number'?+cell.toFixed(6):cell}</td>)}</tr>)}
            </tbody>
          </table>
        </div>
        {(()=>{const v=exampleValues(def);const built=v?buildFormula(def,v,sep):null;return built?.formula?<p className={styles.explain}><code className={local.code}>{built.formula}</code> returns <strong data-testid="example-result">{String(example.result)}</strong>.{example.note?' '+example.note:''}</p>:null})()}
      </section>}
    </div>
  </div>;
}
