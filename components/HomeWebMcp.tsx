'use client';
import {useEffect} from 'react';
import type {publicTools as definitions,PublicToolName} from '@/lib/public-agent';

type BrowserTool=(typeof definitions)[PublicToolName]&{
  name:PublicToolName;
  annotations:{readOnlyHint:true};
  execute:(args:unknown)=>Promise<{content:{type:'text';text:string}[]}>;
};
type ModelContext={
  registerTool:(tool:BrowserTool,options:{signal:AbortSignal})=>void|Promise<void>;
  unregisterTool?:(name:string)=>void|Promise<void>;
};
let lifecycle=Promise.resolve();

export default function HomeWebMcp(){
  useEffect(()=>{
    const context=(document as Document&{modelContext?:ModelContext}).modelContext
      ??(navigator as Navigator&{modelContext?:ModelContext}).modelContext;
    if(typeof context?.registerTool!=='function')return;
    const controller=new AbortController();
    const registered:PublicToolName[]=[];
    lifecycle=lifecycle.then(async()=>{
      if(controller.signal.aborted)return;
      const {publicTools,executePublicTool}=await import('@/lib/public-agent');
      for(const name of Object.keys(publicTools) as PublicToolName[]){
        if(controller.signal.aborted)return;
        await context.registerTool({
          ...publicTools[name],name,annotations:{readOnlyHint:true},
          execute:async args=>({content:[{type:'text',text:JSON.stringify(executePublicTool(name,args))}]}),
        },{signal:controller.signal});
        registered.push(name);
      }
    }).catch(()=>{ /* Browser policy or API availability can reject registration. */ });
    return ()=>{
      controller.abort();
      lifecycle=lifecycle.then(async()=>{
        for(const name of registered){
          try{await context.unregisterTool?.(name)}catch{/* Registration may have expired with the document. */}
        }
      });
    };
  },[]);
  return null;
}
