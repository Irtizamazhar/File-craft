'use client';
import {useCallback,useDeferredValue,useEffect,useMemo,useRef,useState} from 'react';
import {BookPlus,Check,Copy,EyeOff,Trash2} from 'lucide-react';
import type {NSpell} from 'nspell';
import {MAX_TEXT,findIssues,parsePersonal,replaceAll,replaceAt,segments,matchCase,normalizeWord} from '@/lib/new-tools/spell-checker';
import {beginToolAnalytics} from '@/lib/analytics';
import {useCopy} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import ui from './spell-checker.module.css';

const PERSONAL='editgoo.spell-checker.personal.v1';
const SAMPLE='Ths is a smple paragraf with a few speling mistakes. Click a highlighted word to see sugestions, then pick the right one.';
type Status='loading'|'ready'|'error';

function loadPersonal(){try{return parsePersonal(localStorage.getItem(PERSONAL))}catch{return []}}
function savePersonal(words:string[]){try{localStorage.setItem(PERSONAL,JSON.stringify(words))}catch{/* storage unavailable */}}

export default function SpellChecker(){
  const [text,setText]=useState(SAMPLE);
  const [status,setStatus]=useState<Status>('loading');
  const [ignoreUppercase,setIgnoreUppercase]=useState(true);
  const [ignored,setIgnored]=useState<ReadonlySet<string>>(new Set());
  const [personal,setPersonal]=useState<string[]>([]);
  const [version,setVersion]=useState(0);
  const [selected,setSelected]=useState<number|null>(null);
  const [applyAll,setApplyAll]=useState(true);
  const spell=useRef<NSpell|null>(null);
  const suggestions=useRef(new Map<string,string[]>());
  const measured=useRef(false);
  const {label:copyLabel,copy}=useCopy('Copy text');
  const deferred=useDeferredValue(text);

  const load=useCallback(async()=>{
    setStatus('loading');
    try{
      const [{default:nspell},aff,dic]=await Promise.all([
        import('nspell'),
        fetch('/dictionaries/en/en.aff').then(r=>{if(!r.ok)throw Error('aff');return r.text()}),
        fetch('/dictionaries/en/en.dic').then(r=>{if(!r.ok)throw Error('dic');return r.text()})
      ]);
      const checker=nspell(aff,dic);
      const words=loadPersonal();
      for(const word of words)checker.add(word);
      spell.current=checker;suggestions.current.clear();
      setPersonal(words);setStatus('ready');setVersion(v=>v+1);
    }catch{setStatus('error')}
  },[]);
  useEffect(()=>{void load()},[load]);

  const issues=useMemo(()=>{
    const checker=spell.current;
    if(status!=='ready'||!checker)return [];
    return findIssues(deferred,word=>checker.correct(word),{ignoreUppercase},ignored);
    // version changes when words are added to the dictionary
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[deferred,status,ignoreUppercase,ignored,version]);
  const parts=useMemo(()=>segments(deferred,issues),[deferred,issues]);
  const unique=useMemo(()=>{
    const map=new Map<string,{word:string;count:number;first:number}>();
    issues.forEach((issue,index)=>{const item=map.get(issue.key);if(item)item.count++;else map.set(issue.key,{word:issue.word,count:1,first:index})});
    return [...map.values()];
  },[issues]);

  useEffect(()=>{if(selected!==null&&selected>=issues.length)setSelected(issues.length?issues.length-1:null)},[issues.length,selected]);
  useEffect(()=>{
    if(status!=='ready'||measured.current||deferred===SAMPLE||!deferred.trim())return;
    measured.current=true;beginToolAnalytics('spell-checker')('completed');
  },[deferred,status]);

  const current=selected!==null&&deferred===text?issues[selected]:undefined;
  const currentSuggestions=useMemo(()=>{
    if(!current||!spell.current)return [];
    const word=normalizeWord(current.word);
    let list=suggestions.current.get(word);
    if(!list){list=spell.current.suggest(word).slice(0,8);suggestions.current.set(word,list)}
    return list;
  },[current]);
  const sameCount=current?issues.filter(i=>i.key===current.key).length:0;

  function fix(replacement:string){
    if(!current)return;
    setText(applyAll&&sameCount>1?replaceAll(text,issues,current.key,replacement):replaceAt(text,current,replacement));
  }
  function ignore(){
    if(!current)return;
    setIgnored(set=>new Set([...set,current.key]));
  }
  function addWord(){
    if(!current||!spell.current)return;
    const word=normalizeWord(current.word);
    spell.current.add(word);
    const next=[...new Set([...personal,word])];
    setPersonal(next);savePersonal(next);setVersion(v=>v+1);
  }
  function forget(word:string){
    spell.current?.remove(word);
    const next=personal.filter(w=>w!==word);
    setPersonal(next);savePersonal(next);setVersion(v=>v+1);
  }

  return <div className={styles.stack}>
    <div className={styles.splitWide}>
      <div className={styles.panel+' '+styles.stack}>
        <label className={styles.field}>
          <span>Text to check</span>
          <textarea className={styles.textarea+' '+styles.bigTextarea} value={text} maxLength={MAX_TEXT} spellCheck={false}
            onChange={event=>{setText(event.target.value);setSelected(null)}} placeholder="Type or paste English text" data-testid="spell-input"/>
        </label>
        <div className={styles.row}>
          <label className={styles.check}><input type="checkbox" checked={ignoreUppercase} onChange={event=>setIgnoreUppercase(event.target.checked)}/>Skip words in CAPITALS</label>
        </div>
        <div className={styles.row}>
          <button type="button" className={'btn btn-primary '+styles.button} onClick={()=>void copy(text)} disabled={!text}><Copy size={16} aria-hidden="true"/>{copyLabel}</button>
          <button type="button" className={'btn btn-outline '+styles.button} onClick={()=>{setText('');setSelected(null)}} disabled={!text}><Trash2 size={16} aria-hidden="true"/>Clear</button>
        </div>
        <p className={styles.small}>{text.length.toLocaleString()}/{MAX_TEXT.toLocaleString()} characters</p>
      </div>

      <div className={styles.panel+' '+styles.stack} aria-live="polite">
        <h2 className={styles.heading}>Results</h2>
        {status==='loading'&&<p className={styles.info}>Loading the English dictionary…</p>}
        {status==='error'&&<p className={styles.error} role="alert">The dictionary could not be loaded. Check your connection and <button type="button" className={styles.linkButton} onClick={()=>void load()}>try again</button>.</p>}
        {status==='ready'&&<>
          <p className={issues.length?styles.notice:styles.success} data-testid="spell-summary">
            {!deferred.trim()?'Type or paste some text to check it.':issues.length?`${issues.length} possible ${issues.length===1?'mistake':'mistakes'} (${unique.length} different ${unique.length===1?'word':'words'}).`:'No spelling mistakes found.'}
          </p>
          {deferred.trim()&&<div className={ui.preview} data-testid="spell-preview">
            {parts.map((part,i)=>part.issue===undefined?<span key={i}>{part.text}</span>:
              <button type="button" key={i} className={ui.mistake} aria-pressed={selected===part.issue} data-testid="spell-mistake"
                onClick={()=>setSelected(part.issue!)} aria-label={'Misspelled: '+part.text+'. Show suggestions'}>{part.text}</button>)}
          </div>}
          {current&&<div className={ui.suggest} data-testid="spell-suggestions">
            <p className={ui.word}><strong>{current.word}</strong>{sameCount>1&&<span className={styles.small}> appears {sameCount} times</span>}</p>
            {currentSuggestions.length?<div className={styles.choices} role="group" aria-label="Suggestions">
              {currentSuggestions.map(s=><button type="button" key={s} className={styles.choice} onClick={()=>fix(s)}><Check size={14} aria-hidden="true"/> {matchCase(current.word,s)}</button>)}
            </div>:<p className={styles.small}>No suggestions found. Edit the word in the text box, ignore it or add it to your dictionary.</p>}
            {sameCount>1&&<label className={styles.check}><input type="checkbox" checked={applyAll} onChange={event=>setApplyAll(event.target.checked)}/>Change all {sameCount}</label>}
            <div className={styles.row}>
              <button type="button" className={'btn btn-outline '+styles.buttonSmall} onClick={ignore}><EyeOff size={15} aria-hidden="true"/>Ignore</button>
              <button type="button" className={'btn btn-outline '+styles.buttonSmall} onClick={addWord}><BookPlus size={15} aria-hidden="true"/>Add to my dictionary</button>
            </div>
          </div>}
          {unique.length>0&&<details className={ui.details}>
            <summary>All flagged words</summary>
            <ul className={ui.words}>{unique.map(item=><li key={item.word}>
              <button type="button" className={styles.linkButton} onClick={()=>setSelected(item.first)}>{item.word}</button>{item.count>1&&<span className={styles.small}>×{item.count}</span>}
            </li>)}</ul>
          </details>}
          {personal.length>0&&<details className={ui.details}>
            <summary>My dictionary ({personal.length})</summary>
            <ul className={ui.words}>{personal.map(word=><li key={word}>{word}<button type="button" className={styles.linkButton} onClick={()=>forget(word)} aria-label={'Delete '+word+' from my dictionary'}>×</button></li>)}</ul>
          </details>}
        </>}
      </div>
    </div>
  </div>;
}
