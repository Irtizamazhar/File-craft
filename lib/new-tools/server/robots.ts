/**
 * robots.txt parsing and matching (RFC 9309): user-agent groups, Allow/Disallow with * and $ wildcards,
 * longest match wins and Allow wins a tie. Crawl-delay is read from the selected group (a non-standard extension).
 */
export type RobotsRule={allow:boolean;pattern:string;regex:RegExp};
export type RobotsGroup={agents:string[];rules:RobotsRule[];crawlDelay:number|null};
export type Robots={groups:RobotsGroup[];sitemaps:string[]};
export type RobotsPolicy={rules:RobotsRule[];crawlDelay:number|null;agent:string|null};

function patternRegex(pattern:string){
  let anchored=false,body=pattern;
  if(body.endsWith('$')){anchored=true;body=body.slice(0,-1)}
  const escaped=body.split('*').map(part=>part.replace(/[.+?^${}()|[\]\\]/g,'\\$&')).join('.*');
  return new RegExp('^'+escaped+(anchored?'$':''));
}

/** Percent-encodes characters outside printable ASCII so patterns compare like encoded URL paths. */
function encodePattern(pattern:string){
  return pattern.replace(/[^\x21-\x7e]/g,ch=>encodeURIComponent(ch));
}

export function parseRobots(text:string):Robots{
  const groups:RobotsGroup[]=[];const sitemaps:string[]=[];
  let current:RobotsGroup|null=null;let lastWasAgent=false;
  for(const rawLine of text.slice(0,512*1024).split(/\r\n|\r|\n/)){
    const line=rawLine.replace(/#.*$/,'').trim();
    if(!line)continue;
    const colon=line.indexOf(':');
    if(colon<0)continue;
    const key=line.slice(0,colon).trim().toLowerCase();
    const value=line.slice(colon+1).trim();
    if(key==='user-agent'){
      if(!current||!lastWasAgent){current={agents:[],rules:[],crawlDelay:null};groups.push(current)}
      current.agents.push(value.toLowerCase());
      lastWasAgent=true;
      continue;
    }
    if(key==='sitemap'){if(value)sitemaps.push(value);continue}
    lastWasAgent=false;
    if(!current)continue;
    if(key==='allow'||key==='disallow'){
      if(!value)continue; // an empty Disallow allows everything
      const pattern=encodePattern(value.startsWith('/')||value.startsWith('*')?value:'/'+value);
      current.rules.push({allow:key==='allow',pattern,regex:patternRegex(pattern)});
    }else if(key==='crawl-delay'){
      const delay=Number(value);
      if(Number.isFinite(delay)&&delay>=0)current.crawlDelay=delay;
    }
  }
  return {groups,sitemaps};
}

/**
 * Rules for a crawler: groups naming the product token (case-insensitive) are merged; when none match, the "*" groups
 * are used; with neither, everything is allowed.
 */
export function policyFor(robots:Robots,productToken:string):RobotsPolicy{
  const token=productToken.toLowerCase();
  const specific=robots.groups.filter(g=>g.agents.some(agent=>agent===token));
  const chosen=specific.length?specific:robots.groups.filter(g=>g.agents.includes('*'));
  const delays=chosen.map(g=>g.crawlDelay).filter((d):d is number=>d!==null);
  return {rules:chosen.flatMap(g=>g.rules),crawlDelay:delays.length?Math.max(...delays):null,agent:specific.length?token:chosen.length?'*':null};
}

export const allowAll:RobotsPolicy={rules:[],crawlDelay:null,agent:null};
export const disallowAll:RobotsPolicy={rules:[{allow:false,pattern:'/',regex:/^\//}],crawlDelay:null,agent:'*'};

/** True when the path (pathname + search of a URL) may be fetched. /robots.txt itself is always allowed. */
export function isAllowed(policy:RobotsPolicy,pathAndQuery:string){
  if(pathAndQuery==='/robots.txt')return true;
  let best:RobotsRule|null=null;
  for(const rule of policy.rules){
    if(!rule.regex.test(pathAndQuery))continue;
    if(!best||rule.pattern.length>best.pattern.length||(rule.pattern.length===best.pattern.length&&rule.allow&&!best.allow))best=rule;
  }
  return !best||best.allow;
}
