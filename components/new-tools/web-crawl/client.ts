'use client';
import {useEffect,useState} from 'react';

/** Client helpers shared by the Online Sitemap Generator and the Broken Link Checker, which call Editgoo crawler routes. */

/** Seconds since `running` became true; 0 while idle. */
export function useElapsed(running:boolean){
  const [seconds,setSeconds]=useState(0);
  useEffect(()=>{
    if(!running){setSeconds(0);return}
    const started=Date.now();
    setSeconds(0);
    const timer=setInterval(()=>setSeconds(Math.floor((Date.now()-started)/1000)),1000);
    return ()=>clearInterval(timer);
  },[running]);
  return seconds;
}

export class ApiError extends Error{constructor(message:string,public status:number,public blocked=false){super(message)}}

async function errorFrom(response:Response){
  let message='',blocked=false;
  try{const data=await response.json() as {error?:unknown;blocked?:unknown};if(typeof data.error==='string')message=data.error;blocked=data.blocked===true}catch{/* not JSON */}
  if(!message)message=response.status===429?'Too many requests. Wait a little and try again.':response.status>=500?'The service is unavailable right now. Try again later.':'The request could not be completed.';
  return new ApiError(message,response.status,blocked);
}

async function send(url:string,body:unknown,signal?:AbortSignal){
  try{
    return await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal,cache:'no-store'});
  }catch(error){
    if(signal?.aborted)throw error;
    throw new ApiError('Could not reach Editgoo. Check your connection and try again.',0);
  }
}

/** POSTs JSON and returns the JSON answer, or throws an ApiError with the server's message. */
export async function postJson<T>(url:string,body:unknown,signal?:AbortSignal):Promise<T>{
  const response=await send(url,body,signal);
  if(!response.ok)throw await errorFrom(response);
  return await response.json() as T;
}

export const isAbort=(error:unknown)=>error instanceof DOMException&&error.name==='AbortError';

export function formatSeconds(seconds:number){
  return seconds<60?seconds+' s':Math.floor(seconds/60)+' min '+String(seconds%60).padStart(2,'0')+' s';
}
