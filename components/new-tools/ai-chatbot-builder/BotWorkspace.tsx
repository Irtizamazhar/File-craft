'use client';
import {useCallback,useEffect,useRef,useState,type FormEvent} from 'react';
import {Copy,Download,Globe,RotateCcw,Trash2,Upload} from 'lucide-react';
import ui from '@/components/everyday-tools/tools.module.css';
import css from './builder.module.css';
import {ACCEPT,HEX_COLOR,MAX_LOGO_BYTES,formatBytes,uploadProblem} from '@/lib/chatbot/config';
import {UploadFailed,uploadDocument} from './upload-client';
import {MAX_ALLOWED_SITES} from '@/lib/chatbot/sites';
import {MAX_WEBSITE_PAGES,isSameSite} from '@/lib/chatbot/website-pages';

export type Bot={id:string;name:string;welcomeMessage:string;primaryColor:string;accentColor:string;logo:string|null;allowedSites:string[];status:'draft'|'published'};
type Doc={id:string;fileName:string;fileType:string;size:number;status:'processing'|'ready'|'failed';message:string|null;chunks:number};
type UploadItem={key:string;file:File;sent:number;state:'uploading'|'error';error?:string;uploadId?:string;fatal?:boolean};
type Tab='documents'|'branding'|'test'|'publish'|'analytics';
const TABS:[Tab,string][]=[['documents','Documents'],['branding','Branding'],['test','Test mode'],['publish','Publish & embed'],['analytics','History & analytics']];

async function api<T>(path:string,init?:RequestInit):Promise<T>{
  const res=await fetch('/api/chatbots/'+path,{credentials:'same-origin',cache:'no-store',...init,headers:init?.body?{'Content-Type':'application/json'}:undefined});
  const data=await res.json().catch(()=>({}));
  if(!res.ok)throw new Error(data.error||'Request failed ('+res.status+').');
  return data as T;
}

export type Usage={limit:number;used:number;remaining:number;resetsAt:string};

export default function BotWorkspace({bot,usage,onUsage,onChange,onDelete}:{bot:Bot;usage:Usage;onUsage:(usage:Usage)=>void;onChange:(bot:Bot)=>void;onDelete:()=>void}){
  const [tab,setTab]=useState<Tab>('documents');
  const [docs,setDocs]=useState<Doc[]>();
  const [error,setError]=useState('');

  const loadDocs=useCallback(async()=>{
    try{setDocs((await api<{documents:Doc[]}>(bot.id)).documents)}catch(e){setError(e instanceof Error?e.message:'Could not load documents.')}
  },[bot.id]);
  useEffect(()=>{void loadDocs()},[loadDocs]);
  const processing=docs?.some(d=>d.status==='processing');
  useEffect(()=>{if(!processing)return;const t=setInterval(()=>void loadDocs(),3000);return ()=>clearInterval(t)},[processing,loadDocs]);

  async function remove(){
    if(!confirm(`Delete “${bot.name}”, its documents and its chat history? This cannot be undone.`))return;
    try{await api(bot.id,{method:'DELETE'});onDelete()}catch(e){setError(e instanceof Error?e.message:'Could not delete.')}
  }

  return <div className={ui.panel}>
    <div className={ui.row} style={{justifyContent:'space-between',marginBottom:12}}>
      <h2 className={ui.heading}>{bot.name}</h2>
      <button type="button" className={ui.linkButton} onClick={remove}><Trash2 size={15} aria-hidden="true"/> Delete chatbot</button>
    </div>
    <div className={css.tabs}>{TABS.map(([id,label])=>
      <button key={id} type="button" className={ui.choice} aria-pressed={tab===id} onClick={()=>setTab(id)}>{label}</button>)}
    </div>
    {error&&<p className={ui.error} role="alert">{error}</p>}
    {tab==='documents'&&<Documents bot={bot} docs={docs} reload={loadDocs} onUnpublished={()=>onChange({...bot,status:'draft'})}/>}
    {tab==='branding'&&<Branding bot={bot} onChange={onChange}/>}
    {tab==='test'&&<TestChat bot={bot} usage={usage} onUsage={onUsage} hasReady={!!docs?.some(d=>d.status==='ready')}/>}
    {tab==='publish'&&<Publish bot={bot} usage={usage} onChange={onChange} hasReady={!!docs?.some(d=>d.status==='ready')}/>}
    {tab==='analytics'&&<Analytics bot={bot}/>}
  </div>;
}

