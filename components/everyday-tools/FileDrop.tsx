'use client';
import {useEffect,useRef,useState} from 'react';
import {CloudUpload} from 'lucide-react';
import styles from './tools.module.css';

/**
 * Drop target with a "choose" button and one hidden file input. Clicking anywhere in the box opens the picker,
 * and with `paste` on, Ctrl+V pastes image files while focus is not in a text field.
 */
export default function FileDrop({accept,multiple=false,disabled=false,title,hint,button,onFiles,paste=false,inputLabel}:{
  accept:string;multiple?:boolean;disabled?:boolean;title:string;hint:string;button:string;onFiles:(files:File[])=>void;paste?:boolean;inputLabel:string;
}){
  const input=useRef<HTMLInputElement>(null);
  const [dragging,setDragging]=useState(false);
  const latest=useRef({onFiles,disabled});
  latest.current={onFiles,disabled};

  useEffect(()=>{
    if(!paste)return;
    function onPaste(event:ClipboardEvent){
      const target=event.target as HTMLElement|null;
      if(target?.closest('input,textarea,[contenteditable="true"]'))return;
      const files=Array.from(event.clipboardData?.files??[]);
      if(!files.length||latest.current.disabled)return;
      event.preventDefault();
      latest.current.onFiles(files);
    }
    document.addEventListener('paste',onPaste);
    return ()=>document.removeEventListener('paste',onPaste);
  },[paste]);

  const hasFiles=(types:readonly string[])=>types.includes('Files');
  return <div className={styles.drop+(dragging?' '+styles.dragging:'')}
    onClick={event=>{if(!disabled&&!(event.target as HTMLElement).closest('button,a,input,label'))input.current?.click()}}
    onDragEnter={event=>{if(hasFiles(event.dataTransfer.types)&&!disabled){event.preventDefault();setDragging(true)}}}
    onDragOver={event=>{if(hasFiles(event.dataTransfer.types)&&!disabled){event.preventDefault();event.dataTransfer.dropEffect='copy'}}}
    onDragLeave={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node|null))setDragging(false)}}
    onDrop={event=>{if(!hasFiles(event.dataTransfer.types))return;event.preventDefault();setDragging(false);if(!disabled&&event.dataTransfer.files.length)onFiles(Array.from(event.dataTransfer.files))}}>
    <CloudUpload size={42} aria-hidden="true"/>
    <h2>{title}</h2>
    <p>{hint}</p>
    <button type="button" className="btn btn-primary" disabled={disabled} onClick={()=>input.current?.click()}>{button}</button>
    <p>{multiple?'Or drag files here':'Or drag a file here'}{paste?', or paste with Ctrl+V':''}.</p>
    <input ref={input} type="file" accept={accept} multiple={multiple} hidden aria-label={inputLabel}
      onChange={event=>{const files=Array.from(event.target.files??[]);event.target.value='';if(files.length)onFiles(files)}}/>
  </div>;
}
