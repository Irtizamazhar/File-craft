/**
 * In-process limits for the new server tools (per Node process, like lib/rate.ts). They protect the crawlers from
 * abuse on a single server; host-level limits should still be used in production.
 */
type HeaderSource={headers:{get(name:string):string|null}};

/** The client's IP as the proxy reports it (first X-Forwarded-For entry), as in app/api/remove-background/route.ts. */
export function clientIp(req:HeaderSource){
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()||req.headers.get('x-real-ip')?.trim()||'unknown';
}

const active=new Map<string,number>();
/** Takes one of `max` concurrent slots; returns a release function, or null when all slots are busy. */
export function acquireSlot(name:string,max:number){
  const used=active.get(name)??0;
  if(used>=max)return null;
  active.set(name,used+1);
  let released=false;
  return ()=>{if(released)return;released=true;active.set(name,Math.max(0,(active.get(name)??1)-1))};
}

export const noStore={'Cache-Control':'no-store'};