function Documents({bot,docs,reload,onUnpublished}:{bot:Bot;docs?:Doc[];reload:()=>Promise<void>;onUnpublished:()=>void}){
  const [uploads,setUploads]=useState<UploadItem[]>([]);
  const [message,setMessage]=useState<{kind:'error'|'success';text:string}>();
  const input=useRef<HTMLInputElement>(null);
  const patch=(key:string,change:Partial<UploadItem>)=>setUploads(list=>list.map(u=>u.key===key?{...u,...change}:u));

  async function run(item:UploadItem){
    patch(item.key,{state:'uploading',error:undefined});
    try{
      await uploadDocument(bot.id,item.file,sent=>patch(item.key,{sent}),{uploadId:item.uploadId});
      setUploads(list=>list.filter(u=>u.key!==item.key));
      setMessage({kind:'success',text:`“${item.file.name}” was uploaded and confirmed by the server. It is being processed now.`});
      await reload();
    }catch(e){
      const failed=e instanceof UploadFailed?e:undefined;
      patch(item.key,{state:'error',error:e instanceof Error?e.message:'Upload failed.',uploadId:failed?.fatal?undefined:failed?.uploadId??item.uploadId,fatal:failed?.fatal});
    }
  }

  function pick(files:FileList|null){
    setMessage(undefined);
    for(const file of Array.from(files||[])){
      const problem=uploadProblem(file.name,file.size,file.type);
      if(problem){setMessage({kind:'error',text:`${file.name}: ${problem}`});continue}
      const item:UploadItem={key:crypto.randomUUID(),file,sent:0,state:'uploading'};
      setUploads(list=>[...list,item]);
      void run(item);
    }
    if(input.current)input.current.value='';
  }

  async function act(doc:Doc,method:'POST'|'DELETE'){
    if(method==='DELETE'&&!confirm(`Remove “${doc.fileName}” from this chatbot?`))return;
    try{
      const data=await api<{unpublished?:boolean}>(bot.id+'/documents/'+doc.id,{method});
      if(data.unpublished){onUnpublished();setMessage({kind:'error',text:'The chatbot was unpublished because it has no ready documents left.'})}
      await reload();
    }catch(e){setMessage({kind:'error',text:e instanceof Error?e.message:'Request failed.'})}
  }

  return <div className={ui.stack}>
    <label className={ui.drop} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();pick(e.dataTransfer.files)}}>
      <Upload size={30} aria-hidden="true"/>
      <h2>Add PDF, DOCX or TXT files</h2>
      <p>Up to 500 MB each. Large files are sent in parts and can resume after a dropped connection.</p>
      <input ref={input} type="file" accept={ACCEPT} multiple hidden onChange={e=>pick(e.target.files)}/>
    </label>
    {message&&<p className={message.kind==='error'?ui.error:ui.success} role={message.kind==='error'?'alert':'status'}>{message.text}</p>}
    {uploads.length>0&&<ul className={ui.files}>{uploads.map(u=>{
      const pct=Math.floor(u.sent/u.file.size*100);
      return <li key={u.key} className={css.docRow}>
        <div className={ui.stack} style={{gap:6}}>
          <p className={ui.fileName}>{u.file.name}</p>
          <progress className={ui.progress} max={u.file.size} value={u.sent} aria-label={'Upload progress of '+u.file.name}/>
          <p className={ui.fileMeta}>{u.state==='error'?'Stopped at ':'Uploading: '}{formatBytes(u.sent)} of {formatBytes(u.file.size)} ({pct}%)</p>
          {u.error&&<p className={ui.error} role="alert">{u.error}</p>}
        </div>
        {u.state==='error'&&<div className={ui.fileActions}>
          {!u.fatal&&<button type="button" className={'btn btn-outline '+ui.buttonSmall} onClick={()=>void run(u)}><RotateCcw size={14} aria-hidden="true"/> Retry</button>}
          <button type="button" className={ui.linkButton} onClick={()=>{
            if(u.uploadId)void fetch('/api/chatbots/'+bot.id+'/uploads/'+u.uploadId,{method:'DELETE'});
            setUploads(list=>list.filter(x=>x.key!==u.key));
          }}>Dismiss</button>
        </div>}
      </li>;})}</ul>}
    <AddWebsite bot={bot} docs={docs} reload={reload}/>
    <h3 className={ui.heading}>Documents</h3>
    {!docs?<p className={ui.muted}>Loading…</p>:!docs.length?<p className={ui.muted}>No documents yet. The chatbot answers only from the documents you add here.</p>:
      <ul className={ui.files}>{docs.map(d=><li key={d.id} className={css.docRow}>
        <div>
          <p className={ui.fileName}>{d.fileName}</p>
          <p className={ui.fileMeta}>{d.fileType==='web'?'Website text':d.fileType.toUpperCase()}{d.size?' · '+formatBytes(d.size):''}{d.status==='ready'?` · ${d.chunks} ${d.chunks===1?'passage':'passages'} indexed`:''}</p>
          {d.message&&<p className={ui.small}>{d.message}</p>}
        </div>
        <div className={ui.fileActions}>
          <span className={css.status+' '+css[d.status]}>{d.status==='processing'?(d.fileType==='web'&&!d.chunks?'Reading…':'Processing…'):d.status==='ready'?'Ready':'Failed'}</span>
          {d.status==='failed'&&!(d.fileType==='web'&&!d.chunks)&&<button type="button" className={ui.linkButton} onClick={()=>void act(d,'POST')}>Retry</button>}
          <button type="button" className={ui.linkButton} onClick={()=>void act(d,'DELETE')} aria-label={'Delete '+d.fileName}><Trash2 size={15} aria-hidden="true"/></button>
        </div>
      </li>)}</ul>}
  </div>;
}

