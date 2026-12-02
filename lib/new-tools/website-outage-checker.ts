/**
 * Website Outage Checker: how a check result is classified and described. Shared by the API route
 * (app/api/tools/website-outage-checker) and the page. Pure functions, no I/O.
 */
export type OutageState='up'|'error'|'down';
export type CheckResult={
  url:string;finalUrl:string|null;state:OutageState;status:number|null;statusText:string;responseMs:number|null;
  redirects:string[];problem:string|null;checkedAt:string;
};

export const CHECK_TIMEOUT_MS=10_000;

const STATUS_TEXT:Readonly<Record<number,string>>={
  200:'OK',201:'Created',202:'Accepted',203:'Non-Authoritative Information',204:'No Content',206:'Partial Content',
  300:'Multiple Choices',301:'Moved Permanently',302:'Found',303:'See Other',304:'Not Modified',307:'Temporary Redirect',308:'Permanent Redirect',
  400:'Bad Request',401:'Unauthorized',402:'Payment Required',403:'Forbidden',404:'Not Found',405:'Method Not Allowed',406:'Not Acceptable',
  408:'Request Timeout',410:'Gone',418:'I’m a teapot',421:'Misdirected Request',429:'Too Many Requests',451:'Unavailable For Legal Reasons',
  500:'Internal Server Error',501:'Not Implemented',502:'Bad Gateway',503:'Service Unavailable',504:'Gateway Timeout',505:'HTTP Version Not Supported',
  520:'Web Server Returned an Unknown Error',521:'Web Server Is Down',522:'Connection Timed Out',523:'Origin Is Unreachable',524:'A Timeout Occurred',
  525:'SSL Handshake Failed',526:'Invalid SSL Certificate',530:'Origin DNS Error'
};
export const statusText=(status:number)=>STATUS_TEXT[status]??(status>=500?'Server error':status>=400?'Client error':status>=300?'Redirect':status>=200?'Success':'Unknown');

/** 2xx/3xx: up. 4xx: the server answered, but with an error (often a block on automated checks). 5xx: down. */
export function classifyStatus(status:number):OutageState{
  if(status>=200&&status<400)return 'up';
  if(status>=400&&status<500)return 'error';
  return 'down';
}

export function verdict(result:Pick<CheckResult,'state'|'status'>){
  if(result.state==='up')return {title:'Up',detail:'The website answered normally.'};
  if(result.state==='error')return {title:'Up, but returned an error',detail:result.status===403||result.status===429||result.status===401
    ?'The server is online but refused our automated check. It probably works in a normal browser.'
    :'The server is online, but this address returned an error page.'};
  return {title:'Down',detail:result.status?'The server answered with an error, so visitors cannot use the site right now.':'The website could not be reached from our server.'};
}

export const speedLabel=(ms:number)=>ms<500?'fast':ms<1500?'normal':ms<4000?'slow':'very slow';
