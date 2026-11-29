/** Adult body mass index: weight (kg) ÷ height (m)². Unit factors are the exact international definitions. */
export const KG_PER_LB=0.45359237;
export const CM_PER_INCH=2.54;
export const HEIGHT_CM={min:50,max:275};
export const WEIGHT_KG={min:10,max:650};

export type BmiCategory={label:string;range:string;tone:'low'|'healthy'|'high'|'very-high'};
export type BmiResult={ok:true;bmi:number;rounded:number;category:BmiCategory;healthyMinKg:number;healthyMaxKg:number}|{ok:false;error:string};

export const categories:readonly (BmiCategory&{below:number})[]=[
  {below:18.5,label:'Underweight',range:'Below 18.5',tone:'low'},
  {below:25,label:'Healthy weight',range:'18.5 to 24.9',tone:'healthy'},
  {below:30,label:'Overweight',range:'25.0 to 29.9',tone:'high'},
  {below:35,label:'Obesity (class 1)',range:'30.0 to 34.9',tone:'very-high'},
  {below:40,label:'Obesity (class 2)',range:'35.0 to 39.9',tone:'very-high'},
  {below:Infinity,label:'Obesity (class 3)',range:'40.0 or above',tone:'very-high'}
];

export const poundsToKg=(lb:number)=>lb*KG_PER_LB;
export const kgToPounds=(kg:number)=>kg/KG_PER_LB;
export const feetInchesToCm=(feet:number,inches:number)=>(feet*12+inches)*CM_PER_INCH;
export function cmToFeetInches(cm:number){const total=cm/CM_PER_INCH;let feet=Math.floor(total/12);let inches=Math.round((total-feet*12)*10)/10;if(inches>=12){feet++;inches=0}return {feet,inches}}

/** One decimal place, rounding halves up even when binary floating point stores 18.45 as 18.4499…. */
export const roundBmi=(bmi:number)=>Math.round(Number((bmi*10).toPrecision(12)))/10;
/** The category uses the BMI rounded to one decimal place, as the published ranges do. */
export function bmiCategory(bmi:number){const rounded=roundBmi(bmi);const found=categories.find(c=>rounded<c.below)!;return {label:found.label,range:found.range,tone:found.tone}}

export function calculateBmi(weightKg:number,heightCm:number):BmiResult{
  if(!Number.isFinite(heightCm)||heightCm<HEIGHT_CM.min||heightCm>HEIGHT_CM.max)return {ok:false,error:'height'};
  if(!Number.isFinite(weightKg)||weightKg<WEIGHT_KG.min||weightKg>WEIGHT_KG.max)return {ok:false,error:'weight'};
  const metres=heightCm/100;
  const bmi=weightKg/(metres*metres);
  return {ok:true,bmi,rounded:roundBmi(bmi),category:bmiCategory(bmi),healthyMinKg:18.5*metres*metres,healthyMaxKg:24.9*metres*metres};
}
