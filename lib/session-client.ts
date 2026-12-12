'use client';
// Signed-in state for the header and dashboard, read from the existing cookie session (/api/auth/me).
// Session state lives in this browser document and is shared by its mounted consumers.
import {useSyncExternalStore} from 'react';

export type SessionUser={id:string;name:string;email:string;role:string;plan:string;planName:string;memberSince:string|null;hasAccountPlan:boolean;proExpiresAt?:string|null};
export type Session={status:'loading'}|{status:'guest'}|{status:'user';user:SessionUser};
export const SESSION_EVENT='editgoo:session';
const SESSION_HINT='editgoo:session';

const loading:Session={status:'loading'};
const guest:Session={status:'guest'};
const listeners=new Set<()=>void>();
let pending:Promise<Session>|null=null;
let last:Session=loading;

async function load():Promise<Session>{
  const res=await fetch('/api/auth/me',{credentials:'same-origin',cache:'no-store'});
  if(res.status===401||res.status===403)return guest;
  if(!res.ok)throw Error('session '+res.status);
  const data=await res.json() as {user:{id:string;name:string;email:string;role:string}|null;account?:{plan:string;planName:string;memberSince:string|null;proExpiresAt?:string|null}|null};
  if(!data.user)return guest;
  const account=data.account??{plan:'free',planName:'Free',memberSince:null};
  return {status:'user',user:{...data.user,...account,hasAccountPlan:!!data.account?.plan}};
}

/** Remembers the signed-in shape for the header placeholder (read by the inline script in app/layout.tsx). */
function remember(session:Session){
  try{
    if(session.status==='user')localStorage.setItem(SESSION_HINT,isPaid(session.user)?'paid':'user');
    else if(session.status==='guest')localStorage.removeItem(SESSION_HINT);
  }catch{/* storage blocked: the placeholder keeps the signed-out shape */}
}

function publish(session:Session){
  last=session;
  remember(session);
  listeners.forEach(notify=>notify());
}

function fetchSession(){
  if(pending)return;
  const request=load();
  pending=request;
  void request.then(session=>{
    if(pending===request)publish(session);
  },()=>{
    if(pending!==request)return;
    pending=null;
    publish(guest);
  });
}

/** Refresh once per invalidation. A profile save can keep the same user's UI visible during the refresh. */
export function announceSession({preserveUser=false}={}){
  pending=null;
  if(!preserveUser)publish(loading);
  if(listeners.size)fetchSession();
  window.dispatchEvent(new Event(SESSION_EVENT));
}

function subscribe(notify:()=>void){
  listeners.add(notify);
  fetchSession();
  return ()=>{listeners.delete(notify)};
}

export function useSession():Session{
  return useSyncExternalStore(subscribe,()=>last,()=>loading);
}

export const firstName=(name:string)=>name.trim().split(/\s+/)[0]||name;
export const initialOf=(name:string)=>(name.trim()[0]||'?').toUpperCase();
export const isPaid=(user:SessionUser)=>user.plan!=='free';

export async function signOut(){
  try{await fetch('/api/auth/logout',{method:'POST',credentials:'same-origin'})}finally{
    pending=null;
    publish(guest);
    location.href='/login';
  }
}