function AddWebsite({bot,docs,reload}:{bot:Bot;docs?:Doc[];reload:()=>Promise<void>}){
  const [url,setUrl]=useState('');
  const [state,setState]=useState<{busy?:boolean;error?:string;done?:string}>({});
  async function add(e:FormEvent){
    e.preventDefault();setState({busy:true});
    try{
      const {document}=await api<{document:{id:string;site:string}}>(bot.id+'/website',{method:'POST',body:JSON.stringify({url})});
      const replaces=docs?.some(d=>d.fileType==='web'&&d.id!==document.id&&isSameSite(d.fileName,document.site));
      setState({done:`Reading ${document.site} in the background. The list below shows how many pages have been read${replaces?'; when it is ready, it replaces the earlier copy of this website':''}. You can keep working or leave this page.`});
      setUrl('');await reload();
    }catch(err){setState({error:err instanceof Error?err.message:'The website could not be added.'})}
  }
  return <form className={css.webForm} onSubmit={add}>
    <h3 className={ui.heading}><Globe size={17} aria-hidden="true"/> Add a website</h3>
    <p className={ui.small}>Enter your website’s address. Editgoo finds its pages by itself (same site only, robots.txt respected), up to {MAX_WEBSITE_PAGES} pages, and keeps their text so the chatbot can answer from it. Reading runs in the background and can take a few minutes. Adding the same website again replaces the earlier copy.</p>
    <div className={css.webRow}>
      <label className={ui.field} style={{flex:'1 1 260px'}}><span>Website address</span>
        <input type="url" inputMode="url" required placeholder="https://example.com" value={url} disabled={state.busy} onChange={e=>{setUrl(e.target.value);setState({})}}/></label>
      <button type="submit" className={'btn btn-primary '+ui.button} disabled={state.busy||!url.trim()}>{state.busy?'Starting…':'Add website'}</button>
    </div>
    {state.error&&<p className={ui.error} role="alert">{state.error}</p>}
    {state.done&&<p className={ui.success} role="status">{state.done}</p>}
  </form>;
}

