'use client';
import {useDeferredValue,useMemo,useState} from 'react';
import {ArrowDownUp,Copy,Download,Eraser} from 'lucide-react';
import {MAX_INPUT,binaryToText,describeBytes,textToBinary,type ByteFormat,type Separator} from '@/lib/new-tools/binary-to-text';
import {beginToolAnalytics} from '@/lib/analytics';
import {downloadBlob,useCopy} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import own from './binary-to-text.module.css';

type Direction='toText'|'toBinary';
const SEPARATORS:[Separator,string][]=[['space','Space'],['none','None'],['newline','New line']];
const FORMATS:[ByteFormat,string][]=[['binary','Binary (8 bits)'],['hex','Hexadecimal'],['decimal','Decimal']];
const TABLE_LIMIT=64;

export default function BinaryToText(){
  const [direction,setDirection]=useState<Direction>('toText');
  const [input,setInput]=useState('');
  const [separator,setSeparator]=useState<Separator>('space');
  const [format,setFormat]=useState<ByteFormat>('binary');
  const [showBytes,setShowBytes]=useState(false);
  const deferred=useDeferredValue(input);
  const {label,copy}=useCopy('Copy result');

  const result=useMemo(()=>{
    if(direction==='toBinary'){const r=textToBinary(deferred,separator,format);return {ok:true as const,text:r.text,bytes:r.bytes}}
    return binaryToText(deferred);
  },[deferred,direction,separator,format]);
  const output=result.ok?result.text:'';
  const bytes=result.ok?result.bytes:[];

  function swap(){
    if(result.ok&&direction==='toText'){setInput(output);setDirection('toBinary');setFormat('binary')}
    else if(result.ok&&format==='binary'){setInput(output);setDirection('toText')}
    else setDirection(direction==='toText'?'toBinary':'toText');
  }
  function save(){
    const done=beginToolAnalytics('binary-to-text');
    downloadBlob(new Blob([output],{type:'text/plain;charset=utf-8'}),direction==='toText'?'decoded-text.txt':'binary.txt');
    done('completed');
  }
  const inputLabel=direction==='toText'?'Binary to decode':'Text to encode';
  return <div className={styles.stack}>
    <div className={styles.choices} role="group" aria-label="Conversion direction">
      <button type="button" className={styles.choice} aria-pressed={direction==='toText'} onClick={()=>setDirection('toText')}>Binary → Text</button>
      <button type="button" className={styles.choice} aria-pressed={direction==='toBinary'} onClick={()=>setDirection('toBinary')}>Text → Binary</button>
    </div>
    <div className={styles.split}>
      <div className={styles.panel+' '+styles.stack}>
        <label className={styles.field}>
          <span>{inputLabel}</span>
          <textarea className={styles.textarea+' '+own.mono+' '+own.box} value={input} maxLength={MAX_INPUT} spellCheck={false} aria-invalid={!result.ok}
            placeholder={direction==='toText'?'01001000 01101001 or 0100100001101001':'Type or paste text, including accents and emoji'}
            onChange={event=>setInput(event.target.value)}/>
        </label>
        <div className={styles.row}>
          <button type="button" className={'btn btn-outline '+styles.button} onClick={swap}><ArrowDownUp size={17} aria-hidden="true"/>Swap</button>
          <button type="button" className={'btn btn-outline '+styles.button} disabled={!input} onClick={()=>setInput('')}><Eraser size={17} aria-hidden="true"/>Clear</button>
          <button type="button" className={styles.linkButton} onClick={()=>setInput(direction==='toText'?'01001000 01100101 01101100 01101100 01101111 00100001':'Hello! Café 😀')}>Load example</button>
        </div>
        {direction==='toBinary'&&<div className={styles.fields}>
          <label className={styles.field}><span>Separator</span>
            <select className={styles.select} value={separator} onChange={event=>setSeparator(event.target.value as Separator)}>
              {SEPARATORS.map(([id,name])=><option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <label className={styles.field}><span>Output</span>
            <select className={styles.select} value={format} onChange={event=>setFormat(event.target.value as ByteFormat)}>
              {FORMATS.map(([id,name])=><option key={id} value={id}>{name}</option>)}
            </select>
          </label>
        </div>}
        {input.length>=MAX_INPUT&&<p className={styles.notice} role="status">You have reached the limit of {MAX_INPUT.toLocaleString('en-US')} characters.</p>}
      </div>
      <div className={styles.panel+' '+styles.stack}>
        <div className={styles.field}>
          <span id="binary-output-label">{direction==='toText'?'Text':'Binary'}</span>
          {result.ok
            ?<textarea className={styles.textarea+' '+own.box+(direction==='toBinary'?' '+own.mono:'')} value={output} readOnly aria-labelledby="binary-output-label" data-testid="binary-output" placeholder="The result appears here as you type."/>
            :<p className={styles.error} role="alert" data-testid="binary-error">{result.error}</p>}
        </div>
        <p className={styles.small} aria-live="polite">{bytes.length.toLocaleString('en-US')} byte{bytes.length===1?'':'s'}{result.ok&&direction==='toText'&&output?` · ${Array.from(output).length.toLocaleString('en-US')} characters`:''}</p>
        <div className={styles.row}>
          <button type="button" className={'btn btn-primary '+styles.button} disabled={!output} onClick={()=>void copy(output)}><Copy size={17} aria-hidden="true"/>{label}</button>
          <button type="button" className={'btn btn-outline '+styles.button} disabled={!output} onClick={save}><Download size={17} aria-hidden="true"/>Download .txt</button>
        </div>
        <label className={styles.check}><input type="checkbox" checked={showBytes} onChange={event=>setShowBytes(event.target.checked)}/>Show each byte as binary, hex and decimal</label>
        {showBytes&&bytes.length>0&&<div className={own.tableWrap}>
          <table className={own.table}>
            <caption className={styles.srOnly}>Bytes</caption>
            <thead><tr><th scope="col">#</th><th scope="col">Binary</th><th scope="col">Hex</th><th scope="col">Decimal</th></tr></thead>
            <tbody>{describeBytes(bytes.slice(0,TABLE_LIMIT)).map((b,i)=><tr key={i}><td>{i+1}</td><td className={own.mono}>{b.binary}</td><td className={own.mono}>{b.hex}</td><td>{b.decimal}</td></tr>)}</tbody>
          </table>
          {bytes.length>TABLE_LIMIT&&<p className={styles.small}>Showing the first {TABLE_LIMIT} of {bytes.length.toLocaleString('en-US')} bytes.</p>}
        </div>}
      </div>
    </div>
  </div>;
}
