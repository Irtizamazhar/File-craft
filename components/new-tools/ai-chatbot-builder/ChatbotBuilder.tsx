'use client';
import {useCallback,useEffect,useState} from 'react';
import Link from 'next/link';
import {BotMessageSquare,Plus} from 'lucide-react';
import ui from '@/components/everyday-tools/tools.module.css';
import css from './builder.module.css';
import BotWorkspace,{resetLabel,type Bot,type Usage} from './BotWorkspace';

type State={kind:'loading'}|{kind:'guest'}|{kind:'error';message:string}|{kind:'ready';bots:Bot[];max:number;usage:Usage};

/** Free for signed-in accounts. The server supplies the limits and today's AI reply allowance. */
export default function ChatbotBuilder(){
  const [state,setState]=useState<State>({kind:'loading'});
  const [selected,setSelected]=useState<string>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');

  const load=useCallback(async()=>{
    try{
      const res=await fetch('/api/chatbots',{credentials:'same-origin',cache:'no-store'});
      const data=await res.json().catch(()=>({}));
      if(res.status===401)return setState({kind:'guest'});
      if(!res.ok)return setState({kind:'error',message:data.error||'The builder could not load.'});
      setState({kind:'ready',bots:data.chatbots,max:data.max,usage:data.usage});
      setSelected(s=>s&&data.chatbots.some((b:Bot)=>b.id===s)?s:data.chatbots[0]?.id);
    }catch{setState({kind:'error',message:'The builder could not load. Check your connection.'})}
  },[]);
  useEffect(()=>{void load()},[load]);
  // Embedded replies use the same allowance, so the numbers are read again when the owner returns to this tab.
  useEffect(()=>{
    const refresh=()=>{if(!document.hidden)void load()};
    document.addEventListener('visibilitychange',refresh);
    return ()=>document.removeEventListener('visibilitychange',refresh);
  },[load]);

  async function create(){
    setBusy(true);setError('');
    try{
      const res=await fetch('/api/chatbots',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'My chatbot'})});
      const data=await res.json();
      if(!res.ok)throw new Error(data.error||'The chatbot could not be created.');
      setState(s=>s.kind==='ready'?{...s,bots:[...s.bots,data.chatbot]}:s);
      setSelected(data.chatbot.id);
    }catch(e){setError(e instanceof Error?e.message:'The chatbot could not be created.')}
    finally{setBusy(false)}
  }

  if(state.kind==='loading')return <div className={ui.panel}><p className={ui.muted}>Loading the AI Chatbot Builder…</p></div>;
  if(state.kind==='error')return <div className={ui.panel}><p className={ui.error} role="alert">{state.message}</p></div>;
  if(state.kind==='guest')return <div className={ui.panel}><div className={css.gate}>
    <BotMessageSquare size={34} color="#e0374c" aria-hidden="true"/>
    <h2 className={ui.heading}>Sign in to build your chatbot</h2>
    <p className={ui.muted}>Sign in or create a free account to start building a chatbot.</p>
    <div className={ui.row}><Link className="btn btn-primary" href="/login?next=/ai-chatbot-builder">Sign in</Link><Link className="btn btn-outline" href="/register">Create account</Link></div>
  </div></div>;
  const bot=state.bots.find(b=>b.id===selected)??state.bots[0];
  return <div className={css.layout}>
    <aside className={ui.panel+' '+ui.stack}>
      <h2 className={ui.heading}>Your chatbots</h2>
      {state.bots.length>0&&<ul className={css.botList}>{state.bots.map(b=><li key={b.id}>
        <button type="button" className={css.botItem} aria-current={b.id===bot?.id} onClick={()=>setSelected(b.id)}>
          <span className={css.dot} style={{background:b.primaryColor}} aria-hidden="true"/>
          <span className={css.botName}>{b.name}</span>
          <span className={css.tag+(b.status==='published'?' '+css.tagLive:'')}>{b.status==='published'?'Live':'Draft'}</span>
        </button></li>)}</ul>}
      <button type="button" className={'btn btn-primary '+ui.button} onClick={create} disabled={busy||state.bots.length>=state.max}><Plus size={16} aria-hidden="true"/> New chatbot</button>
      <p className={ui.small}>{state.bots.length} of {state.max} chatbots</p>
      <p className={ui.small} role="status"><strong>{state.usage.remaining} of {state.usage.limit} AI replies left today</strong>, shared by all your chatbots and embedded widgets. Resets {resetLabel(state.usage)}.</p>
      {error&&<p className={ui.error} role="alert">{error}</p>}
    </aside>
    <div className={ui.stack}>
      {bot
        ?<BotWorkspace key={bot.id} bot={bot} usage={state.usage} onUsage={usage=>setState(s=>s.kind==='ready'?{...s,usage}:s)}
          onChange={next=>setState(s=>s.kind==='ready'?{...s,bots:s.bots.map(b=>b.id===next.id?next:b)}:s)}
          onDelete={()=>{setState(s=>s.kind==='ready'?{...s,bots:s.bots.filter(b=>b.id!==bot.id)}:s);setSelected(undefined)}}/>
        :<div className={ui.panel}><p className={ui.muted}>Create your first chatbot to start.</p></div>}
    </div>
  </div>;
}
