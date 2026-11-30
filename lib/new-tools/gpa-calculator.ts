/** GPA and CGPA with configurable grading scales. Pure functions, unit tested in tests/new-tools-batch1b.test.mjs. */
export type GradeStep={label:string;points:number;range?:string};
export type GradeScale={id:string;name:string;max:number;note:string;grades:GradeStep[]};

export const SCALE_PRESETS:readonly GradeScale[]=[
  {id:'us-plus-minus',name:'4.0 scale with + and −',max:4,note:'Common in the United States. Some schools give A+ 4.3; check your handbook.',grades:[
    {label:'A+',points:4},{label:'A',points:4},{label:'A-',points:3.7},{label:'B+',points:3.3},{label:'B',points:3},{label:'B-',points:2.7},
    {label:'C+',points:2.3},{label:'C',points:2},{label:'C-',points:1.7},{label:'D+',points:1.3},{label:'D',points:1},{label:'D-',points:0.7},{label:'F',points:0}]},
  {id:'us-simple',name:'4.0 scale (A–F)',max:4,note:'Whole letter grades only.',grades:[
    {label:'A',points:4},{label:'B',points:3},{label:'C',points:2},{label:'D',points:1},{label:'F',points:0}]},
  {id:'pk-hec',name:'4.0 scale, Pakistan (HEC-style)',max:4,note:'Percentage bands used by many Pakistani universities following HEC guidance. Universities differ, so confirm your own scale.',grades:[
    {label:'A',points:4,range:'85–100%'},{label:'A-',points:3.67,range:'80–84%'},{label:'B+',points:3.33,range:'75–79%'},{label:'B',points:3,range:'71–74%'},
    {label:'B-',points:2.67,range:'68–70%'},{label:'C+',points:2.33,range:'64–67%'},{label:'C',points:2,range:'61–63%'},{label:'C-',points:1.67,range:'58–60%'},
    {label:'D+',points:1.33,range:'54–57%'},{label:'D',points:1,range:'50–53%'},{label:'F',points:0,range:'below 50%'}]},
  {id:'five-point',name:'5.0 scale (A–F)',max:5,note:'Used by many universities in Nigeria and elsewhere.',grades:[
    {label:'A',points:5,range:'70–100%'},{label:'B',points:4,range:'60–69%'},{label:'C',points:3,range:'50–59%'},{label:'D',points:2,range:'45–49%'},
    {label:'E',points:1,range:'40–44%'},{label:'F',points:0,range:'below 40%'}]},
  {id:'india-ten',name:'10-point scale, India (CBCS)',max:10,note:'Letter grades from the UGC Choice Based Credit System. Institutions may use other cut-offs.',grades:[
    {label:'O',points:10},{label:'A+',points:9},{label:'A',points:8},{label:'B+',points:7},{label:'B',points:6},{label:'C',points:5},{label:'P',points:4},{label:'F',points:0}]}
];

export type Course={name:string;credits:string;grade:string};
export type Semester={name:string;courses:Course[]};
export type CourseIssue={course:number;message:string};
export type SemesterResult={gpa:number|null;credits:number;points:number;counted:number;issues:CourseIssue[]};

export const MAX_CREDITS=30;

export function findGrade(scale:GradeScale,label:string){
  const key=label.trim().toUpperCase().replace(/[−–]/g,'-');
  return scale.grades.find(g=>g.label.toUpperCase()===key);
}

/** Validates a custom scale: unique non-empty labels and points between 0 and the scale maximum. */
export function scaleProblems(scale:GradeScale){
  const problems:string[]=[];
  if(!(scale.max>0&&scale.max<=100))problems.push('The maximum grade point must be above 0 and at most 100.');
  const seen=new Set<string>();
  scale.grades.forEach((g,i)=>{
    const label=g.label.trim().toUpperCase();
    if(!label)problems.push(`Grade ${i+1} has no label.`);
    else if(seen.has(label))problems.push(`The grade “${g.label.trim()}” appears more than once.`);
    seen.add(label);
    if(!Number.isFinite(g.points)||g.points<0||g.points>scale.max)problems.push(`Points for “${g.label.trim()||'grade '+(i+1)}” must be between 0 and ${scale.max}.`);
  });
  if(!scale.grades.length)problems.push('Add at least one grade to the scale.');
  return problems;
}

/** Semester GPA = Σ(grade points × credits) ÷ Σ credits. Blank rows are ignored; incomplete rows are reported. */
export function semesterGpa(courses:readonly Course[],scale:GradeScale):SemesterResult{
  let credits=0,points=0,counted=0;
  const issues:CourseIssue[]=[];
  courses.forEach((course,index)=>{
    const creditText=course.credits.trim(),gradeText=course.grade.trim();
    if(!creditText&&!gradeText)return;
    const value=Number(creditText);
    if(!creditText){issues.push({course:index,message:'Enter the credit hours.'});return}
    if(!Number.isFinite(value)||value<0||value>MAX_CREDITS){issues.push({course:index,message:`Credit hours must be a number from 0 to ${MAX_CREDITS}.`});return}
    if(!gradeText){issues.push({course:index,message:'Choose a grade.'});return}
    const grade=findGrade(scale,gradeText);
    if(!grade){issues.push({course:index,message:`“${gradeText}” is not a grade on the ${scale.name}.`});return}
    credits+=value;points+=grade.points*value;counted++;
  });
  return {gpa:credits>0?points/credits:null,credits,points,counted,issues};
}

export type Previous={cgpa:string;credits:string};
export type CumulativeResult={cgpa:number|null;credits:number;points:number;semesters:SemesterResult[];previousError:string|null};

/** CGPA over all semesters, optionally starting from an earlier CGPA and the credits it covers. */
export function cumulativeGpa(semesters:readonly Semester[],scale:GradeScale,previous?:Previous):CumulativeResult{
  const results=semesters.map(s=>semesterGpa(s.courses,scale));
  let credits=results.reduce((sum,r)=>sum+r.credits,0);
  let points=results.reduce((sum,r)=>sum+r.points,0);
  let previousError:string|null=null;
  if(previous&&(previous.cgpa.trim()||previous.credits.trim())){
    const cgpa=Number(previous.cgpa),earned=Number(previous.credits);
    if(!previous.cgpa.trim()||!Number.isFinite(cgpa)||cgpa<0||cgpa>scale.max)previousError=`Enter your previous CGPA as a number from 0 to ${scale.max}.`;
    else if(!previous.credits.trim()||!Number.isFinite(earned)||earned<=0||earned>1000)previousError='Enter the credit hours your previous CGPA covers (more than 0).';
    else{credits+=earned;points+=cgpa*earned}
  }
  return {cgpa:credits>0?points/credits:null,credits,points,semesters:results,previousError};
}

/** Two decimals, as most transcripts show; trailing zeros kept so 3.5 reads 3.50. */
export function formatGpa(value:number|null){
  return value===null?'–':(Math.round(value*100+1e-9)/100).toFixed(2);
}