function Branding({bot,onChange}:{bot:Bot;onChange:(bot:Bot)=>void}){
  const [form,setForm]=useState(bot);
  const [hideCredit,setHideCredit]=useState<boolean>();
  const [state,setState]=useState<{busy?:boolean;error?:string;saved?:boolean}>({});
  useEffect(()=>{
    const controller=new AbortController();
    api<{hideCredit:boolean}>(bot.id,{signal:controller.signal}).then(data=>setHideCredit(data.hideCredit))
      .catch(()=>{if(!controller.signal.aborted)setState({error:'Branding preference could not load.'})});
    return ()=>controller.abort();
  },[bot.id]);
  const set=(change:Partial<Bot>)=>{setForm(f=>({...f,...change}));setState({})};

  function logo(file?:File){
    if(!file)return;
    if(!['image/png','image/jpeg','image/webp'].includes(file.type))return setState({error:'The logo must be a PNG, JPG or WebP image.'});
    if(file.size>MAX_LOGO_BYTES)return setState({error:'The logo must be 200 KB or smaller.'});
    const reader=new FileReader();reader.onload=()=>set({logo:String(reader.result)});reader.readAsDataURL(file);
  }
  async function save(e:FormEvent){
    e.preventDefault();
    if(!HEX_COLOR.test(form.primaryColor)||!HEX_COLOR.test(form.accentColor))return setState({error:'Choose valid colors.'});
    setState({busy:true});
    try{
      const {chatbot}=await api<{chatbot:Bot}>(bot.id,{method:'PATCH',body:JSON.stringify({name:form.name,welcomeMessage:form.welcomeMessage,primaryColor:form.primaryColor,accentColor:form.accentColor,logo:form.logo,hideCredit})});
      onChange(chatbot);setState({saved:true});
    }catch(err){setState({error:err instanceof Error?err.message:'Could not save.'})}
  }

  return <form className={ui.splitWide} onSubmit={save}>
    <div className={ui.stack}>
      <label className={ui.field}><span>Chatbot name</span><input className={ui.input} value={form.name} maxLength={80} required onChange={e=>set({name:e.target.value})}/></label>
      <label className={ui.field}><span>Welcome message</span><textarea className={ui.textarea} value={form.welcomeMessage} maxLength={500} required onChange={e=>set({welcomeMessage:e.target.value})}/></label>
      <div className={ui.fields}>
        <label className={ui.field}><span>Main color</span><span className={ui.color}><input type="color" value={form.primaryColor} onChange={e=>set({primaryColor:e.target.value})}/><code>{form.primaryColor}</code></span></label>
        <label className={ui.field}><span>Answer text color</span><span className={ui.color}><input type="color" value={form.accentColor} onChange={e=>set({accentColor:e.target.value})}/><code>{form.accentColor}</code></span></label>
      </div>
      <div className={ui.field}><span className={ui.label}>Logo (PNG, JPG or WebP, up to 200 KB)</span>
        <div className={ui.row}>
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>logo(e.target.files?.[0])} aria-label="Logo image"/>
          {form.logo&&<button type="button" className={ui.linkButton} onClick={()=>set({logo:null})}>Remove logo</button>}
        </div>
      </div>
      <label><input type="checkbox" disabled={hideCredit===undefined||state.busy} checked={hideCredit??false}
        onChange={e=>setHideCredit(e.target.checked)}/> Hide Powered by Editgoo in the published widget</label>
      {state.error&&<p className={ui.error} role="alert">{state.error}</p>}
      {state.saved&&<p className={ui.success} role="status">Branding saved.</p>}
      <div><button className={'btn btn-primary '+ui.button} disabled={state.busy}>{state.busy?'Saving…':'Save branding'}</button></div>
    </div>
    <div className={ui.stack}>
      <span className={ui.label}>Preview</span>
      <div className={css.preview}>
        <div className={css.previewHead} style={{background:form.primaryColor}}>{/* eslint-disable-next-line @next/next/no-img-element -- a local data URL preview */}
          {form.logo&&<img src={form.logo} alt=""/>}<span>{form.name||'Chatbot'}</span></div>
        <div className={css.chat} style={{minHeight:150,border:0,borderRadius:0}}>
          <div className={css.msg+' '+css.bot} style={{color:form.accentColor}}>{form.welcomeMessage}</div>
          <div className={css.msg+' '+css.me} style={{background:form.primaryColor}}>What are your opening hours?</div>
        </div>
      </div>
    </div>
  </form>;
}

