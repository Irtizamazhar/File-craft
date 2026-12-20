'use client';
import {useEffect,useState} from 'react';import Link from 'next/link';
import {Users,Files,ArrowRight,Loader2,AlertTriangle,Mail} from 'lucide-react';import {request} from '@/lib/api';
import styles from './admin.module.css';
type Stats={users:number;activities:number;messages:number;dailyActive:number;monthlyActive:number;popular:{tool:string;count:number}[];trend:{day:string;count:number}[];
  failures:{tool:string;count:number}[]|null;extensions:{slug:string;activations:number;accounts:number;days:number}[]|null;
  chatbots:{available:boolean;limit:number;total:number;published:number;created:number;accountsToday:number;atLimitToday:number;replies:{day:string;count:number;accounts:number}[]}|null};

const label=(id:string)=>id.replace(/^\d\d-/,'').replaceAll('-',' ');
function Report({title,note,caption,columns,rows}:{title:string;note:string;caption:string;columns:string[];rows:(string|number)[][]|null}){
  return <div className="history-table"><div className="history-heading"><h2>{title}</h2><span>{note}</span></div>
    {rows===null?<p>Not set up yet: apply sql/schema.sql to the database.</p>:!rows.length?<p>Nothing recorded in the last 30 UTC days.</p>:
      <div className="history-scroller"><table><caption>{caption}</caption><thead><tr>{columns.map(name=><th key={name}>{name}</th>)}</tr></thead>
        <tbody>{rows.map(row=><tr key={row[0]}>{row.map((cell,i)=><td key={i}>{cell}</td>)}</tr>)}</tbody></table></div>}
  </div>;
}
type Activity={id:string;tool:string;status:string;createdAt:string};
export default function Admin(){const [stats,setStats]=useState<Stats|null>(null),[jobs,setJobs]=useState<Activity[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState('');
 useEffect(()=>{Promise.all([request<Stats>('/admin/stats'),request<{jobs:Activity[]}>('/admin/activity')]).then(([s,a])=>{setStats(s);setJobs(a.jobs)}).catch(e=>setError(e.message)).finally(()=>setLoading(false))},[]);
 if(loading)return <div className="container dashboard-loading"><Loader2 className="spin"/> Loading admin panel...</div>;
 if(!stats)return <section className="simple-section"><div className="container auth-panel"><AlertTriangle size={25}/><h1>Admin access required</h1><p>{error||'This area is restricted.'}</p><Link href="/login" className="btn btn-primary">Sign in <ArrowRight size={17}/></Link></div></section>;
 return <><section className="subpage-hero dash-hero"><div className="container"><span className="eyebrow">EDITGOO ADMIN</span><h1>Service overview.</h1><p>Live MySQL account and client-reported activity counts; no user document contents.</p></div></section><section className="simple-section"><div className="container"><div className="dashboard-stats admin-stats"><article><Users size={22}/><strong>{stats.users}</strong><span>Registered accounts</span></article><article><Files size={22}/><strong>{stats.activities}</strong><span>Browser-reported operations</span></article><article><Mail size={22}/><strong>{stats.messages}</strong><span>Contact messages received</span></article></div><div className={styles.reports}><div className="history-table">
  <div className="history-heading"><h2>Tool use</h2><span>Signed-in accounts with browser-reported activity</span></div>
  <p>{stats.dailyActive} active today (UTC) · {stats.monthlyActive} active in the last 30 UTC days</p>
  <div className="history-scroller"><table><caption>Most reported tools in the last 30 UTC days</caption><thead><tr><th>Tool</th><th>Operations</th></tr></thead>
    <tbody>{stats.popular.map(item=><tr key={item.tool}><td>{item.tool.replaceAll('-',' ')}</td><td>{item.count}</td></tr>)}</tbody></table></div>
  <div className="history-scroller"><table><caption>Daily reported operations</caption><thead><tr><th>UTC date</th><th>Operations</th></tr></thead>
    <tbody>{stats.trend.map(item=><tr key={item.day}><td>{item.day}</td><td>{item.count}</td></tr>)}</tbody></table></div>
</div><Report title="Failed tool runs" note="Signed-in accounts; tool names and daily totals only" caption="Most failures in the last 30 UTC days" columns={['Tool','Failures']}
  rows={stats.failures&&stats.failures.map(item=>[label(item.tool),item.count])}/>
<Report title="Chrome extensions" note="Account activations and days of use; no browsing data" caption="Use in the last 30 UTC days" columns={['Extension','Activations','Accounts using it','Days used']}
  rows={stats.extensions&&stats.extensions.map(item=>[label(item.slug),item.activations,item.accounts,item.days])}/>
{stats.chatbots&&<div className="history-table"><div className="history-heading"><h2>AI chatbots</h2><span>{stats.chatbots.available?'Available':'Coming soon: no AI service is connected'}</span></div>
  <p>{stats.chatbots.total} chatbots, {stats.chatbots.published} published, {stats.chatbots.created} created in the last 30 UTC days · {stats.chatbots.accountsToday} accounts used AI replies today, {stats.chatbots.atLimitToday} reached the daily limit of {stats.chatbots.limit}</p></div>}
<Report title="AI replies" note="Successful replies; no questions or answers" caption="Replies per UTC day" columns={['UTC date','Replies','Accounts']}
  rows={stats.chatbots&&stats.chatbots.replies.map(item=>[item.day,item.count,item.accounts])}/>
<div className="history-table"><div className="history-heading"><h2>Recent activity</h2><span>Metadata only — client reported, not independently verified</span></div><div className="history-scroller"><table><thead><tr><th>Tool</th><th>When</th><th>Status</th></tr></thead><tbody>{jobs.map(j=><tr key={j.id}><td>{j.tool.replaceAll('-',' ')}</td><td>{new Date(j.createdAt).toLocaleString()}</td><td>{j.status.replaceAll('_',' ')}</td></tr>)}</tbody></table></div></div></div></div></section></>}
