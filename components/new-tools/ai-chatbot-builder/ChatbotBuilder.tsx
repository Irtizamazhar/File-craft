'use client';
import {useCallback,useEffect,useState} from 'react';
import Link from 'next/link';
import {BotMessageSquare,Plus} from 'lucide-react';
import ui from '@/components/everyday-tools/tools.module.css';
import css from './builder.module.css';
import BotWorkspace,{type Bot} from './BotWorkspace';

type State={kind:'loading'}|{kind:'guest'}|{kind:'free';confirming:boolean}|{kind:'error';message:string}|{kind:'ready';bots:Bot[];aiConfigured:boolean;max:number};

/** Pro gate + chatbot list. Pro is checked by the server on every request; this only shows the matching screen. */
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
      if(res.status===402)return setState(s=>({kind:'free',confirming:s.kind==='free'?s.confirming:new URLSearchParams(location.search).get('checkout')==='done'}));
      if(!res.ok)return setState({kind:'error',message:data.error||'The builder could not load.'});
      setState({kind:'ready',bots:data.chatbots,aiConfigured:data.aiConfigured,max:data.max});
      setSelected(s=>s&&data.chatbots.some((b:Bot)=>b.id===s)?s:data.chatbots[0]?.id);
    }catch{setState({kind:'error',message:'The builder could not load. Check your connection.'})}
  },[]);
  useEffect(()=>{void load()},[load]);

  // After checkout the payment webhook can take a few seconds: check again for up to a minute.
  const confirming=state.kind==='free'&&state.confirming;
  useEffect(()=>{
    if(!confirming)return;
    let tries=0;
    const timer=setInterval(()=>{if(++tries>20){clearInterval(timer);setState({kind:'free',confirming:false})}else void load()},3000);
    return ()=>clearInterval(timer);
  },[confirming,load]);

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
    <p className={ui.muted}>The AI Chatbot Builder is part of Editgoo Pro. Sign in, or create a free account and upgrade.</p>
    <div className={ui.row}><Link className="btn btn-primary" href="/login">Sign in</Link><Link className="btn btn-outline" href="/register">Create account</Link></div>
  </div></div>;
  if(state.kind==='free')return <div className={ui.panel}><div className={css.gate}>
    <BotMessageSquare size={34} color="#e0374c" aria-hidden="true"/>
    {state.confirming
      ?<><h2 className={ui.heading}>Confirming your payment…</h2><p className={ui.muted} role="status">Pro is activated as soon as the payment provider confirms the payment. This usually takes a few seconds.</p></>
      :<><h2 className={ui.heading}>Upgrade to Pro to build chatbots</h2>
        <p className={ui.muted}>Pro is $3.99 for one month. It unlocks chatbots trained on your documents or website, your branding, an embed code for your website, chat history and analytics.</p>
        <Link className="btn btn-primary" href="/pricing">See Pro on the pricing page</Link></>}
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
      {error&&<p className={ui.error} role="alert">{error}</p>}
    </aside>
    <div className={ui.stack}>
      {!state.aiConfigured&&<p className={ui.notice} role="status">The AI server is not configured yet (OLLAMA_URL), so documents cannot be indexed and chatbots cannot answer. Uploads still work and can be retried once it is set up.</p>}
      {bot
        ?<BotWorkspace key={bot.id} bot={bot}
          onChange={next=>setState(s=>s.kind==='ready'?{...s,bots:s.bots.map(b=>b.id===next.id?next:b)}:s)}
          onDelete={()=>{setState(s=>s.kind==='ready'?{...s,bots:s.bots.filter(b=>b.id!==bot.id)}:s);setSelected(undefined)}}/>
        :<div className={ui.panel}><p className={ui.muted}>Create your first chatbot to start.</p></div>}
    </div>
  </div>;
}