export const resetLabel=(usage:Usage)=>new Date(usage.resetsAt).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})+' (00:00 UTC)';

type Line={role:'user'|'assistant'|'error';content:string};
function TestChat({bot,usage,onUsage,hasReady}:{bot:Bot;usage:Usage;onUsage:(usage:Usage)=>void;hasReady:boolean}){
  const [lines,setLines]=useState<Line[]>([]);
  const [conv,setConv]=useState<string|null>(null);
  const [text,setText]=useState('');
  const [busy,setBusy]=useState(false);
  const end=useRef<HTMLDivElement>(null);
  useEffect(()=>{end.current?.scrollIntoView({block:'nearest'})},[lines,busy]);

  async function ask(e:FormEvent){
    e.preventDefault();
    const q=text.trim();if(!q||busy)return;
    setLines(l=>[...l,{role:'user',content:q}]);setText('');setBusy(true);
    try{
      const data=await api<{conversationId:string;reply:string;usage:Usage}>(bot.id+'/test',{method:'POST',body:JSON.stringify({message:q,conversationId:conv,requestId:crypto.randomUUID()})});
      onUsage(data.usage);setConv(data.conversationId);setLines(l=>[...l,{role:'assistant',content:data.reply}]);
    }catch(err){setLines(l=>[...l,{role:'error',content:err instanceof Error?err.message:'No answer.'}])}
    finally{setBusy(false)}
  }

  return <div className={ui.stack}>
    <p className={ui.muted}>Ask questions the way your visitors would. Test chats are not counted in analytics, but their answers use the daily AI replies.</p>
    {!usage.remaining&&<p className={ui.notice} role="status">You have used all {usage.limit} AI replies for today. New replies are available after {resetLabel(usage)}.</p>}
    {!hasReady&&<p className={ui.notice}>No document is ready yet, so the chatbot has nothing to answer from.</p>}
    <div className={css.chat} aria-live="polite">
      <div className={css.msg+' '+css.bot} style={{color:bot.accentColor}}>{bot.welcomeMessage}</div>
      {lines.map((l,i)=>l.role==='error'
        ?<p key={i} className={ui.error} role="alert">{l.content}</p>
        :<div key={i} className={css.msg+' '+(l.role==='user'?css.me:css.bot)} style={l.role==='user'?{background:bot.primaryColor}:{color:bot.accentColor}}>{l.content}</div>)}
      {busy&&<div className={css.msg+' '+css.bot} role="status">Thinking…</div>}
      <div ref={end}/>
    </div>
    <form className={ui.inline} onSubmit={ask}>
      <input className={ui.input} value={text} maxLength={1000} placeholder="Type a test question…" onChange={e=>setText(e.target.value)} aria-label="Test question"/>
      <button className={'btn btn-primary '+ui.button} disabled={busy||!text.trim()}>Send</button>
    </form>
    <div><button type="button" className={ui.linkButton} onClick={()=>{setLines([]);setConv(null)}}>Start a new test chat</button></div>
  </div>;
}

