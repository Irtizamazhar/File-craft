/** Shared types and output builders for the Broken Link Checker (used by the API route and the page). */
import type {RobotsInfo,StopReason} from './sitemap-generator';

export type LinkOutcome='ok'|'redirect'|'warning'|'broken'|'skipped';
export type LinkCheck={
  url:string;internal:boolean;status:number|null;finalUrl:string|null;outcome:LinkOutcome;detail:string;
  /** Pages the link was found on (at most 5) and the first non-empty link text. */
  foundOn:string[];text:string;
};
export type LinkResult={
  start:string;hosts:string[];pagesChecked:number;links:LinkCheck[];linksOverLimit:number;
  robots:RobotsInfo;stoppedEarly:StopReason;durationMs:number;
};

export const LINK_MAX_PAGES=50;
export const LINK_MAX_LINKS=500;
export const LINK_PAGE_OPTIONS=[1,10,25,50] as const;

export const OUTCOME_LABELS:Record<LinkOutcome,string>={ok:'OK',redirect:'Redirect',warning:'Check manually',broken:'Broken',skipped:'Not checked'};

/** Outcome for an HTTP status after redirects were followed. 401/403/429/999 often mean "automated checks refused". */
export function classifyStatus(status:number,redirected:boolean):LinkOutcome{
  if(status>=200&&status<300)return redirected?'redirect':'ok';
  if(status===401||status===403||status===429||status===999)return 'warning';
  if(status>=300&&status<400)return 'warning';
  return 'broken';
}

const csvCell=(value:string|number|null)=>{
  const text=value===null?'':String(value);
  // Neutralise spreadsheet formulas in exported text (CSV injection).
  const safe=/^[=+\-@\t\r]/.test(text)?'\''+text:text;
  return /[",\n\r]/.test(safe)?'"'+safe.replace(/"/g,'""')+'"':safe;
};

export function buildLinkCsv(links:readonly LinkCheck[]){
  const rows=[['Link','Result','Status','Details','Final URL','Internal','Link text','Found on']];
  for(const link of links)rows.push([link.url,OUTCOME_LABELS[link.outcome],link.status===null?'':String(link.status),link.detail,link.finalUrl??'',link.internal?'yes':'no',link.text,link.foundOn.join(' ')]);
  return rows.map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
