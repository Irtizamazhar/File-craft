// The two admin pages as complete documents of their own: no public layout, navigation, ads, analytics or shared scripts.
// Live data is added with textContent only. Requests use relative addresses, so the private path never appears in the page.
const esc=(text:string)=>text.replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);

const STYLE=`
*{box-sizing:border-box}
body{margin:0;background:#f6f7f9;color:#151d30;font:400 16px/1.55 Inter,'Segoe UI',system-ui,Arial,sans-serif;-webkit-font-smoothing:antialiased}
h1,h2,p{margin:0}
h1{font-size:1.625rem;font-weight:700;line-height:1.25;letter-spacing:-.015em}
h2{font-size:1.125rem;font-weight:600;line-height:1.35}
button,input{font:inherit}
button{min-height:44px;padding:9px 18px;border:1px solid transparent;border-radius:10px;font-weight:600;cursor:pointer}
button:disabled{opacity:.65;cursor:wait}
.primary{background:#c8243d;color:#fff}.primary:hover{background:#a91d34}
.plain{border-color:#cfd4de;background:#fff;color:#151d30}.plain:hover{background:#f3f4f7}
:focus-visible{outline:3px solid #c8243d;outline-offset:2px}
.mark{display:flex;align-items:center;gap:8px}.mark img{display:block;width:auto}.mark img:first-child{height:34px}.mark img:last-child{height:25px}
.error{padding:11px 14px;border:1px solid #f1b5bf;border-radius:10px;background:#fff1f3;color:#8f1d31;font-size:.9375rem}
[hidden]{display:none!important}
`;
// Set in the page: the site-wide header rules in next.config.mjs replace a route's own policy headers (and already forbid framing).
const policy=(nonce:string)=>`default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; img-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'`;
const document=(title:string,nonce:string,style:string,body:string,script:string)=>`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy(nonce)}"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow, noarchive"><meta name="referrer" content="same-origin"><title>${title}</title>
<link rel="icon" href="/favicon-32.png"><style nonce="${nonce}">${STYLE}${style}</style></head>
<body>${body}<script nonce="${nonce}">${script}</script></body></html>`;
const mark='<div class="mark"><img src="/brand/editgoo-icon.png" alt=""><img src="/brand/editgoo-wordmark.png" alt="Editgoo"></div>';

export const loginPage=(nonce:string,code:boolean)=>document('Administrator sign-in',nonce,`
body{display:grid;min-height:100vh;place-items:center;padding:20px}
main{width:min(420px,100%);padding:34px 32px;border:1px solid #e2e5eb;border-radius:18px;background:#fff;box-shadow:0 14px 40px #151d3012}
h1{margin-top:26px}main>p{margin-top:6px;color:#525a6d;font-size:.9375rem}
form{display:grid;gap:16px;margin-top:24px}label{display:grid;gap:6px;font-size:.9375rem;font-weight:500}
input{width:100%;min-height:46px;padding:9px 12px;border:1px solid #b9c0cd;border-radius:10px;background:#fff;color:#151d30}
input:focus-visible{outline-offset:0}form button{width:100%;min-height:48px}
@media(max-width:420px){main{padding:26px 20px}}
`,`<main>${mark}<h1>Administrator sign-in</h1><p>Authorised administrators only.</p>
<form id="form" method="post"><label>Email<input name="email" type="email" autocomplete="username" maxlength="190" required autofocus></label>
<label>Password<input name="password" type="password" autocomplete="current-password" maxlength="128" required></label>
${code?'<label>Authenticator code<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}" maxlength="7" required></label>':''}
<p class="error" id="error" role="alert" hidden></p><button class="primary" id="send">Sign in</button></form></main>`,`
var form=document.getElementById('form'),error=document.getElementById('error'),send=document.getElementById('send');
form.addEventListener('submit',function(event){
  event.preventDefault();error.hidden=true;send.disabled=true;send.textContent='Signing in\\u2026';
  fetch('login',{method:'POST',headers:{'Content-Type':'application/json','X-Editgoo-Admin':'1'},body:JSON.stringify(Object.fromEntries(new FormData(form)))})
    .then(function(res){return res.ok?location.replace('dashboard'):res.json().then(function(data){throw Error(data.error)})})
    .catch(function(e){error.textContent=e instanceof TypeError||!e.message?'Could not reach the server. Please try again.':e.message;error.hidden=false;send.disabled=false;send.textContent='Sign in';
      form.password.value='';if(form.code)form.code.value='';form.password.focus()});
});
`);