function Publish({bot,usage,onChange,hasReady}:{bot:Bot;usage:Usage;onChange:(bot:Bot)=>void;hasReady:boolean}){
  const [state,setState]=useState<{busy?:boolean;error?:string;copied?:boolean}>({});
  const [origin,setOrigin]=useState('');
  useEffect(()=>setOrigin(location.origin),[]);
  const code=`<script src="${origin}/chatbot-widget.js" data-chatbot-id="${bot.id}" async></script>`;
  const live=bot.status==='published';

  async function toggle(){
    setState({busy:true});
    try{const {chatbot}=await api<{chatbot:Bot}>(bot.id,{method:'PATCH',body:JSON.stringify({status:live?'draft':'published'})});onChange(chatbot);setState({})}
    catch(e){setState({error:e instanceof Error?e.message:'Could not change the status.'})}
  }

  return <div className={ui.stack}>
    <p className={live?ui.success:ui.info} role="status">{live?'This chatbot is live. The embed code below shows it on your website.':'This chatbot is a draft. Only you can chat with it, in Test mode.'}</p>
    {!live&&!hasReady&&<p className={ui.notice}>Add at least one document that is ready before publishing.</p>}
    {state.error&&<p className={ui.error} role="alert">{state.error}</p>}
    <div><button type="button" className={'btn '+(live?'btn-outline':'btn-primary')+' '+ui.button} onClick={toggle} disabled={state.busy||(!live&&!hasReady)}>{live?'Unpublish':'Publish chatbot'}</button></div>
    <label className={ui.field}><span>Embed code: paste it into your website’s HTML, before &lt;/body&gt;</span>
      <textarea className={css.code} readOnly value={code} onFocus={e=>e.target.select()}/></label>
    <div className={ui.row}>
      <button type="button" className={'btn btn-outline '+ui.buttonSmall} onClick={async()=>{try{await navigator.clipboard.writeText(code);setState({copied:true})}catch{setState({error:'Copy failed. Select the code and copy it.'})}}}><Copy size={14} aria-hidden="true"/> Copy code</button>
      {state.copied&&<span className={ui.small} role="status">Copied.</span>}
    </div>
    <p className={ui.small}>The widget answers while the chatbot is published. Its answers use the same {usage.limit} AI replies a day as your other chatbots; after that, visitors are asked to come back after 00:00 UTC.</p>
    <AllowedSites bot={bot} onChange={onChange}/>
  </div>;
}

function AllowedSites({bot,onChange}:{bot:Bot;onChange:(bot:Bot)=>void}){
  const [text,setText]=useState(bot.allowedSites.join('\n'));
  const [state,setState]=useState<{busy?:boolean;error?:string;saved?:boolean}>({});
  async function save(e:FormEvent){
    e.preventDefault();setState({busy:true});
    try{
      const {chatbot}=await api<{chatbot:Bot}>(bot.id,{method:'PATCH',body:JSON.stringify({allowedSites:text.split(/[\n,]+/)})});
      onChange(chatbot);setText(chatbot.allowedSites.join('\n'));setState({saved:true});
    }catch(err){setState({error:err instanceof Error?err.message:'Could not save the websites.'})}
  }
  return <form className={ui.stack} onSubmit={save}>
    <h3 className={ui.heading}>Allowed websites</h3>
    <label className={ui.field}><span>One website per line, for example example.com (up to {MAX_ALLOWED_SITES}). The widget then works only on these sites and their www. form. Leave empty to allow any website.</span>
      <textarea className={css.code} value={text} onChange={e=>{setText(e.target.value);setState({})}} placeholder={'example.com\nshop.example.com'} spellCheck={false}/></label>
    {state.error&&<p className={ui.error} role="alert">{state.error}</p>}
    <div className={ui.row}>
      <button type="submit" className={'btn btn-outline '+ui.buttonSmall} disabled={state.busy}>{state.busy?'Saving…':'Save websites'}</button>
      {state.saved&&<span className={ui.small} role="status">{bot.allowedSites.length?'Saved. The widget works only on these websites.':'Saved. The widget works on any website.'}</span>}
    </div>
  </form>;
}

