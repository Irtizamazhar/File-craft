'use client';
import {useDeferredValue,useMemo,useState} from 'react';
import {Copy,Trash2,Undo2} from 'lucide-react';
import {formatDuration,textStats} from '@/lib/everyday-tools/text-stats';
import {useCopy} from './client-utils';
import styles from './tools.module.css';

const MAX_CHARACTERS=500_000;
const number=new Intl.NumberFormat('en-US');

export default function WordCounter(){
  const [text,setText]=useState('');
  const [cleared,setCleared]=useState<string|null>(null);
  const deferred=useDeferredValue(text);
  const stats=useMemo(()=>textStats(deferred),[deferred]);
  const {label,copy}=useCopy('Copy text');
  const items:[string,string][]=[
    ['Words',number.format(stats.words)],
    ['Characters',number.format(stats.characters)],
    ['Characters without spaces',number.format(stats.charactersNoSpaces)],
    ['Sentences',number.format(stats.sentences)],
    ['Paragraphs',number.format(stats.paragraphs)],
    ['Reading time',formatDuration(stats.readingSeconds)]
  ];
  return <div className={styles.splitWide}>
    <div className={styles.panel+' '+styles.stack}>
      <label className={styles.field}>
        <span>Your text</span>
        <textarea className={styles.textarea+' '+styles.bigTextarea} value={text} maxLength={MAX_CHARACTERS} placeholder="Type or paste your text here. The counts update as you write." spellCheck
          onChange={event=>{setText(event.target.value);setCleared(null)}}/>
      </label>
      <div className={styles.row}>
        <button type="button" className={'btn btn-outline '+styles.button} disabled={!text} onClick={()=>void copy(text)}><Copy size={17} aria-hidden="true"/>{label}</button>
        <button type="button" className={'btn btn-outline '+styles.button} disabled={!text} onClick={()=>{setCleared(text);setText('')}}><Trash2 size={17} aria-hidden="true"/>Clear text</button>
        {cleared!==null&&<button type="button" className={styles.linkButton} onClick={()=>{setText(cleared);setCleared(null)}}><Undo2 size={15} aria-hidden="true"/> Undo clear</button>}
      </div>
      {text.length>=MAX_CHARACTERS&&<p className={styles.notice} role="status">You have reached the limit of {number.format(MAX_CHARACTERS)} characters.</p>}
    </div>
    <div className={styles.panel+' '+styles.stack}>
      <h2 className={styles.heading}>Counts</h2>
      <dl className={styles.stats} data-testid="word-stats">
        {items.map(([name,value])=><div className={styles.stat} key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
      </dl>
    </div>
  </div>;
}