export const dashboardPage=(nonce:string,name:string,code:boolean)=>document('Editgoo administration',nonce,`
header{border-bottom:1px solid #e2e5eb;background:#fff}
.wrap{width:min(1200px,calc(100% - 40px));margin-inline:auto}
header .wrap{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;min-height:72px;padding-block:12px}
.who{margin-left:auto;color:#525a6d;font-size:.9375rem;overflow-wrap:anywhere}
main{padding-block:30px 60px}.lead{margin-top:6px;color:#525a6d}
.bar{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:14px;margin-bottom:22px}
.note{margin-bottom:18px;padding:11px 14px;border:1px solid #ecd9a6;border-radius:10px;background:#fffaeb;color:#6b4c08;font-size:.9375rem}
.totals{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:14px;margin-bottom:22px}
.totals div{padding:18px;border:1px solid #e2e5eb;border-radius:14px;background:#fff}
.totals strong{display:block;font-size:1.75rem;font-weight:700;line-height:1.2;font-variant-numeric:tabular-nums}.totals span{color:#525a6d;font-size:.875rem}
.reports{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}.wide{grid-column:1/-1}
section{min-width:0;overflow:hidden;border:1px solid #e2e5eb;border-radius:14px;background:#fff}
.head{padding:16px 20px}.head p{margin-top:2px;color:#525a6d;font-size:.875rem}
.text{padding:0 20px 18px;font-size:.9375rem}
.scroll{overflow:auto;max-height:460px;border-top:1px solid #e9ebf0}
table{width:100%;border-collapse:collapse;text-align:left;font-size:.875rem}caption{padding:12px 20px 8px;text-align:left;color:#525a6d}
th{padding:10px 20px;background:#f6f7f9;color:#434b5e;font-weight:600;white-space:nowrap}td{padding:10px 20px;border-top:1px solid #eef0f4;overflow-wrap:anywhere}
td:not(:first-child){font-variant-numeric:tabular-nums}.tool{text-transform:capitalize}
@media(max-width:900px){.totals{grid-template-columns:repeat(3,minmax(0,1fr))}.reports{grid-template-columns:minmax(0,1fr)}}
@media(max-width:520px){.wrap{width:calc(100% - 28px)}.totals{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.totals div{padding:14px}.who{order:3;width:100%;margin:0}header button{margin-left:auto}th,td{padding-inline:14px}}
`,`<header><div class="wrap">${mark}<span class="who">${esc(name)}</span><button class="plain" id="out" type="button">Sign out</button></div></header>
<main class="wrap"><div class="bar"><div><h1>Service overview</h1><p class="lead">Live MySQL account and client-reported activity counts; no user document contents.</p></div><button class="plain" id="again" type="button">Refresh</button></div>
${code?'':'<p class="note">Two-step sign-in is off. Set EDITGOO_ADMIN_TOTP_SECRET on the server to require an authenticator code.</p>'}
<p class="error" id="error" role="alert" hidden></p><p id="loading" role="status">Loading reports…</p><div id="view"></div></main>`,`
var view=document.getElementById('view'),error=document.getElementById('error'),loading=document.getElementById('loading'),again=document.getElementById('again'),out=document.getElementById('out');
function el(tag,text,name){var node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(name)node.className=name;return node}
function words(id){return String(id).replace(/^\\d\\d-/,'').replace(/[-_]/g,' ')}
function table(box,caption,columns,rows,tools){
  var scroll=el('div','','scroll'),t=el('table'),head=el('tr'),thead=el('thead'),body=el('tbody');scroll.tabIndex=0;
  if(caption)t.append(el('caption',caption));columns.forEach(function(c){var th=el('th',c);th.scope='col';head.append(th)});thead.append(head);
  rows.forEach(function(r){var tr=el('tr');r.forEach(function(c,i){tr.append(el('td',c,tools&&!i?'tool':''))});body.append(tr)});
  t.append(thead,body);scroll.append(t);box.append(scroll);
}
function report(parent,title,note,name){var box=el('section','',name),head=el('div','','head');head.append(el('h2',title),el('p',note));box.append(head);parent.append(box);return box}
function listed(parent,title,note,caption,columns,rows,tools){
  var box=report(parent,title,note);
  if(!rows)box.append(el('p','Not set up yet: apply sql/schema.sql to the database.','text'));
  else if(!rows.length)box.append(el('p','Nothing recorded in the last 30 UTC days.','text'));
  else table(box,caption,columns,rows,tools);
}
function show(s,jobs){
  var page=document.createDocumentFragment(),totals=el('div','','totals'),r=el('div','','reports');
  [[s.users,'Registered accounts'],[s.activities,'Browser-reported operations'],[s.messages,'Contact messages received'],[s.dailyActive,'Active accounts today (UTC)'],[s.monthlyActive,'Active in the last 30 UTC days']]
    .forEach(function(x){var d=el('div');d.append(el('strong',Number(x[0]).toLocaleString()),el('span',x[1]));totals.append(d)});
  listed(r,'Tool use','Signed-in accounts with browser-reported activity','Most reported tools in the last 30 UTC days',['Tool','Operations'],s.popular.map(function(i){return [words(i.tool),i.count]}),true);
  listed(r,'Daily operations','Signed-in accounts with browser-reported activity','Daily reported operations',['UTC date','Operations'],s.trend.map(function(i){return [i.day,i.count]}));
  listed(r,'Failed tool runs','Signed-in accounts; tool names and daily totals only','Most failures in the last 30 UTC days',['Tool','Failures'],s.failures&&s.failures.map(function(i){return [words(i.tool),i.count]}),true);
  listed(r,'Chrome extensions','Account activations and days of use; no browsing data','Use in the last 30 UTC days',['Extension','Activations','Accounts using it','Days used'],
    s.extensions&&s.extensions.map(function(i){return [words(i.slug),i.activations,i.accounts,i.days]}),true);
  var c=s.chatbots;
  if(c)report(r,'AI chatbots',c.available?'Available':'Coming soon: no AI service is connected').append(el('p',c.total+' chatbots, '+c.published+' published, '+c.created+' created in the last 30 UTC days. '+c.accountsToday+' accounts used AI replies today, '+c.atLimitToday+' reached the daily limit of '+c.limit+'.','text'));
  listed(r,'AI replies','Successful replies; no questions or answers','Replies per UTC day',['UTC date','Replies','Accounts'],c&&c.replies.map(function(i){return [i.day,i.count,i.accounts]}));
  var recent=report(r,'Recent activity','Metadata only: client reported, not independently verified','wide');
  if(jobs.length)table(recent,'',['Tool','When','Status'],jobs.map(function(j){return [words(j.tool),new Date(j.createdAt).toLocaleString(),words(j.status)]}),true);
  else recent.append(el('p','Nothing recorded yet.','text'));
  page.append(totals,r);view.replaceChildren(page);
}
function get(path){return fetch(path,{cache:'no-store'}).then(function(res){
  if(res.status===403){location.replace('login');return new Promise(function(){})}
  return res.json().then(function(data){if(!res.ok)throw Error(data.error);return data})})}
function load(){
  error.hidden=true;loading.hidden=false;again.disabled=true;
  Promise.all([get('stats'),get('activity')]).then(function(all){show(all[0],all[1].jobs)})
    .catch(function(e){error.textContent=e instanceof TypeError||!e.message?'Could not load the reports. Please try again.':e.message;error.hidden=false})
    .finally(function(){loading.hidden=true;again.disabled=false});
}
again.addEventListener('click',load);
out.addEventListener('click',function(){out.disabled=true;fetch('logout',{method:'POST',headers:{'X-Editgoo-Admin':'1'}}).then(function(res){if(!res.ok)throw Error();location.replace('login')})
  .catch(function(){out.disabled=false;error.textContent='Sign-out did not finish. Please try again.';error.hidden=false})});
// A page restored from the back/forward cache must not show reports after sign-out.
addEventListener('pageshow',function(event){if(event.persisted)location.reload()});
load();
`);
