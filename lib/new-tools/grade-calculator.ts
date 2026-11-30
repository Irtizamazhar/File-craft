/** Weighted course grade, final exam target and percentage calculations. Pure functions, unit tested. */
export type LetterStep={letter:string;min:number};
export const DEFAULT_LETTERS:readonly LetterStep[]=[{letter:'A',min:90},{letter:'B',min:80},{letter:'C',min:70},{letter:'D',min:60},{letter:'F',min:0}];

export type GradeRow={name:string;weight:string;mode:'percent'|'points';score:string;earned:string;possible:string};
export type RowIssue={row:number;message:string};
export type WeightedResult={
  /** Weighted average of the graded rows, normalised to their weights (null until something is graded). */
  average:number|null;
  /** Sum of all entered weights. */
  weightSum:number;
  /** Sum of the weights of rows that have a score. */
  gradedWeight:number;
  /** Points already earned towards the whole course: Σ weight × score ÷ 100. */
  earnedTowardCourse:number;
  issues:RowIssue[];
};

const num=(text:string)=>text.trim()===''?null:Number(text);
export const MAX_SCORE_PERCENT=200;

/** Percentage for one row, or an issue. Returns null for an ungraded row (no score yet). */
export function rowPercent(row:GradeRow):{value:number|null;issue?:string}{
  if(row.mode==='percent'){
    const score=num(row.score);
    if(score===null)return {value:null};
    if(!Number.isFinite(score)||score<0||score>MAX_SCORE_PERCENT)return {value:null,issue:`Score must be a percentage from 0 to ${MAX_SCORE_PERCENT}.`};
    return {value:score};
  }
  const earned=num(row.earned),possible=num(row.possible);
  if(earned===null&&possible===null)return {value:null};
  if(earned===null||!Number.isFinite(earned)||earned<0)return {value:null,issue:'Enter the points you earned (0 or more).'};
  if(possible===null||!Number.isFinite(possible)||possible<=0)return {value:null,issue:'Enter the points possible (more than 0).'};
  if(earned>possible*2)return {value:null,issue:'Points earned are more than twice the points possible. Check the numbers.'};
  return {value:earned/possible*100};
}

export function weightedGrade(rows:readonly GradeRow[]):WeightedResult{
  let weightSum=0,gradedWeight=0,weighted=0;
  const issues:RowIssue[]=[];
  rows.forEach((row,index)=>{
    const blank=!row.name.trim()&&!row.weight.trim()&&!row.score.trim()&&!row.earned.trim()&&!row.possible.trim();
    if(blank)return;
    const weight=num(row.weight);
    if(weight===null||!Number.isFinite(weight)||weight<0||weight>100){issues.push({row:index,message:'Weight must be a percentage from 0 to 100.'});return}
    weightSum+=weight;
    const {value,issue}=rowPercent(row);
    if(issue){issues.push({row:index,message:issue});return}
    if(value===null)return;
    gradedWeight+=weight;weighted+=weight*value;
  });
  return {average:gradedWeight>0?weighted/gradedWeight:null,weightSum,gradedWeight,earnedTowardCourse:weighted/100,issues};
}

/** Letter for a percentage from a scale of minimum percentages (highest minimum first after sorting). */
export function letterFor(percent:number,scale:readonly LetterStep[]=DEFAULT_LETTERS){
  const sorted=[...scale].filter(s=>s.letter.trim()&&Number.isFinite(s.min)).sort((a,b)=>b.min-a.min);
  return sorted.find(s=>percent>=s.min-1e-9)?.letter??(sorted.at(-1)?.letter||'–');
}

export function letterScaleProblems(scale:readonly LetterStep[]){
  const problems:string[]=[];
  const seen=new Set<string>(),mins=new Set<number>();
  scale.forEach((s,i)=>{
    if(!s.letter.trim())problems.push(`Row ${i+1} has no letter.`);
    else if(seen.has(s.letter.trim().toUpperCase()))problems.push(`“${s.letter.trim()}” appears more than once.`);
    seen.add(s.letter.trim().toUpperCase());
    if(!Number.isFinite(s.min)||s.min<0||s.min>100)problems.push(`The minimum for “${s.letter.trim()||'row '+(i+1)}” must be from 0 to 100.`);
    else if(mins.has(s.min))problems.push(`Two letters share the minimum ${s.min}%.`);
    mins.add(s.min);
  });
  if(!scale.some(s=>s.min===0))problems.push('Add a letter with a minimum of 0% so every score gets a letter.');
  return problems;
}

export type FinalResult=
  {ok:true;needed:number;status:'possible'|'impossible'|'secured';explanation:string}|
  {ok:false;error:string};

/**
 * Score needed on the final: target = current × (1 − w) + final × w, so final = (target − current × (1 − w)) ÷ w,
 * where w is the final exam weight as a fraction.
 */
export function finalNeeded(currentText:string,weightText:string,targetText:string):FinalResult{
  const current=num(currentText),weight=num(weightText),target=num(targetText);
  if(current===null||!Number.isFinite(current)||current<0||current>MAX_SCORE_PERCENT)return {ok:false,error:'Enter your current grade as a percentage (for example 82.5).'};
  if(weight===null||!Number.isFinite(weight)||weight<=0||weight>100)return {ok:false,error:'Enter the final exam weight as a percentage above 0 and up to 100.'};
  if(target===null||!Number.isFinite(target)||target<0||target>100)return {ok:false,error:'Enter the course grade you want as a percentage from 0 to 100.'};
  const w=weight/100;
  const needed=(target-current*(1-w))/w;
  const rest=(100-weight).toFixed(weight%1?1:0);
  const explanation=`(${target} − ${current} × ${rest}%) ÷ ${weight}% = ${round(needed)}%`;
  if(needed<=0)return {ok:true,needed,status:'secured',explanation};
  if(needed>100)return {ok:true,needed,status:'impossible',explanation};
  return {ok:true,needed,status:'possible',explanation};
}

export function percentage(obtainedText:string,totalText:string):{ok:true;percent:number}|{ok:false;error:string}{
  const obtained=num(obtainedText),total=num(totalText);
  if(total===null||!Number.isFinite(total)||total<=0)return {ok:false,error:'Total marks must be a number greater than 0.'};
  if(obtained===null||!Number.isFinite(obtained)||obtained<0)return {ok:false,error:'Marks obtained must be 0 or more.'};
  if(obtained>total)return {ok:false,error:'Marks obtained are more than the total marks. Check both numbers.'};
  return {ok:true,percent:obtained/total*100};
}

export function round(value:number,places=2){
  const factor=10**places;
  return String(Math.round(value*factor+(value>=0?1e-9:-1e-9))/factor);
}
