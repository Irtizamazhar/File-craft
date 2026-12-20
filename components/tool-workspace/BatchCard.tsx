'use client';
import {CheckCircle2,Clock3,Download,Loader2,RotateCcw,X} from 'lucide-react';
import FileThumbnail,{niceSize} from './FileThumbnail';
import type {ResultFile} from './ResultPreview';
import styles from './workspace.module.css';

export type BatchState={status:'queued'|'processing'|'done'|'error';error?:string;outputs?:ResultFile[];notes?:string[]};

/** One file of a batch (several files, same options): status, its own downloads, retry and remove. */
export default function BatchCard({file,state,disabled,onRemove,onRetry}:{file:File;state?:BatchState;disabled:boolean;onRemove:()=>void;onRetry:()=>void}){
  return <li className={styles.card+' '+styles.compressCard}>
    <FileThumbnail file={file} name={file.name}/>
    <div className={styles.cardActions}><button type="button" className={styles.iconButton} aria-label={'Remove '+file.name} disabled={disabled||state?.status==='processing'} onClick={onRemove}><X size={15} aria-hidden="true"/></button></div>
    <div className={styles.cardInfo}>
      <span className={styles.cardName} title={file.name}>{file.name}</span>
      <span className={styles.cardMeta}>{niceSize(file.size)}</span>
      {state?.status==='queued'&&<p role="status" className={styles.cardStatus}><Clock3 size={14} aria-hidden="true"/> Queued</p>}
      {state?.status==='processing'&&<p role="status" className={styles.cardStatus}><Loader2 size={14} className={styles.spin} aria-hidden="true"/> Processing on your device…</p>}
      {state?.status==='done'&&<p className={styles.cardSaving}><CheckCircle2 size={14} aria-hidden="true"/>Done</p>}
      {state?.notes?.map(n=><p key={n} className={styles.cardMeta}>{n}</p>)}
      {state?.status==='error'&&<>
        <p role="alert" className={styles.cardError}>{state.error}</p>
        <button type="button" className={styles.linkButton} disabled={disabled} onClick={onRetry}><RotateCcw size={13} aria-hidden="true"/> Retry<span className={styles.srOnly}> {file.name}</span></button>
      </>}
      {state?.outputs?.map(o=><a key={o.url} className={styles.cardDownload} href={o.url} download={o.name} title={o.name}><Download size={14} aria-hidden="true"/>{state.outputs!.length>1?o.name:'Download'}<span className={styles.srOnly}> {o.name}</span></a>)}
    </div>
  </li>;
}
