'use client';
import {useMemo,useState} from 'react';
import {Copy} from 'lucide-react';
import {convertAll} from '@/lib/new-tools/font-generator';
import {beginToolAnalytics} from '@/lib/analytics';
import {copyText} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import ui from './font-generator.module.css';

const MAX=500;

export default function FontGenerator(){
  const [text,setText]=useState('Editgoo fancy fonts 123');
  const [copied,setCopied]=useState('');
  const results=useMemo(()=>convertAll(text.slice(0,MAX)),[text]);

  async function copy(id:string,value:string){
    const measure=beginToolAnalytics('font-generator');
    const ok=await copyText(value);
    measure(ok?'completed':'failed');
    setCopied(ok?id:'failed:'+id);
    setTimeout(()=>setCopied(current=>current===id||current==='failed:'+id?'':current),2000);
  }

  return <div className={styles.stack}>
    <div className={styles.panel}>
      <label className={styles.field}>
        <span>Your text</span>
        <textarea className={styles.textarea} value={text} maxLength={MAX} rows={3} onChange={event=>setText(event.target.value)}
          placeholder="Type or paste text to style" data-testid="font-input"/>
      </label>
      <p className={styles.small}>{text.length}/{MAX} characters</p>
    </div>
    <ul className={ui.list} aria-label="Styled text">
      {results.map(result=><li key={result.id} className={ui.item} data-testid="font-result" data-style={result.id}>
        <div className={ui.body}>
          <p className={ui.name}>{result.name}</p>
          <p className={ui.output} lang="en">{result.text||' '}</p>
        </div>
        <button type="button" className={'btn btn-outline '+styles.buttonSmall} disabled={!text.trim()}
          onClick={()=>void copy(result.id,result.text)} aria-label={'Copy '+result.name+' text'}>
          <Copy size={15} aria-hidden="true"/>{copied===result.id?'Copied':copied==='failed:'+result.id?'Copy failed':'Copy'}
        </button>
      </li>)}
    </ul>
  </div>;
}
