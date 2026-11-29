'use client';
import {useState} from 'react';
import {calculateBmi,categories,cmToFeetInches,feetInchesToCm,kgToPounds,poundsToKg,HEIGHT_CM,WEIGHT_KG} from '@/lib/everyday-tools/bmi';
import {parseNumber} from '@/lib/everyday-tools/percentage';
import styles from './tools.module.css';

type WeightUnit='kg'|'lb';
type HeightUnit='cm'|'ft';
const round=(value:number,places=1)=>String(Math.round(value*10**places)/10**places);
const DISCLAIMER='BMI is a general screening measure and is not a medical diagnosis. Consult a qualified healthcare professional for individual health advice.';

export default function BmiCalculator(){
  const [weightUnit,setWeightUnit]=useState<WeightUnit>('kg');
  const [heightUnit,setHeightUnit]=useState<HeightUnit>('cm');
  const [weight,setWeight]=useState('');
  const [cm,setCm]=useState('');
  const [feet,setFeet]=useState('');
  const [inches,setInches]=useState('');

  const weightValue=parseNumber(weight);
  const weightKg=weightValue===null?null:weightUnit==='kg'?weightValue:poundsToKg(weightValue);
  const feetValue=parseNumber(feet),inchValue=inches.trim()===''?0:parseNumber(inches);
  const heightCm=heightUnit==='cm'?parseNumber(cm):feetValue===null||inchValue===null||inchValue<0||inchValue>=12?null:feetInchesToCm(feetValue,inchValue);
  const heightEntered=heightUnit==='cm'?cm.trim()!=='':feet.trim()!==''||inches.trim()!=='';
  const weightError=weight.trim()!==''&&(weightKg===null||weightKg<WEIGHT_KG.min||weightKg>WEIGHT_KG.max)
    ?(weightUnit==='kg'?`Enter a weight between ${WEIGHT_KG.min} and ${WEIGHT_KG.max} kg.`:`Enter a weight between ${Math.ceil(kgToPounds(WEIGHT_KG.min))} and ${Math.floor(kgToPounds(WEIGHT_KG.max))} lb.`):'';
  const heightError=heightEntered&&(heightCm===null||heightCm<HEIGHT_CM.min||heightCm>HEIGHT_CM.max)
    ?(heightUnit==='cm'?`Enter a height between ${HEIGHT_CM.min} and ${HEIGHT_CM.max} cm.`:'Enter a height between 1 ft 8 in and 9 ft, with inches from 0 to 11.9.'):'';
  const result=weightKg!==null&&heightCm!==null&&!weightError&&!heightError?calculateBmi(weightKg,heightCm):null;

  function switchWeight(unit:WeightUnit){
    if(unit===weightUnit)return;
    const value=parseNumber(weight);
    if(value!==null)setWeight(round(unit==='lb'?kgToPounds(value):poundsToKg(value)));
    setWeightUnit(unit);
  }
  function switchHeight(unit:HeightUnit){
    if(unit===heightUnit)return;
    if(unit==='ft'){const value=parseNumber(cm);if(value!==null){const {feet:f,inches:i}=cmToFeetInches(value);setFeet(String(f));setInches(String(i))}}
    else if(heightCm!==null)setCm(round(heightCm));
    setHeightUnit(unit);
  }
  const shown=(kg:number)=>weightUnit==='kg'?round(kg)+' kg':round(kgToPounds(kg))+' lb';
  const activeIndex=result?.ok?Math.min(3,categories.findIndex(c=>result.rounded<c.below)):-1;

  return <div className={styles.split}>
    <div className={styles.panel+' '+styles.stack}>
      <h2 className={styles.heading}>Your measurements</h2>
      <div className={styles.field}>
        <span className={styles.label} id="weight-unit">Weight unit</span>
        <div className={styles.choices} role="group" aria-labelledby="weight-unit">
          {(['kg','lb'] as const).map(unit=><button type="button" key={unit} className={styles.choice} aria-pressed={weightUnit===unit} onClick={()=>switchWeight(unit)}>{unit==='kg'?'Kilograms (kg)':'Pounds (lb)'}</button>)}
        </div>
      </div>
      <label className={styles.field}>
        <span>Weight ({weightUnit})</span>
        <div className={styles.inline}><input className={styles.input} inputMode="decimal" autoComplete="off" value={weight} aria-invalid={!!weightError} placeholder={weightUnit==='kg'?'70':'154'} onChange={event=>setWeight(event.target.value)}/><span className={styles.unit} aria-hidden="true">{weightUnit}</span></div>
      </label>
      {weightError&&<p className={styles.error}>{weightError}</p>}
      <div className={styles.field}>
        <span className={styles.label} id="height-unit">Height unit</span>
        <div className={styles.choices} role="group" aria-labelledby="height-unit">
          {(['cm','ft'] as const).map(unit=><button type="button" key={unit} className={styles.choice} aria-pressed={heightUnit===unit} onClick={()=>switchHeight(unit)}>{unit==='cm'?'Centimetres (cm)':'Feet and inches'}</button>)}
        </div>
      </div>
      {heightUnit==='cm'
        ?<label className={styles.field}><span>Height (cm)</span><div className={styles.inline}><input className={styles.input} inputMode="decimal" autoComplete="off" value={cm} aria-invalid={!!heightError} placeholder="175" onChange={event=>setCm(event.target.value)}/><span className={styles.unit} aria-hidden="true">cm</span></div></label>
        :<div className={styles.fields}>
          <label className={styles.field}><span>Height (feet)</span><div className={styles.inline}><input className={styles.input} inputMode="numeric" autoComplete="off" value={feet} aria-invalid={!!heightError} placeholder="5" onChange={event=>setFeet(event.target.value)}/><span className={styles.unit} aria-hidden="true">ft</span></div></label>
          <label className={styles.field}><span>Height (inches)</span><div className={styles.inline}><input className={styles.input} inputMode="decimal" autoComplete="off" value={inches} aria-invalid={!!heightError} placeholder="9" onChange={event=>setInches(event.target.value)}/><span className={styles.unit} aria-hidden="true">in</span></div></label>
        </div>}
      {heightError&&<p className={styles.error}>{heightError}</p>}
      <button type="button" className={styles.linkButton} style={{justifySelf:'start'}} onClick={()=>{setWeight('');setCm('');setFeet('');setInches('')}}>Clear values</button>
    </div>

    <div className={styles.panel+' '+styles.stack} aria-live="polite">
      <h2 className={styles.heading}>Your result</h2>
      {result?.ok?<>
        <div className={styles.result}>
          <span className={styles.resultLabel}>Body mass index</span>
          <span className={styles.resultValue} data-testid="bmi-value">{result.rounded.toFixed(1)}</span>
          <strong data-testid="bmi-category">{result.category.label}</strong>
          <p className={styles.explain}>For adults, a BMI of {result.rounded.toFixed(1)} falls in the {result.category.label.toLowerCase()} range ({result.category.range}). For your height, a BMI from 18.5 to 24.9 corresponds to a weight of about {shown(result.healthyMinKg)} to {shown(result.healthyMaxKg)}.</p>
        </div>
        <div className={styles.scale} aria-hidden="true">
          {['Underweight','Healthy','Overweight','Obesity'].map((name,i)=><span key={name} data-active={i===activeIndex}>{name}</span>)}
        </div>
      </>:<p className={styles.muted}>Enter your weight and height to calculate your BMI.</p>}
      <p className={styles.disclaimer}>{DISCLAIMER}</p>
    </div>
  </div>;
}