type Stats={totals:{conversations:number;questions:number;unanswered:number};days:{day:string;count:number}[];conversations:{id:string;messages:number;lastAt:string;firstQuestion:string}[]};
type Message={role:'user'|'assistant';content:string;answered:boolean;at:string};
function Analytics({bot}:{bot:Bot}){
  const [stats,setStats]=useState<Stats>();
  const [error,setError]=useState('');
  const [open,setOpen]=useState<{id:string;messages?:Message[]}>();
  useEffect(()=>{api<Stats>(bot.id+'/analytics').then(setStats).catch(e=>setError(e.message))},[bot.id]);

  async function show(id:string){
    setOpen({id});
    try{setOpen({id,messages:(await api<{messages:Message[]}>(bot.id+'/conversations/'+id)).messages})}catch(e){setError(e instanceof Error?e.message:'Could not load the conversation.')}
  }
  if(error)return <p className={ui.error} role="alert">{error}</p>;
  if(!stats)return <p className={ui.muted}>Loading…</p>;

  const days=Array.from({length:14},(_,i)=>{const d=new Date();d.setDate(d.getDate()-13+i);const key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');return {key,label:String(d.getDate()),count:stats.days.find(x=>x.day===key)?.count||0}});
  const peak=Math.max(1,...days.map(d=>d.count));
  return <div className={ui.stack}>
    <dl className={ui.stats}>
      <div className={ui.stat}><dt>Conversations</dt><dd>{stats.totals.conversations}</dd></div>
      <div className={ui.stat}><dt>Questions</dt><dd>{stats.totals.questions}</dd></div>
      <div className={ui.stat}><dt>Not answered from documents</dt><dd>{stats.totals.unanswered}</dd></div>
    </dl>
    <div>
      <span className={ui.label}>Questions in the last 14 days</span>
      <div className={css.bars} role="img" aria-label={days.map(d=>d.key+': '+d.count).join(', ')}>{days.map(d=><div key={d.key} className={css.bar} style={{height:(d.count/peak*100)+'%'}} title={d.key+': '+d.count}/>)}</div>
      <div className={css.barLabels} aria-hidden="true">{days.map(d=><span key={d.key}>{d.label}</span>)}</div>
    </div>
    <div className={ui.row}>
      <a className={'btn btn-outline '+ui.buttonSmall} href={`/api/chatbots/${bot.id}/export?type=history`} download><Download size={14} aria-hidden="true"/> Chat history (CSV)</a>
      <a className={'btn btn-outline '+ui.buttonSmall} href={`/api/chatbots/${bot.id}/export?type=unanswered`} download><Download size={14} aria-hidden="true"/> Unanswered questions (CSV)</a>
    </div>
    <h3 className={ui.heading}>Chat history</h3>
    {!stats.conversations.length?<p className={ui.muted}>No visitor conversations yet.</p>:
      <ul className={css.convList}>{stats.conversations.map(c=><li key={c.id}>
        <button type="button" className={css.convItem} aria-expanded={open?.id===c.id} onClick={()=>open?.id===c.id?setOpen(undefined):void show(c.id)}>
          <strong>{c.firstQuestion||'(no question)'}</strong>
          <span className={ui.small}>{c.messages} messages · last {c.lastAt}</span>
        </button>
        {open?.id===c.id&&<div className={css.chat} style={{marginTop:6}}>
          {!open.messages?<p className={ui.muted}>Loading…</p>:open.messages.map((m,i)=>
            <div key={i} className={css.msg+' '+(m.role==='user'?css.me:css.bot)+(m.role==='assistant'&&!m.answered?' '+css.unanswered:'')} style={m.role==='user'?{background:bot.primaryColor}:{color:bot.accentColor}} title={m.at}>{m.content}</div>)}
        </div>}
      </li>)}</ul>}
  </div>;
}
