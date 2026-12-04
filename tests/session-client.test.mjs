import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';

const source=ts.transpileModule(readFileSync(new URL('../lib/session-client.ts',import.meta.url),'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText;
const flush=()=>new Promise(setImmediate);
const account=(id,plan='free')=>({
  user:{id,name:id,email:id+'@example.invalid',role:'user'},
  account:{plan,planName:plan,memberSince:null}
});

function fixture(){
  const requests=[],exports={},location={href:'/'};
  let subscribe,getSnapshot;
  const react={useSyncExternalStore(onSubscribe,snapshot){subscribe=onSubscribe;getSnapshot=snapshot;return snapshot()}};
  runInNewContext(source,{
    exports,require:()=>react,window:new EventTarget(),Event,location,
    fetch(url,options){
      return new Promise((resolve,reject)=>requests.push({
        url,options,reject,send(body,status=200){resolve({status,ok:status>=200&&status<300,json:async()=>body})}
      }));
    }
  });
  function mount(){
    exports.useSession();
    const snapshots=[getSnapshot()];
    const stop=subscribe(()=>snapshots.push(getSnapshot()));
    return {snapshots,stop,get current(){return snapshots.at(-1)}};
  }
  return {...exports,requests,mount,location};
}

test('two consumers share initial and profile refresh requests and receive an updated plan',async()=>{
  const f=fixture(),header=f.mount(),dashboard=f.mount();
  assert.equal(f.requests.length,1);
  assert.equal(f.requests[0].options.cache,'no-store');
  assert.equal(f.requests[0].options.credentials,'same-origin');
  f.requests[0].send(account('first'));
  await flush();
  f.announceSession({preserveUser:true});
  assert.equal(f.requests.length,2);
  assert.equal(dashboard.current.user.plan,'free');
  f.requests[1].send(account('first','pro'));
  await flush();
  assert.equal(dashboard.current.user.plan,'pro');
  assert.equal(header.current,dashboard.current);
  assert.equal(f.mount().current,header.current);
  assert.equal(f.requests.length,2);
});

test('newer invalidations supersede in-flight requests and isolate accounts',async()=>{
  const f=fixture(),header=f.mount(),dashboard=f.mount();
  f.announceSession();
  f.announceSession();
  assert.equal(f.requests.length,3);
  f.requests[2].send(account('second','business'));
  await flush();
  f.requests[1].send(account('first','pro'));
  f.requests[0].reject(new Error('stale network failure'));
  await flush();
  assert.equal(header.current.user.id,'second');
  assert.equal(dashboard.current.user.plan,'business');
  assert.equal(f.mount().current.user.id,'second');
  assert.ok(header.snapshots.every(s=>s.status!=='user'||s.user.id==='second'));
  f.announceSession();
  assert.equal(header.current.status,'loading');
});

test('network errors fail closed, a later mount recovers, and expiry clears the user',async()=>{
  const f=fixture(),header=f.mount();
  f.requests[0].reject(new Error('offline'));
  await flush();
  assert.equal(header.current.status,'guest');
  const dashboard=f.mount();
  f.requests[1].send({user:account('first').user,account:null});
  await flush();
  assert.equal(header.current.user.hasAccountPlan,false);
  assert.equal(dashboard.current.user.plan,'free');
  f.announceSession();
  f.requests[2].send({},401);
  await flush();
  assert.equal(header.current.status,'guest');
  dashboard.stop();
  header.stop();
  f.announceSession();
  assert.equal(f.requests.length,3);
});

test('sign out retains the logout endpoint and redirect and ignores a stale session response',async()=>{
  const f=fixture(),header=f.mount();
  const signedOut=f.signOut();
  assert.equal(f.requests[1].url,'/api/auth/logout');
  assert.equal(f.requests[1].options.method,'POST');
  f.requests[1].send({ok:true});
  await signedOut;
  f.requests[0].send(account('first'));
  await flush();
  assert.equal(header.current.status,'guest');
  assert.equal(f.location.href,'/login');
});
